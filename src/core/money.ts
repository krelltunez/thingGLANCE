import dayjs from 'dayjs'
import type { Cycle, Day, Subscription } from './types'
import { DAY, addDays, dayOf, today } from './dates'
import { textLocale, tr } from './text'

export const CYCLES: { id: Cycle; perYear: number }[] = [
  { id: 'weekly', perYear: 52 },
  { id: 'monthly', perYear: 12 },
  { id: 'quarterly', perYear: 4 },
  { id: 'yearly', perYear: 1 },
]

const perYear = (c: Cycle): number => CYCLES.find((x) => x.id === c)!.perYear
// "Monthly" and the "mo" in "$9.99/mo", in the language in use.
export const cycleLabel = (c: Cycle): string => tr(`cycle.${c}.label`)
export const cycleShort = (c: Cycle): string => tr(`cycle.${c}.short`)

// A plan with a fixed term: it is paid each cycle until the day it ends (a
// lease, a phone on installments). Answers that day, or null for a plan that
// renews until someone cancels it, and for one that does not renew at all.
export const termEnd = (s: Pick<Subscription, 'status' | 'autoRenew' | 'endDate'>): Day | null =>
  s.status !== 'cancelled' && s.autoRenew && s.endDate ? s.endDate : null

// Over and done with: cancelled, or a fixed term whose last day has passed.
// (A cancelled plan may still give access until its end date; it is in the
// "ended" pile all the same, as it has been since it was cancelled.)
export const isOver = (s: Pick<Subscription, 'status' | 'autoRenew' | 'endDate'>, ref: Day = today()): boolean =>
  s.status === 'cancelled' || (termEnd(s) ?? ref) < ref

// Still a free trial: the day it converts has not come. From that day on it
// is charged like any other plan, whether or not anyone has moved it to
// "active", which is the rule chargesWithin() and forecast() already keep. A
// trial with no end date on record (every door in asks for one now; an older
// row may lack it) has not said when it converts, so it stays a trial.
export const isTrialing = (s: Pick<Subscription, 'status' | 'trialEnd'>, ref: Day = today()): boolean =>
  s.status === 'trial' && !(s.trialEnd && s.trialEnd <= ref)

const renewsOn = (s: Subscription, ref: Day): boolean => s.autoRenew && !(s.endDate && s.endDate <= ref)

// A subscription that still costs money going forward. A term that has run
// out costs nothing more, and a trial costs nothing until it converts.
export const isBilling = (s: Subscription, ref: Day = today()): boolean =>
  (s.status === 'active' || (s.status === 'trial' && !isTrialing(s, ref))) && renewsOn(s, ref)

export const yearlyCost = (s: Subscription, ref: Day = today()): number => (isBilling(s, ref) ? s.amount * perYear(s.cycle) : 0)
export const monthlyCost = (s: Subscription, ref: Day = today()): number => yearlyCost(s, ref) / 12

// What a trial will add a year once it converts, if nobody cancels it first.
// It is in no total until then: a figure that includes it says so beside it.
export const trialYearlyCost = (s: Subscription, ref: Day = today()): number =>
  isTrialing(s, ref) && renewsOn(s, ref) ? s.amount * perYear(s.cycle) : 0

// Where a plan's start stands. 'recorded': the day is on record. 'unknown':
// it began before it was tracked, and whoever entered it said so. 'not_set':
// nobody has answered yet. Neither has a date to count from (countedFrom
// says what each counts instead), and anything that asks for a missing start
// date asks only about 'not_set', never 'unknown'.
export type StartStatus = 'recorded' | 'unknown' | 'not_set'

export const startStatus = (s: Pick<Subscription, 'startDate' | 'startUnknown'>): StartStatus =>
  s.startDate ? 'recorded' : s.startUnknown === true ? 'unknown' : 'not_set'

// The nth occurrence from the anchor, computed from the anchor each time so a
// monthly plan anchored on the 31st does not drift to the 28th forever.
function occurrence(anchor: Day, cycle: Cycle, n: number): Day {
  const a = dayjs(anchor)
  switch (cycle) {
    case 'weekly': return a.add(n * 7, 'day').format(DAY)
    case 'monthly': return a.add(n, 'month').format(DAY)
    case 'quarterly': return a.add(n * 3, 'month').format(DAY)
    case 'yearly': return a.add(n, 'year').format(DAY)
  }
}

// A weekly plan for a lifetime: enough for any range this app asks about.
const MAX_RENEWALS = 5000

// The cycle's days inside [from, to], with nothing to bound them.
function cycleDays(anchor: Day, cycle: Cycle, from: Day, to: Day): Day[] {
  if (!anchor || from > to) return []
  const approxDays = { weekly: 7, monthly: 30.44, quarterly: 91.3, yearly: 365.25 }[cycle]
  let n = Math.floor(dayjs(from).diff(dayjs(anchor), 'day') / approxDays) - 1
  const out: Day[] = []
  for (let guard = 0; guard < MAX_RENEWALS; guard++, n++) {
    const d = occurrence(anchor, cycle, n)
    if (d > to) break
    if (d >= from) out.push(d)
  }
  return out
}

// Where a plan's payments are counted from, and why that day.
//
//   start_date  the day it began, which is on record.
//   anchor      no start on record, and a payment from before the plan was
//               entered is known to have been made. Counted from that payment.
//   entry_date  no start on record, and nothing before the day it was entered
//               is known.
//
// What is known depends on what was said about the start. 'unknown' says the
// plan was already running: the payment its current cycle began with was
// made, or there would have been no plan to enter. 'not_set' says nothing, and
// the plan may be new, so only a payment the renewal date itself puts on or
// before the day of entry is counted (someone entered a date already paid).
// With its renewal date still ahead, nothing before entry is assumed.
export type CountBasis = 'start_date' | 'anchor' | 'entry_date'

// The longest any cycle runs, in days: how far back its last payment can be.
const CYCLE_SPAN: Record<Cycle, number> = { weekly: 7, monthly: 31, quarterly: 92, yearly: 366 }

type Counted = Pick<Subscription, 'startDate' | 'createdAt' | 'anchorDate' | 'cycle'> & Partial<Pick<Subscription, 'startUnknown'>>

export function countedFrom(s: Counted): { day: Day; basis: CountBasis } {
  if (s.startDate) return { day: s.startDate, basis: 'start_date' }
  const entered = dayOf(s.createdAt)
  if (s.startUnknown !== true && s.anchorDate > entered) return { day: entered, basis: 'entry_date' }
  const before = cycleDays(s.anchorDate, s.cycle, addDays(entered, -CYCLE_SPAN[s.cycle]), entered)
  const last = before[before.length - 1]
  return last && last < entered ? { day: last, basis: 'anchor' } : { day: entered, basis: 'entry_date' }
}

// The day a plan's payments are counted from.
export const planStart = (s: Counted): Day => countedFrom(s).day

// What a plan's renewal days are worked out from. The anchor and the cycle
// say where they fall; the rest only bound them, and may be left out.
export type Renewing = Pick<Subscription, 'anchorDate' | 'cycle'> & Partial<Pick<Subscription, 'startDate' | 'startUnknown' | 'endDate' | 'createdAt'>>

// Every renewal day inside [from, to], inclusive. A plan renews on its cycle
// from the day it began and stops before the day it ends: nothing renewed
// before there was a plan, and the last day of a term is not a payment.
export function renewalsBetween(s: Renewing, from: Day, to: Day): Day[] {
  if (!s.anchorDate) return []
  const began = s.startDate ?? (s.createdAt ? countedFrom({ ...s, createdAt: s.createdAt }).day : null)
  if (began && began > from) from = began
  if (s.endDate && s.endDate <= to) to = addDays(s.endDate, -1)
  return cycleDays(s.anchorDate, s.cycle, from, to)
}

export function nextRenewal(s: Renewing, from: Day = today()): Day | null {
  const far = dayjs(from).add(13, 'month').format(DAY)
  return renewalsBetween(s, from, far)[0] ?? null
}

// The days inside [from, to] a plan takes money on: its renewal days, less a
// trial's from before it converts. A trial with no end on record takes it on
// none of them: nobody has said when it would begin to (isTrialing).
export function chargeDays(s: Subscription, from: Day, to: Day): Day[] {
  const days = renewalsBetween(s, from, to)
  if (s.status !== 'trial') return days
  const converts = s.trialEnd
  return converts ? days.filter((d) => d >= converts) : []
}

// The next day a plan takes money on, where nextRenewal() is the next day its
// cycle comes round.
export function nextCharge(s: Subscription, from: Day = today()): Day | null {
  const far = dayjs(from).add(13, 'month').format(DAY)
  return chargeDays(s, from, far)[0] ?? null
}

// What a plan has taken so far: its renewal days from the day it began up to
// yesterday, at what it costs now (what it cost before is not on record). A
// trial has taken nothing until it converts.
// `basis` says which day `since` is (countedFrom).
export interface Paid { basis: CountBasis; since: Day; payments: number; total: number; last: Day | null }

export function paidToDate(s: Subscription, ref: Day = today()): Paid {
  const { day: since, basis } = countedFrom(s)
  const days = chargeDays(s, since, addDays(ref, -1))
  return { basis, since, payments: days.length, total: cents(days.length * s.amount), last: days[days.length - 1] ?? null }
}

// What is left on a fixed term: the payments from today to the day it ends.
// Null for a plan with no term.
export interface TermLeft { ends: Day; payments: number; total: number }

export function leftOnTerm(s: Subscription, ref: Day = today()): TermLeft | null {
  const ends = termEnd(s)
  if (!ends) return null
  const days = chargeDays(s, ref, ends)
  return { ends, payments: days.length, total: cents(days.length * s.amount) }
}

const cents = (n: number): number => Math.round(n * 100) / 100

export interface Charge { subscriptionId: string; name: string; date: Day; amount: number }

// Every charge that will actually be made from `from` through `days` days
// later, soonest first. A cancelled plan and one that does not renew charge
// nothing; a trial charges nothing before it converts.
export function chargesWithin(subs: Subscription[], from: Day, days: number): Charge[] {
  const to = dayjs(from).add(days, 'day').format(DAY)
  const out: Charge[] = []
  for (const s of subs) {
    if (s.status === 'cancelled' || !s.autoRenew) continue
    for (const date of chargeDays(s, from, to)) out.push({ subscriptionId: s.id, name: s.name, date, amount: s.amount })
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : b.amount - a.amount))
}

export interface ForecastMonth { month: Day; total: number; items: { id: string; name: string; amount: number; date: Day }[] }

// What will actually be charged in each of the next `months` calendar months.
export function forecast(subs: Subscription[], months = 12, ref: Day = today()): ForecastMonth[] {
  const start = dayjs(ref).startOf('month')
  const out: ForecastMonth[] = []
  for (let i = 0; i < months; i++) {
    const m = start.add(i, 'month')
    const from = i === 0 ? ref : m.format(DAY)
    const to = m.endOf('month').format(DAY)
    const items: ForecastMonth['items'] = []
    for (const s of subs) {
      // The same plans chargesWithin() counts: a trial that will not renew
      // is charged nothing when it ends.
      if (s.status === 'cancelled' || !s.autoRenew) continue
      for (const d of chargeDays(s, from, to)) items.push({ id: s.id, name: s.name, amount: s.amount, date: d })
    }
    items.sort((a, b) => b.amount - a.amount)
    out.push({ month: m.format(DAY), total: items.reduce((t, x) => t + x.amount, 0), items })
  }
  return out
}

export function money(amount: number | undefined | null, currency: string, opts: { compact?: boolean; cents?: boolean } = {}): string {
  if (amount == null || Number.isNaN(amount)) return '—'
  const cents = opts.cents ?? (Math.abs(amount) < 100 && amount % 1 !== 0)
  try {
    return new Intl.NumberFormat(textLocale(), {
      style: 'currency',
      currency,
      notation: opts.compact && Math.abs(amount) >= 10000 ? 'compact' : 'standard',
      minimumFractionDigits: cents ? 2 : 0,
      maximumFractionDigits: cents ? 2 : 0,
    }).format(amount)
  } catch {
    return `${currency} ${amount.toFixed(cents ? 2 : 0)}`
  }
}

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'CAD', 'AUD', 'CHF', 'JPY', 'SEK', 'NOK', 'DKK', 'NZD', 'BRL', 'MXN', 'INR']

export function defaultCurrency(): string {
  try {
    const region = new Intl.Locale(navigator.language).maximize().region
    const map: Record<string, string> = { US: 'USD', GB: 'GBP', CA: 'CAD', AU: 'AUD', NZ: 'NZD', CH: 'CHF', JP: 'JPY', SE: 'SEK', NO: 'NOK', DK: 'DKK', BR: 'BRL', MX: 'MXN', IN: 'INR' }
    if (region && map[region]) return map[region]
    const euro = ['DE', 'FR', 'IT', 'ES', 'NL', 'BE', 'AT', 'IE', 'PT', 'FI', 'GR']
    if (region && euro.includes(region)) return 'EUR'
  } catch { /* fall through */ }
  return 'USD'
}
