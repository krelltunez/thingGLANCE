import { describe, expect, it } from 'vitest'
import { SHORTCUT_SHEET, shortcutFor, typingIn, type KeyPress, type ShortcutLayer } from './shortcuts'

const open = { typing: false, layer: 'none' as ShortcutLayer }
const press = (key: string, extra: Partial<KeyPress> = {}): KeyPress => ({ key, ...extra })

describe('shortcutFor', () => {
  it('answers each of the Stream Deck\'s actions', () => {
    expect(shortcutFor(press('j'), open)).toBe('next')
    expect(shortcutFor(press('k'), open)).toBe('previous')
    expect(shortcutFor(press('x'), open)).toBe('done')
    expect(shortcutFor(press('1'), open)).toBe('glance')
    expect(shortcutFor(press('2'), open)).toBe('horizon')
    expect(shortcutFor(press('3'), open)).toBe('things')
    expect(shortcutFor(press('4'), open)).toBe('plans')
    expect(shortcutFor(press('n'), open)).toBe('add')
    expect(shortcutFor(press('/'), open)).toBe('search')
    expect(shortcutFor(press('k', { ctrlKey: true }), open)).toBe('search')
    expect(shortcutFor(press('k', { metaKey: true }), open)).toBe('search')
    expect(shortcutFor(press('?'), open)).toBe('help')
  })

  it('takes a letter in either case', () => {
    expect(shortcutFor(press('J'), open)).toBe('next')
    expect(shortcutFor(press('N'), open)).toBe('add')
    expect(shortcutFor(press('K', { ctrlKey: true }), open)).toBe('search')
  })

  it('leaves everything else alone', () => {
    for (const key of ['a', 'd', 's', '5', '0', 'Enter', ' ', 'ArrowDown', 'Escape', 'Tab']) expect(shortcutFor(press(key), open), key).toBeNull()
  })

  it('gives a field its keys, except the search toggle', () => {
    const typing = { typing: true, layer: 'none' as ShortcutLayer }
    for (const key of ['j', 'k', 'x', 'n', '1', '/', '?']) expect(shortcutFor(press(key), typing), key).toBeNull()
    expect(shortcutFor(press('k', { ctrlKey: true }), typing)).toBe('search')
  })

  it('leaves the browser\'s and the system\'s own combinations alone', () => {
    expect(shortcutFor(press('n', { ctrlKey: true }), open)).toBeNull()
    expect(shortcutFor(press('n', { metaKey: true }), open)).toBeNull()
    expect(shortcutFor(press('1', { metaKey: true }), open)).toBeNull()
    expect(shortcutFor(press('x', { altKey: true }), open)).toBeNull()
    expect(shortcutFor(press('k', { ctrlKey: true, altKey: true }), open)).toBeNull()
  })

  it('does nothing over a layer, except search where it cannot lose anything', () => {
    for (const layer of ['palette', 'sheet', 'cover'] as ShortcutLayer[]) {
      for (const key of ['j', 'x', 'n', '1', '/', '?']) expect(shortcutFor(press(key), { typing: false, layer }), `${layer} ${key}`).toBeNull()
    }
    expect(shortcutFor(press('k', { ctrlKey: true }), { typing: false, layer: 'detail' })).toBe('search')
    expect(shortcutFor(press('k', { ctrlKey: true }), { typing: true, layer: 'palette' })).toBe('search')
    // Over a form it would put the search in the form's place.
    expect(shortcutFor(press('k', { ctrlKey: true }), { typing: true, layer: 'sheet' })).toBeNull()
    expect(shortcutFor(press('k', { ctrlKey: true }), { typing: false, layer: 'cover' })).toBeNull()
  })

  it('over a thing\'s drawer, opens things on top of it but leaves the page behind alone', () => {
    const detail = { typing: false, layer: 'detail' as ShortcutLayer }
    expect(shortcutFor(press('/'), detail)).toBe('search')
    expect(shortcutFor(press('n'), detail)).toBe('add')
    expect(shortcutFor(press('?'), detail)).toBe('help')
    for (const key of ['j', 'k', 'x', '1', '4']) expect(shortcutFor(press(key), detail), key).toBeNull()
  })

  it('settles one date per press: a held X does nothing more', () => {
    expect(shortcutFor(press('x', { repeat: true }), open)).toBeNull()
    expect(shortcutFor(press('j', { repeat: true }), open)).toBe('next')
  })

  it('waits for a composition to finish', () => {
    expect(shortcutFor(press('n', { isComposing: true }), open)).toBeNull()
  })
})

describe('typingIn', () => {
  it('knows a field', () => {
    expect(typingIn({ tagName: 'INPUT' })).toBe(true)
    expect(typingIn({ tagName: 'TEXTAREA' })).toBe(true)
    expect(typingIn({ tagName: 'SELECT' })).toBe(true)
    expect(typingIn({ tagName: 'DIV', isContentEditable: true })).toBe(true)
    expect(typingIn({ tagName: 'BUTTON' })).toBe(false)
    expect(typingIn({ tagName: 'BODY' })).toBe(false)
    expect(typingIn(null)).toBe(false)
  })
})

describe('the list the app shows', () => {
  it('names every key that does something, and only those', () => {
    const shown = SHORTCUT_SHEET.flatMap((g) => g.rows.flatMap((r) => r.keys))
    for (const key of shown) {
      if (key === 'Enter' || key === 'Esc') continue
      const p = key === 'mod-k' ? press('k', { ctrlKey: true }) : press(key)
      expect(shortcutFor(p, open), key).not.toBeNull()
    }
    for (const key of ['j', 'k', 'x', 'n', '1', '2', '3', '4', '/', '?']) expect(shown.map((k) => k.toLowerCase()), key).toContain(key)
  })
  it('lists each row once', () => {
    const ids = SHORTCUT_SHEET.flatMap((g) => g.rows.map((r) => r.id))
    expect(new Set(ids).size).toBe(ids.length)
  })
})
