import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Cloud, CloudAlert, CloudOff, LayoutDashboard, Lock, Package, Plus, RefreshCw, Repeat, Search,
  Settings as SettingsIcon, Sparkles, Telescope, Users, type LucideIcon,
} from 'lucide-react'
import { parseLink } from '@/core/links'
import { useData } from '@/state/data'
import { useLinks } from '@/state/useLinks'
import { DataProvider } from '@/state/DataProvider'
import { UIContext, type Modal, type UI, type View } from '@/state/ui'
import { useSync } from '@/state/sync'
import { getWhoAsked, householdSnapshot, setFocusMemberId, setWhoAsked, subscribeHousehold, markOwnershipRepaired, needsOwnershipRepair, takeLegacyMeId, takeLegacyMineFilter } from '@/multiuser/settings'
import { startSync } from '@/sync/manager'
import { dispatchExternalWrite } from '@/intents/inbound'
import { openLink } from '@/native/links'
import { setBackHandler } from '@/native/backStack'
import { searchShortcutHint } from '@/native/shortcutHint'
import { describeDevice, setBadge } from '@/native/platform'
import { attachThisDevice, removeSamples, recordOwnership, repairEntryOwnership } from '@/db/queries'
import { GlanceView } from '@/views/GlanceView'
import { HorizonView } from '@/views/HorizonView'
import { ThingsView } from '@/views/ThingsView'
import { PlansView } from '@/views/PlansView'
import { ThingDetail } from '@/components/ThingDetail'
import { ThingForm } from '@/components/ThingForm'
import { CoverageForm, SubscriptionForm } from '@/components/PlanForms'
import { Settings } from '@/components/Settings'
import { CommandPalette, PassphraseModal, ShortcutsSheet, Welcome } from '@/components/Overlays'
import { useShortcuts } from '@/components/useShortcuts'
import { markWelcomed, needsWelcome } from '@/state/welcome'
import { Toasts, Wordmark } from '@/components/ui'
import { UpdateNotice } from '@/components/UpdateNotice'
import { cx } from '@/components/kit'

// The names are in the catalog under app.nav, keyed by the view's id.
const VIEWS: { id: View; icon: LucideIcon }[] = [
  { id: 'glance', icon: LayoutDashboard },
  { id: 'horizon', icon: Telescope },
  { id: 'things', icon: Package },
  { id: 'plans', icon: Repeat },
]

const isView = (v: string | null): v is View => !!v && VIEWS.some((x) => x.id === v)

function SyncButton({ onOpen }: { onOpen: (m: Modal) => void }) {
  const { t } = useTranslation()
  const sync = useSync()
  const map: Record<typeof sync.phase, { icon: LucideIcon; cls: string; spin?: boolean }> = {
    off: { icon: CloudOff, cls: 'text-faint' },
    locked: { icon: Lock, cls: 'text-warn !border-warn/40' },
    idle: { icon: Cloud, cls: 'text-ok' },
    syncing: { icon: RefreshCw, cls: 'text-accent', spin: true },
    synced: { icon: Cloud, cls: 'text-ok' },
    error: { icon: CloudAlert, cls: 'text-bad !border-bad/40' },
  }
  const s = map[sync.phase]
  const title = t(`app.sync.${sync.phase}`)
  return (
    <button type="button" className={cx('icon-btn', s.cls)} title={title} aria-label={title}
      onClick={() => onOpen(sync.phase === 'locked' ? { type: 'passphrase' } : { type: 'settings', section: 'vault' })}>
      <s.icon size={16} className={cx(s.spin && 'animate-spin')} />
    </button>
  )
}

// Whose things the four views show: everyone's, or one member's (their own,
// the ones they deal with, and the household's). A native select under a
// styled face, so it is a proper picker on a phone and costs one icon's width.
function MemberFilter() {
  const { t } = useTranslation()
  const d = useData()
  if (!d.multiUser) return null
  const focus = d.members.find((m) => m.id === d.focusId)
  // The device's own member first: it is the choice made most often.
  const ordered = [...d.members].sort((a, b) => Number(b.id === d.meId) - Number(a.id === d.meId))
  return (
    <label title={t('app.filter.label')}
      className={cx('relative flex h-9 shrink-0 items-center gap-2 rounded-lg border px-2.5 text-[13px] font-medium transition focus-within:ring-2 focus-within:ring-accent/30',
        focus ? 'border-accent/40 bg-accent/15 text-accent' : 'border-line/10 bg-raised/60 text-dim hover:border-line/25 hover:text-ink')}>
      <Users size={15} className="shrink-0" />
      <span className={cx('max-w-[9rem] truncate', !focus && 'hidden md:inline')}>{focus ? (focus.id === d.meId ? t('app.filter.mine') : focus.name) : t('common.everyone')}</span>
      <select aria-label={t('app.filter.label')} className="absolute inset-0 cursor-pointer opacity-0" value={d.focusId ?? ''} onChange={(e) => setFocusMemberId(e.target.value || null)}>
        <option value="">{t('common.everyone')}</option>
        {ordered.map((m) => <option key={m.id} value={m.id}>{m.id === d.meId ? t('app.filter.me', { name: m.name }) : m.name}</option>)}
      </select>
    </label>
  )
}

// A roster that arrives on a device nobody has claimed (the household was set
// up in another GLANCE app, or on another device) is offered once: which of
// these people is holding this device? Saying so is what lets things be handed
// to them and private items be theirs.
function WhoBanner() {
  const { t } = useTranslation()
  const d = useData()
  useSyncExternalStore(subscribeHousehold, householdSnapshot)
  if (!d.ready || d.meId || d.members.length === 0 || getWhoAsked()) return null
  const few = d.members.length <= 6
  return (
    <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-xl border border-accent/20 bg-accent/[0.06] px-3.5 py-2.5 text-xs text-dim lg:mb-5">
      <Users size={14} className="shrink-0 text-accent" />
      <span className="min-w-0 flex-1 basis-56 text-[13px] text-ink">
        {t('app.who.found', { count: d.members.length })} <span className="text-dim">{t('app.who.which')}</span>
      </span>
      <span className="flex flex-wrap items-center gap-1.5">
        {few
          ? d.members.map((m) => (
              <button key={m.id} type="button" className="h-7 rounded-full border border-accent/40 bg-accent/15 px-3 text-xs font-medium text-accent transition hover:brightness-125"
                onClick={() => void attachThisDevice(m.id, describeDevice())}>{m.name}</button>
            ))
          : <span>{t('app.who.chooseInSettings')}</span>}
        <button type="button" className="h-7 rounded-full px-2.5 text-xs font-medium text-dim transition hover:text-ink" onClick={setWhoAsked}>{t('app.who.notNow')}</button>
      </span>
    </div>
  )
}

function AddMenu({ onOpen, variant }: { onOpen: (m: Modal) => void; variant: 'header' | 'fab' }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = (e: PointerEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false) }
    window.addEventListener('pointerdown', close)
    return () => window.removeEventListener('pointerdown', close)
  }, [open])
  const pick = (m: Modal) => { setOpen(false); onOpen(m) }
  return (
    <div ref={ref} className="relative">
      {variant === 'header'
        ? <button type="button" className="btn-primary" onClick={() => setOpen((v) => !v)}><Plus size={16} /> {t('common.add')}</button>
        : <button type="button" aria-label={t('common.add')} onClick={() => setOpen((v) => !v)}
            className={cx('flex h-12 w-12 short:h-10 short:w-10 items-center justify-center rounded-2xl bg-accent text-accent-ink shadow-[0_8px_24px_-6px_rgb(var(--accent)/0.7)] transition active:scale-95', open && 'rotate-45')}>
            <Plus size={22} />
          </button>}
      {open && (
        // Placed by this wrapper, animated by the panel inside it. The pop
        // animation drives `transform`, so on one element it would override
        // the centring translate until it finished and the menu would jump.
        <div className={cx('absolute z-50 w-48', variant === 'header' ? 'right-0 top-11' : 'bottom-14 short:bottom-12 left-1/2 -translate-x-1/2')}>
          <div className={cx('panel animate-pop !bg-raised p-1.5 shadow-2xl', variant === 'fab' && 'origin-bottom')}>
            <button type="button" className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-accent/15" onClick={() => pick({ type: 'thing' })}><Package size={15} className="text-accent" /> {t('app.add.thing')}</button>
            <button type="button" className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-ink hover:bg-accent/15" onClick={() => pick({ type: 'subscription' })}><Repeat size={15} className="text-sub" /> {t('app.add.plan')}</button>
          </div>
        </div>
      )}
    </div>
  )
}

// `covered`: the first-run welcome is over it.
function Shell({ ui, covered }: { ui: UI; covered: boolean }) {
  const { t } = useTranslation()
  const d = useData()
  const { view, setView, modal, open } = ui

  useEffect(() => { setBadge(d.queue.length) }, [d.queue.length])
  // Every link, however it arrived, is acted on in one place.
  useLinks(ui, d)
  // The keyboard: the Stream Deck's actions on keys (core/shortcuts.ts).
  useShortcuts(covered)

  // The old Mine / Everyone switch becomes the member filter: a device that
  // was on "Mine" stays on its own member.
  const { ready, meId } = d
  useEffect(() => {
    if (ready && takeLegacyMineFilter() && meId) setFocusMemberId(meId)
  }, [ready, meId])
  const samples = d.things.filter((x) => x.sample).length + d.subscriptions.filter((x) => x.sample).length

  const ViewBody = { glance: GlanceView, horizon: HorizonView, things: ThingsView, plans: PlansView }[view]

  return (
    <div className="app-bg flex min-h-full flex-col">
      {/* On a short screen the header scrolls away with the page, and this
          keeps the page from showing through the status bar. */}
      <div aria-hidden="true" className="fixed inset-x-0 top-0 z-30 hidden h-[env(safe-area-inset-top)] bg-bg/85 backdrop-blur-md short:block" />
      <header className="app-header safe-top safe-x sticky top-0 z-30 short:safe-top-tight short:static border-b border-line/10 bg-bg/75 backdrop-blur-md">
        <div className="mx-auto flex h-14 short:h-11 max-w-[1560px] items-center gap-3 px-4 lg:h-16 lg:gap-5 lg:px-8">
          <button type="button" className="shrink-0 text-left leading-none" onClick={() => setView('glance')}>
            <Wordmark className="text-[22px] lg:text-2xl" />
            <span className="label mt-1 hidden !text-[9px] !normal-case !tracking-wide lg:block">{t('app.header.tagline')}</span>
          </button>

          <nav className="ml-2 hidden items-center gap-1 lg:flex" role="tablist">
            {VIEWS.map((v) => (
              <button key={v.id} type="button" role="tab" aria-selected={view === v.id} onClick={() => setView(v.id)}
                className={cx('relative flex h-9 items-center gap-2 rounded-lg px-3 text-[13px] font-medium transition',
                  view === v.id ? 'bg-accent/12 text-accent' : 'text-dim hover:bg-line/5 hover:text-ink')}>
                <v.icon size={15} /> {t(`app.nav.${v.id}`)}
                {v.id === 'glance' && d.queue.length > 0 && <span className="num flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-ink">{d.queue.length}</span>}
                {view === v.id && <span className="absolute inset-x-3 -bottom-[14px] h-0.5 rounded-full bg-accent glow-accent" />}
              </button>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2">
            <button type="button" onClick={() => open({ type: 'palette' })}
              // Between lg and xl the tabs are in the header too, and with a household's
              // filter beside it the wide field pushed Add off the edge (an iPad Pro
              // held upright is 1032 wide). There it is the icon again.
              className="hidden h-9 items-center gap-2 rounded-lg border border-line/10 bg-raised/50 pl-3 pr-2 text-[13px] text-faint transition hover:border-line/25 hover:text-ink md:flex lg:hidden xl:flex">
              <Search size={14} /> {t('app.header.search')} <kbd className="label ml-6 whitespace-nowrap rounded border border-line/15 px-1.5 py-0.5">{searchShortcutHint(navigator.userAgent)}</kbd>
            </button>
            <button type="button" className="icon-btn md:hidden lg:flex xl:hidden" aria-label={t('app.header.search')} onClick={() => open({ type: 'palette' })}><Search size={16} /></button>
            <MemberFilter />
            <SyncButton onOpen={open} />
            <button type="button" className="icon-btn" aria-label={t('app.header.settings')} title={t('app.header.settings')} onClick={() => open({ type: 'settings' })}><SettingsIcon size={16} /></button>
            <div className="hidden lg:block"><AddMenu onOpen={open} variant="header" /></div>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1560px] flex-1 safe-x [--gutter:1rem] pb-32 pt-5 short:pb-28 short:pt-3 lg:[--gutter:2rem] lg:pb-14 lg:pt-7">
        <WhoBanner />
        {samples > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-accent/20 bg-accent/[0.06] px-3.5 py-2 text-xs text-dim lg:mb-5">
            <Sparkles size={13} className="shrink-0 text-accent" />
            <span className="min-w-0 flex-1">{t('app.samples.notice')}</span>
            <button type="button" className="font-medium text-accent hover:underline" onClick={() => void removeSamples()}>{t('app.samples.remove')}</button>
          </div>
        )}
        <div key={view} className="animate-fade-in"><ViewBody /></div>
      </main>

      <nav className="safe-bottom safe-x fixed inset-x-0 bottom-0 z-30 border-t border-line/10 bg-bg/85 backdrop-blur-md lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5 items-center px-2 pt-1.5 short:pt-1">
          {VIEWS.slice(0, 2).map((v) => <TabButton key={v.id} v={v} active={view === v.id} onClick={() => setView(v.id)} badge={v.id === 'glance' ? d.queue.length : 0} />)}
          <div className="flex justify-center"><AddMenu onOpen={open} variant="fab" /></div>
          {VIEWS.slice(2).map((v) => <TabButton key={v.id} v={v} active={view === v.id} onClick={() => setView(v.id)} badge={0} />)}
        </div>
      </nav>

      {ui.thingId && <ThingDetail key={`detail-${ui.thingId}`} thingId={ui.thingId} />}
      {modal?.type === 'thing' && <ThingForm key={`thing-${modal.id ?? 'new'}`} id={modal.id} initialCategory={modal.category} initialName={modal.name} />}
      {modal?.type === 'subscription' && <SubscriptionForm key={`plan-${modal.id ?? 'new'}`} id={modal.id} thingId={modal.thingId} initialName={modal.name} />}
      {modal?.type === 'coverage' && <CoverageForm key={`cover-${modal.id ?? 'new'}`} thingId={modal.thingId} id={modal.id} />}
      {modal?.type === 'settings' && <Settings key={`settings-${modal.section ?? 'general'}`} section={modal.section} />}
      {modal?.type === 'passphrase' && <PassphraseModal />}
      {modal?.type === 'palette' && <CommandPalette initialQuery={modal.query} />}
      {modal?.type === 'shortcuts' && <ShortcutsSheet />}
      <Toasts />
      <UpdateNotice />
    </div>
  )
}

function TabButton({ v, active, onClick, badge }: { v: (typeof VIEWS)[number]; active: boolean; onClick: () => void; badge: number }) {
  const { t } = useTranslation()
  return (
    <button type="button" onClick={onClick} className={cx('relative flex flex-col items-center gap-1 py-1.5 short:gap-0.5 short:py-0 text-[10px] short:leading-3 font-medium transition', active ? 'text-accent' : 'text-faint')}>
      <v.icon size={20} strokeWidth={active ? 2.2 : 1.8} />
      {t(`app.nav.${v.id}`)}
      {badge > 0 && <span className="num absolute right-[22%] top-0 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[9px] font-bold text-accent-ink">{badge}</span>}
    </button>
  )
}

export default function App() {
  const [view, setViewState] = useState<View>(() => {
    // A link that names a view decides the first paint, so the app does not
    // open on one page and jump to another. The link hook does everything else.
    const linked = parseLink(window.location.href)
    const stored = localStorage.getItem('tg_view')
    return linked?.kind === 'view' ? linked.view : isView(stored) ? stored : 'glance'
  })
  const [thingId, setThingId] = useState<string | null>(null)
  const [modal, setModal] = useState<Modal>(null)
  const [welcome, setWelcome] = useState(needsWelcome)
  const sync = useSync()

  const setView = useCallback((v: View) => {
    setViewState(v)
    localStorage.setItem('tg_view', v)
    window.scrollTo({ top: 0 })
  }, [])

  const leaveWelcome = useCallback(() => {
    if (needsWelcome()) markWelcomed()
    setWelcome(false)
  }, [])

  const ui = useMemo<UI>(() => ({
    view, setView,
    thingId, openThing: setThingId,
    modal, open: setModal, close: () => setModal(null),
    leaveWelcome,
  }), [view, setView, thingId, modal, leaveWelcome])

  // The hardware back button (a shell asks through native/backStack.ts): close
  // what is on top, one thing per press, then fall back to the first screen.
  useEffect(() => {
    setBackHandler(() => {
      if (modal) { setModal(null); return true }
      if (thingId) { setThingId(null); return true }
      if (view !== 'glance') { setView('glance'); return true }
      return false
    })
    return () => setBackHandler(null)
  }, [modal, thingId, view, setView])

  // Engines start once; the page reloads after any vault config change.
  useEffect(() => { void startSync() }, [])

  // No shell exists yet to call the link router or the outside-write handler,
  // so the dev server exposes both for trying by hand and for the e2e run:
  // __thingglance.openLink('thingglance://queue'), __thingglance.intent({...}).
  // `owned` stands in for the Android shell reporting a purchase.
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as Record<string, unknown>).__thingglance = { openLink, intent: dispatchExternalWrite, owned: recordOwnership }
  }, [])

  // v0.1 remembered "this is me" in localStorage. It is a synced row now, so
  // the rest of the household can tell who uses the app: hand it over once.
  useEffect(() => {
    const legacy = takeLegacyMeId()
    if (legacy) void attachThisDevice(legacy, describeDevice())
  }, [])

  // Giving a thing its owner on the day it was entered used to be written
  // down as a hand-over from the household. Those spans are taken out, once.
  useEffect(() => {
    if (needsOwnershipRepair()) void repairEntryOwnership().then(markOwnershipRepaired, () => { /* tried again at the next start */ })
  }, [])

  // A vault with no key on this device: ask for the passphrase once per load.
  const asked = useRef(false)
  useEffect(() => {
    if (sync.phase === 'locked' && !asked.current && !welcome) { asked.current = true; setModal({ type: 'passphrase' }) }
  }, [sync.phase, welcome])

  return (
    <DataProvider>
      <UIContext.Provider value={ui}>
        <Shell ui={ui} covered={welcome} />
        {welcome && <Welcome onDone={() => setWelcome(false)} />}
      </UIContext.Provider>
    </DataProvider>
  )
}
