# The glance snapshot

`buildSnapshot()` in `src/core/snapshot.ts` answers one question: what should a surface outside the app show? Home-screen widgets, the menu bar popup, GLANCElauncher cards and MCP tools all read this object and nothing else, so every surface agrees with the app.

It is plain JSON. A native shell stores it for a widget, a headless refresh hands it to the launcher, and an MCP tool returns it as it is.

**Version 1 is frozen as of 2026-11-13.** Added since, without a new version: `counts.covered`, `charges.months` and a thing's `lifeStart`, `coverageEnd`, `supportEnd` and `lifeEndReason` (2026-11-15, for GLANCElauncher's page). `src/core/snapshot.test.ts` pins the field lists below, so a change to the shape fails a test until someone has decided what kind of change it is.

## Changing it

Readers are separate programs, and a stored snapshot may have been written by an older or newer build than the one reading it.

- **Adding a field keeps the version.** Readers must ignore fields they do not know.
- **Removing or renaming a field, or changing its type or what it means, is breaking.** Bump `SNAPSHOT_VERSION`, update this page, and expect every reader to need a change.
- A reader that meets a `version` higher than it knows should show nothing rather than guess.

## Privacy

`buildSnapshot()` applies `visibleTo()` itself. Another member's private things and plans are not in the snapshot, in any field, whatever is passed in. A snapshot is built for one device; do not share one between members.

## Fields

| Field | Type | Meaning |
| --- | --- | --- |
| `version` | `1` | The contract version. |
| `generatedAt` | ISO timestamp | When it was built. A reader can show "as of" from this, and the launcher uses it as a heartbeat. |
| `day` | `YYYY-MM-DD` | The local day it was built for. `days` values count from here. |
| `currency` | ISO 4217 code | The currency of every amount. Nothing is converted. |
| `locale` | BCP 47 tag | The language and region the text in this snapshot is written for (`title`, `detail`, a reminder's `title` and `body`). Format your own dates and amounts for the same tag. |
| `scope.viewerId` | member id or null | The member this device belongs to. Null when nobody has claimed it. |
| `scope.memberId` | member id or null | The member the dated lists were narrowed to. Null for everyone. |
| `counts` | object | `things` in service, `subscriptions` not cancelled, `attention` (the queue's length), `urgent` (queue items due within two weeks or past), `covered` (things in service under a coverage today). |
| `burn` | object | `monthly` and `yearly` plan cost, and `replacementMonthly`, the upgrade fund's monthly target. A trial is in neither until the day it converts, and in both from that day on, the day `charges` starts counting it. |
| `attention` | events | What needs a decision, most pressing first. Capped by the `limit` option (8 by default). |
| `upcoming` | events | What is coming, soonest first, without routine short-cycle renewals. Same cap. |
| `charges` | object | What plans will charge over the next 30 days. See below. |
| `things` | things | Every thing in service. |
| `reminders` | reminders | The notifications this device should have pending, soonest first. |

### An event

| Field | Type | Meaning |
| --- | --- | --- |
| `key` | string | Stable id: `type:entityId:date`. Use it to clear the item or send it to dayGLANCE. |
| `type` | string | `coverage-end`, `support-end`, `replace`, `renewal`, `trial-end` or `sub-end`. A `sub-end` is a plan ending, whichever way: a cancelled one's access running out, one that does not renew expiring, or a lease or payment plan reaching the end of its term. |
| `date` | `YYYY-MM-DD` | The date itself. |
| `days` | number | Days from `day`. Negative when the date has passed. |
| `severity` | string | `past`, `urgent`, `soon` or `later`. |
| `title`, `detail` | string | Two lines of display text. An amount in them ("then $79.99/yr" on a trial) is already written as money, in `currency`. |
| `thingId`, `subscriptionId` | string, optional | What a tap should open. |
| `amount` | number, optional | In `currency`. |
| `handlerId` | member id or null | Who deals with it. Null when it falls to nobody. The same on every device, including for a plan attached to a thing this device may not see. |
| `state` | string | Where the decision stands: `open`, `sent` (handed to dayGLANCE as a task), `done` or `dismissed`. `attention` holds `open` and `sent` dates, since the app keeps a sent one in view until its task is completed; mark or hide those as you see fit. `upcoming` holds every date still ahead, whatever its state. |
| `link` | string | What a tap opens: a `thingglance://event/<key>` link. Hand it to the app as it is. |

### Charges

`charges` is what plans will charge over the next `days` days (30): `total` and `count` cover every charge in that window, and `items` lists the soonest of them, capped like the dated lists. Each item has `subscriptionId`, `name`, `date`, `amount` (in `currency`) and a `link` that opens the plan. A plan that charges several times in the window (a weekly one) appears once per charge. A cancelled plan, one that does not renew, and a trial before it converts charge nothing and are left out.

`months` is the year ahead: twelve entries, one per calendar month starting with the month of `day`, each with `month` (its first day) and `total`. The month in progress counts from `day` on. It is what the app's own charges chart is drawn from.

### A thing

`id`, `name`, `category`, `verdict` (`prime`, `solid`, `watch`, `replace`, `overdue` or `unknown`), `remaining` (share of its window left, 0 to 1), `lifeEnd`, `daysLeft` and `ownerMemberId` (null for the household). `remaining`, `lifeEnd` and `daysLeft` are null when the thing has no dates yet.

For drawing its life as a bar: `lifeStart` (when its clock started), `coverageEnd` (when the latest coverage ends), `supportEnd`, and `lifeEndReason` (`plan` when the planned replacement closes its window, `support` when support running out does). Each is null where unknown.

### A reminder

Built by `planReminders()` in `src/core/reminders.ts`. A shell makes the platform's pending notifications match this list: schedule what is new, cancel what is gone.

| Field | Type | Meaning |
| --- | --- | --- |
| `id` | string | Stable: the event's `key`, `@`, and the stage. Scheduling it again replaces it. `reminderNumericId(id)` gives the 32-bit id native notifications need. |
| `eventKey`, `type` | string | The event it is about. |
| `stage` | string | `heads-up` (the date has entered its window) or `last-call`. |
| `at` | epoch milliseconds | When it fires. |
| `day` | `YYYY-MM-DD` | The local day it fires on. |
| `eventDate`, `daysBefore` | day, number | The date it is about and how far ahead of it this fires. |
| `title`, `body` | string | The notification's text. |
| `link` | string | What a tap opens, as on an event. |
| `thingId`, `subscriptionId`, `amount` | optional | As on an event. |

On Android the scheduling is native and works from this list directly, so that a background refresh can re-plan with the app closed ([android.md](android.md#reminders)); its diff is the Kotlin mirror of the one below. A shell does not reschedule everything each time. `diffReminders(wanted, pending)` in `src/core/reminders.ts` answers what to schedule and what to cancel, given what the platform already holds; `reminderSignature()` is what tells an unchanged notification from one whose time or wording moved.

The list is capped (56 by default, under the iOS limit of 64 pending per app) and keeps what fires soonest. Every later run plans again and pulls the next ones in.

## Reminder rules

- **Two nudges at most per date.** A heads-up when the date enters its lead window, which is the moment it joins the queue, and a last call closer in: 7 days for coverage, 30 for support ending and a planned replacement, 3 for a renewal or a plan ending, 2 for a trial.
- **No catching up.** A nudge whose moment has passed is not sent late. The date is already in the queue.
- **Nothing for what is settled.** A date that was cleared, or sent to dayGLANCE, gets no reminder. Neither does a routine monthly renewal nobody asked to review.
- **A plan under review is reminded every cycle.** Lists show only its next renewal, but reminders are planned for each one in the window, so a phone that is not opened for a month is still told about the one after. A weekly plan gets one nudge a week (the last call), not two.
- **Who is told.** If someone deals with the date, only their devices. If it falls to nobody, every device. A device nobody has claimed hears only about those. A private item is its owner's alone.
- **When in the day.** 9:00 local time unless the device prefers otherwise. The preference lives in the device's settings (`reminders`: `enabled`, `hour`, `minute`, and `kinds` to switch a type off) and is what `query` and `buildSnapshot()` plan with. A value out of range falls back to the default; it never moves a reminder to another day.
