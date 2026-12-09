# Keyboard shortcuts

thingGLANCE's keys are the Stream Deck's actions ([stream-deck.md](stream-deck.md), "The keys") on a keyboard. Both answer the same question: what does someone do here often enough to want one press for it? So there is one list, and the keyboard does not keep a set of its own. A new key starts as a new deck action, or not at all.

| Stream Deck action | Key | What it does |
| --- | --- | --- |
| Queue (tap, turn) | `J` / `K` | Select the next or previous date on the page |
| Queue (hold, push) | `X` | Mark the selected date done, if it is in the queue. The toast offers an undo |
| Coming up (push) | `Enter` | Open the selected date |
| Waiting | `1` | The Glance, where the queue is |
| Charges | `4` | The plans |
| Thing | `/` or `Ctrl K` (`⌘K` on Apple's platforms) | Find a thing or a plan by name |
| Add a thing | `N` | The add-a-thing form |

Besides those, the family's own: `?` lists the keys, `Escape` closes the top layer, and `2` and `3` open the Horizon and the Things page (the app had `1` to `4` before this list existed). The list is in the app: `?`, the search's "Keyboard shortcuts", or Settings, About.

## How it works

- **`src/core/shortcuts.ts` decides** which action a key press is, from the key, its modifiers and what is on screen. Pure, and tested in `shortcuts.test.ts`, which also holds the list the app shows to the keys that work.
- **`src/components/useShortcuts.ts` acts on it**: one `keydown` listener for the whole app, at every width.
- **The selected date is the focus.** `J` and `K` move the focus from one date row to the next (`EventRow` marks them with `data-date-row`), so `Enter` opens a date by being a button and a screen reader follows along. There is no second cursor to keep in step. With nothing selected, `J` starts at the top and `K` at the bottom.
- **A page with no dates says so.** `J` or `K` where there is nothing to step through (the Glance with nothing waiting on a decision, the Things and Plans pages) shows a toast, once while it is on screen, that offers the Horizon, where every date ahead is. The deck's Queue key shows "All clear" in the same case.
- **After `X`** the row leaves the queue and the next one takes the focus, so `X` can be pressed down the list. A held `X` does nothing more: one date per press, as on the deck.

## The rules

- **Always listening.** No hardware-keyboard detection: where no keyboard is attached no key events arrive, so there is nothing to detect. That is also why the keys work at a phone's width (a Clicks Communicator, a tablet's keyboard cover).
- **A field keeps its keys.** Nothing happens while the cursor is in an input, a text area, a select or editable text, except `Ctrl/⌘ K`, which also closes the search it opened.
- **Nothing acts on what is underneath.** Over a form, Settings or this list, no key does anything. Over a thing's drawer, only `/`, `N` and `?`, which open something on top of it; the dates and the pages are behind it.
- **Modifiers are the browser's and the system's.** A key held with `Ctrl`, `⌘` or `Alt` is left alone, but for `Ctrl/⌘ K`.
- **Not `D`.** dayGLANCE and lastGLANCE use `D` for dark mode, so "done" is `X` and a hand used to the siblings does not settle a date by accident.
