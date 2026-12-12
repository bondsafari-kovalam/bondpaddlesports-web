# Bond Paddle Sports – Existing API Audit & Fix Plan

**Date:** 7 December 2026  
**API:** Bond Paddle Sports API 0.1.0, configured at `http://192.168.1.71:3002/api/v1` (`NEXT_PUBLIC_BOND_API_URL`)  
**Website:** `bond-safari-paddle-sport` (Next.js 16), with the `/book` flow as the focus  
**Scope:** sections 1–13 are the investigation, before any change. **Section 14 records the frontend fixes made afterwards (7 Dec 2026).** No booking, payment order or payment was created at any point.

> **Status update:** frontend fixes F1–F7 and F9–F10 are **done** (section 14). `/book` steps 1–2 now come from the API. **Bookings are still impossible until the backend/admin configures a deposit rule and creates bookable sessions (B1).**

---

## 1. Executive summary

**The existing APIs are good enough for the booking system. Every issue on `/book` can be fixed without a new endpoint**, with one exception (see C1).

- **The booking engine endpoints are healthy.** Sessions, quote, booking, group booking, booking status, cancellation and payment order/verify all exist, validate strictly and match their documented shapes. The website already calls them correctly.
- **The main problem is on the website.** Steps 1 and 2 of `/book` (locations, activities, prices, duration, people limits) come from a **built-in catalogue in the website code**, not the API. The API already provides all of this through `GET /locations` and `GET /locations/{slug}/activities`. The website already calls those endpoints for the home-page search, but `/book` does not.
- **Nothing can be booked today because of backend data, not code.** `GET /sessions` returns **0 sessions** for every location over the next 62 days, and the calendar shows `none` for every day. A session only appears once its price, deposit rule and limits are configured. This blocks every end-to-end test.
- **Four backend data inconsistencies:** location "starting price" vs offering price, activity-level vs offering-level duration and limits, the lowercase name "kovalam TVM", and a price label that says "to be confirmed" while prices are set.
- **One payment behaviour needs the backend developer to confirm** (`payment_not_captured`, section 7.2). The documentation suggests it is *not* always a final failure, but the website currently treats it as one.
- **The rate limits have improved since the last audit.** Booking creation is now counted per customer contact, verify per Razorpay order, and payment order per booking (measured, section 8). The shared-hotel-Wi-Fi risk is gone for bookings.

| Question | Answer |
|---|---|
| Are the existing APIs good enough? | **Yes**, for single and multi-activity bookings with deposit payment. |
| Can the issues be fixed without new APIs? | **Yes**, except opening a group booking on another device (C1), which needs a small backend addition or a confirmation email. |
| Frontend-only fixes | 11 (section 9) |
| Backend involvement | 6 data/config items, 2 clarifications, 1 enhancement (sections 10–11) |
| Fix first | Backend: configure the deposit rule and create sessions. Frontend: move `/book` steps 1–2 onto the API. |

---

## 2. Existing API endpoint inventory

Discovered from the live Swagger document (`/api/docs`), not assumed. The "Website uses" column was checked in the code.

### Catalogue (used by `/book` steps 1–2 and the content pages)

| Endpoint | Auth | Rate limit (measured) | Website uses | `/book` uses |
|---|---|---|---|---|
| `GET /locations` | none | 600/min per IP | yes (home, `/locations`) | **no** |
| `GET /locations/{slug}` | none | 600/min | yes (location page) | no |
| `GET /locations/{slug}/activities` | none | 600/min | yes (home search, location page) | **no** |
| `GET /activities`, `GET /activities/{slug}` | none | 600/min | yes | no |
| `GET /activities/{slug}/locations` | none | 600/min | yes (activity page) | no |
| `GET /activity-categories` | none | 100/min | yes | no |

### Availability and booking

| Endpoint | Auth | Rate limit (measured) | Website uses |
|---|---|---|---|
| `GET /sessions` | none | 600/min per IP | yes (`/book` step 3, location and activity pages) |
| `GET /sessions/{id}` | none | 600/min | service only |
| `GET /availability/calendar` | none | 120/min per IP | yes (date pickers on home, location and activity pages); **not on `/book`** |
| `POST /bookings/quote` | none | 100/min per IP | yes (`/book`, session cards) |
| `POST /bookings` | Idempotency-Key | **10/hour per customer contact** | yes |
| `POST /bookings/group` | Idempotency-Key | 10/hour per customer contact (shared with the line above) | yes |
| `GET /bookings/{reference}` | X-Booking-Token | 100/min per IP | yes (`/booking/[reference]`) |
| `POST /bookings/{reference}/cancel` | X-Booking-Token | 20/hour | yes |
| `POST /payments/order` | X-Booking-Token | 20/hour per booking | yes |
| `POST /payments/verify` | none (HMAC in body) | 20/hour per Razorpay order | yes |
| `POST /payments/webhook` | Razorpay signature | — | **no, correctly** (server to server only) |

### Related endpoints the booking flow could reuse

| Endpoint | Purpose | Website uses |
|---|---|---|
| `GET /booking-requests/slots` | Live times for one location and date, all activities (10/min) | no (`GET /sessions` covers it) |
| `POST /booking-requests` | Request to book without payment; the team confirms on WhatsApp | no |
| `POST /enquiries/notify-me` | Notify me when a location or activity opens | yes (location pages) |

---

## 3. API testing results

All requests were sent to the live API on 7 Dec 2026. A random UUID was used for any session, so no request could create a booking, hold seats or create a payment order. The webhook was not called.

| # | Request | Status | Result |
|---|---|---|---|
| 1 | `GET /health` | 200 | database up, redis up |
| 2 | `GET /locations?limit=100&sort=recommended` | 200 | 2 locations: `muziris-kottapuram`, `kovalam` |
| 3 | `GET /locations/kovalam`, `/muziris-kottapuram` | 200 | full detail |
| 4 | `GET /locations/muziris-north-paravur` | 404 `NOT_FOUND` | the API has no such location |
| 5 | `GET /locations/{slug}/activities` (both) | 200 | 1 offering each: kayaking, `available` |
| 6 | `GET /activities` | 200 | 1 activity: kayaking |
| 7 | `GET /activities/canoeing`, `/stand-up-paddleboarding` | 404 `NOT_FOUND` | not in the API |
| 8 | `GET /activities/kayaking/locations` | 200 | both locations, with per-location price |
| 9 | `GET /sessions` (default, and each location for 61 days) | 200 | **0 sessions**, pagination total 0 |
| 10 | `GET /sessions?limit=101` | 400 | `query.limit` too big (max 100) ✔ |
| 11 | `GET /sessions?from>to` | 400 | "from must not be after to" ✔ |
| 12 | `GET /sessions/{random uuid}` | 404 | ✔ |
| 13 | `GET /availability/calendar` (Kovalam, and all locations, 31 days) | 200 | **31 × `none`** |
| 14 | `GET /booking-requests/slots?location=kovalam&date=today` | 200 | `slots: []` |
| 15 | `POST /bookings/quote` (unknown session) | 404 | ✔ |
| 16 | `POST /bookings/quote` (seats 0, extra `amount` field) | 400 | `body.seats`; "Unrecognized key: amount" ✔ (amounts can't be injected) |
| 17 | `POST /bookings` without Idempotency-Key | 400 | `headers.idempotency-key` ✔ |
| 18 | `POST /bookings`, `POST /bookings/group` (unknown session) | 404 | ✔ the website's body shape is accepted, including `termsVersion` |
| 19 | `GET /bookings/BPS-…` (wrong token, no token) | 404 | ✔ doesn't reveal whether the booking exists |
| 20 | `GET /bookings/12-12-26` | 400 | "must be a booking reference" ✔ |
| 21 | `GET /bookings/BPG-…` (wrong token) | 404 | the group format is accepted; whether a real group can be read is untested (C1) |
| 22 | `POST /bookings/{ref}/cancel` (wrong token) | 404 | ✔ |
| 23 | `POST /payments/order` (wrong token) | 404 | ✔ |
| 24 | `POST /payments/verify` (forged signature) | 400 | `PAYMENT_VERIFICATION_FAILED`, `details.reason = invalid_signature` ✔ |
| 25 | CORS preflight from `http://localhost:3000` | 204 | allows `Idempotency-Key` and `X-Booking-Token`; exposes `Retry-After` and the `RateLimit-*` headers ✔ |
| 26 | CORS preflight from another origin | 200 | no `Access-Control-Allow-Origin`, so browsers block it (expected; see D2) |

**Could not be tested:** a successful quote, booking, group booking, idempotent replay, payment order, Razorpay Checkout, verify success, the webhook, hold expiry, cancelling a real booking, and capacity races. All of them need at least one bookable session, and the API has none (section 10, B1). Whether Razorpay test keys are configured is also unknown. The API only reports `PAYMENTS_NOT_CONFIGURED` when a real session is booked.

**Backend source code** is not on this machine; the folders under `D:\Bond safari` hold frontends only. Backend behaviour is therefore judged from the Swagger text and live responses only.

---

## 4. Actual response structure (live, relevant fields)

**`GET /locations`.** The live rows contain more fields than Swagger documents (see B6): `operatingStatus`, `region`, `waterTypes`, `startingPrice`, `hasDetailPage`, `profile`, `meetingPoint`.

```
muziris-kottapuram  "Muziris–Kottapuram"  operatingStatus=operating  startingPrice="1200.00"  activityCount=1
kovalam             "kovalam TVM"         operatingStatus=operating  startingPrice=null       activityCount=1
```

**`GET /locations/{slug}/activities`.** The offering values belong to that location; `activity` holds the activity-wide defaults.

| Location | Offering price | Duration | Min–max people | Status | Activity defaults (`activity.*`) |
|---|---|---|---|---|---|
| kovalam | ₹1000.00 | 60 min | 1–48 | available | duration 50, people 1–10, base ₹1000, label "Price to be confirmed", ages 10–60 |
| muziris-kottapuram | ₹1416.00 | 51 min | 2–10 | available | the same activity defaults |

**`GET /sessions` item:** `id`, `startsAt`/`endsAt`, `timezone`, `localDate`, `localStartTime`, `localEndTime`, `durationMinutes`, `location{slug,name}`, `activity{slug,name}`, `remainingSeats`, `minPerBooking`, `maxPerBooking`, `price{amountMinor, amount, currency, unit}`, `depositPreview{ruleType, percentageBp, seats, totalMinor, depositMinor, balanceMinor, currency}`, `bookable: true`. Seen in the schema only, because there are 0 rows.

**`GET /availability/calendar` item:** `{ date, state: available|full|closed|none, sessions }`.

**`POST /bookings/quote`:** `unitPriceMinor`, `priceSource` (activity | location_activity | session), `totalMinor`, `depositMinor`, `balanceMinor`, `deposit{ruleSource, ruleType, percentageBp}`, `holdMinutes`, `limits{min,max}`.

**Booking:** `reference`, `status`, `paymentStatus`, `holdExpiresAt`, `holdActive`, `seats`, `session`, `activity`, `location`, `amounts{… amountDueNowMinor}`, masked `contact`. The create responses also include `accessToken`; groups add `groupReference`, `bookings[]` and `amounts`.

**Errors:** `{ success:false, error:{ code, message, requestId, details? } }`. `details` is a list of `{field, code, message}` for validation errors and an object for others (e.g. `{reason}`).

---

## 5. Frontend / API compatibility

### 5.1 Types and mapping

| Area | Verdict |
|---|---|
| `types/session.ts` (`ApiSession`) vs `GET /sessions` | ✔ matches |
| `types/booking.ts` (quote, booking, group, cancel, order, verify) | ✔ matches every field in the schema |
| `types/location.ts` `LocationSummary` vs the live `GET /locations` | ✔ matches the **live** response (Swagger is incomplete, B6) |
| `types/location.ts` `LocationOffering` vs `GET /locations/{slug}/activities` | ✔ matches. `activity.minimumAge` is available through `Partial<ApiActivity>` |
| `types/availability.ts` | ✔ all four states typed and handled |
| `lib/api/client.ts` error mapping | ✔ `code`, `details`, `requestId` and `Retry-After` all carried |
| Money | ✔ minor units as strings, BigInt formatting, never computed on the client |

**No type corrections are required.** The problem is data *sourcing*, not mapping.

### 5.2 Where each `/book` step gets its data

| Step | Data | Source today | Correct source (exists) |
|---|---|---|---|
| 1 When & who | Locations | ❌ built-in `lib/locations.ts` | `GET /locations` (operating) |
| 1 | Dates | plain date chips, no availability | `GET /availability/calendar` |
| 1 | Group size limit | ❌ hard-coded 1–20 (`GROUP_SIZE`) | business rule; offering and session limits apply per activity |
| 2 Activities | Activities per location | ❌ built-in `offersAt()` in `lib/activities.ts` | `GET /locations/{slug}/activities` (`available`) |
| 2 | Price / person | ❌ built-in (₹1200 Muziris, "Price on request" Kovalam) | `offering.price` (₹1416 / ₹1000) |
| 2 | Duration | ❌ none shown | `offering.durationMinutes` |
| 2 | People per activity | ❌ 1..group size | `offering.minParticipants`–`maxParticipants` |
| 2 | Minimum age | ❌ "confirmed by the Bond team" | `offering.activity.minimumAge` |
| 3 Times & price | Sessions, seats, per-booking limits, price | ✔ `GET /sessions` | — |
| 3 | Total, deposit, balance, hold minutes | ✔ `POST /bookings/quote` | — |
| 4 Details | Booking | ✔ `POST /bookings` / `POST /bookings/group` | — |
| Pay | Order, Checkout, verify, recovery | ✔ `/payments/order`, Razorpay, `/payments/verify`, polling `GET /bookings/{ref}` | — |

**Steps 3 and 4 are fully API-driven and consistent. Steps 1 and 2 are not**, so the price and activity list shown in step 2 can contradict step 3.

### 5.3 Reusable code (don't duplicate)

- `getSearchLocations()` in `services/booking-search.service.ts` already does exactly what `/book` needs. It calls `GET /locations` (operating only, recommended order), then `GET /locations/{slug}/activities` for each location (available only). Today it keeps only slug and name. Extending it to carry price, duration, min/max people and minimum age gives `/book` its step 1–2 data with no new service.
- `useAvailabilityStore` plus `DatePicker` (calendar dots, all four states, loading and error) are already used on the home, location and activity pages. They can be reused on `/book`'s date step.
- `useLiveSessions`, `useLiveQuotes`, `submitGroupBooking` and the booking page stay as they are.

### 5.4 Loading, empty, error and retry states

| Place | State handling |
|---|---|
| `/book` step 3 sessions | ✔ loading skeleton, error with "Try again", empty "No times are open…" |
| `/book` quotes | ✔ per-activity loading and error; the total appears only when every quote is ready |
| Booking page | ✔ loading, not-found, no-access, error; quiet background refresh |
| Date pickers | ✔ loading, error ("You can still choose a date"), empty month |
| **Home search** | ⚠ **When the API fails, built-in choices are shown silently** (`FALLBACK_SEARCH_LOCATIONS`), including North Paravur, canoeing and SUP, which link into `/book` options that can't be booked (F9) |
| **`/activities` directory** | ⚠ when the API fails, falls back to the built-in catalogue (F11) |
| **`/activities/{slug}`** | ⚠ when the API answers **404**, the built-in entry is rendered anyway, with "Book" links (F10) |

### 5.5 Duplicate and unnecessary calls

- `/book`: one `GET /sessions` per location+date change (all activities in one call), and one quote per activity per change, debounced 350 ms. No duplicates were found.
- Home: `getSearchLocations` makes 1 + N calls (N = 2), server-side, cached by `revalidate = 60`. That is fine at 600/min.
- If `/book` adopts the same data, it should load it **server-side in `app/book/page.tsx` with `revalidate = 60`**, rather than 1 + N browser calls on every visit. These are catalogue reads, not booking calls, so server-side is correct here.

---

## 6. Data consistency issues

| # | Issue | Observed | Expected | Source |
|---|---|---|---|---|
| F1 | Extra location on `/book` | Muziris–North Paravur is offered | Only the API's 2 operating locations | frontend (built-in) |
| F2 | Extra activities on `/book` | Canoeing and SUP at Kottapuram, canoeing at Kovalam | Kayaking only (API) | frontend (built-in) |
| F3 | Step 2 price wrong | Kottapuram ₹1,200; Kovalam "Price on request" | ₹1,416; ₹1,000 | frontend (built-in) |
| F4 | Duration missing | — | 51 min; 60 min | frontend |
| F5 | People limits ignored until step 3 | 1–20 group, 1+ per activity | Kottapuram offering 2–10 | frontend |
| F6 | Minimum age hidden | "confirmed by the team" | 10 years (API) | frontend |
| B2 | Location "starting price" disagrees with its offering | Kottapuram `startingPrice` 1200 vs offering 1416; Kovalam `null` vs offering 1000 | the same figure | **backend** (computation or stale data); used by the location-page "Book" card |
| B3 | Activity defaults disagree with the offerings | activity 50 min and 1–10 people vs Kovalam 60 min and 1–48 | consistent values, or clearly per-location | **backend data** (admin) |
| B4 | Price label vs price | kayaking `priceLabel` "Price to be confirmed" while every offering has a price | label cleared, or prices intentionally hidden | **backend data** |
| B5 | Location name | "kovalam TVM" (lowercase, internal suffix) | "Kovalam" | **backend data** (admin) |

**Which value wins at checkout:** `POST /bookings/quote` reports `priceSource` (session → location offering → activity) and `limits`. The session's `minPerBooking`/`maxPerBooking` and the quote are authoritative. Steps 1–2 should therefore show the **offering** values (location level), not the activity defaults.

---

## 7. Booking and payment API findings

### 7.1 Confirmed correct (by contract tests and the documentation)

- **Amounts are server-side only.** Quote and booking reject unknown body keys (`amount` → 400). The website sums server quotes with BigInt and never computes a price.
- **Seat checks:** the session row is locked and capacity is rechecked on create (documented). The website also disables times with too few seats or outside per-booking limits.
- **Idempotency:** a key is required (8–255 chars). The website keeps one key per exact request body, survives a reload, and makes a new key whenever sessions, seats or contact change (unit-tested). Same key with a different body → `IDEMPOTENCY_KEY_REUSED`, which has its own message.
- **Group booking:** all or nothing, one token, one Razorpay order for the summed deposit. The website pays groups only through `groupReference`.
- **Hold:** `holdMinutes` from the quote is shown; the booking page counts down and reloads after expiry. The API reports expired holds as `expired`.
- **Payment recovery:** after Razorpay's success, a verify error other than a definitive failure triggers polling of every member booking with `X-Booking-Token` (3 s × 10). The webhook is never called from the browser (checked by browser tests).
- **Cancellation:** `cancellation.policy = not_configured` → a confirmed booking becomes `refund_pending` with **no automatic refund**. The website tells the guest the team will review it (B7).

### 7.2 `payment_not_captured` and `unknown_order` – needs backend confirmation

The Swagger documentation says:
- **Verify:** it "fetches the payment from Razorpay … **an authorized payment is captured**", and only then confirms.
- **Webhook:** it handles `payment.authorized` (**captured server-side**), `payment.captured` and `order.paid`.

| Reason | What the docs imply | Website today | Risk |
|---|---|---|---|
| `payment_not_captured` | Verify tried to capture and the payment is still not captured. Razorpay can still send `payment.authorized`/`payment.captured` later, and the webhook then confirms the booking. **Probably not final.** | Shows **"Payment failed"** (per the last change request) | The guest is told it failed, pays again, and the first payment is then confirmed → `duplicate_payment` refund |
| `unknown_order` | The order id isn't one the API created. The webhook can't match it either. **Final.** | Polls for 30 s, then "We're confirming your payment…" | A misleading wait, then a vague message |

**Recommendation (pending backend confirmation):** treat `payment_not_captured` as *pending* and poll, as for a network error. Treat `unknown_order` as *failed*, with "Payment failed, message us with your reference". The backend developer should state which of the six reasons are final. This is a two-line frontend change after their answer.

### 7.3 Other gaps

- **C1, opening a group booking on another device:** the token works for every member booking, but the list of member references is kept only in the browser that booked. `GET /bookings/BPG-…` passes format validation (404, not 400, with a wrong token), but its documented response is a single booking, so whether it returns the group is unknown. Untestable without a real group.
- **C2, confirmation message with the access link:** the API docs don't say whether the guest gets an email or WhatsApp message with the reference and the token link. The booking page supports a `#token=` link, but nothing documented sends one. If the browser's storage is cleared, the guest cannot manage the booking online.
- **`termsVersion`** is accepted by the API (test 18) but not sent by the website (F12).

---

## 8. Rate-limit and performance findings

Measured from the `RateLimit-Policy` / `RateLimit-Remaining` headers:

| Group | Limit | Counted per | Effect on booking |
|---|---|---|---|
| Catalogue reads (locations, activities, sessions) | 600/min | IP | none; the earlier build-time 429s at 100/min no longer apply |
| Calendar | 120/min | IP | fine; the website loads one month per picker, once per visit |
| Booking-request slots | 10/min | IP | not used |
| Quote | 100/min | IP | fine with the 350 ms debounce; many guests on one network could still meet it |
| Create booking / group | 10/hour | **customer contact**: a different contact on the same IP got a fresh bucket | the shared-Wi-Fi risk is gone; one guest retrying more than 10 times an hour is blocked |
| Payment order | 20/hour | booking reference | fine (the order is reused) |
| Verify | 20/hour | Razorpay order | fine |
| Booking read | 100/min | IP | fine: polling a 3-booking group = 30 reads in 30 s |

- **`Retry-After`** is exposed by CORS, read by the client, and shown in seconds (minutes above 2). Nothing retries automatically. ✔
- **Repeated requests on refresh:** a `/book` reload makes one sessions call and one quote per chosen activity. Pages use `revalidate = 60`.
- **Recommendations:** keep all booking and payment calls in the browser (bookings are now limited per customer, so moving them server-side would gain nothing). Optionally make quotes per-customer too, or raise the quote limit if group events on one network are expected. No protection needs to be removed.

---

## 9. Issues fixable with the existing APIs (category A – frontend only)

*Done on 7 Dec 2026: F1–F7, F9, F10 (section 14). Still open: F8 (business decision), F11 (kept: it already shows a notice), F12 (needs the terms version), F13 (waits for B8).*

| # | Issue | Endpoint | Exact fix |
|---|---|---|---|
| F1 | `/book` lists a location the API doesn't have | `GET /locations` | Load operating locations in `app/book/page.tsx` (reuse `getSearchLocations`, `revalidate = 60`) and pass them to `GroupBooking` instead of `groupLocations()`. |
| F2 | `/book` lists activities the API doesn't have | `GET /locations/{slug}/activities` | Use the `available` offerings from the same call instead of `groupActivitiesAt()`. |
| F3 | Step 2 price differs from the API | same | Show `offering.price` per person; "Price on request" only when it is null. |
| F4 | No duration | same | Show `offering.durationMinutes` (fall back to `activity.durationMinutes`). |
| F5 | People limits learned only in step 3 | same + `GET /sessions` | Clamp each activity's stepper to `offering.minParticipants`–`maxParticipants`. Sessions stay the final authority. |
| F6 | Minimum age hidden | same (`activity.minimumAge`) | Show "Ages 10+" on the activity row. |
| F7 | Date step shows no availability | `GET /availability/calendar` | Use the existing `DatePicker` + `useAvailabilityStore` for the "later date" picker (and mark the chips), location-wide. |
| F8 | "No times open" is a dead end | `POST /booking-requests` (exists) or WhatsApp | Keep the WhatsApp link (already there). Optionally offer "Request this booking", which sends an existing booking request with no payment. Business decision. |
| F9 | Home search silently shows built-in choices when the API fails | `GET /locations` | Show an error with a WhatsApp link instead of built-in choices, or at least never link fallback choices into `/book`. |
| F10 | `/activities/canoeing` and `/activities/stand-up-paddleboarding` render (with "Book" links) although the API answers 404 | `GET /activities/{slug}` | Hide the Book links when the API doesn't have the activity, or return `notFound()`. Business decision: keep "coming soon" content pages, without booking. |
| F11 | `/activities` directory falls back to the built-in catalogue when the API fails | `GET /activities` | Show an error state, as `/locations` already does. |
| F12 | `termsVersion` not sent | `POST /bookings`, `/bookings/group` | Send the published terms version (needs the value from the business). |
| F13 | `unknown_order` handling | `POST /payments/verify` | Treat it as failed (after B8 confirms). |

After F1–F2 the built-in catalogue is no longer used for booking. Its content (images, copy) can stay for the marketing pages.

---

## 10. Issues requiring backend changes

### Category B – the endpoint exists; its data, configuration or docs need fixing

| # | Issue | Endpoint | Observed | Fix | Who |
|---|---|---|---|---|---|
| **B1** | **No bookable sessions** | `GET /sessions`, calendar | 0 sessions for 62 days; calendar all `none`; quote → 422 `BOOKING_NOT_CONFIGURED` (`deposit_not_configured`) | Configure a deposit rule (activity, offering or session) and create open future sessions with a price | Admin / backend |
| B2 | `startingPrice` disagrees with the offerings | `GET /locations` | 1200 vs 1416; null vs 1000 | Derive `startingPrice` from the current offering and session prices, or fix the stored value | Backend |
| B3 | Activity defaults disagree with the offerings | `/activities/{slug}` vs `/locations/{slug}/activities` | 50 vs 60/51 min; max 10 vs 48 | Correct the data; confirm which level is authoritative | Admin |
| B4 | "Price to be confirmed" label while prices exist | `/activities/kayaking` | label set, prices set | Clear the label, or confirm prices should be hidden | Admin |
| B5 | Location name "kovalam TVM" | `/locations` | lowercase, internal suffix | Rename to "Kovalam" | Admin |
| B6 | Swagger's `GET /locations` list schema is incomplete | docs | the live response has 7 undocumented fields the website relies on | Update the schema | Backend |
| B7 | Cancellation policy not configured | `/bookings/{ref}/cancel` | confirmed → `refund_pending`, manual review | Configure the policy, or confirm manual review is intended | Business / backend |
| **B8** | `payment_not_captured` / `unknown_order` semantics | `/payments/verify` | see 7.2 | **State which reasons are final**, and whether the webhook can later confirm a payment that verify called `payment_not_captured` | Backend |

### Category D – external configuration

| # | Item | Status | Fix |
|---|---|---|---|
| D1 | Public HTTPS API | the API is `http://192.168.1.71` (LAN only) | Deploy behind HTTPS; set `BOND_API_URL` / `NEXT_PUBLIC_BOND_API_URL` to `https://…/api/v1` |
| D2 | CORS | only `http://localhost:3000` is allowed | Add the production origin to `CORS_ALLOWED_ORIGINS` |
| D3 | Razorpay keys | unknown (untestable without a session) | Configure **test** keys; confirm `POST /payments/order` returns `checkout.keyId` starting `rzp_test_` |
| D4 | Razorpay webhook | needs a public HTTPS URL to `/payments/webhook` with the webhook secret | Register it in the Razorpay dashboard (test mode) after D1 |
| D5 | Website tooling (from the earlier audit) | `ignoreBuildErrors: true`, no ESLint config | Remove the flag; add an ESLint config |

---

## 11. Missing API functionality (category C)

Only these two; neither blocks booking.

| # | Need | Why existing endpoints don't cover it | Smallest change |
|---|---|---|---|
| C1 | Open a **group** booking on another device | The member references are only in the booking browser; `GET /bookings/{reference}` documents a single booking | Let `GET /bookings/BPG-…` (same token) return the group's bookings, **or** include the member references in the confirmation message (C2) |
| C2 | A confirmation message with the reference and access link | Not documented | Send email/WhatsApp on confirmation with `/booking/{ref}#token=…` (the website already accepts this link) |

No new endpoint is needed for locations, activities, prices, limits, availability, quotes, bookings or payments.

---

## 12. Recommended fix order

1. **B1 (backend data):** configure the deposit rule and create test sessions. Unblocks all testing.
2. **D3 (config):** Razorpay test keys.
3. **F1–F6 (frontend):** `/book` steps 1–2 from `GET /locations` + `GET /locations/{slug}/activities`, reusing `getSearchLocations`.
4. **F9–F11 (frontend):** remove the silent built-in fallbacks for booking choices; no Book links for activities the API doesn't have.
5. **B8 → F13 (backend answer, then frontend):** final vs pending verify reasons.
6. **F7 (frontend):** availability calendar on the `/book` date step.
7. **B2–B5 (admin data)** and **B6 (docs)**.
8. **End-to-end in Razorpay test mode:** pick a session → group booking → order → test Checkout → verify → `GET /bookings/{ref}` = `confirmed`; plus a failed payment, hold expiry and cancellation.
9. **D1, D2, D4** before launch: HTTPS, CORS, webhook.
10. **C1/C2, F12, B7, D5.**

---

## 13. Production readiness assessment

| Area | Ready? | Blocker |
|---|---|---|
| API contract and validation | ✅ | — |
| Booking and payment code on the website | ✅ code complete; ⚠ untested end to end | B1, D3 |
| `/book` data consistency | ✅ fixed (section 14) | — |
| Backend catalogue data | ❌ | B1–B5 |
| Payment edge cases | ⚠ | B8 |
| Rate limits | ✅ | — |
| Hosting (HTTPS, CORS, webhook) | ❌ | D1, D2, D4 |
| Group access on another device, confirmation message | ⚠ | C1, C2 |

**Overall: not production-ready.** The API design is sound, and the frontend data-sourcing fix (F1–F6) is now done. Launch still needs backend data and configuration (B1, D1–D4), one backend clarification (B8), and a full Razorpay test-mode run, which can't happen until sessions exist.

---

## 14. Implementation results (7 December 2026)

Frontend only. No backend code, data or configuration was changed, no new API endpoint was added, and nothing was committed. Steps 3 and 4 (times, quote, booking, payment) are unchanged, apart from one fix: changing location now clears times picked at the old location.

### 14.1 What changed

| # | Fix | How (existing API, reused code) | Files |
|---|---|---|---|
| F1 | Step 1 locations come from the API | `GET /locations` (operating, recommended order), loaded in the guest's browser so each guest's own connection counts towards the API's per-IP rate limit. It extends the function the home search already used (`getBookingCatalogue`). | `services/booking-search.service.ts`, `components/booking/use-live-booking.ts` (`useBookingCatalogue`), `components/booking/group-booking.tsx` |
| F2 | Step 2 activities come from the API | `GET /locations/{slug}/activities`, `available` offerings only; locations with none are left out | `lib/mappers/booking-catalogue.mapper.ts` (new, pure mapping) |
| F3 | API price per person | the offering price; when it is null, the activity's base price, unless the activity has a price label ("Price to be confirmed" → "Price on request"). The session price and server quote in step 3 stay final. | same |
| F4 | Duration | offering `durationMinutes`, else the activity's | same |
| F5 | People limits | offering `minParticipants`/`maxParticipants` (else the activity's). The step 2 stepper stays within them; adding an activity starts at the largest allowed number; Continue is blocked with a clear message ("Kayaking here needs at least 2 people per booking…"). Session limits in step 3 still apply. | `lib/group-booking.ts` (`pickLimits`, `validateStep`) |
| F6 | Minimum age | `activity.minimumAge` shown as "Ages 10+" | `group-booking.tsx` |
| F7 | Dates show availability | `GET /availability/calendar` for the location (all activities), through the existing availability store (one request per location and month per visit). Each date chip shows its state: a dot for available (teal) and full (grey), muted text for closed / no times, and a screen-reader label. Below the chips: "Checking…", an error with **Try again**, the legend, or "No times are open online in the next 9 days yet…". A chosen later date without times is explained. | `use-live-booking.ts` (`useLocationCalendar`, `dayStateAt`), `group-booking.tsx` (`DateChoice`) |
| — | Changing location | keeps only the activities the new location offers (within its limits), **clears picked times**, and **clears the date when the calendar says it has no times there**, with a notice | `group-booking.tsx` |
| — | Links the API can't book | `?activity=canoeing` → "Canoeing isn't bookable online at … right now", nothing added; `?location=muziris-north-paravur` → "That location isn't taking online bookings right now". Booking links now accept any API activity slug (not just 3 hard-coded ones). | `lib/group-booking.ts`, `group-booking.tsx` |
| — | Loading / error / empty states | `/book`: a skeleton while loading; an error with **Try again** and WhatsApp (no booking choices shown); "No location is taking bookings right now" when the API lists none | `group-booking.tsx` |
| F9 | Home search: no silent fallback | the built-in choices (`FALLBACK_SEARCH_LOCATIONS`) are removed. A failure shows an error with Try again + WhatsApp; a server-side failure is retried once from the browser. | `app/page.tsx`, `components/home/home-booking.tsx` |
| F10 | Activity pages | "Book" buttons only for offerings the API confirms; built-in demo pairings show the existing "Notify me" button instead | `components/activities/activity-detail.tsx` |
| — | Built-in booking catalogue removed from booking | `groupLocations`, `groupActivitiesAt`, `GROUP_ACTIVITY_SLUGS` deleted; the built-in catalogue still serves the marketing pages' copy and images | `lib/group-booking.ts` |

### 14.2 Verification

| Check | Result |
|---|---|
| Typecheck (`tsc --noEmit`) | ✅ 0 errors |
| Unit tests (`npm test`) | ✅ **68/68** (was 56). New: API → booking option mapping (price fallback, label, duration, limits, age, bad numbers), filtering of non-operating locations and non-available activities, step 2 people limits, location validation against the API list, booking-link slugs, and the catalogue service with mocked HTTP (request order, operating-only, failure → error and never built-in data) |
| Browser checks, **360 px and 1920 px**, real API (`VIEWPORTS=desktop-1920,mobile-360 npm run test:e2e`) | ✅ **84/84**. New `/book` checks compare the page with the API answers the page itself received: the locations exactly match the API's; no North Paravur, canoeing or SUP; a calendar request per location; every date chip has a state; real data ("no times in the next 9 days") said once; step 2 price, minimum age and people limits match the API; a location change clears a date without times; unbookable links explained; `GET /locations` 503 → error, Try again recovers; `/activities/canoeing` has no per-location booking links; no page or console errors; no horizontal overflow; webhook never called |
| Lint | ⚠ the project has no ESLint config, so it was run with a **temporary** `eslint-config-next` (core-web-vitals + typescript) config, then removed. **The new code has no findings.** The project as a whole has 78 findings (54 errors), all pre-existing (e.g. `react-hooks/set-state-in-effect` in the existing sessions and quote hooks and the hydration effect, `<a>` instead of `<Link>` on the home page). Adding a permanent config is D5. |
| Production build (`next build`) | ✅ compiled and generated all pages (`next.config` still has `ignoreBuildErrors: true`; the separate typecheck is clean) |

Screenshots were taken at both widths for steps 1–2, the catalogue error and the location change. The existing design (cards, chips, stepper, sticky price bar) is unchanged. The only visual additions are the small availability dot and muted text on date chips, one line of age and people limits on each activity row, and the notices.

### 14.3 What still requires backend / admin work

| Priority | Item | Why it matters now |
|---|---|---|
| **1** | **B1: configure a deposit rule and create bookable sessions** | Verified again today: `GET /sessions` = 0 and the calendar shows `none` for every date at both locations, so `/book` correctly says "No times are open online in the next 9 days" and nobody can book |
| 2 | D3: Razorpay **test** keys | needed for the first test-mode payment |
| 3 | B8: say which `payments/verify` reasons are final (`payment_not_captured`, `unknown_order`) | then F13 (two lines in the frontend) |
| 4 | B2–B5 data: location starting price ≠ offering price (Kottapuram 1200 vs 1416); activity vs offering duration/limits; "Price to be confirmed" label; "kovalam TVM" name | `/book` now shows the API's values, so these data issues are visible to guests: the location name appears exactly as "kovalam TVM" |
| 5 | D1, D2, D4: public HTTPS API, CORS for the production origin, Razorpay webhook | before launch |
| 6 | C1/C2, B6, B7 | as in sections 10–11 |

**Next test once B1 and D3 are done:** pick a date marked available → step 2 → a time → quote → Confirm (`POST /bookings/group`) → `POST /payments/order` → Razorpay **test** Checkout → `POST /payments/verify` → `GET /bookings/{reference}` = `confirmed`. Then rerun `npm run test:e2e`; the date checks will then cover available and full dates as well.
