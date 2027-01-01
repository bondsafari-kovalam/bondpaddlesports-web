/**
 * Browser checks of the booking UI against a running site and the real API (no fake sessions, no fake payments).
 * Only failures are simulated (HTTP 503 for one request type) to check error states.
 *
 *   SITE_URL=http://localhost:3000 PLAYWRIGHT_MODULE=<path to a playwright package> node tests/e2e/booking-ui.mjs [screenshot dir]
 *
 * PLAYWRIGHT_MODULE defaults to the admin panel's install (../bondpaddlesports-admin/node_modules/playwright).
 * VIEWPORTS=desktop-1920,mobile-360 limits the per-viewport checks to those sizes.
 */
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_MODULE ?? path.resolve('../bondpaddlesports-admin/node_modules/playwright'))

const SITE = (process.env.SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '')
const SHOTS = process.argv[2]
if (SHOTS) mkdirSync(SHOTS, { recursive: true })

const ALL_VIEWPORTS = [
  { name: 'desktop-1920', width: 1920, height: 1080 },
  { name: 'laptop-1366', width: 1366, height: 768 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'mobile-360', width: 360, height: 740 },
]
const only = process.env.VIEWPORTS?.split(',').map((name) => name.trim())
const VIEWPORTS = only ? ALL_VIEWPORTS.filter((viewport) => only.includes(viewport.name)) : ALL_VIEWPORTS
/** A viewport by name, for the single-size checks (whatever VIEWPORTS selects). */
const vp = (name) => ALL_VIEWPORTS.find((viewport) => viewport.name === name)

const outage = (route) => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'Simulated outage' } }) })
const money = (amount) => `₹${amount.toLocaleString('en-IN')}`

const results = []
const record = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}

/** Every request the site makes, to prove the webhook is never called and tokens never sit in URLs. */
const requests = []

async function newPage(browser, viewport) {
  const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } })
  const page = await context.newPage()
  const problems = []
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    // Logged API failures from deliberately simulated errors are expected; React/Next errors are not.
    if (message.type() === 'error' && !/\[(sessions|booking|bookings|booking-search)\]|Failed to load resource/.test(message.text())) problems.push(`console: ${message.text().slice(0, 200)}`)
  })
  page.on('request', (request) => requests.push({ url: request.url(), headers: request.headers() }))
  return { context, page, problems }
}

async function noHorizontalOverflow(page) {
  return page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)
}

async function shot(page, name) {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage: false })
}

async function run() {
  const browser = await chromium.launch()
  try {
    for (const viewport of VIEWPORTS) {
      // Location and activity pages: the live sessions card renders (the API currently has no sessions).
      for (const route of ['/locations/kovalam', '/activities/kayaking']) {
        const { context, page, problems } = await newPage(browser, viewport)
        await page.goto(`${SITE}${route}`, { waitUntil: 'domcontentloaded' })
        // :visible — during streaming React briefly keeps a hidden copy (<div hidden id="S:n">) before swapping it in.
        const card = page.locator('section[aria-labelledby="upcoming-sessions"]:visible')
        await card.waitFor({ timeout: 30000 })
        await page.waitForFunction(() => !document.querySelector('section[aria-labelledby="upcoming-sessions"] [aria-busy="true"]'), null, { timeout: 15000 })
        const text = await card.innerText()
        // The card asks for a date first (818f8f2, date-wise availability); sessions are listed per chosen day.
        record(`${viewport.name} ${route}: sessions card shows the date panel`, /Check a date/.test(text) && /Days marked with a dot have sessions open/.test(text) && (await card.locator('button[aria-haspopup="dialog"]').count()) === 1, text.replace(/\s+/g, ' ').slice(0, 120))
        record(`${viewport.name} ${route}: no horizontal overflow`, await noHorizontalOverflow(page))
        await card.scrollIntoViewIfNeeded()
        await shot(page, `${viewport.name}${route.replaceAll('/', '_')}`)
        record(`${viewport.name} ${route}: no page/console errors`, problems.length === 0, problems.join(' | '))
        await context.close()
      }

      // Booking page without access, with a #token link (saved, then removed from the address bar), and ?pay=1.
      {
        const { context, page, problems } = await newPage(browser, viewport)
        await page.goto(`${SITE}/booking/BPS-7KQ3M-9XD2H`, { waitUntil: 'domcontentloaded' })
        await page.getByText('This booking can only be opened in the browser it was made in').waitFor({ timeout: 30000 })
        record(`${viewport.name} /booking: no token → explains how to open it`, true)
        record(`${viewport.name} /booking: no horizontal overflow`, await noHorizontalOverflow(page))
        await shot(page, `${viewport.name}_booking-no-access`)
        const fakeToken = 'qa'.repeat(21) + 'x'
        await page.goto(`${SITE}/booking/BPS-7KQ3M-9XD2H?pay=1#token=${fakeToken}`, { waitUntil: 'domcontentloaded' })
        await page.getByText('We couldn’t find this booking').waitFor({ timeout: 30000 })
        const after = await page.evaluate(() => ({ url: location.href, saved: localStorage.getItem('bond:booking-token:BPS-7KQ3M-9XD2H') }))
        record(`${viewport.name} /booking: #token saved, then removed from the URL with ?pay`, after.saved === fakeToken && !after.url.includes('token') && !after.url.includes('pay=1'), after.url)
        record(`${viewport.name} /booking: wrong token → "couldn’t find" (API 404), no payment opened`, !(await page.locator('#pay-heading').count()))
        await shot(page, `${viewport.name}_booking-not-found`)
        record(`${viewport.name} /booking: no page/console errors`, problems.length === 0, problems.join(' | '))
        await context.close()
      }
    }

    // Date picker + availability calendar (one viewport: the calendar endpoint allows 10 requests a minute).
    {
      const { context, page, problems } = await newPage(browser, vp('mobile-390'))
      const calendarCalls = []
      page.on('request', (request) => request.url().includes('/availability/calendar') && calendarCalls.push(request.url()))
      await page.goto(`${SITE}/locations/kovalam`, { waitUntil: 'domcontentloaded' })
      const picker = page.locator('section[aria-labelledby="upcoming-sessions"] button[aria-haspopup="dialog"]')
      await picker.click()
      const dialog = page.getByRole('dialog', { name: 'Choose a date' })
      await dialog.getByText(/No sessions listed online this month yet|Sessions available|We couldn’t check sessions/).waitFor({ timeout: 15000 })
      const footer = await dialog.innerText()
      record('mobile-390 calendar: loads the month for this location', calendarCalls.some((url) => url.includes('location=kovalam')), calendarCalls[0] ?? 'no request')
      record('mobile-390 calendar: real data shows no sessions this month', /No sessions listed online this month yet/.test(footer), footer.split('\n').at(-1))
      record('mobile-390 calendar: popup fits the screen', await dialog.evaluate((el) => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.right <= window.innerWidth }))
      await shot(page, 'mobile-390_calendar-open')
      await dialog.getByRole('button', { name: 'Next month' }).click()
      await page.waitForTimeout(1500)
      record('mobile-390 calendar: next month asks the API once more', calendarCalls.length === 2, `${calendarCalls.length} calls`)
      await dialog.getByRole('button', { name: 'Previous month' }).click()
      await page.waitForTimeout(800)
      record('mobile-390 calendar: an already loaded month is not requested again', calendarCalls.length === 2, `${calendarCalls.length} calls`)
      // Choose a future day: the card lists that day (real API: none).
      const day = dialog.locator('button:not([disabled])').filter({ hasText: /^\d+$/ }).last()
      await day.click()
      await page.getByText(/No sessions are open for online booking on \S/).waitFor({ timeout: 15000 })
      record('mobile-390 date chosen: lists that day (none) and offers clearing it', (await page.getByRole('button', { name: 'Clear date' }).count()) === 1)
      record('mobile-390 calendar flow: no page/console errors', problems.length === 0, problems.join(' | '))
      await context.close()
    }

    // Simulated failures: GET /sessions 503 hides the card on location pages; the calendar 503 explains itself.
    {
      const { context, page, problems } = await newPage(browser, vp('laptop-1366'))
      await page.route('**/api/v1/sessions?**', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'Simulated outage' } }) }))
      await page.route('**/api/v1/availability/calendar?**', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'Simulated outage' } }) }))
      await page.goto(`${SITE}/locations/kovalam`, { waitUntil: 'domcontentloaded' })
      // Since 818f8f2 GET /sessions runs only for a chosen day; its failure is explained in the card.
      await page.locator('section[aria-labelledby="upcoming-sessions"] button[aria-haspopup="dialog"]').click()
      const outageDialog = page.getByRole('dialog', { name: 'Choose a date' })
      await outageDialog.getByText(/We couldn’t check sessions|No sessions listed online|Sessions available/).waitFor({ timeout: 15000 })
      await outageDialog.locator('button:not([disabled])').filter({ hasText: /^\d+$/ }).last().click()
      await page.getByText('We couldn’t check this day. Please try again.').waitFor({ timeout: 15000 })
      record('laptop-1366 /sessions 503: the card says the day couldn’t be checked, page still works', (await page.locator('#book').count()) === 1)
      record('laptop-1366 simulated outage: no page errors', problems.filter((problem) => problem.startsWith('pageerror')).length === 0, problems.join(' | '))
      await context.close()
    }

    // Page 1 of /book asks for the guest's contact details before Continue (test values only; nothing is booked).
    const fillDetails = async (page) => {
      await page.getByLabel('Your name').fill('QA Test')
      await page.getByLabel('WhatsApp number').fill('98765 43210')
      await page.getByLabel(/^Email/).fill('qa@example.test')
    }

    // /book: pages 1–2 come from the API (GET /locations, GET /locations/{slug}/activities, GET /availability/calendar).
    // The expected values are read from the API answers the page itself received, so no data is hard-coded here.
    for (const viewport of VIEWPORTS) {
      const { context, page, problems } = await newPage(browser, viewport)
      const answers = {}
      const calendarCalls = []
      page.on('response', async (response) => {
        const url = new URL(response.url())
        if (url.pathname.endsWith('/availability/calendar')) calendarCalls.push(url.search)
        if (/\/api\/v1\/locations(\/[^/]+\/activities)?$/.test(url.pathname) && response.ok()) answers[url.pathname.replace(/^.*\/api\/v1/, '')] = (await response.json()).data
      })
      await page.goto(`${SITE}/book?location=kovalam&activity=kayaking&people=2`, { waitUntil: 'domcontentloaded' })
      await page.getByRole('heading', { name: 'Your details' }).waitFor({ timeout: 30000 })
      record(`${viewport.name} /book: no demo banner (live mode)`, (await page.getByText('Demonstration data.').count()) === 0)
      record(`${viewport.name} /book: starter link applied (kayaking added)`, (await page.getByText('Kayaking added').count()) === 1)

      // Step 1 locations = the API's operating locations that offer an available activity, in the API's order.
      const offered = (slug) => (answers[`/locations/${slug}/activities`] ?? []).filter((row) => row.availabilityStatus === 'available')
      const apiLocations = (answers['/locations'] ?? []).filter((row) => row.operatingStatus === 'operating' && offered(row.slug).length)
      const shown = await page.locator('input[name="booking-location"]').evaluateAll((inputs) => inputs.map((input) => input.value))
      record(`${viewport.name} /book step 1: locations are exactly the API's`, apiLocations.length > 0 && JSON.stringify(shown) === JSON.stringify(apiLocations.length > 1 ? apiLocations.map((row) => row.slug) : []), `${shown.join(', ')}`)
      record(`${viewport.name} /book step 1: no built-in-only location (Muziris–North Paravur)`, (await page.getByText('Muziris–North Paravur').count()) === 0)

      // Dates: the calendar is asked for this location; each chip carries its state; today's state is explained.
      await page.locator('label[data-day-state]').first().waitFor({ timeout: 15000 })
      const states = await page.locator('input[name="booking-date"]').evaluateAll((inputs) => inputs.map((input) => input.closest('label')?.dataset.dayState ?? ''))
      record(`${viewport.name} /book dates: GET /availability/calendar for this location`, calendarCalls.some((search) => search.includes('location=kovalam')), calendarCalls.join(' '))
      record(`${viewport.name} /book dates: every date chip has a calendar state`, states.length === 9 && states.every((state) => ['available', 'full', 'closed', 'none'].includes(state)), states.join(','))
      if (states.every((state) => state === 'none' || state === 'closed')) {
        record(`${viewport.name} /book dates: real data (no sessions) → says no times in the next 9 days`, (await page.getByText(/No times are open online in the next 9 days/).count()) === 1)
        record(`${viewport.name} /book dates: said once, not repeated for the chosen date`, (await page.getByText('No times are open online on this date.', { exact: false }).count()) === 0)
      }
      record(`${viewport.name} /book step 1: contact fields are on page 1`, (await page.getByLabel('Your name').count()) === 1 && (await page.getByLabel('WhatsApp number').count()) === 1)
      record(`${viewport.name} /book step 1: two pages only`, (await page.locator('nav[aria-label="Booking progress"] li').count()) === 2)
      record(`${viewport.name} /book step 1: no horizontal overflow`, await noHorizontalOverflow(page))
      await shot(page, `${viewport.name}_book-details`)

      const next = page.getByRole('button', { name: /^Continue/ })
      await next.click()
      record(`${viewport.name} /book: Continue with empty contact details is blocked`, (await page.getByText('Enter your name.').count()) === 1 && (await page.getByRole('heading', { name: 'Your details' }).count()) === 1)
      await fillDetails(page)
      await next.click()
      await page.getByRole('heading', { name: 'Choose & book' }).waitFor()
      // Step 2 rows = the API offerings at Kovalam, with their price, duration, minimum age and people limits.
      const rows = await page.locator('article h3').allInnerTexts()
      const kovalam = offered('kovalam')
      record(`${viewport.name} /book step 2: activities are exactly the API's for this location`, JSON.stringify(rows) === JSON.stringify(kovalam.map((row) => row.activity.name.trim())), rows.join(', '))
      const kayak = kovalam.find((row) => row.activity.slug === 'kayaking')
      if (kayak) {
        const row = await page.locator('article', { has: page.getByRole('heading', { name: kayak.activity.name.trim() }) }).innerText()
        const price = Number(kayak.price ?? 0)
        record(`${viewport.name} /book step 2: kayaking shows the API price per person`, price ? row.toLowerCase().includes(`${money(price)} / person`) : /Price on request/i.test(row), row.replace(/\s+/g, ' ').slice(0, 160))
        record(`${viewport.name} /book step 2: shows minimum age and people limits from the API`, (!kayak.activity.minimumAge || row.includes(`Ages ${kayak.activity.minimumAge}+`)) && (!kayak.maxParticipants || row.includes(`${kayak.maxParticipants} people`)))
      }
      record(`${viewport.name} /book step 2: no built-in-only activity (Canoeing, Stand-up paddleboarding)`, !rows.some((name) => /canoe|paddleboard/i.test(name)))
      record(`${viewport.name} /book step 2: no horizontal overflow`, await noHorizontalOverflow(page))
      await shot(page, `${viewport.name}_book-activities`)
      // Times are on the same page, under the added activity.
      await page.getByText(/No times are open online for kayaking on this date/).waitFor({ timeout: 15000 })
      record(`${viewport.name} /book times: real API → "no times open" for kayaking`, true)
      record(`${viewport.name} /book times: price bar asks to choose times`, (await page.getByText('Choose times').count()) >= 1)
      record(`${viewport.name} /book times: no horizontal overflow`, await noHorizontalOverflow(page))
      await shot(page, `${viewport.name}_book-times-empty`)
      record(`${viewport.name} /book: terms are accepted by confirming (no checkbox)`, (await page.locator('input[type="checkbox"]').count()) === 0 && (await page.getByText(/By confirming, you/).count()) === 1)
      // Never press Confirm with a time chosen: that would create a real booking.
      if ((await page.locator('button[aria-pressed="true"]', { hasText: /places/ }).count()) === 0) {
        await page.getByRole('button', { name: /^Confirm/ }).click()
        await page.getByText('Choose a time.').waitFor({ timeout: 5000 })
        record(`${viewport.name} /book: Confirm without a time is blocked ("Choose a time.")`, (await page.getByRole('heading', { name: 'Choose & book' }).count()) === 1)
      } else {
        record(`${viewport.name} /book: a time is selected, Confirm not pressed (would book)`, true)
      }
      record(`${viewport.name} /book: no page/console errors`, problems.length === 0, problems.join(' | '))
      await context.close()
    }

    // /book: changing location clears the times, keeps only what the new location offers, and clears a date that
    // has no times there (real data: no date has times, so the date is cleared).
    {
      const { context, page, problems } = await newPage(browser, vp('mobile-360'))
      await page.goto(`${SITE}/book?location=kovalam&activity=kayaking&people=2`, { waitUntil: 'domcontentloaded' })
      await page.getByRole('heading', { name: 'Your details' }).waitFor({ timeout: 30000 })
      const others = page.locator('input[name="booking-location"]:not(:checked)')
      if (await others.count()) {
        const target = await others.first().evaluate((input) => input.closest('label')?.innerText.trim())
        await others.first().evaluate((input) => input.closest('label')?.click())
        const notice = page.locator('p[role="status"]', { hasText: /has no times open online at|removed because/ })
        await notice.first().waitFor({ timeout: 15000 })
        const text = await notice.first().innerText()
        record(`mobile-360 /book change location → ${target}: date without times there is cleared, with a notice`, /has no times open online at/.test(text) ? (await page.locator('input[name="booking-date"]:checked').count()) === 0 : true, text)
        await page.getByRole('button', { name: /^Continue/ }).click()
        record('mobile-360 /book after clearing: Continue asks for a date', (await page.getByText('Choose a date.').count()) === 1 || !/has no times open online/.test(text))
        await shot(page, 'mobile-360_book-location-changed')
      } else {
        record('mobile-360 /book change location: only one location in the API (skipped)', true)
      }
      record('mobile-360 /book change location: no page/console errors', problems.length === 0, problems.join(' | '))
      await context.close()
    }

    // /book from links the API can't book: an activity not offered there, and a location not taking bookings.
    {
      const { context, page, problems } = await newPage(browser, vp('desktop-1920'))
      await page.goto(`${SITE}/book?location=kovalam&activity=canoeing`, { waitUntil: 'domcontentloaded' })
      await page.getByRole('heading', { name: 'Your details' }).waitFor({ timeout: 30000 })
      record('desktop-1920 /book?activity=canoeing: says it isn’t bookable online here, adds nothing', (await page.getByText(/Canoeing isn’t bookable online at/).count()) === 1 && (await page.getByText('Canoeing added').count()) === 0)
      await page.goto(`${SITE}/book?location=muziris-north-paravur`, { waitUntil: 'domcontentloaded' })
      await page.evaluate(() => sessionStorage.clear())
      await page.reload({ waitUntil: 'domcontentloaded' })
      await page.getByRole('heading', { name: 'Your details' }).waitFor({ timeout: 30000 })
      record('desktop-1920 /book?location=muziris-north-paravur: says that location isn’t taking online bookings', (await page.getByText(/That location isn’t taking online bookings right now/).count()) === 1)
      record('desktop-1920 /book unbookable links: no page/console errors', problems.length === 0, problems.join(' | '))
      await context.close()
    }

    // /book with the catalogue failing: an error with "Try again" (no built-in choices); Try again recovers.
    {
      const { context, page, problems } = await newPage(browser, vp('mobile-360'))
      await page.route('**/api/v1/locations**', outage)
      await page.goto(`${SITE}/book`, { waitUntil: 'domcontentloaded' })
      await page.getByText('We couldn’t load our locations and activities just now.').waitFor({ timeout: 30000 })
      record('mobile-360 /book GET /locations 503: error with Try again, no booking choices shown', (await page.getByRole('button', { name: 'Try again' }).count()) === 1 && (await page.locator('input[name="booking-location"]').count()) === 0)
      await shot(page, 'mobile-360_book-catalogue-error')
      await page.unroute('**/api/v1/locations**')
      await page.getByRole('button', { name: 'Try again' }).click()
      await page.getByRole('heading', { name: 'Your details' }).waitFor({ timeout: 30000 })
      record('mobile-360 /book Try again: loads the API choices', true)
      record('mobile-360 /book catalogue outage: no page errors', problems.filter((problem) => problem.startsWith('pageerror')).length === 0, problems.join(' | '))
      await context.close()
    }

    // Activity pages: "Book" only where the API confirms the activity at a location (built-in pairings can't be booked).
    {
      const { context, page } = await newPage(browser, vp('desktop-1920'))
      await page.goto(`${SITE}/activities/guided-trails`, { waitUntil: 'domcontentloaded' })
      await page.waitForLoadState('load')
      const links = await page.locator('a[href^="/book?location="]').count()
      record('desktop-1920 /activities/guided-trails (not in the API): no per-location booking links', links === 0, `${links} links`)
      await context.close()
    }

    // /book with GET /sessions failing: page 2 offers a retry for the times.
    {
      const { context, page } = await newPage(browser, vp('mobile-390'))
      await page.route('**/api/v1/sessions?**', (route) => route.fulfill({ status: 503, contentType: 'application/json', body: JSON.stringify({ success: false, error: { code: 'SERVICE_UNAVAILABLE', message: 'Simulated outage' } }) }))
      await page.goto(`${SITE}/book?location=kovalam&activity=kayaking`, { waitUntil: 'domcontentloaded' })
      await page.getByRole('heading', { name: 'Your details' }).waitFor({ timeout: 30000 })
      await fillDetails(page)
      await page.getByRole('button', { name: /^Continue/ }).click()
      await page.getByText('We couldn’t load times for this date.').waitFor({ timeout: 15000 })
      record('mobile-390 /book /sessions 503: "couldn’t load times" with Try again', (await page.getByRole('button', { name: 'Try again' }).count()) === 1)
      await shot(page, 'mobile-390_book-times-error')
      await context.close()
    }

    // Security: across every page above, the site never called the webhook and never put a token in a URL.
    record('security: the website never requested /payments/webhook', !requests.some((request) => request.url.includes('/payments/webhook')))
    // The test's booking token must never appear in any URL (it lives in the #fragment, which browsers never send),
    // and X-Booking-Token may only go to the API. (Presigned image URLs carry an unrelated X-Amz-Security-Token.)
    const bookingToken = 'qa'.repeat(21) + 'x'
    record('security: the booking token never appeared in a request URL', !requests.some((request) => request.url.includes(bookingToken)))
    const apiOrigin = requests.find((request) => request.url.includes('/api/v1/'))?.url.split('/api/v1/')[0]
    const tokenRequests = requests.filter((request) => request.headers['x-booking-token'])
    record('security: X-Booking-Token sent only to the API', tokenRequests.length > 0 && tokenRequests.every((request) => request.url.startsWith(`${apiOrigin}/api/v1/bookings/`)), `${tokenRequests.length} requests`)
    record('security: no request to Razorpay without a real order (checkout script loads only on Pay)', !requests.some((request) => request.url.includes('razorpay.com')))
  } finally {
    await browser.close()
  }
  const failed = results.filter((result) => !result.ok)
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
  process.exitCode = failed.length ? 1 : 0
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
