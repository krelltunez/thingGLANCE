// The glance snapshot: one small, self-describing object that answers "what
// should a surface outside the app show?". Home-screen widgets, the Electron
// tray popup, GLANCElauncher cards and MCP tools should all read THIS rather
// than re-deriving anything, so every surface agrees with the app.
//
// It is plain JSON on purpose: a native shell can persist it for a widget, a
// headless refresh can hand it to the launcher, and an MCP tool can return it
// as-is.

import type { DataSet, Day, EventType, Severity, Subscription, Thing } from './types'
import { today } from './dates'
import { attentionQueue, buildHorizon } from './horizon'
import { lifecycle, replacementFund, type Verdict } from './health'
import { concernsPlan, handlerOfEvent, visibleTo } from './household'
import { eventLink, formatLink } from './links'
import { chargesWithin, forecast, isOver, monthlyCost } from './money'
import { capReminders, planReminders, type Reminder, type ReminderPrefs } from './reminders'
import { textLocale } from './text'

// THE SHAPE BELOW IS A CONTRACT (docs/snapshot.md). Native widgets, the tray,
// the launcher and MCP tools are separate programs that read a stored copy of
// this object, sometimes one written by an older or newer build of the app.
//   - Adding a field is fine and keeps the version. Readers ignore what they
//     do not know.
//   - Removing or renaming a field, or changing what one means or its type,
//     is breaking: bump SNAPSHOT_VERSION and say so in docs/snapshot.md.
// snapshot.test.ts pins the field list, so a change here fails a test until
// that decision has been made on purpose.
export const SNAPSHOT_VERSION = 1

export interface GlanceSnapshot {
  version: typeof SNAPSHOT_VERSION
  generatedAt: string
  day: Day
  // ISO 4217 code for every amount in the snapshot. Nothing is converted.
  currency: string
  // The BCP 47 tag the text in this snapshot is written for (titles, details,
  // reminder bodies). A surface formatting its own dates and amounts should
  // use it too, so they read as one language.
  locale: string
  // Whose device this was built for (null: nobody has claimed it), and the
  // member the dated lists were narrowed to (null: everyone).
  scope: { viewerId: string | null; memberId: string | null }
  // `covered`: how many of the things in service are under a coverage today.
  counts: { things: number; subscriptions: number; attention: number; urgent: number; covered: number }
  burn: { monthly: number; yearly: number; replacementMonthly: number }
  // What needs a decision, most pressing first, then what is coming.
  attention: SnapshotEvent[]
  upcoming: SnapshotEvent[]
  things: SnapshotThing[]
  // What plans will charge over the next `days` days: the total, how many
  // charges, and the soonest of them (capped like the dated lists). `months`
  // is the year ahead, a total per calendar month starting with this one.
  charges: { days: number; total: number; count: number; items: SnapshotCharge[]; months: SnapshotMonth[] }
  // The notifications this device should have pending, soonest first
  // (core/reminders.ts). A shell schedules exactly these and cancels the rest.
  reminders: Reminder[]
}

export interface SnapshotCharge {
  subscriptionId: string
  name: string
  date: Day
  // In `currency`.
  amount: number
  // What a tap opens: the plan.
  link: string
}

// One calendar month of plan charges: its first day, and what leaves the
// account in it (from `day` on, for the month in progress).
export interface SnapshotMonth {
  month: Day
  total: number
}

// How far ahead `charges` looks, and how many months `charges.months` covers.
export const CHARGES_DAYS = 30
export const CHARGES_MONTHS = 12

export type SnapshotEventState = 'open' | 'sent' | 'done' | 'dismissed'

export interface SnapshotEvent {
  key: string
  type: EventType
  date: Day
  days: number
  severity: Severity
  title: string
  detail: string
  thingId?: string
  subscriptionId?: string
  amount?: number
  // The member who deals with it, or null when it falls to nobody.
  handlerId: string | null
  // Where the decision stands: nothing done yet, handed to dayGLANCE as a
  // task, done, or dismissed. `attention` holds open and sent dates (the app
  // keeps a sent one in view until its task is completed); `upcoming` holds
  // every date still ahead, whatever its state.
  state: SnapshotEventState
  // What a tap opens (core/links.ts).
  link: string
}

export interface SnapshotThing {
  id: string
  name: string
  category: string
  verdict: Verdict
  // Share of its window left (0..1), the day the window closes, and the days
  // until then. All null when the thing has no dates yet.
  remaining: number | null
  lifeEnd: Day | null
  daysLeft: number | null
  // What a life bar is drawn from: when its clock started, when the latest
  // coverage ends, when support ends, and which of the two ends its window
  // (the plan to replace it, or support running out). Null where unknown.
  lifeStart: Day | null
  coverageEnd: Day | null
  supportEnd: Day | null
  lifeEndReason: 'support' | 'plan' | null
  // Null for the household.
  ownerMemberId: string | null
}

export interface SnapshotOptions {
  // The member this device belongs to (null: nobody). Private items of other
  // members never reach a snapshot, so no widget, tray or tool can show them.
  viewerId: string | null
  // Narrow the dated events to what concerns one member.
  memberId?: string | null
  // Members who use the app: decides who each date falls to, and so which
  // reminders are this device's. Left out, every date falls to nobody.
  userIds?: Iterable<string>
  currency?: string
  reminderPrefs?: ReminderPrefs
  // A ceiling on `reminders` (iOS keeps 64 pending per app; the family uses 56).
  maxReminders?: number
  ref?: Day
  // "Now" for generatedAt and for planning reminders, epoch milliseconds.
  now?: number
  limit?: number
}

export function buildSnapshot(all: DataSet, opts: SnapshotOptions): GlanceSnapshot {
  const ref = opts.ref ?? today()
  const now = opts.now ?? Date.now()
  const limit = opts.limit ?? 8
  const users = new Set(opts.userIds ?? [])
  const data = visibleTo(all, opts.viewerId)
  const events = buildHorizon(data, { ref, memberId: opts.memberId, allThings: all.things, currency: opts.currency ?? 'USD' })
  const queue = attentionQueue(events)
  // Over everything, so who deals with a date reads the same on every device
  // (see reminders.ts). Only the handler's id comes out of it.
  const thingById = new Map<string, Thing>(all.things.map((t) => [t.id, t]))
  const subById = new Map<string, Subscription>(data.subscriptions.map((s) => [s.id, s]))
  const slim = (e: (typeof events)[number]): SnapshotEvent => ({
    key: e.key, type: e.type, date: e.date, days: e.days, severity: e.severity, title: e.title, detail: e.detail,
    thingId: e.thingId, subscriptionId: e.subscriptionId, amount: e.amount,
    handlerId: handlerOfEvent(e, thingById, subById, users),
    state: e.decision?.state ?? 'open',
    link: eventLink(e.key),
  })
  const active = data.things.filter((t) => t.status === 'active')
  // Narrowed like the dated lists when the snapshot is for one member.
  const plans = data.subscriptions.filter((s) => !opts.memberId || concernsPlan(s, opts.memberId, new Map(data.things.map((t) => [t.id, t]))))
  const charges = chargesWithin(plans, ref, CHARGES_DAYS)
  const lives = new Map(active.map((t) => [t.id, lifecycle(t, data.coverages, ref)]))
  const monthly = data.subscriptions.reduce((t, s) => t + monthlyCost(s, ref), 0)
  return {
    version: SNAPSHOT_VERSION,
    generatedAt: new Date(now).toISOString(),
    day: ref,
    currency: opts.currency ?? 'USD',
    locale: textLocale(),
    scope: { viewerId: opts.viewerId, memberId: opts.memberId ?? null },
    counts: {
      things: active.length,
      subscriptions: data.subscriptions.filter((s) => !isOver(s, ref)).length,
      attention: queue.length,
      urgent: queue.filter((e) => e.severity === 'urgent' || e.severity === 'past').length,
      covered: active.filter((t) => lives.get(t.id)!.covered).length,
    },
    burn: { monthly, yearly: monthly * 12, replacementMonthly: replacementFund(active, data.coverages, ref).monthly },
    attention: queue.slice(0, limit).map(slim),
    upcoming: events.filter((e) => e.days >= 0 && !e.quiet && !e.repeat).slice(0, limit).map(slim),
    things: active.map((t) => {
      const life = lives.get(t.id)!
      return {
        id: t.id, name: t.name, category: t.category, verdict: life.verdict, remaining: life.remaining, lifeEnd: life.lifeEnd, daysLeft: life.daysLeft ?? null,
        lifeStart: life.start, coverageEnd: life.warrantyEnd, supportEnd: life.supportEnd, lifeEndReason: life.lifeEndReason,
        ownerMemberId: t.ownerMemberId,
      }
    }),
    charges: {
      days: CHARGES_DAYS,
      total: charges.reduce((sum, c) => sum + c.amount, 0),
      count: charges.length,
      items: charges.slice(0, limit).map((c) => ({ ...c, link: formatLink({ kind: 'plan', id: c.subscriptionId }) })),
      months: forecast(plans, CHARGES_MONTHS, ref).map((m) => ({ month: m.month, total: m.total })),
    },
    reminders: capReminders(planReminders(all, { meId: opts.viewerId, users, prefs: opts.reminderPrefs, now, currency: opts.currency ?? 'USD' }), opts.maxReminders ?? 56),
  }
}
