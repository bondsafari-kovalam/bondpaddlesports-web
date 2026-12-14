/**
 * Browser checks of the Academy learner portal against a running site, its /api/academy proxy and a LOCAL API.
 *
 *   SITE_URL=http://localhost:3000 FREE_COURSE=private-coaching PRICED_COURSE=paddle-safer \
 *   BACKEND_LOG=<path to the local API's log> node tests/e2e/academy-learner.mjs [screenshot dir]
 *
 * Needs: a local API with Razorpay NOT configured and local (MinIO) storage; FREE_COURSE an unpriced course and
 * PRICED_COURSE a priced course, both enrolment-open with an upcoming date. BACKEND_LOG (optional) lets the
 * verify-email check read the logged link (local e-mail is log-only).
 *
 * Real: register, sign in/out, unpaid enrolment, document upload to local storage, signed view link, delete,
 * profile edit, cancel, "payments disabled" for a priced course. Mocked in the browser only (no gateway, no API):
 * Razorpay Checkout and the create-order / verify replies, to check the UI never shows "confirmed" before the API's
 * verification succeeds. Never uses real payments.
 */
import { mkdirSync, readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require(process.env.PLAYWRIGHT_MODULE ?? path.resolve('../bondpaddlesports-admin/node_modules/playwright'))

const SITE = (process.env.SITE_URL ?? 'http://localhost:3000').replace(/\/$/, '')
const FREE = process.env.FREE_COURSE ?? 'private-coaching'
const PRICED = process.env.PRICED_COURSE ?? 'paddle-safer'
const SHOTS = process.argv[2]
if (SHOTS) mkdirSync(SHOTS, { recursive: true })

const VIEWPORTS = [
  { name: 'desktop-1440', width: 1440, height: 900 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'mobile-390', width: 390, height: 844 },
]

const results = []
const record = (name, ok, detail = '') => {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`)
}
const requests = []

async function newPage(browser, viewport, context) {
  context ??= await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } })
  const page = await context.newPage()
  const problems = []
  page.on('pageerror', (error) => problems.push(`pageerror: ${error.message}`))
  page.on('console', (message) => {
    // Expected 4xx replies (signed-out checks, wrong password) are logged by the browser as failed resources.
    if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) problems.push(`console: ${message.text().slice(0, 200)}`)
  })
  page.on('request', (request) => requests.push({ url: request.url(), method: request.method() }))
  if (STORAGE_CORS_SHIM) await shimStorageCors(page)
  return { context, page, problems }
}

/**
 * LOCAL ONLY: the dev MinIO allows browser uploads only from the admin panel's origin (MINIO_API_CORS_ALLOW_ORIGIN).
 * With STORAGE_CORS_SHIM=<storage origin>, Playwright sends the browser's presigned POST itself (route.fetch has no
 * CORS) and adds the CORS header to the reply. The file still really goes to storage and the API still checks it.
 */
const STORAGE_CORS_SHIM = process.env.STORAGE_CORS_SHIM
async function shimStorageCors(page) {
  await page.route(`${STORAGE_CORS_SHIM}/**`, async (route) => {
    const cors = { 'access-control-allow-origin': SITE, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': '*' }
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    const response = await route.fetch()
    if (process.env.DEBUG_SHIM) console.log('[storage shim]', route.request().method(), response.status(), (await response.text()).slice(0, 300))
    return route.fulfill({ response, headers: { ...response.headers(), ...cors } })
  })
}

const noOverflow = (page) => page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)
async function shot(page, name, fullPage = false) {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), fullPage })
}
const field = (page, label) => page.getByLabel(label, { exact: true })

/** In-memory test PDF (a buffer, so Chromium keeps the bytes in memory and the storage shim can forward them). */
function testPdf() {
  return { name: 'photo-id.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n') }
}

/** Steps 0–2 of the stepper (date, eligibility, learner details). */
async function fillSteps(page, { upload } = {}) {
  await page.locator('label:has(input[name="session"]:not([disabled]))').first().click()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('heading', { name: 'Eligibility' }).waitFor()
  if (upload) await page.locator('input[type="file"]').first().setInputFiles(upload)
  await page.getByLabel(/I have read the entry requirements/).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('heading', { name: 'Learner details' }).waitFor()
  await field(page, 'Date of birth').fill('1994-05-17')
  await field(page, 'Phone').fill('98765 43210')
  await field(page, 'Emergency contact name').fill('Meera Nair')
  await field(page, 'Emergency contact phone').fill('+91 91234 56789')
  await field(page, 'Swimming ability').selectOption('Confident swimmer')
  await page.getByLabel(/I confirm the learner is fit/).check()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('heading', { name: 'Payment' }).waitFor()
}

async function run() {
  const browser = await chromium.launch()
  const email = `web.e2e.${Date.now()}@example.test`
  const password = 'Paddle-Lagoon-Ninety'
  const pdf = testPdf()
  try {
    const desktop = VIEWPORTS[0]
    const { context, page, problems } = await newPage(browser, desktop)

    // ---- signed out -------------------------------------------------------------------------------------------------
    await page.goto(`${SITE}/account/courses`, { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { name: 'Sign in to see your courses' }).waitFor({ timeout: 60000 })
    record('signed out: My courses asks to sign in', await page.getByRole('link', { name: 'Sign in' }).first().isVisible())
    await page.goto(`${SITE}/academy/enrolment/${FREE}`, { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { name: 'Sign in to enrol' }).waitFor({ timeout: 60000 })
    record('signed out: enrolment asks to sign in first', true)

    // ---- register ---------------------------------------------------------------------------------------------------
    await page.getByRole('link', { name: 'Create an account' }).click()
    await page.waitForURL(/\/academy\/register\?next=/, { timeout: 60000 })
    await page.getByRole('button', { name: 'Create account' }).click()
    record('register: required fields are checked', await page.getByText('Enter your full name.').isVisible() && await page.getByText('Enter a valid email address.').isVisible())
    await field(page, 'Full name').fill('Asha Learner')
    await field(page, 'Email').fill(email)
    await field(page, 'Password').fill('short')
    await page.getByRole('button', { name: 'Create account' }).click()
    record('register: password policy shown before sending', await page.getByText(/at least 10 characters/).first().isVisible())
    await field(page, 'Password').fill(password)
    await page.getByRole('button', { name: 'Create account' }).click()
    await page.waitForURL(`**/academy/enrolment/${FREE}`, { timeout: 60000 })
    record('register: account created and returned to the enrolment', true)
    const cookies = await context.cookies()
    const session = cookies.find((cookie) => cookie.name === 'bond_learner_session')
    record('session cookie is HttpOnly, SameSite=Lax, scoped to /api/academy', !!session && session.httpOnly && session.sameSite === 'Lax' && session.path === '/api/academy')
    record('session token is not readable by page scripts', !(await page.evaluate(() => document.cookie)).includes('bond_learner_session'))
    record('session token not kept in web storage', await page.evaluate(() => !JSON.stringify({ ...localStorage, ...sessionStorage }).match(/[A-Za-z0-9_-]{43}/)))

    // ---- unpaid enrolment with a document ---------------------------------------------------------------------------
    await page.getByRole('heading', { name: 'Course & date' }).waitFor()
    await shot(page, 'enrolment-step1-desktop-1440')
    await fillSteps(page, { upload: pdf })
    await page.getByLabel(/I accept the booking terms/).check()
    await shot(page, 'enrolment-step4-desktop-1440')
    await page.getByRole('button', { name: 'Submit enrolment' }).click()
    await page.getByRole('heading', { name: 'Confirmation' }).waitFor({ timeout: 60000 })
    const confirmation = await page.locator('[role="status"]').first().innerText()
    record('enrolment: created with an API reference', /Enrolment reference\s+[A-Z0-9-]{6,}/.test(confirmation), confirmation.split('\n').slice(0, 2).join(' '))
    record('enrolment: unpriced course shows "Awaiting review" (no payment)', /Awaiting review/i.test(confirmation) && /No payment needed/.test(confirmation))
    record('enrolment: selected document uploaded to storage', /1 uploaded/.test(confirmation))
    await shot(page, 'enrolment-confirmation-desktop-1440')

    // ---- already enrolled: a second attempt reuses the enrolment ------------------------------------------------------
    // ---- priced course while online payment is off --------------------------------------------------------------------
    await page.goto(`${SITE}/academy/enrolment/${PRICED}`, { waitUntil: 'domcontentloaded' })
    await page.getByRole('heading', { name: 'Course & date' }).waitFor({ timeout: 60000 })
    await fillSteps(page)
    await page.getByLabel(/I accept the booking terms/).check()
    await page.getByRole('button', { name: 'Pay securely' }).click()
    const alert = page.getByRole('alert').filter({ hasText: 'Online payment isn’t available yet' })
    await alert.waitFor({ timeout: 30000 })
    record('payments off: priced enrolment shows the graceful message', await alert.isVisible())
    await shot(page, 'enrolment-payments-disabled-desktop-1440')

    // ---- dashboard ------------------------------------------------------------------------------------------------------
    await page.goto(`${SITE}/account/courses`, { waitUntil: 'domcontentloaded' })
    await page.getByText('Hello,').waitFor({ timeout: 60000 })
    const dash = await page.locator('main').innerText()
    record('dashboard: shows the learner and the enrolment', dash.includes('Asha Learner') && dash.includes('Private coaching'))
    record('dashboard: no enrolment created for the priced course (payments off)', !dash.includes('Paddle Safer'))
    record('dashboard: verify-email banner offered', dash.includes('Please verify your email address'))
    record('dashboard: progress is labelled as based on course dates', dash.includes('Based on course dates'))
    await shot(page, 'dashboard-desktop-1440', true)

    // View the uploaded document through a signed link (opens a new tab).
    const popupPromise = context.waitForEvent('page')
    const linkReply = page.waitForResponse((response) => /\/api\/academy\/documents\/[0-9a-f-]+\/file/.test(response.url()))
    await page.getByRole('button', { name: /^View / }).first().click()
    const reply = await linkReply
    const link = await reply.json()
    const popup = await popupPromise
    record('documents: view uses a short-lived signed link from the API', reply.status() === 200 && /X-Amz-Signature=/.test(link.data?.url ?? ''), new URL(link.data?.url ?? 'http://x').host)
    await popup.close()

    // Upload another document from the dashboard, then delete it.
    await page.locator('section[aria-labelledby="documents"] input[type="file"]').setInputFiles(pdf)
    await page.getByRole('button', { name: 'Upload', exact: true }).click()
    await page.getByText(/uploaded\. The Academy team will review it\./).waitFor({ timeout: 30000 })
    const deleteButtons = page.getByRole('button', { name: /^Delete / })
    const before = await deleteButtons.count()
    record('documents: upload from the dashboard', before >= 2, `${before} documents`)
    page.once('dialog', (dialog) => dialog.accept())
    await deleteButtons.first().click()
    await page.waitForFunction((count) => document.querySelectorAll('button[aria-label^="Delete "]').length === count - 1, before, { timeout: 30000 })
    record('documents: delete', true)

    // Profile edit.
    const profile = page.locator('section[aria-labelledby="profile"]')
    await profile.getByLabel('City').fill('Thiruvananthapuram')
    await profile.getByRole('button', { name: 'Save details' }).click()
    await profile.getByText('Your details were saved.').waitFor({ timeout: 30000 })
    record('profile: saved through PATCH /learners/profile', true)

    // Cancel the unpaid enrolment.
    page.once('dialog', (dialog) => dialog.accept())
    await page.getByRole('button', { name: 'Cancel enrolment' }).first().click()
    await page.locator('section[aria-labelledby="past"]').getByText('Cancelled').first().waitFor({ timeout: 30000 })
    record('enrolment: learner can cancel an unpaid enrolment', true)

    // Responsive checks of the signed-in dashboard.
    for (const viewport of VIEWPORTS.slice(1)) {
      const { page: small, problems: smallProblems } = await newPage(browser, viewport, context)
      await small.setViewportSize({ width: viewport.width, height: viewport.height })
      await small.goto(`${SITE}/account/courses`, { waitUntil: 'domcontentloaded' })
      await small.getByText('Hello,').waitFor({ timeout: 60000 })
      record(`${viewport.name} dashboard: no horizontal overflow`, await noOverflow(small))
      await shot(small, `dashboard-${viewport.name}`, true)
      await small.goto(`${SITE}/academy/enrolment/${FREE}`, { waitUntil: 'domcontentloaded' })
      await small.getByRole('heading', { name: 'Course & date' }).waitFor({ timeout: 60000 })
      record(`${viewport.name} enrolment: no horizontal overflow`, await noOverflow(small))
      await shot(small, `enrolment-step1-${viewport.name}`)
      record(`${viewport.name} signed-in pages: no page/console errors`, smallProblems.length === 0, smallProblems.join(' | '))
      await small.close()
    }

    // ---- sign out / sign in ---------------------------------------------------------------------------------------------
    await page.goto(`${SITE}/account/courses`, { waitUntil: 'domcontentloaded' })
    await page.getByRole('button', { name: 'Sign out' }).click()
    await page.getByRole('heading', { name: 'Sign in to see your courses' }).waitFor({ timeout: 30000 })
    record('sign out: cookie cleared and dashboard locked', !(await context.cookies()).some((cookie) => cookie.name === 'bond_learner_session'))

    await page.goto(`${SITE}/academy/login`, { waitUntil: 'networkidle' })
    await field(page, 'Email').fill(email)
    await field(page, 'Password').fill('Wrong-Password-123')
    await page.getByRole('button', { name: 'Sign in' }).click()
    const loginError = page.locator('main form [role="alert"]').first()
    await loginError.waitFor({ timeout: 30000 })
    record('sign in: wrong password shows a generic error', /incorrect|invalid|couldn’t sign you in/i.test(await loginError.innerText()), await loginError.innerText())
    await shot(page, 'login-error-desktop-1440')
    await field(page, 'Password').fill(password)
    await page.getByRole('button', { name: 'Sign in' }).click()
    await page.waitForURL('**/account/courses', { timeout: 60000 })
    await page.getByText('Hello,').waitFor({ timeout: 60000 })
    record('sign in: returns to My courses', true)

    // ---- verify e-mail (local e-mail is log-only: read the link from the API log) ---------------------------------------
    if (process.env.BACKEND_LOG) {
      const lines = readFileSync(process.env.BACKEND_LOG, 'utf8').split('\n').filter((line) => line.includes(email) && line.includes('verify-email?token='))
      const token = lines.at(-1)?.match(/verify-email\?token=([A-Za-z0-9_-]{43})/)?.[1]
      if (token) {
        await page.goto(`${SITE}/academy/verify-email?token=${token}`, { waitUntil: 'domcontentloaded' })
        await page.getByText('Your email address is verified.').waitFor({ timeout: 30000 })
        record('verify email: link from the e-mail verifies the address', true)
        await page.goto(`${SITE}/account/courses`, { waitUntil: 'domcontentloaded' })
        await page.getByText('Hello,').waitFor({ timeout: 60000 })
        record('verify email: banner gone after verification', !(await page.locator('main').innerText()).includes('Please verify your email address'))
      } else record('verify email: link found in the API log', false)
    }
    await page.goto(`${SITE}/academy/verify-email?token=bad`, { waitUntil: 'domcontentloaded' })
    record('verify email: invalid link explained', await page.getByText(/invalid or has expired/).first().isVisible({ timeout: 30000 }))
    await page.goto(`${SITE}/academy/reset-password?token=bad`, { waitUntil: 'domcontentloaded' })
    record('reset password: invalid link explained', await page.getByText(/invalid or has expired/).first().isVisible({ timeout: 30000 }))
    await page.goto(`${SITE}/academy/forgot-password`, { waitUntil: 'networkidle' })
    await field(page, 'Email').fill(email)
    await page.getByRole('button', { name: 'Send reset link' }).click()
    await page.getByText(/If an account uses this e-mail/).waitFor({ timeout: 30000 })
    record('forgot password: neutral confirmation', true)

    record('desktop learner flow: no page/console errors', problems.length === 0, problems.join(' | '))
    await context.close()

    // ---- payment UI with mocked Checkout + API replies (no gateway, no real payment) -----------------------------------
    for (const verifyOk of [true, false]) {
      const { context: mockContext, page: mock } = await newPage(browser, VIEWPORTS[2])
      const enrolment = (status, paymentStatus, paid) => ({
        id: '11111111-2222-4333-8444-555555555555', reference: 'ENR-MOCK01', status, paymentStatus, paymentOption: 'full',
        course: { id: 'c', slug: PRICED, name: 'Mock course', level: 'personal_award', isProfessional: false },
        batch: { id: 'b', campus: 'kovalam', startDate: '2027-03-10', endDate: null },
        amounts: { currency: 'INR', totalMinor: '150000', depositMinor: null, amountPaidMinor: paid, refundedMinor: '0', balanceDueMinor: paid === '0' ? '150000' : '0' },
        balanceDueDate: null, holdExpiresAt: status === 'payment_pending' ? new Date(Date.now() + 30 * 60000).toISOString() : null,
        nextPayment: status === 'payment_pending' ? { purpose: 'full', amountMinor: '150000' } : null,
        requiredDocuments: ['identity_proof'], documents: [], student: { fullName: 'Mock', email: 'mock@example.test', phone: '+919876543210' },
        statusReason: null, createdAt: new Date().toISOString(), confirmedAt: null, cancelledAt: null,
      })
      const json = (body, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify(body) })
      await mock.route('**/api/academy/learners/profile', (route) => route.fulfill(json({ success: true, data: { id: 'l', email: 'mock@example.test', emailVerified: true, fullName: 'Mock Learner', phone: '+919876543210', dateOfBirth: '1990-01-01', city: null, emergencyContact: { name: 'A B', phone: '+919876543211' }, marketingOptIn: false, createdAt: new Date().toISOString() } })))
      await mock.route('**/api/academy/enrolments', (route) => route.fulfill(json({ success: true, data: enrolment('payment_pending', 'unpaid', '0') }, 201)))
      await mock.route('**/api/academy/payments/create-order', (route) => route.fulfill(json({ success: true, data: { reused: false, paymentId: 'p', checkout: { provider: 'razorpay', keyId: 'rzp_test_mock', orderId: 'order_mock', amount: 150000, amountMinor: '150000', currency: 'INR', name: 'Bond Safari Academy', description: 'Mock', prefill: { name: 'Mock', email: 'mock@example.test', contact: '+919876543210' }, notes: {} } } }, 201)))
      let verifyCalled = false
      await mock.route('**/api/academy/payments/verify', (route) => {
        verifyCalled = true
        return route.fulfill(verifyOk ? json({ success: true, data: { outcome: 'applied', payment: {}, enrolment: enrolment('confirmed', 'paid', '150000') } }) : json({ success: false, error: { code: 'PAYMENT_VERIFICATION_FAILED', message: 'Payment verification failed' } }, 400))
      })
      await mock.addInitScript(() => {
        window.Razorpay = function (options) {
          return { on() {}, open() { setTimeout(() => options.handler({ razorpay_order_id: 'order_mock', razorpay_payment_id: 'pay_mock', razorpay_signature: 'sig_mock' }), 50) } }
        }
      })
      await mock.goto(`${SITE}/academy/enrolment/${PRICED}`, { waitUntil: 'domcontentloaded' })
      await mock.getByRole('heading', { name: 'Course & date' }).waitFor({ timeout: 60000 })
      await fillSteps(mock)
      await mock.getByLabel(/I accept the booking terms/).check()
      await mock.getByRole('button', { name: 'Pay securely' }).click()
      await mock.getByRole('heading', { name: 'Confirmation' }).waitFor({ timeout: 30000 })
      const text = await mock.locator('[role="status"]').first().innerText()
      if (verifyOk) {
        record('mocked payment: confirmed only after the API verified it', verifyCalled && /Payment verified/.test(text) && /Confirmed/i.test(text))
        await shot(mock, 'payment-verified-mock-mobile-390')
      } else {
        record('mocked payment: Checkout success alone never shows "confirmed"', verifyCalled && !/Payment verified/.test(text) && /Awaiting payment/i.test(text) && /couldn’t confirm your payment yet/.test(text))
        await shot(mock, 'payment-verify-failed-mock-mobile-390')
      }
      await mockContext.close()
    }

    // ---- the site never calls the webhook ----------------------------------------------------------------------------------
    record('the website never calls the payment webhook', !requests.some((request) => /payments\/webhook/.test(request.url)))
    record('browser never calls the API host directly for learner calls', !requests.some((request) => /:3002\/api\/v1\/academy\/(learners|enrolments|payments|documents)/.test(request.url)))
  } finally {
    await browser.close()
  }
  const failed = results.filter((result) => !result.ok)
  console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
  if (failed.length) process.exitCode = 1
}

run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
