// The app at the screen sizes that are hard to lay out for (docs/viewports.md):
// little height, and a fold, which changes the size in the middle of a
// session. Opened in Chrome and measured, because a unit test has no layout.
//
//   npm run test:viewports
//
// Starts its own dev server and needs nothing else. CHROME_PATH names a
// browser other than the installed Chrome; SHOTS=<folder> keeps a picture of
// each screen.
import { mkdirSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { createServer } from 'vite'

const PORT = Number(process.env.VIEWPORTS_PORT ?? 5198)
const APP = `http://localhost:${PORT}/`
const SHOTS = process.env.SHOTS
if (SHOTS) mkdirSync(SHOTS, { recursive: true })

// CSS pixels, with the system bars the page draws behind. The Communicator is
// the harshest one the app is designed for, so it is here at both densities
// and with both of Android's navigation bars.
const SCREENS = {
  'communicator': { width: 393, height: 465, top: 24, bottom: 24 },
  'communicator-small': { width: 360, height: 427, top: 24, bottom: 48 },
  'flip-cover': { width: 393, height: 365, top: 24, bottom: 24 },
  'phone-landscape': { width: 844, height: 390, top: 0, bottom: 21 },
  // The Duo's are from Xcode's simulator. Its camera strip is on the side.
  'duo-folded': { width: 466, height: 678, top: 0, right: 84, bottom: 34 },
  'duo-folded-left': { width: 678, height: 466, top: 0, left: 84, bottom: 34 },
  'duo-folded-right': { width: 678, height: 466, top: 0, right: 84, bottom: 34 },
  'duo-open': { width: 951, height: 669, top: 0, right: 84, bottom: 34 },
  'duo-open-upright': { width: 669, height: 951, top: 82, bottom: 34 },
  'phone': { width: 393, height: 852, top: 47, bottom: 34 },
}
const COVER = { width: 393, height: 852, top: 24, bottom: 24 }
const INNER = { width: 1092, height: 984, top: 24, bottom: 24 }

let failed = 0
const check = (where, name, ok, extra = '') => {
  if (!ok) failed++
  console.log(ok ? 'PASS' : 'FAIL', `${where}: ${name}`, ok ? '' : extra)
}

const server = await createServer({ server: { port: PORT, strictPort: true, hmr: false }, logLevel: 'error' })
await server.listen()
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: 'chrome' })

async function open(screen, { welcomed = true } = {}) {
  const context = await browser.newContext({ viewport: { width: screen.width, height: screen.height }, isMobile: true, hasTouch: true, colorScheme: 'dark', reducedMotion: 'reduce' })
  if (welcomed) await context.addInitScript(() => localStorage.setItem('tg_welcomed', '1'))
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  const cdp = await context.newCDPSession(page)
  const bars = ({ top, bottom, left = 0, right = 0 }) => cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top, topMax: top, bottom, bottomMax: bottom, left, leftMax: left, right, rightMax: right } })
  await bars(screen)
  await page.goto(APP)
  // A fold: a new size, and nothing else happens to the page.
  const resize = async (to) => {
    await page.setViewportSize({ width: to.width, height: to.height })
    await bars(to)
    await page.waitForTimeout(400)
  }
  return { page, resize, close: () => context.close() }
}

const box = (locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height } })
// What a fold settles into, given a moment: a loaded CI machine draws the new
// size in more than one step.
const settles = async (test) => {
  for (let i = 0; i < 20; i++) {
    if (await test()) return true
    await new Promise((done) => setTimeout(done, 100))
  }
  return false
}
const inside = (b, top, bottom) => b.top >= top - 1 && b.bottom <= bottom + 1
const show = (b) => JSON.stringify(b)
// Panels slide in.
const settle = (page) => page.waitForTimeout(350)
const dialog = (page) => page.getByRole('dialog').last()
const scroller = (page) => dialog(page).locator('.overflow-y-auto').first()

// What there is to read or press under a bar at either side, in the layer on
// top. A strip that scrolls sideways is judged by the part of it that shows.
const underBars = (page, { left = 0, right = 0 }) => page.evaluate(([from, to]) => {
  const layers = [...document.querySelectorAll('[role=dialog]')]
  const root = layers.at(-1) ?? document.body
  const found = []
  for (const el of root.querySelectorAll('button, a, input, select, textarea, h1, h2, p, label')) {
    const r = el.getBoundingClientRect()
    let [a, b] = [r.left, r.right]
    for (let up = el.parentElement; up; up = up.parentElement) {
      if (getComputedStyle(up).overflowX === 'visible') continue
      const c = up.getBoundingClientRect()
      a = Math.max(a, c.left); b = Math.min(b, c.right)
    }
    if (r.height && b > a && (a < from - 1 || b > to + 1)) found.push(`${el.tagName} "${(el.getAttribute('aria-label') ?? el.textContent).slice(0, 30)}" ${Math.round(a)} to ${Math.round(b)}`)
  }
  return found
}, [left, page.viewportSize().width - right])

async function loadSamples(page) {
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('button', { name: 'Data', exact: true }).click()
  await page.getByRole('button', { name: 'Load sample data' }).click()
  await page.getByRole('button', { name: /^Remove/ }).last().waitFor()
  await page.keyboard.press('Escape')
}

async function measure(name, screen) {
  const ok = (what, pass, extra) => check(name, what, pass, extra)
  const { height, top, bottom } = screen
  const floor = height - bottom
  const short = height <= 500
  const shot = async (page, what) => {
    if (screen.left || screen.right) {
      const under = await underBars(page, screen)
      ok(`${what.replaceAll('-', ' ')}: nothing under the bar at the side`, under.length === 0, under.slice(0, 4).join('; '))
    }
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-${what}.png` })
  }

  const first = await open(screen, { welcomed: false })
  const start = await box(first.page.getByRole('button', { name: /sample/i }).first())
  // A taller phone shows the points first and may cut the buttons off.
  if (short) ok('the welcome shows its first button', inside(start, top, floor), show(start))
  await shot(first.page, 'welcome')
  await first.close()

  const { page, close } = await open(screen)
  await loadSamples(page)
  const nav = page.locator('nav.fixed')
  const header = page.locator('header.app-header')
  const navTop = (await box(nav)).top

  for (const [key, view] of [['1', 'glance'], ['2', 'horizon'], ['3', 'things'], ['4', 'plans']]) {
    await page.keyboard.press(key)
    await page.waitForTimeout(150)
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    ok(`${view} is no wider than the screen`, over <= 0, `${over}px`)
    await shot(page, view)
    // Four tiles in a row from 640px: what is under each figure is still whole.
    if (view === 'glance' && screen.width >= 640) {
      const cut = await page.locator('main section').first().locator('p.truncate').evaluateAll((all) => all.filter((p) => p.scrollWidth > p.clientWidth).map((p) => p.textContent))
      ok('the summary tiles cut nothing off', cut.length === 0, cut.join('; '))
    }
  }
  const room = navTop - (await box(header)).bottom
  ok('the page has three fifths of the screen', room >= height * 0.6, `${room} of ${height}`)

  // Where the height is short the header goes with the page; elsewhere it stays.
  await page.keyboard.press('1')
  await page.evaluate(() => window.scrollTo(0, 400))
  await page.waitForTimeout(100)
  const scrolled = await box(header)
  ok(short ? 'the header scrolls away' : 'the header stays', short ? scrolled.bottom <= top : Math.abs(scrolled.top) <= 1, show(scrolled))
  await page.evaluate(() => window.scrollTo(0, 0))

  // J through the queue: a selected date is never under the header or the tabs.
  const rows = await page.locator('[data-date-row]').count()
  const hidden = []
  for (let i = 0; i < rows; i++) {
    await page.keyboard.press('j')
    await page.waitForTimeout(60)
    const row = await box(page.locator('[data-date-row]:focus-within'))
    const head = await box(header)
    if (!inside(row, Math.max(top, head.bottom), navTop)) hidden.push(show(row))
  }
  ok(`each of ${rows} dates is in sight when selected`, rows > 0 && hidden.length === 0, hidden.join(' '))

  // Done, for the toast.
  await page.keyboard.press('x')
  const toast = page.locator('.z-70 > .panel').first()
  await toast.waitFor()
  const told = await box(toast)
  ok('a toast sits above the tabs', told.bottom <= navTop, `${show(told)} nav ${navTop}`)
  await shot(page, 'toast')

  // The rest of the queue, faster than the toasts go away.
  for (let i = 1; i < rows; i++) { await page.keyboard.press('x'); await page.waitForTimeout(120) }
  await settle(page)
  const pile = await box(page.locator('.z-70 > .panel').locator('visible=true').first())
  ok(`${rows} toasts at once stay on the screen`, rows > 3 && pile.top >= top, show(pile))

  await page.getByRole('button', { name: 'Add', exact: true }).locator('visible=true').click()
  const pick = await box(page.getByRole('button', { name: 'A thing', exact: true }))
  ok('the add menu is in sight', inside(pick, top, navTop), show(pick))
  await shot(page, 'add-menu')
  await page.getByRole('button', { name: 'A plan', exact: true }).click()

  const form = async (what, submit) => {
    await dialog(page).waitFor()
    await settle(page)
    const x = await box(dialog(page).getByRole('button', { name: 'Close', exact: true }))
    const send = await box(dialog(page).getByRole('button', { name: submit, exact: true }))
    const body = await box(scroller(page))
    ok(`${what}: close and save are in reach`, inside(x, top, floor) && inside(send, top, floor), `${show(x)} ${show(send)}`)
    ok(`${what}: the fields have over half the screen`, body.height >= height * 0.55, `${body.height} of ${height}`)
    await shot(page, what.replaceAll(' ', '-'))
    await page.keyboard.press('Escape')
  }
  await form('the plan form', 'Add plan')
  await page.keyboard.press('n')
  await form('the thing form', 'Add thing')

  await page.keyboard.press('/')
  const results = await box(scroller(page))
  ok('search ends above the system bar', inside(results, top, floor), show(results))
  await shot(page, 'search')
  await page.keyboard.press('Escape')

  // Panels that end at the bottom of the screen: the last thing in each can be
  // scrolled clear of the system bar.
  const end = async (what, last) => {
    await dialog(page).waitFor()
    await settle(page)
    await scroller(page).evaluate((el) => { el.scrollTop = el.scrollHeight })
    const b = await box(last)
    ok(`${what}: the end clears the system bar`, inside(b, top, floor), show(b))
    await shot(page, what.replaceAll(' ', '-'))
    await page.keyboard.press('Escape')
  }
  await page.keyboard.press('3')
  await page.locator('main button.panel').first().click()
  await end('a thing', dialog(page).getByRole('button', { name: 'Delete', exact: true }))
  await page.keyboard.press('?')
  await end('the shortcuts', dialog(page).locator('kbd').last())
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await settle(page)
  await shot(page, 'settings')
  await close()
}

// A fold, both ways, with something open. The app never unmounts, so what can
// go wrong is a size taken once, or a place that is lost.
async function fold() {
  const ok = (what, pass, extra) => check('fold', what, pass, extra)
  const { page, resize, close } = await open(INNER)
  await loadSamples(page)

  await page.keyboard.press('n')
  const field = page.getByPlaceholder('What do you call it?')
  await field.fill('Half a na')
  // Typing in the last field of a long form.
  const notes = dialog(page).locator('textarea').last()
  await notes.fill('typed before the fold')
  await notes.evaluate((el) => { el.dataset.same = 'yes' })
  for (const [to, size] of [['closed', COVER], ['onto a short cover', SCREENS['flip-cover']], ['opened', INNER]]) {
    await resize(size)
    ok(`${to}, the form keeps what was typed`, await field.inputValue() === 'Half a na' && await notes.inputValue() === 'typed before the fold')
    const kept = await notes.evaluate((el) => el.dataset.same === 'yes' && document.activeElement === el)
    let at, body
    // A field taller than what is left of the form is in sight if it fills it.
    const seen = await settles(async () => {
      at = await box(notes); body = await box(scroller(page))
      return at.top < body.bottom - 20 && at.bottom > body.top + 20
    })
    ok(`${to}, the field being typed in is still that field, and in sight`, kept && seen, `${show(at)} in ${show(body)}`)
  }
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  await page.getByRole('button', { name: 'Data', exact: true }).click()
  await resize(COVER)
  ok('Settings stays on its section', await page.getByRole('button', { name: /^Remove/ }).last().isVisible())
  await page.keyboard.press('Escape')

  await page.keyboard.press('/')
  await page.keyboard.type('mac')
  await resize(INNER)
  ok('search keeps its words', await dialog(page).locator('input').inputValue() === 'mac')
  await page.keyboard.press('Escape')

  await page.keyboard.press('2')
  const range = () => page.locator('main [role=tab][aria-selected=true]').innerText()
  const track = page.locator('[data-horizon-track]')
  const place = () => track.evaluate((el) => el.scrollLeft)
  ok('the Horizon opens on two years on a wide screen', await range() === '2 yr', await range())
  await resize(COVER)
  ok('closed, it takes the phone\'s one year', await settles(async () => await range() === '1 yr'), await range())
  // 86px a month closed, 54 opened: the same month has to stay at the edge.
  await track.evaluate((el) => new Promise((seen) => { el.addEventListener('scroll', () => setTimeout(seen, 50), { once: true }); el.scrollLeft = 430 }))
  await resize(INNER)
  let months
  const same = await settles(async () => { months = await place() / 54; return await range() === '2 yr' && Math.abs(months - 5) < 0.1 })
  ok('opened again, the same month is at the left edge', same, `${await range()}, ${months} months in`)
  await page.getByRole('tab', { name: '5 yr' }).click()
  await resize(COVER)
  ok('a range that was picked stays', await range() === '5 yr', await range())
  await close()
}

// Side by side, four at a time.
const jobs = [fold, ...Object.entries(SCREENS).map(([name, screen]) => () => measure(name, screen))]
const next = async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    try { await job() } catch (e) { failed++; console.log('FAIL', String(e)) }
  }
}
await Promise.all([next(), next(), next(), next()])
await browser.close()
await server.close()
console.log(failed ? `${failed} failed` : 'all passed')
process.exit(failed ? 1 : 0)
