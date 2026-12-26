# Short and folding screens

The hard screens are short, not narrow. A Clicks Communicator is as wide as any phone and about half as tall, and a flip phone's cover is shorter still. The Communicator is the design target: what fits there fits every foldable.

| Screen | CSS pixels, about |
| --- | --- |
| Clicks Communicator | 360 to 393 x 427 to 465 |
| Galaxy Z Flip 7, cover | 393 x 365 |
| iPhone Duo, outer and inner | 466 x 678, 626 x 890, and as short as 368 in some poses |
| Galaxy Z Fold 7, inner | 1092 x 984 |
| Any phone on its side | 844 x 390 |

These are estimates until a device is measured.

## The `short:` variant

`short:` is a height of 500px or less, whatever the width (`tailwind.config.ts`). It is the only height breakpoint. A tall phone can cross it too while its on-screen keyboard is up on Android, so a `short:` rule may only tighten or move things, never take away something the user needs.

It sorts before the width variants. Where both set the same property, write `sm:short:` to win over `sm:`.

What it changes:

- **The header** is lower and scrolls away with the page. A strip as high as the status bar stays, so the page does not show through it.
- **The tab bar** is lower. It stays, with its labels.
- **Sheets** have a lower title bar and footer. The line under the title scrolls with the form.
- **Search** starts under the status bar and takes the height there is.
- **The welcome** puts its buttons before its three points.
- **The pages' subtitles** are left out, which lets the range or the sort sit beside the title.

At every size, a panel that reaches the bottom of the screen ends with `safe-end`, so its last row can be scrolled clear of the system bar.

## A fold

A fold is a resize in the middle of a session. Android's activity declares every configuration change a fold makes (`smallestScreenSize`, `screenSize`, `screenLayout`, `density`, `orientation`), so it is not recreated, the page is not reloaded and React state lives through it. Leaving one out loses a half-filled form.

What can still go wrong is a size that was read once:

- `useMediaQuery()` (`src/state/useMediaQuery.ts`) for anything decided from the screen's size in code. The Horizon's opening range follows the screen until the user picks one.
- `useKeepFocusInView()` (`src/components/kit.ts`) keeps the field being typed in on screen when its sheet changes size. Every `Sheet` has it.
- The Horizon keeps the month at its left edge when its scale changes.

The app does not know where the hinge is.

## Checking

`npm run test:viewports` (`e2e/viewports.mjs`) opens the app at these sizes in Chrome, with the system bars, and measures it; it also folds it with a form, Settings and search open. It cannot show a real keyboard, a real WebView's insets or Android recreating the activity: those need the emulator's foldable presets or the device.
