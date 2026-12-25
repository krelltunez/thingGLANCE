// The Horizon: every thing as a lane on one time axis. Coverage, support and
// your own replacement plan are bars; renewals are dots; today is the line
// everything moves toward.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import dayjs from 'dayjs'
import { useTranslation } from 'react-i18next'
import { Telescope } from 'lucide-react'
import type { Coverage, HorizonEvent, Subscription, Thing } from '@/core/types'
import { DAY, daysBetween, fmtDay, fmtMonth, packRows, today } from '@/core/dates'
import { chargeDays, cycleShort, isBilling, isOver, money, termEnd } from '@/core/money'
import { useData } from '@/state/data'
import { useSettings } from '@/state/settings'
import { useUI } from '@/state/ui'
import { useMediaQuery } from '@/state/useMediaQuery'
import { Empty, Segmented } from '@/components/ui'
import { cx } from '@/components/kit'
import { EventRow, ThingAvatar } from '@/components/parts'

type Range = '1y' | '2y' | '3y' | '5y'
const RANGES: Record<Range, { months: number; px: number }> = {
  '1y': { months: 12, px: 86 },
  '2y': { months: 24, px: 54 },
  '3y': { months: 36, px: 40 },
  '5y': { months: 60, px: 27 },
}
const LEAD_IN_MONTHS = 2
const ROW = 64
const SUB_ROW = 40
const HEAD = 44
// Coverage bars that overlap in time get a row each. Every extra row makes
// the lane this much taller.
const COVER_STEP = 19
// On a phone the label column is dropped and each lane carries its own name
// on a line above its bars, so the chart has the whole width. `--lane-pad` is
// that line's height (zero from `sm` up); see the section's class names.
const lanePad = (px: number) => `calc(${px}px + var(--lane-pad))`
const NAME_TAG = 'sticky left-2 z-[5] mt-[3px] inline-flex h-[17px] max-w-[72vw] items-center rounded bg-panel/85 px-1 text-[12px] font-medium text-ink sm:hidden'
const PHONE = '(max-width: 639px)'

export function HorizonView() {
  const { t } = useTranslation()
  const d = useData()
  const ui = useUI()
  const { currency } = useSettings()
  // A phone starts on the closest view: it has a third of the width to show it
  // in. Until a range is picked this follows the screen, so a foldable opened
  // out gets the wider one; a picked range stays through a fold.
  const phone = useMediaQuery(PHONE)
  const [picked, setRange] = useState<Range | null>(null)
  const range = picked ?? (phone ? '1y' : '2y')

  const { months, px } = RANGES[range]
  // A range has its own scale, so the same scroll offset is another date. Keep
  // the date at the left edge where it was. The offset is the last one the user
  // scrolled to: a wider screen clamps the element's own before the range
  // changes, and that scroll is told apart by its width, which the observer
  // has not seen yet (it reports after a frame's scroll and media events).
  const [track, setTrack] = useState<HTMLDivElement | null>(null)
  const scrolled = useRef({ left: 0, px, width: 0 })
  useEffect(() => {
    if (!track) return
    const seen = new ResizeObserver(() => { scrolled.current.width = track.clientWidth })
    seen.observe(track)
    return () => seen.disconnect()
  }, [track])
  useLayoutEffect(() => {
    const at = scrolled.current
    if (!track || at.px === px) return
    at.left = (at.left / at.px) * px
    at.px = px
    track.scrollLeft = at.left
  }, [px, track])
  const start = dayjs().startOf('month').subtract(LEAD_IN_MONTHS, 'month')
  const totalMonths = months + LEAD_IN_MONTHS
  const end = start.add(totalMonths, 'month')
  const startDay = start.format(DAY)
  const endDay = end.format(DAY)
  const totalDays = end.diff(start, 'day')
  const ref = today()

  // Percent along the track, clamped so a bar that began years ago starts at
  // the left edge instead of off-screen.
  const pos = (day: string) => Math.min(100, Math.max(0, (daysBetween(startDay, day) / totalDays) * 100))
  const inView = (day: string) => day >= startDay && day <= endDay
  const bar = (from: string, to: string) => ({ left: `${pos(from)}%`, width: `${Math.max(0, pos(to) - pos(from))}%` })

  const things = useMemo(
    () => [...d.activeThings].sort((a, b) => (d.life.get(a.id)?.daysLeft ?? 1e9) - (d.life.get(b.id)?.daysLeft ?? 1e9)),
    [d.activeThings, d.life],
  )
  // Each thing's coverage, packed into rows so that a warranty and a plan
  // running at the same time are not drawn on top of each other.
  const coverRows = useMemo(() => {
    const out = new Map<string, Coverage[][]>()
    for (const thing of things) {
      const shown = d.coveragesFor(thing.id).filter((c) => c.endDate >= startDay)
      out.set(thing.id, packRows(shown, (c) => [c.startDate ?? thing.purchaseDate ?? startDay, c.endDate]))
    }
    return out
  }, [things, d, startDay])
  const laneHeight = (thing: Thing) => ROW + Math.max(0, (coverRows.get(thing.id)?.length ?? 1) - 1) * COVER_STEP

  const loose = d.visibleSubs.filter((s) => !isOver(s) && !s.coversThingIds.some((id) => d.thingById.get(id)))
    .sort((a, b) => b.amount * (b.cycle === 'yearly' ? 1 : 12) - a.amount * (a.cycle === 'yearly' ? 1 : 12))

  const agenda = useMemo(() => {
    const list = d.events.filter((e) => e.date <= endDay && (e.days >= 0 || e.attention) && !e.quiet && !e.repeat)
    const groups = new Map<string, HorizonEvent[]>()
    for (const e of list.slice(0, 80)) {
      const key = e.days < 0 ? 'overdue' : dayjs(e.date).startOf('month').format(DAY)
      groups.set(key, [...(groups.get(key) ?? []), e])
    }
    return [...groups.entries()].sort(([a], [b]) => (a === 'overdue' ? -1 : b === 'overdue' ? 1 : a < b ? -1 : 1))
  }, [d.events, endDay])

  if (d.ready && things.length === 0 && loose.length === 0) {
    return <div className="panel hud mx-auto mt-10 max-w-xl"><Empty icon={Telescope} title={t('horizon.empty.title')} body={t('horizon.empty.body')} /></div>
  }

  const renewalDots = (s: Subscription) => (isBilling(s) || s.status === 'trial') && s.cycle !== 'monthly' && s.cycle !== 'weekly'
    ? chargeDays(s, ref > startDay ? ref : startDay, endDay)
    : []

  const lane = (thing: Thing) => {
    const life = d.life.get(thing.id)!
    const rows = coverRows.get(thing.id) ?? []
    const subs = d.subsFor(thing.id).filter((s) => !isOver(s))
    const height = laneHeight(thing)
    // Everything below the coverage rows moves down with them.
    const drop = height - ROW
    return (
      <div key={thing.id} className="relative border-b border-line/[0.06]" style={{ height: lanePad(height) }}>
        <button type="button" className={NAME_TAG} onClick={() => ui.openThing(thing.id)}><span className="truncate">{thing.name}</span></button>
        <div className="absolute inset-x-0 bottom-0" style={{ height }}>
          {rows.flatMap((row, r) => row.map((c) => {
            const from = c.startDate ?? thing.purchaseDate ?? startDay
            const lapsed = c.endDate < ref
            return (
              <div key={c.id} title={`${c.name} · ${t('horizon.tip.until', { date: fmtDay(c.endDate) })}`}
                className={cx('absolute flex h-[15px] items-center overflow-hidden rounded-[5px] border px-1.5', lapsed ? 'border-line/15 bg-line/10' : 'border-ok/40 bg-ok/20')}
                style={{ ...bar(from, c.endDate), top: 11 + r * COVER_STEP }}>
                <span className={cx('truncate font-mono text-[9px] font-medium uppercase tracking-wider', lapsed ? 'text-faint' : 'text-ok')}>{c.name}</span>
              </div>
            )
          }))}
          {life.supportEnd && life.supportEnd >= startDay && (
            <>
              <div className={cx('absolute h-[4px] rounded-full', thing.supportBasis === 'estimate' ? 'bg-[repeating-linear-gradient(90deg,rgb(var(--accent)/0.75)_0_6px,transparent_6px_10px)]' : 'bg-accent/70')}
                style={{ ...bar(life.start ?? startDay, life.supportEnd), top: 33 + drop }} />
              {inView(life.supportEnd) && (
                <span title={thing.supportBasis === 'estimate' ? t('horizon.tip.updatesLikelyEnd', { date: fmtDay(life.supportEnd) }) : t('horizon.tip.securityUpdatesEnd', { date: fmtDay(life.supportEnd) })}
                  className="absolute h-3 w-3 -translate-x-1/2 rounded-sm border-2 border-accent bg-bg" style={{ left: `${pos(life.supportEnd)}%`, top: 29 + drop }} />
              )}
            </>
          )}
          {life.replaceBy && life.replaceBy >= startDay && (
            <>
              <div className="absolute h-px bg-line/25" style={{ ...bar(life.start ?? startDay, life.replaceBy), top: 49 + drop }} />
              {inView(life.replaceBy) && (
                <span title={t('horizon.tip.plannedReplacement', { date: fmtDay(life.replaceBy) })}
                  className="absolute h-[11px] w-[11px] -translate-x-1/2 rotate-45 rounded-[2px] bg-warn shadow-[0_0_10px_rgb(var(--warn)/0.6)]" style={{ left: `${pos(life.replaceBy)}%`, top: 44 + drop }} />
              )}
            </>
          )}
          {subs.flatMap((s) => renewalDots(s).map((day) => (
            <span key={s.id + day} title={`${t('horizon.tip.renews', { name: s.name, date: fmtDay(day) })} · ${money(s.amount, currency)}`}
              className="absolute h-[7px] w-[7px] -translate-x-1/2 rounded-full bg-sub ring-2 ring-panel" style={{ left: `${pos(day)}%`, top: 46 + drop }} />
          )))}
        </div>
      </div>
    )
  }

  const subLane = (s: Subscription) => {
    const dots = renewalDots(s)
    const until = s.status === 'trial' && s.trialEnd ? s.trialEnd : null
    return (
      <div key={s.id} className="relative border-b border-line/[0.06]" style={{ height: lanePad(SUB_ROW) }}>
        <button type="button" className={NAME_TAG} onClick={() => ui.open({ type: 'subscription', id: s.id })}><span className="truncate">{s.name}</span></button>
        <div className="absolute inset-x-0 bottom-0" style={{ height: SUB_ROW }}>
          {isBilling(s) && <div className="absolute top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-sub/30" style={bar(ref, termEnd(s) && termEnd(s)! < endDay ? termEnd(s)! : endDay)} />}
          {until && inView(until) && (
            <span title={t('horizon.tip.trialConverts', { date: fmtDay(until) })} className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bad bg-bg" style={{ left: `${pos(until)}%` }} />
          )}
          {dots.map((day) => (
            <span key={day} title={`${t('horizon.tip.renews', { name: s.name, date: fmtDay(day) })} · ${money(s.amount, currency)}`}
              className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-sub ring-2 ring-panel" style={{ left: `${pos(day)}%` }} />
          ))}
        </div>
      </div>
    )
  }

  return (
    <div className="space-y-4 lg:space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-ink">{t('horizon.title')}</h1>
          <p className="text-sm text-dim short:hidden">{t('horizon.subtitle')}</p>
        </div>
        <Segmented value={range} onChange={setRange} options={[{ id: '1y', label: t('horizon.rangeYears', { count: 1 }) }, { id: '2y', label: t('horizon.rangeYears', { count: 2 }) }, { id: '3y', label: t('horizon.rangeYears', { count: 3 }) }, { id: '5y', label: t('horizon.rangeYears', { count: 5 }) }]} />
      </div>

      <section className="panel hud overflow-hidden [--lane-pad:20px] sm:[--lane-pad:0px]">
        <div className="flex">
          {/* Lane labels. From `sm` up; on a phone each lane names itself. */}
          <div className="hidden w-[220px] shrink-0 border-r border-line/10 bg-panel/60 sm:block">
            <div className="flex items-end border-b border-line/10 px-3 pb-2" style={{ height: HEAD }}><span className="label">{t('horizon.things')}</span></div>
            {things.map((thing) => (
              <button key={thing.id} type="button" onClick={() => ui.openThing(thing.id)} style={{ height: laneHeight(thing) }}
                className="flex w-full items-center gap-2.5 border-b border-line/[0.06] px-3 text-left transition hover:bg-line/5">
                <ThingAvatar thing={thing} size={32} className="!rounded-lg" />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium text-ink">{thing.name}</span>
                  <span className="block truncate text-[11px] text-faint">{thing.brand ?? '—'}</span>
                </span>
              </button>
            ))}
            {loose.length > 0 && <div className="flex items-end border-b border-line/10 px-3 pb-2 pt-4"><span className="label">{t('horizon.plans')}</span></div>}
            {loose.map((s) => (
              <button key={s.id} type="button" onClick={() => ui.open({ type: 'subscription', id: s.id })} style={{ height: SUB_ROW }}
                className="flex w-full items-center justify-between gap-2 border-b border-line/[0.06] px-3 text-left transition hover:bg-line/5">
                <span className="truncate text-[13px] text-ink">{s.name}</span>
                <span className="num shrink-0 text-[11px] text-faint">{money(s.amount, currency)}/{cycleShort(s.cycle)}</span>
              </button>
            ))}
          </div>

          {/* Track */}
          <div ref={setTrack} className="scrollbar-thin flex-1 overflow-x-auto" data-horizon-track
            onScroll={(e) => { if (e.currentTarget.clientWidth === scrolled.current.width) scrolled.current.left = e.currentTarget.scrollLeft }}>
            <div className="relative" style={{ width: totalMonths * px, minWidth: '100%' }}>
              {Array.from({ length: totalMonths }, (_, i) => {
                const m = start.add(i, 'month')
                const jan = m.month() === 0
                return (
                  <div key={i} className={cx('absolute inset-y-0 border-l', jan ? 'border-line/20' : 'border-line/[0.06]')} style={{ left: `${pos(m.format(DAY))}%` }}>
                    {(jan || i === 0) && <span className="num absolute left-1.5 top-2 text-[11px] font-semibold text-dim">{fmtDay(m.format(DAY), 'YYYY')}</span>}
                    {(px >= 50 || m.month() % 3 === 0) && <span className="label absolute left-1.5 top-[26px] !text-[9px]">{fmtDay(m.format(DAY), 'MMM')}</span>}
                  </div>
                )
              })}
              <div className="pointer-events-none absolute inset-y-0 left-0 bg-bg/45" style={{ width: `${pos(ref)}%` }} />
              <div className="pointer-events-none absolute inset-y-0 z-10 w-px bg-accent" style={{ left: `${pos(ref)}%` }}>
                <span className="absolute left-1/2 top-0 -translate-x-1/2 rounded-b-md bg-accent px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase tracking-wider text-accent-ink">{t('horizon.today')}</span>
              </div>

              <div className="border-b border-line/10" style={{ height: HEAD }} />
              {things.map(lane)}
              {loose.length > 0 && (
                <div className="flex items-end border-b border-line/10 pb-2" style={{ height: 41 }}>
                  <span className="label sticky left-3 sm:hidden">{t('horizon.plans')}</span>
                </div>
              )}
              {loose.map(subLane)}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-x-5 gap-y-1.5 border-t border-line/10 px-4 py-3 text-[11px] text-faint">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-5 rounded-[3px] border border-ok/40 bg-ok/20" />{t('horizon.legend.coverage')}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-1 w-5 rounded-full bg-accent/70" />{t('horizon.legend.securityUpdates')}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-1 w-5 rounded-full bg-[repeating-linear-gradient(90deg,rgb(var(--accent)/0.75)_0_4px,transparent_4px_7px)]" />{t('horizon.legend.estimated')}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rotate-45 rounded-[1px] bg-warn" />{t('horizon.legend.plannedReplacement')}</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-sub" />{t('horizon.legend.renewal')}</span>
        </div>
      </section>

      <section className="panel p-4 lg:p-5">
        <h2 className="text-[15px] font-semibold text-ink">{t('horizon.agenda.title')}</h2>
        <p className="mb-4 text-xs text-dim">{t('horizon.agenda.hint')}</p>
        <div className="gap-x-8 lg:columns-2">
          {agenda.map(([key, list]) => (
            <div key={key} className="mb-5 break-inside-avoid">
              <p className={cx('label mb-2', key === 'overdue' && '!text-bad')}>{key === 'overdue' ? t('horizon.agenda.pastDue') : fmtMonth(key)}</p>
              <div className="space-y-2">{list.map((e) => <EventRow key={e.key} event={e} compact={!e.attention} />)}</div>
            </div>
          ))}
        </div>
      </section>
    </div>
  )
}
