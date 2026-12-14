# Bond Safari website: API architecture audit

Audited: 14 Dec 2026, Next.js 16.4.6, React 19, Axios. Scope: `bond-safari-paddle-sport` (website), checked against the backend code in `bondpaddlesports-backend` and the live Render API.

## 1. Summary

- **The hybrid architecture already exists.** SEO pages (activities, locations, academy, blog/news, sitemap) fetch on the server with 60-second revalidation. Every interactive call is made by client components from the browser, through the shared Axios instance (`lib/api/client.ts`). That covers the booking catalogue on `/book`, the availability calendar, sessions, the quote, booking creation, manage/cancel, payments, enquiries and certificate checks. No API had to move.
- **Academy learner calls must stay on the website's own `/api/academy/*` route.** The backend authenticates learners only with `Authorization: Bearer <token>` and never sets a cookie. Going direct would mean page scripts holding the token, in `localStorage` or memory. The route keeps the token in an HttpOnly cookie, and these calls are already visible in DevTools → Network as `/api/academy/...`.
- **Render currently refuses direct browser calls from every origin tested.** It returns no `Access-Control-Allow-Origin` for `https://bondsafarikovalam.com`, `https://www.bondsafarikovalam.com` or `http://localhost:3000`, nor for several other plausible origins. Until the backend team adds the website origins (section 6), browser calls straight to Render fail with `ERR_NETWORK`. This is why the booking catalogue failed in the browser earlier while server-rendered pages worked.
- **Why requests "don't show in DevTools"**: server-side calls never reach the browser, by design. Browser-side calls only happen when a guest interacts (opens the date picker, gets a quote, books, pays), so the Network tab is empty on a plain page load. Section 8 shows how to see both.

## 2. HTTP clients and fetch utilities

| Client | File | Runs | Base URL | Notes |
|---|---|---|---|---|
| `api` (Axios) | `lib/api/client.ts` | server **and** browser | `BOND_API_URL ?? NEXT_PUBLIC_BOND_API_URL`. In the browser `BOND_API_URL` is not inlined, so the browser uses `NEXT_PUBLIC_BOND_API_URL`. | 10 s timeout. A response interceptor maps errors to `ApiError` (code, status, requestId, details, Retry-After). Development logging prints `[api:server] …` in the terminal and `[api:browser] …` in the browser console. |
| `learnerApi` (Axios) | `services/learner.service.ts` | browser | `/api/academy` (same origin) | `withCredentials`, 25 s timeout, same `toApiError` mapping. No token in scripts. |
| `read()` (fetch) | `lib/content/api.ts` | server | absolute `BOND_API_URL` (or absolute `NEXT_PUBLIC_…`) | `next: { revalidate: 60 }`, 10 s timeout, returns `{ ok:false }` on failure so pages fall back. |
| Academy route (fetch) | `app/api/academy/[...path]/route.ts` | server (route handler) | `BOND_API_URL` | Allow-list of learner routes, same-origin check on writes, adds the Bearer token from the cookie and `X-Website-Key`/`X-Visitor-IP` when `WEBSITE_PROXY_KEY` is set. 20 s timeout, 64 KiB body cap. |
| Dev API proxy | `proxy.ts` | Next server (development only) | `API_PROXY_TARGET` | Rewrites `localhost:3000/api/v1/*` to the backend so browser calls work while the backend's CORS doesn't list localhost. Inactive in production builds and when `API_PROXY_TARGET` is unset. |

No second Axios instance was created. The `X-Client-Type` header suggested for a new instance was **not** added: the backend's CORS allows only `Content-Type, Authorization, X-Request-Id, Idempotency-Key, X-CSRF-Protection, X-Booking-Token`. An extra header fails the preflight and blocks every request, which I checked against the local backend. `withCredentials: true` isn't needed on the public client: public routes use no cookies, and booking access travels in `X-Booking-Token`.

## 3. API inventory

"Server" = Server Component, `generateStaticParams`, `generateMetadata` or sitemap. "Browser" = client component or browser store.

### 3.1 Server-side (keep)

| Endpoint | Method | Purpose | Used by | Caching |
|---|---|---|---|---|
| `/locations` | GET | Location directory | `app/locations/page.tsx`, `components/home/home-locations.tsx`, `app/sitemap.ts`, `generateStaticParams` in `app/locations/[slug]` | `revalidate = 60` (sitemap 1 h) |
| `/locations/{slug}` | GET | Location detail + metadata | `app/locations/[slug]/page.tsx` | 60 s, SSG for known slugs, `dynamicParams` |
| `/locations/{slug}/activities` | GET | Offerings at a location | `app/locations/[slug]/page.tsx` | 60 s |
| `/locations` + `/locations/{slug}/activities` | GET | Booking search catalogue on the home page | `app/page.tsx` → `loadBookingCatalogue()` | 60 s. Passed to the client as `initial`. |
| `/activities`, `/activities/{slug}`, `/activities/{slug}/locations`, `/activity-categories` | GET | Activity listing/detail | `app/activities/page.tsx`, `app/activities/[slug]/page.tsx` | 60 s, SSG + `dynamicParams` |
| `/academy/categories`, `/academy/courses`, `/academy/courses/{slug}` | GET | Course listing/detail | `app/academy/**/page.tsx` | 60 s, SSG for courses |
| `/academy/batches` | GET | Course dates | `app/academy/calendar`, course and enrolment pages | 60 s. Endpoint is rate-limited as "expensive", so it must stay server-side and cached. |
| `/academy/campuses`, `/academy/qualification-levels`, `/academy/water-environments` | GET | Reference data | `components/academy/campus-cards.tsx`, academy pages | 60 s |
| `/content/posts`, `/content/categories`, `/content/posts/{slug}` | GET | Blog & News | `components/content/*`, `app/blog`, `app/news` | fetch `revalidate: 60`; free-text search `no-store`; `/preview/post` is `force-dynamic` |

Reason for keeping these server-side: they make up the HTML and metadata that search engines and social cards read; they are cached for 60 s, so the backend sees one request per page per minute instead of one per visitor; and they have built-in fallbacks.

### 3.2 Browser-side (already in the browser; keep)

| Endpoint | Method | Purpose | Used by | Duplicate/abuse protection |
|---|---|---|---|---|
| `/locations` + `/locations/{slug}/activities` | GET | Booking catalogue on `/book` and retries | `components/booking/use-live-booking.ts` (`useBookingCatalogue`) | Skips the fetch when the page passed `initial`. **New:** loads already in progress are shared (section 5). |
| `/locations` | GET | Retry after a failed server load | `store/locations.store.tsx` | one request at a time |
| `/activities` (+ categories) | GET | Retry after a failed server load | `store/activities.store.tsx` | only on user retry |
| `/availability/calendar` | GET | Per-day availability in the date picker | `store/availability.store.ts` | one request per location/activity/month per visit; failed months retried only when shown again |
| `/sessions`, `/sessions/{id}` | GET | Upcoming sessions, live booking | `components/booking/upcoming-sessions.tsx`, `use-live-booking.ts` | per interaction |
| `/bookings/quote` | POST | Server-computed price | `components/booking/session-quote.tsx`, `use-live-booking.ts` | debounced (`QUOTE_DELAY_MS`), stale results dropped |
| `/bookings`, `/bookings/group` | POST | Create booking(s), hold seats | `components/booking/group-booking.tsx` → `lib/group-booking-service.ts` | `Idempotency-Key` per body (sessionStorage), so a retried Confirm never holds seats twice |
| `/bookings/{ref}`, `/bookings/{ref}/cancel` | GET/POST | Manage booking | `components/booking/booking-manage.tsx` | `X-Booking-Token` |
| `/payments/order`, `/payments/verify` | POST | Razorpay order + server-side verification | `booking-manage.tsx`, `lib/razorpay.ts` | the backend verifies the signature with Razorpay; Checkout success alone is never trusted |
| `/enquiries/notify-me`, `/enquiries/academy`, `/academy-careers`, `/academy-schools` | POST | Anonymous forms | `components/locations/notify-me.tsx`, `components/academy/academy-forms.tsx` | backend rate limits |
| `/academy/certificates/verify` | POST | Certificate check | `components/academy/academy-forms.tsx` | backend rate limits |

Reason: these are per-visitor, change with every interaction, must not be cached, and the backend rate-limits them per visitor (`.env.example`: "don't move them into server actions or route handlers").

### 3.3 Browser → website `/api/academy/*` → backend (keep)

| Endpoint (backend `/academy/...`) | Method | Purpose | Used by |
|---|---|---|---|
| `learners/register`, `learners/login`, `learners/logout` | POST | Account and session (the route moves the token into the HttpOnly cookie) | `components/academy/learner-auth.tsx`, `store/learner.store.ts` |
| `learners/forgot-password`, `reset-password`, `verify-email`, `resend-verification` | POST | Account recovery | `learner-auth.tsx` |
| `learners/profile` | GET/PATCH | Profile | `learner-profile.tsx` |
| `learners/(dashboard\|my-courses\|course-progress\|my-enrolments\|payment-history\|documents)` | GET | Dashboard | `learner-dashboard.tsx` |
| `enrolments`, `enrolments/{id}`, `enrolments/{id}/status`, `enrolments/{id}/cancel` | POST/GET/PATCH | Enrolment | `components/academy/enrolment.tsx`, dashboard |
| `payments/create-order`, `payments/verify`, `payments/{id}` | POST/GET | Academy Razorpay payments | `services/learner-payment.service.ts` |
| `documents/upload-url`, `documents/confirm`, `documents/{id}`, `documents/{id}/file` | POST/GET/DELETE | Learner documents (upload goes straight to storage with a presigned POST) | `learner-documents.tsx` |

Reason: the backend accepts only a Bearer token for learners and sets no cookie, so direct browser calls would expose the token to page scripts. These requests **are** visible in DevTools → Network (same origin).

### 3.4 Not using the Bond API

- `lib/shop-service.ts`, `lib/enquiry-service.ts` (group enquiry): deliberately "not connected" boundaries; they make no requests.
- Investor portal (`app/investor/**`): server actions with its own login (`INVESTOR_*` variables); no Bond API calls.

## 4. Authentication, cookies and tokens

| What | Where | Assessment |
|---|---|---|
| Learner session token | HttpOnly cookie set by the website route; `Secure` in production, `SameSite=Lax` | Good. Never readable by scripts. |
| Guest booking access token (`X-Booking-Token`) | `localStorage`, per booking reference (`lib/booking-token.ts`) | Existing, documented design, so the booking page works after a reload or a return visit. It grants access to one booking only. Left unchanged; noted under risks. |
| Idempotency keys, booking drafts | `sessionStorage` | Not secrets. |
| `WEBSITE_PROXY_KEY` | server only (no `NEXT_PUBLIC_`) | Good. |
| Razorpay | Key id comes back with each order; secret and verification live only on the backend | Good. |

No secret variable has the `NEXT_PUBLIC_` prefix. Only `NEXT_PUBLIC_BOND_API_URL` and `NEXT_PUBLIC_SITE_URL` reach browser bundles, and both are public addresses.

## 5. Changes made

| File | Change | Why |
|---|---|---|
| `services/booking-search.service.ts` | In the browser, `loadBookingCatalogue()` now shares a load that is already in progress; cleared when it settles. Never shared on the server. | The catalogue is 1 + N requests (N = operating locations). React Strict Mode (development) runs the effect twice, and two components can mount together. Each sent every request again. A retry after a failure still asks the API again. |
| `proxy.ts` (added earlier today) | Development-only rewrite of `/api/v1/*` to `API_PROXY_TARGET` | Lets browser calls work in local development while the backend's CORS doesn't list localhost; requests appear in Network as `localhost:3000/api/v1/...`. |
| `package.json` (added earlier today) | `dev:inspect` script | Shows **server-side** API calls in a DevTools Network panel (section 8). |

Not changed: UI, layouts, components, response shapes, fallbacks, loading/error states, SEO metadata, sitemap, caching, `.env.local`.

## 6. CORS: required backend change (Render)

The backend code is already correct: strict allow-list, no wildcards (environment validation rejects `*`), `credentials` on, preflight cached 600 s, the needed headers allowed and the rate-limit headers exposed. Only **Render's environment** needs updating:

```
CORS_ALLOWED_ORIGINS=https://bondsafarikovalam.com,https://www.bondsafarikovalam.com,<existing admin origin(s)>
```

- Keep whatever admin-panel origin is already listed; I couldn't read the current value. None of the origins I tried got CORS headers back.
- Add `http://localhost:3000` only if developers should call Render straight from a local website. Otherwise keep `API_PROXY_TARGET` (the development proxy) for local work.
- Add any Vercel preview domain that must talk to Render. Each needs an exact origin: no wildcards.
- Check after deploying:
  `curl -s -D - -o /dev/null -H "Origin: https://bondsafarikovalam.com" https://bondpaddlesports-backend.onrender.com/api/v1/locations?limit=1 | grep -i access-control-allow-origin`
  The response must echo the origin.

Cookies: the public API sets none, and learner auth sends the Bearer token from the website server, so cookie domain and `SameSite` settings don't affect the website. (The admin refresh cookie, `SameSite=Strict` on `/api/v1/admin/auth`, belongs to the admin panel only.)

Live results (14 Dec 2026):

| Origin | `GET /locations` | `OPTIONS /bookings/quote` | `Access-Control-Allow-Origin` |
|---|---|---|---|
| `https://bondsafarikovalam.com` | 200 | 200 | **missing** |
| `https://www.bondsafarikovalam.com` | 200 | 200 | **missing** |
| `http://localhost:3000` | 200 | 200 | **missing** |
| `http://localhost:3000` → local Docker backend | 200 | 204 | `http://localhost:3000` ✔ |
## 7. Environment settings per mode

`.env.local` was not modified by this audit.

| Mode | `NEXT_PUBLIC_BOND_API_URL` | `BOND_API_URL` | `API_PROXY_TARGET` | Browser calls appear in Network as |
|---|---|---|---|---|
| Local, through the proxy (current `.env.local`) | `http://localhost:3000/api/v1` | backend URL | backend origin | `localhost:3000/api/v1/...` |
| Local, direct to the backend (backend must allow `http://localhost:3000`) | backend URL + `/api/v1` | same | unset | the backend's own URL |
| Production (Vercel) | `https://bondpaddlesports-backend.onrender.com/api/v1` | same | unset (proxy inactive anyway) | the Render URL; needs section 6 |

## 8. Seeing API calls during development

- **Browser-side calls**: DevTools → Network → Fetch/XHR, with **Preserve log** on. They appear when you interact: open the date picker, choose a session, book, pay, sign in to the Academy. They also log as `[api:browser] …` in the console.
- **Server-side calls**: printed in the `npm run dev` terminal as `[api:server] GET 200 <url> <ms>`. To inspect them in DevTools, stop `npm run dev`, run `npm run dev:inspect`, open `chrome://inspect` → **inspect** under the Next.js server, and use its **Network** tab. Next.js allows one dev server per folder.
- Logs contain the method, status, URL and duration only: no headers, bodies, tokens or payment data.

## 9. Testing results

| Check | Result |
|---|---|
| TypeScript (`tsc --noEmit`) | ✔ no errors |
| ESLint | **Not run**: the project has no ESLint config (`eslint.config.*`). ESLint 9 is installed but has no rules to apply. |
| Unit tests (`npm test`) | ✔ 80/80 pass |
| Production build (`next build`) | ✔ succeeds against the local Docker backend; locations, activities and courses prerendered |
| Server-side calls (dev log) | ✔ `[api:server] GET 200 http://localhost:28080/api/v1/...` |
| Browser-path calls via `localhost:3000` (curl with `Origin: http://localhost:3000`) | ✔ `/locations` 200, `/availability/calendar` 200 with data, `/bookings/quote` reaches the API (404 "Session not found" for a made-up session, shown correctly as an API error) |
| Academy route login (test learner on the local backend) | ✔ 200 |
| Direct CORS preflight to the local backend | ✔ 204, origin echoed; ✘ `X-Client-Type` not allowed (hence not added) |
| Direct CORS to Render | ✘ no `Access-Control-Allow-Origin` for any tested origin (section 6) |

### Needs manual verification

1. **In a real browser**: I couldn't drive a browser during this audit. Check that the date picker, quote and booking requests appear in DevTools → Network, that the console shows no hydration warnings, and that the catalogue on `/book` is requested once, not twice.
2. **A full booking with payment** against a backend with bookable sessions. The local database (copied from Render) has no sessions, so availability is all "none" and no real quote could be priced.
3. **Production on Render**, after the CORS change and a backend redeploy: `/book` catalogue, quote, booking and payment from `https://bondsafarikovalam.com`.

## 10. Remaining backend dependencies and risks

1. **Render `CORS_ALLOWED_ORIGINS`** must list the website origins (section 6). Until then, every browser-side feature (booking catalogue on `/book`, date picker, quote, booking, payment, enquiries, certificate check) fails on the live site.
2. **Render runs an older backend build**: deploy the current `main` (via the `test` branch) after running the pending migrations. The Academy learner portal routes are missing there.
3. **Render free plan**: the database expires on 27 Dec 2026 with no backups, and the service sleeps when idle. The first server render after a sleep can exceed the client's 10 s timeout (seen as `ECONNABORTED` in the dev log); pages then show their fallbacks.
4. **`WEBSITE_PROXY_KEY`** should be set on both the website and Render, so the backend rate-limits Academy calls per visitor rather than per website server.
5. **Guest booking tokens in `localStorage`** (existing): any script running on the site could read them. Keep third-party scripts to a minimum. A future backend option is an HttpOnly booking cookie or a short-lived token exchange.
6. **No ESLint configuration** in the website project.
