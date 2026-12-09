// The keyboard shortcuts (core/shortcuts.ts), acted on. One listener for the
// whole app, at every width: a phone with a keyboard (the Clicks
// Communicator, a tablet's cover) gets the same keys as a desktop.
//
// The selected date is the focus. J and K move it from one date row to the
// next (EventRow marks them), so Enter opens it by being a button, a screen
// reader follows along, and there is no second cursor to keep in step.

import { useEffect, useRef } from 'react'
import { shortcutFor, typingIn, type ShortcutAction, type ShortcutLayer } from '@/core/shortcuts'
import { tr } from '@/core/text'
import { useData, type DataValue } from '@/state/data'
import { toast } from '@/state/toast'
import { useUI, type UI } from '@/state/ui'
import { useEventActions } from './useEventActions'

const ROW = '[data-date-row]'
const OPEN = '[data-row-open]'

const dateRows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(ROW)]
const focusedRow = (): HTMLElement | null => (document.activeElement as HTMLElement | null)?.closest<HTMLElement>(ROW) ?? null

function focusRow(row: HTMLElement | undefined): void {
  if (!row) return
  row.querySelector<HTMLElement>(OPEN)?.focus({ preventScroll: true })
  row.scrollIntoView({ block: 'nearest' })
}

// With no date selected, J starts at the top and K at the bottom. False when
// the page has no dates to step through.
function step(by: 1 | -1): boolean {
  const rows = dateRows()
  if (!rows.length) return false
  const at = rows.indexOf(focusedRow() as HTMLElement)
  const to = at < 0 ? (by > 0 ? 0 : rows.length - 1) : Math.min(rows.length - 1, Math.max(0, at + by))
  focusRow(rows[to])
  return true
}

// J or K on a page with no dates says so, rather than doing nothing: the
// Glance with nothing waiting on a decision, the Things and Plans pages. The
// Horizon has every date ahead, so the toast offers it when there are any.
// Once while it is on screen, however often the key is pressed or held.
const NOTHING_MS = 4200
let quietUntil = 0
function nothingToSelect(ui: UI, d: DataValue): void {
  const now = Date.now()
  if (now < quietUntil) return
  const horizon = d.events.length > 0
  quietUntil = now + NOTHING_MS + (horizon ? 2500 : 0)
  toast({
    title: tr('toast.nothingToSelect'),
    body: ui.view === 'glance' ? tr('toast.nothingToSelectGlance') : tr('toast.nothingToSelectHere'),
    ...(horizon ? { action: { label: tr('toast.openHorizon'), run: () => ui.setView('horizon') } } : {}),
  }, NOTHING_MS)
}

// A date marked done leaves the queue, and its row with it, which drops the
// focus. The next one takes its place, so X can be pressed down the list.
// Where the row stays (the Horizon keeps it, settled), so does the focus, and
// a focus the user has put somewhere else in the meantime is left there.
function keepPlace(row: HTMLElement, index: number): void {
  let frames = 60
  const look = () => {
    if (!row.isConnected) {
      const active = document.activeElement
      if (!active || active === document.body) {
        const rows = dateRows()
        focusRow(rows[Math.min(index, rows.length - 1)])
      }
      return
    }
    if (--frames > 0) requestAnimationFrame(look)
  }
  requestAnimationFrame(look)
}

// `covered`: the first-run welcome is over everything.
export function useShortcuts(covered: boolean): void {
  const ui = useUI()
  const d = useData()
  const actions = useEventActions()
  const latest = useRef({ ui, d, actions, covered })
  useEffect(() => { latest.current = { ui, d, actions, covered } })

  useEffect(() => {
    const layerNow = (): ShortcutLayer => {
      const { ui, covered } = latest.current
      if (covered) return 'cover'
      if (ui.modal?.type === 'palette') return 'palette'
      if (ui.modal) return 'sheet'
      if (ui.thingId) return 'detail'
      return 'none'
    }
    const run = (action: ShortcutAction) => {
      const { ui, d, actions } = latest.current
      switch (action) {
        case 'next': if (!step(1)) nothingToSelect(ui, d); break
        case 'previous': if (!step(-1)) nothingToSelect(ui, d); break
        case 'done': {
          // Only a date in the queue: what the deck's Queue key settles.
          const row = focusedRow()
          const event = row && d.queue.find((e) => e.key === row.dataset.dateRow)
          if (!row || !event) return
          const index = dateRows().indexOf(row)
          void actions.dismiss(event).then(() => keepPlace(row, index))
          break
        }
        case 'glance': case 'horizon': case 'things': case 'plans': ui.setView(action); break
        case 'add': ui.open({ type: 'thing' }); break
        case 'search': ui.open(ui.modal?.type === 'palette' ? null : { type: 'palette' }); break
        case 'help': ui.open({ type: 'shortcuts' }); break
      }
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const action = shortcutFor(e, { typing: typingIn(e.target as HTMLElement | null), layer: layerNow() })
      if (!action) return
      e.preventDefault()
      run(action)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
