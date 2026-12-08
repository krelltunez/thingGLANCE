// Keyboard shortcuts. Not a set of their own: each is one of the Stream Deck's
// actions (docs/stream-deck.md, "The keys") on a keyboard, since both answer
// the same question: what does someone do here often enough to want a key
// for it? docs/keyboard.md has the table. A new key starts as a new deck
// action, or not at all.
//
//   Queue        J / K step through the dates, X marks the one selected done
//   Coming up    J / K on the Horizon, Enter opens the one selected
//   Waiting      1, the Glance, where the queue is
//   Charges      4, the plans
//   Thing        / or Ctrl/Cmd+K, find one by name
//   Add a thing  N
//
// Plus the family's own: ? lists these, Escape closes the top layer
// (components/kit.ts), and 2 and 3 for the other two pages, which the app
// already had.
//
// Always listening. Where no keyboard is attached no key events arrive, so
// there is nothing to detect. The one guard is a field with the cursor in it.

export type ShortcutAction =
  | 'next' | 'previous' | 'done'
  | 'glance' | 'horizon' | 'things' | 'plans'
  | 'add' | 'search' | 'help'

// What is on screen, as far as a key cares. `detail` is a thing's drawer,
// `palette` the search, `sheet` any other modal (a form, Settings, this list)
// and `cover` the first-run welcome.
export type ShortcutLayer = 'none' | 'detail' | 'palette' | 'sheet' | 'cover'

// The parts of a KeyboardEvent that matter, so this stays free of the DOM.
export interface KeyPress {
  key: string
  metaKey?: boolean
  ctrlKey?: boolean
  altKey?: boolean
  repeat?: boolean
  isComposing?: boolean
}

export interface KeyTarget {
  tagName?: string
  isContentEditable?: boolean
}

// A field with the cursor in it gets its keys.
export function typingIn(target: KeyTarget | null | undefined): boolean {
  if (!target) return false
  return !!target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName ?? '')
}

const PAGES: Record<string, ShortcutAction> = { 1: 'glance', 2: 'horizon', 3: 'things', 4: 'plans' }

const LETTERS: Record<string, ShortcutAction> = { j: 'next', k: 'previous', x: 'done', n: 'add' }

export function shortcutFor(press: KeyPress, scene: { typing: boolean; layer: ShortcutLayer }): ShortcutAction | null {
  if (press.isComposing) return null
  const mod = !!(press.metaKey || press.ctrlKey)
  // Search answers from a field too (the palette's own field is one, and the
  // same keys close it), but never over a form: it would take its place.
  if (mod && !press.altKey && press.key.toLowerCase() === 'k') {
    return scene.layer === 'none' || scene.layer === 'detail' || scene.layer === 'palette' ? 'search' : null
  }
  if (scene.typing || mod || press.altKey) return null
  if (scene.layer !== 'none' && scene.layer !== 'detail') return null
  const action = press.key === '/' ? 'search'
    : press.key === '?' ? 'help'
    : PAGES[press.key] ?? LETTERS[press.key.length === 1 ? press.key.toLowerCase() : ''] ?? null
  // A held X would settle one date after another.
  if (action === 'done' && press.repeat) return null
  // Over a thing's drawer only what opens something on top of it: the dates
  // and the pages are behind it.
  if (scene.layer === 'detail' && action && !OVER_DETAIL.has(action)) return null
  return action
}

const OVER_DETAIL = new Set<ShortcutAction>(['search', 'add', 'help'])

// The list the app shows (components/Overlays.tsx), in the deck's order.
// `mod-k` is written the platform's way (native/shortcutHint.ts). Enter is
// not an action above: J and K move the focus onto the date, and Enter is
// what a focused button already does with it.
export type ShortcutRow = 'next' | 'previous' | 'open' | 'done' | 'glance' | 'horizon' | 'things' | 'plans' | 'add' | 'search' | 'help' | 'close'
export type ShortcutGroup = 'dates' | 'pages' | 'actions'

export const SHORTCUT_SHEET: { group: ShortcutGroup; rows: { id: ShortcutRow; keys: string[] }[] }[] = [
  {
    group: 'dates',
    rows: [
      { id: 'next', keys: ['J'] },
      { id: 'previous', keys: ['K'] },
      { id: 'open', keys: ['Enter'] },
      { id: 'done', keys: ['X'] },
    ],
  },
  {
    group: 'pages',
    rows: [
      { id: 'glance', keys: ['1'] },
      { id: 'horizon', keys: ['2'] },
      { id: 'things', keys: ['3'] },
      { id: 'plans', keys: ['4'] },
    ],
  },
  {
    group: 'actions',
    rows: [
      { id: 'add', keys: ['N'] },
      { id: 'search', keys: ['/', 'mod-k'] },
      { id: 'help', keys: ['?'] },
      { id: 'close', keys: ['Esc'] },
    ],
  },
]
