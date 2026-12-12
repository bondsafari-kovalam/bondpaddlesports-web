# Bond Paddle Sports: Booking System QA Audit

**Scope:** the live booking integration in this Next.js website (`/book`, `/booking/[reference]`, the sessions card on `/locations/[slug]` and `/activities/[slug]`) against the Bond API at `http://192.168.1.71:3002/api/v1`.
**Date:** 7 December 2026. **Backend source:** not in this workspace (only the website and the admin panel are). Backend checks are therefore limited to the API's published OpenAPI document (`/api/docs`) and its observed behaviour.

> **The most important fact:** the API currently has **0 sessions**, and every calendar day returns `none`. Because of that, **no booking, quote, payment or cancellation has succeeded end to end.** Everything below separates what was **verified** (by tests or real API responses) from what was **only reviewed in code** and what is **not tested**.

---

## A. Executive summary

| Area | Status |
|---|---|
| Frontend integration of all 9 public booking/payment endpoints | **Implemented** |
| Request shapes, headers and error handling vs. the real API | **Verified** (contract tests and probes: every endpoint accepts the website's requests and returns the documented error codes) |
| UI with real (empty) data, on 5 viewports | **Verified** (83/83 browser checks) |
| Successful quote, booking, group booking, payment, cancellation | **Not tested**: needs a bookable session and Razorpay test keys on the backend |
| Razorpay Checkout (test mode) | **Not tested in a browser**: the wrapper is unit-tested with a stand-in; the real checkout window was never opened |
| Production readiness | **Not ready.** See section H for the blockers: no end-to-end run, API not on public HTTPS, webhook unreachable, rate limits, cross-device booking access |

The frontend code is **ready for an end-to-end run in Razorpay Test Mode** as soon as the backend has bookable sessions. The audit found **10 bugs, all fixed** (section D) and **15 open issues**, mostly backend or product decisions (sections D and I).

---

## B. Feature audit

Legend: **Verified** = exercised by a test or real API response · **Partial** = some paths verified · **Code-reviewed** = read but not run · **Not tested** · **Broken**

| Feature | Where | Status | Notes |
|---|---|---|---|
| Upcoming sessions card (location page) | `components/booking/upcoming-sessions.tsx` | **Partial** | Empty state, loading and outage (card hides itself) verified in the browser. A list with real sessions has not been seen. |
| Upcoming sessions card (activity page, all locations) | same | **Partial** | As above. |
| Availability calendar (dots) | `components/booking/date-picker.tsx`, `store/availability.store.ts` | **Partial** | Verified: one request per month, no repeat for a loaded month, popup fits 390 px, "no sessions this month" text. **Not tested:** teal (available) and grey (full) dots, because there is no real data to show them. |
| Choosing a date → that day's sessions | upcoming-sessions | **Partial** | Verified with real data ("no sessions on this day" plus a clear button). |
| Session quote panel (party size −/+) | `components/booking/session-quote.tsx` | **Code-reviewed** | Needs a real session. 350 ms debounce, limits and error messages reviewed; error-message mapping unit-tested. |
| `/book` live times per activity | `components/booking/group-booking.tsx`, `use-live-booking.ts` | **Partial** | Verified: real API → "No times are open online for kayaking"; Continue blocked with "Choose a time."; a `/sessions` 503 shows "Try again". **Not tested:** picking a real time. |
| `/book` validation (time required, min/max per booking, seats, email required, E.164 phone, name) | `lib/group-booking.ts` | **Verified** (unit) | 7 tests. |
| Live price summary (quote per activity, total, deposit, balance) | group-booking.tsx, `lib/booking-status.ts` | **Partial** | Summing is exact (BigInt) and unit-tested; the UI with real quotes is not tested. |
| Single booking (`POST /bookings`) | `lib/group-booking-service.ts` | **Partial** | Body shape verified against the API (404 only because the session doesn't exist). No booking created. |
| Group booking (`POST /bookings/group`) | same | **Partial** | As above. All-or-nothing behaviour is the backend's (documented), not tested. |
| Idempotency-Key | `lib/booking-token.ts` | **Verified** (unit plus API) | The API requires it (400 without). Same body → same key, also after a reload; changed body → new key; UUID v4 also on plain-HTTP origins. **Not tested:** the API's replay behaviour (needs a real booking). |
| Booking page: status, amounts, hold countdown | `components/booking/booking-manage.tsx` | **Partial** | No-access, wrong-token (404) and `#token` handling verified in the browser. Display of a real booking not tested. |
| Razorpay order → Checkout → verify | `lib/razorpay.ts`, booking-manage | **Partial** | Unit: Checkout gets exactly the server's key, order id, amount and currency; paid, dismissed and failed outcomes. API: wrong token → 404; forged signature → `invalid_signature`. **Not tested:** a real test-mode order and payment. |
| Payment recovery (verify fails → poll; webhook confirms) | booking-manage, `lib/booking-status.ts` | **Partial** | Decision logic unit-tested (confirmed / not-confirmed / pending, including an expired hold). The polling UI is not exercised. |
| Cancellation (+ optional reason, refund messaging) | booking-manage | **Partial** | API: wrong token → 404. No real cancellation. |
| Group booking page (`BPG-…`) | booking-manage | **Code-reviewed** | Depends on a member list stored in the browser at booking time (see I-2). |
| Webhook never called by the website | whole site | **Verified** | Browser check across all pages; the endpoint is not in the website's endpoint map (unit test). |

---

## C. API audit

Verified against the OpenAPI document served at `/api/docs` and real responses. "Contract ✓" means the API accepted the website's exact request shape and headers and answered with the documented code. A **success** response could only be observed where data exists.

| Endpoint | Website usage | Contract | Success path | Errors verified against the real API |
|---|---|---|---|---|
| `GET /sessions` | sessions card, `/book` times | ✓ | ✓ envelope + pagination (empty list) | unknown slug → `[]`; range > 62 days → 400; bad slug → 400 |
| `GET /sessions/{id}` | service only (not used in the UI) | ✓ | — | unknown UUID → 404; non-UUID → 400 |
| `GET /availability/calendar` | date picker | ✓ | ✓ one entry per day, states in the enum | missing `from`/`to` → 400; > 93 days → 400; `from` > `to` → 400; `location` optional ✓ |
| `POST /bookings/quote` | quote panel, `/book` summary | ✓ | ✗ (no session) | unknown → 404; `"6d2a…"` → 400 `body.sessionId`; `seats: 0` → 400; **an extra `amount` field → 400 `unrecognized_keys`** (the browser cannot send a price) |
| `POST /bookings` | `/book` Confirm (one activity) | ✓ | ✗ | no Idempotency-Key → 400; local phone → 400 `body.contact.phone`; bad email → 400; terms false → 400 |
| `POST /bookings/group` | `/book` Confirm (2+ activities) | ✓ | ✗ | empty items → 400 |
| `GET /bookings/{reference}` | booking page | ✓ | ✗ | wrong token → 404; **no token → 404** (not 401); `12-12-26` → 400 |
| `POST /bookings/{reference}/cancel` | booking page | ✓ | ✗ | wrong token → 404 |
| `POST /payments/order` | booking page Pay | ✓ | ✗ | wrong token → 404 (booking and group); neither or both references → 400 |
| `POST /payments/verify` | after Checkout | ✓ | ✗ | placeholder signature → 400 `VALIDATION_ERROR`; well-formed forged signature → 400 `PAYMENT_VERIFICATION_FAILED`, `details: { reason: "invalid_signature" }` |
| `POST /payments/webhook` | **never** (Razorpay → backend only) | n/a | n/a | — |

**Headers and CORS:** a preflight from `http://localhost:3000` allows `Content-Type`, `Idempotency-Key` and `X-Booking-Token`, and exposes `Retry-After` and the `RateLimit-*` headers (verified).
**Money:** every amount is a minor-unit string. The website formats it with BigInt and never does arithmetic in floating point. Totals come only from server quotes.
**UUIDs:** session ids are taken from the API and never generated. The website only generates UUIDs for the Idempotency-Key.

**Rate limits (measured from the response headers):**

| Group | Endpoints | Limit |
|---|---|---|
| `forms` | `POST /bookings`, `/bookings/group`, `…/cancel` | **10 per hour** |
| `expensive` | `/availability/calendar`, `/payments/order` | 10 per minute |
| default | `/sessions`, `/bookings/quote`, others | 100 per minute |

---

## D. Bugs found

### Fixed during this audit

| # | File | Problem | Impact | Fix |
|---|---|---|---|---|
| D1 | `components/booking/booking-manage.tsx` | During payment-confirmation polling, a single failed status check (e.g. 503) replaced the whole booking page with an error screen. | A guest who had just paid saw "something went wrong" and might pay again. | Background reloads are now quiet: a failure keeps the page as it is. |
| D2 | same | Polling stopped as soon as the booking read `expired`, and told the guest it would be refunded. The API can still `late_confirm` a payment for an expired hold. | Wrong "not confirmed" message for a paid booking. | `confirmationState()` keeps polling through `expired`; it stops only on confirmed, cancelled or refund statuses. Unit-tested. |
| D3 | `components/booking/group-booking.tsx` | The Idempotency-Key was kept only in memory. If Confirm timed out after the server created the booking and the guest reloaded and confirmed again, a new key created a **second booking holding more seats**. | Duplicate seat holds. | The key is kept per request body in `sessionStorage` (`idempotencyKeyFor`; only a hash of the body is stored, never the contact details) and cleared after success. Unit-tested. |
| D4 | `lib/booking-token.ts`, `app/booking/[reference]/page.tsx` | The page assumed references are exactly `BPS-XXXXX-XXXXX` (an invented format based on one example) and upper-cased them. A 400 from the API showed "check your name, email and phone". | Real references in another format would show "not found". | No client-side format check and no case change; the API validates. A 400 or 404 shows "couldn't find this booking". |
| D5 | `components/booking/booking-manage.tsx` | When the hold ran out, the page stayed on "The hold is ending…" forever. | Confusing dead end. | The booking is re-read once, about 2 seconds after the deadline (the API then reports `expired`, and the page offers "Book again"). |
| D6 | `lib/money.ts` | Rupees and paise were added as a floating-point number: amounts above about ₹10¹³ lost a paisa. | Theoretical, but the function claimed to be exact. | Rupees and paise are now formatted separately with BigInt. Unit-tested. |
| D7 | `services/booking.service.ts`, `lib/api/client.ts` | A 429 always said "Wait a moment". Booking and cancelling allow 10 per hour, so the real wait can be about an hour. | Guests retry, fail again and give up. | `Retry-After` is passed through, and the message now gives the wait in minutes and offers to message the team. |
| D8 | booking-manage | Expected outcomes (wrong token or reference, 404) were logged with `console.error`, which shows as an "Issue" in Next's dev overlay and would be reported as errors by any monitoring tool. | Noise. | Only unexpected failures are logged. |
| D9 | `.env.example` | `BOND_API_URL` and `NEXT_PUBLIC_BOND_API_URL` were not documented. | A deployment could ship without the API URL. | Documented, with the HTTPS requirement. |
| D10 | `app/booking/[reference]/page.tsx` | `decodeURIComponent` throws on a stray `%` in the URL. | Server error page. | Safe decode. |

### Open (not fixed: they need a decision or the backend)

| # | Where | Problem | Impact | Recommendation |
|---|---|---|---|---|
| D11 | `lib/group-booking.ts` (`groupLocations`, `groupActivitiesAt`) | `/book` lists locations and activities from the **built-in catalogue**, not the API. It offers canoeing, SUP and `muziris-north-paravur`, which the API doesn't offer (the API has kayaking at 2 locations only). The activities step also shows catalogue prices. | Guests can add something that will never have times, then get stuck at "No times are open". The shown "from" price may differ from the real one (the final total is always the server quote). | Build the options from `GET /locations` and `/locations/{slug}/activities` (already used by the home search: `getSearchLocations`), with the catalogue as a fallback only. |
| D12 | API data | The Kovalam location is named **"kovalam TVM"** in lowercase ("Book kovalam TVM") and has no price ("Price on request"). | Looks unfinished. | Fix the data in the admin panel. |
| D13 | Group booking page | A `BPG-…` page needs the member list saved in the browser at booking time. The API has no documented way to read a group. | Group bookings can't be opened on another device, even with a `#token` link. | Backend: `GET /bookings/group/{groupReference}`, or return the member references in a way the page can look up. |
| D14 | `next.config.mjs` | `typescript.ignoreBuildErrors: true`: `next build` does not typecheck. | Type errors can reach production. | Run `npm run typecheck` in CI (added as a script). Leaving the setting as is (pre-existing, outside the booking scope). |
| D15 | repo | ESLint 9 is installed but there is no `eslint.config.*`. | Lint can't run. | Add a config (e.g. `eslint-config-next`) and decide the rules; not done here, to avoid a repo-wide lint change. |

---

## E. Security findings

| Area | Finding | Severity |
|---|---|---|
| Amounts | The browser never sends a price. The API rejects unknown fields (`amount` → 400) and computes every amount; the Razorpay amount comes only from `POST /payments/order`. ✓ | — |
| Webhook | The website never calls `/payments/webhook` (browser check plus unit test). It is signed with a secret only the backend has. ✓ | — |
| Payment verification | The website sends only Razorpay's three fields. The server checks the HMAC; a forged signature gets `invalid_signature` (verified). ✓ | — |
| Booking token storage | Kept in `localStorage` under `bond:booking-token:<reference>`, for as long as the browser keeps it. Readable by any script on the site, so a cross-site scripting bug would expose booking tokens. There is no Content-Security-Policy. | **Medium.** Add a CSP (allow `checkout.razorpay.com` and the Razorpay iframes). Consider whether the backend should expire tokens or let guests revoke them. |
| Token in URLs | Never in a query string. `#token=` links are read, saved and removed from the address bar; fragments are never sent to servers. `X-Booking-Token` went only to `/api/v1/bookings/*` (browser check, 10 requests). ✓ | — |
| Token in logs | API errors are turned into `ApiError` (message, status, code, requestId, details); request headers are never logged. The dev request log prints URLs and params only. ✓ | — |
| Unauthorized access | Wrong or missing token → 404 for read, cancel and payment order (the API doesn't reveal whether the reference exists). ✓ | — |
| Duplicate bookings | Idempotency-Key per body, kept through reloads (D3). Server-side replay protection is documented but **not observed** (needs a real booking). | Low after the fix |
| Duplicate payments | Pay is disabled while a payment is open or being confirmed; the API reuses one open order per booking (documented); `duplicate_payment` is handled. **Not tested end to end.** | Low |
| Contact data in storage | The `/book` draft (pre-existing) keeps name, phone and email in `sessionStorage` for this tab. The idempotency record stores only a hash. | Low |
| Cross-device access | Only the browser that booked can open the booking, unless the backend sends a link with `#token=` (D13 for groups). | Product decision |
| Shared-IP rate limit | Booking and cancelling allow **10 per hour** per caller. Guests on one hotel Wi-Fi or a mobile carrier's shared address share that limit. | **High for real traffic.** See G. |

---

## F. Testing results (actual runs)

| Check | Command | Result |
|---|---|---|
| TypeScript | `npm run typecheck` | **0 errors** |
| ESLint | `npx eslint …` | **Not runnable**: ESLint 9.39.5 found no `eslint.config.*` (D15) |
| Unit tests (new) | `npm test` (Node test runner via `tsx`) | **41/41 passed**, 12 suites: money and phone, validation, request bodies, quote totals, confirmation states, error messages, rate-limit wording, endpoints, Idempotency-Key, token storage, Razorpay wrapper |
| API contract tests (new) | `BOND_API_URL=… npm run test:contract` | First run **14/16**. The 2 failures were HTTP 429 from the `forms` limit (10/hour), used up by earlier probes, not contract mismatches. The behaviours they cover (phone, email, terms, empty group → 400; cancel with a wrong token → 404) had been confirmed by direct requests just before. Rerun after the hourly window resets for a clean 16/16. |
| Browser tests (new) | `npm run test:e2e` (Playwright 1.65 / Chromium, from the admin panel's install) | **83/83 passed**: 1920, 1366, 768, 390 and 360 px; real API data; only failures simulated (503) |
| Production build | `npm run build` | **Compiled successfully.** Type checking is skipped by config (D14). A second build in a row was **rate-limited by the API** (429 on `/locations`): the build still "succeeded" but prerendered the built-in fallback content (see G-6). |
| End-to-end booking and payment | — | **Not run.** There are no sessions; no booking can be created. |
| Razorpay Test Mode | — | **Not run.** Needs a real order (session plus backend test keys). No payment was made. |

Before this audit the website had **no** test runner, tests or lint config. Existing behaviour was not changed by the test setup (only devDependency `tsx` and scripts were added).

**Visual review** (screenshots at 360/390/768/1366/1920): sessions card, date picker popup, `/book` steps, booking page states. No horizontal overflow at any width; the calendar popup fits 390 px. Not visually reviewed (needs data): session rows, quote panel, price summary, pay and recovery states, cancellation form, the Razorpay window.

---

## G. Backend requirements (still needed)

1. **Bookable sessions** in the admin panel: location activity `available`, price, deposit rule and participant limits configured, in the future. Without these nothing can be booked.
2. **Razorpay Test Mode keys** on the backend (`PAYMENTS_NOT_CONFIGURED` → 503 otherwise). Keep test and live keys in separate environments; never switch to live automatically.
3. **Public HTTPS API.** An HTTPS website cannot call `http://192.168.1.71` from the browser (mixed content), and Razorpay cannot reach a LAN address.
4. **Webhook:** Razorpay Dashboard → Settings → Webhooks → `https://<api-domain>/api/v1/payments/webhook`. Events: `payment.captured`, `order.paid`, `payment.authorized`, `payment.failed`, `refund.processed`, `refund.failed`. Set the webhook secret on the backend (a different secret from the API key secret). Backend source wasn't available, so please confirm:
   - The signature is checked on the **raw** body, in constant time. The docs say so, and an unsigned request is refused.
   - Each `X-Razorpay-Event-Id` is processed once. Documented: `duplicate`.
   - **Out-of-order events**: a late `payment.failed` must never downgrade a booking already confirmed by `payment.captured`; `order.paid` and `payment.captured` for the same payment must confirm once.
   - `payment.authorized` is captured server-side (documented); confirm the auto-capture settings agree.
   - Refund events update `paymentStatus` (`refunded`, `partially_refunded`) and `refundedMinor`.
5. **CORS** for the production website origin, with `Idempotency-Key`, `X-Booking-Token` and `Content-Type` allowed and `Retry-After` exposed. This works today for `http://localhost:3000`.
6. **Rate limits:**
   - `forms` 10/hour per caller is too tight for shared connections.
   - The website server renders pages with many API calls from one address. A second build hit the 100/minute limit and quietly used fallback data.
   - Consider exempting or raising limits for the website server, and a per-booking rather than per-IP limit for cancel.
7. **Guest access across devices:** a confirmation email or WhatsApp message with `https://<site>/booking/<reference>#token=<token>` (the page already accepts it), and a way to read a group (D13).
8. **Optional:** a `termsVersion` value to send, and attribution fields (UTM and partner code) on bookings. The website has the data; the API has no field for it.

---

## H. Production readiness

| Item | Status |
|---|---|
| Production API base URL (HTTPS) set in `BOND_API_URL` and `NEXT_PUBLIC_BOND_API_URL` | ☐ Not set (LAN HTTP today) |
| Razorpay test/live separation | ☐ Backend: unverified. The website holds no Razorpay key (the key id arrives with each order) ✓ |
| Environment variables documented | ☑ `.env.example` updated |
| HTTPS for site and API | ☐ |
| CORS for the production origin | ☐ (☑ for localhost) |
| Webhook URL public and secret configured | ☐ |
| Booking token security (CSP, storage) | ◐ Token never in URLs or logs ☑; CSP ☐ |
| Error monitoring | ☐ None (console only). Add Sentry or similar for the booking and payment pages. |
| API rate limits suitable for real traffic | ☐ See G-6 |
| Live session availability | ◐ Browser-side and current (no caching of seats) ☑; no real sessions ☐ |
| Payment verification | ◐ Contract ☑; real test-mode payment ☐ |
| Booking confirmation | ☐ Not observed |
| Mobile responsiveness | ◐ Empty and error states ☑ at 360–1920; data states ☐ |
| Typecheck, unit, browser tests | ☑ |
| Lint | ☐ No config |
| One full end-to-end booking in Test Mode | ☐ **Blocker** |

**Assessment: not production-ready.** The code is complete and consistent with the API contract, but nothing has been booked or paid end to end. Go-live requires G-1 to G-6, plus the test-mode run below with every scenario passing.

### Test-mode run to do once sessions exist (Razorpay **Test Mode** only)

1. Location page → upcoming session → quote with the minimum and maximum party; check the price, deposit and balance against the admin configuration.
2. `/book` single activity → Confirm & pay → Razorpay test UPI `success@razorpay` → "confirmed"; reload the booking page; check the admin panel.
3. As 2 with `failure@razorpay` → "didn't go through"; pay again while the hold is active.
4. Close the Checkout → "not completed"; let the hold expire → "Book again".
5. Group: 2 activities and 2 sessions → one `BPG-` reference → one payment → both bookings confirmed.
6. Capacity: book the last seats from two browsers at once → one gets `INSUFFICIENT_CAPACITY`.
7. Idempotency: block the network after Confirm (DevTools offline right after sending), reload, confirm again → the same reference is returned; only one hold in the admin panel.
8. Recovery: block `POST /payments/verify` (DevTools request blocking) → "Confirming your booking…" → the webhook confirms within about 45 s (needs G-4).
9. Cancel a pending booking (seats released, no charge) and a paid one ("refund under review"; no automatic refund).
10. Repeat 2 on a 360 px phone and in Safari.

---

## I. Recommendations (prioritised)

1. **Backend: create bookable sessions and enable Razorpay Test Mode** (G-1, G-2), then run the test-mode checklist above. Nothing else proves the booking flow.
2. **Make the API reachable on public HTTPS, and set up the webhook** (G-3, G-4).
3. **Review rate limits** for shared connections and for the website server (G-6).
4. **Build `/book`'s locations and activities from the API** (D11), so guests can't choose activities that have no sessions.
5. **Cross-device access:** a confirmation link with `#token=`, plus a group read endpoint (G-7, D13).
6. **Add a Content-Security-Policy** allowing Razorpay Checkout (E).
7. **Add error monitoring** for the booking and payment pages.
8. **Add an ESLint config, and run `typecheck`, `test` and `test:e2e` in CI** (D14, D15).
9. **Fix the location data** (D12), and decide on `termsVersion` and attribution (G-8).

---

### How to run the checks

```bash
npm run typecheck
npm test                                               # unit tests (no network)
BOND_API_URL=http://<api>/api/v1 npm run test:contract # real API; read-only and refused requests only; max once an hour (forms limit)
npm run dev                                            # then, in another terminal:
SITE_URL=http://localhost:3000 npm run test:e2e        # browser checks; uses ../bondpaddlesports-admin's Playwright, or set PLAYWRIGHT_MODULE
```

### Files changed in this audit

- **Fixes:**
  - `components/booking/booking-manage.tsx`
  - `components/booking/group-booking.tsx`, `components/booking/use-live-booking.ts`
  - `lib/booking-token.ts`, `lib/money.ts`
  - `lib/api/client.ts`, `services/booking.service.ts`
  - `app/booking/[reference]/page.tsx`
  - `.env.example`
- **New:**
  - `lib/booking-status.ts`
  - `tests/unit/*`, `tests/contract/public-booking-api.test.ts`, `tests/e2e/booking-ui.mjs`
- **Tooling:** `package.json` (scripts `typecheck`, `test`, `test:contract`, `test:e2e`; devDependency `tsx`), `package-lock.json`.

Nothing was committed or pushed. No backend code was changed. No sessions, bookings or payments were created.
