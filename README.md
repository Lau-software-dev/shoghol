# Shoghol — Topic 04, Freelance Gig Board

CSC443 Web Programming · Fall 2026 · Section 31

**Team 404**

| Member | Student ID |
|---|---|
| Emma Chakkour | 202305303 |
| Karim Hawa | 202403573 |
| Giovanny Raad | 202402756 |

**Topic 04 — Freelance Gig Board** · brief reference `CSC443-F26 · T04 · rev A`

**Live:** https://shoghol-gamma.vercel.app

React rebuild of the Shoghol design pack (the spec — not copied in).

```
frontend/   React 19 + Vite + Tailwind CSS 3.4.19 + React Router — talks to the backend through `/api`
backend/    Node + Express 5 + MongoDB (Mongoose) — JWT cookie auth
```

## Who builds what

> The individual examination is built from this table. Paths are under `frontend/src/` unless they start with `backend/`.

| Member | Surface | Spec | Route | Files |
|---|---|---|---|---|
| Emma Chakkour | Home | `01-home.html` | `/` | `pages/home/HomePage.jsx`, `pages/home/RuleCard.jsx` |
| Emma Chakkour | Post a job (and edit, delete) | `04-post.html` | `/post`, `/post?edit=:gigId` | `pages/post/PostPage.jsx`, `pages/post/validateGig.js`, `components/ConfirmDialog.jsx`, `domain/categories.js`, `patchJson` and `deleteJson` in `lib/getJson.js`; API: `updateGig` and `deleteGig` in `backend/src/controllers/gig.controller.js`, their two routes in `backend/src/routes/gig.route.js`, `backend/src/Middleware/requestLogger.js` |
| Giovanny Raad | Find work | `02-browse.html` | `/browse` | `pages/browse/BrowsePage.jsx`, `pages/browse/FilterBar.jsx`, `pages/browse/NoMatches.jsx`, `pages/browse/Pagination.jsx`, `components/GigRow.jsx`, `lib/format.js`, `lib/getJson.js`; API: `backend/src/controllers/board.controller.js`, `backend/src/routes/board.route.js`, `backend/src/demoBoard.js` |
| Giovanny Raad | My jobs | `05-mine.html` | `/mine`, `/mine?tab=offers` | `pages/mine/MinePage.jsx`, `pages/mine/PostedCard.jsx`, `pages/mine/OfferRow.jsx`, `components/EmptyState.jsx`, `components/ErrorState.jsx`; API: `backend/src/controllers/me.controller.js`, `backend/src/routes/me.route.js`; Revise / Withdraw: `reviseOffer` and `withdrawOffer` in `backend/src/controllers/gig.controller.js` and their two routes in `backend/src/routes/gig.route.js`, the revise form and buttons in `pages/gig/OfferForm.jsx` and `pages/gig/ViewerPanel.jsx`; the poster link on `pages/gig/GigPage.jsx` |
| Karim Hawa | Job detail | `03-gig.html` | `/gigs/:gigId` | `pages/gig/GigPage.jsx`, `pages/gig/ViewerPanel.jsx`, `pages/gig/OfferList.jsx`, `pages/gig/OfferForm.jsx`, `pages/gig/validateOffer.js` |
| Karim Hawa | Sign in & register | `06-auth.html` | `/signin`, `/register` | `pages/auth/SignInPage.jsx`, `pages/auth/RegisterPage.jsx`, `pages/auth/AuthCard.jsx`, `auth/*` |
| Karim Hawa | Status track (shared component) | `components.html` | `/dev/status-track` (preview) | `components/StatusTrack.jsx`, `domain/gigStatus.js`, `domain/offers.js`, `components/Badge.jsx`, `components/Button.jsx`, `components/TextField.jsx`, `layout/*` |

Shared by everyone: `App.jsx` (routes), `gigs/seed.js` (the 45 demo jobs, written by Giovanny; now used
by the frontend tests), `components/buttonStyles.js`.

## Entities

| Entity | Fields |
|---|---|
| **User** | `id` (= email), `name`, `initials`, `email` (`@lau.edu`), `skills` ("what you do"), `password` |
| **Job** (gig) | `id`, `title`, `category` (Design · Web · Video · Writing · Tutoring), `description`, `budget` (USD), `wantedBy` (date), `postedAt` (date), `poster` (`{ name, email }`), `status` (open → assigned → delivered → closed, or cancelled), `offers[]` |
| **Offer** | `id`, `freelancer` (`{ name, email }`), `amount` (USD), `days`, `message`, `status` (pending · accepted · rejected · auto_rejected) |

A job holds its offers; poster and freelancer point to users by email, so a job links to its poster's
other jobs (`/browse?poster=…`) and an offer links back to its job.

## Run it

You need Node.js 20.19+ (or 22.12+) and Git. Sign-in, Find work, My jobs and the job page talk to
the backend, so run both (two terminals). `dev:memory` needs no MongoDB account: it starts a throwaway
database with the demo people and jobs.

```sh
git clone https://github.com/Lau-software-dev/shoghol.git
cd shoghol/backend && npm install
npm run dev:memory         # API on http://localhost:5000, data lost when it stops

cd shoghol/frontend && npm install
npm run dev                # open http://localhost:5173 — Vite sends /api to the backend
```

`npm run build` makes the production build in `frontend/dist/`; `npm test` runs the tests.

## Screenshots

All in [`docs/screenshots/`](docs/screenshots/), taken at 1280px (desktop) and 390px (phone).

| | |
|---|---|
| Home | ![Home](docs/screenshots/01-home.png) |
| Find work | ![Find work](docs/screenshots/02-browse.png) |
| Find work, filtered (`?cat=Web&min=100`) | ![Find work filtered](docs/screenshots/02-browse-filtered.png) |
| Find work, loading / error / no matches | ![Loading](docs/screenshots/02-browse-loading.png) ![Error](docs/screenshots/02-browse-error.png) ![No matches](docs/screenshots/02-browse-empty.png) |
| Job detail: signed out / another user / owner | ![Signed out](docs/screenshots/03-gig-signed-out.png) ![Other user](docs/screenshots/03-gig-other-user.png) ![Owner](docs/screenshots/03-gig-owner.png) |
| Post a job, with errors | ![Post a job](docs/screenshots/04-post.png) |
| My jobs: Posted / My offers | ![Posted](docs/screenshots/05-mine-posted.png) ![My offers](docs/screenshots/05-mine-offers.png) |
| Sign in / register | ![Sign in](docs/screenshots/06-signin.png) ![Register](docs/screenshots/06-register.png) |
| Phone (390px) | ![Find work on a phone](docs/screenshots/02-browse-phone.png) ![My jobs on a phone](docs/screenshots/05-mine-phone.png) |

Demo accounts (password `password123` for all — the sign-in page has buttons that fill them in):
`emma.chakkour@lau.edu`, `karim.hawa@lau.edu`, `giovanny.raad@lau.edu`, `lea.haddad@lau.edu`,
`njteh.balian@lau.edu`. Emma posted the logo and translation jobs, Karim the calculus one,
Giovanny the photo one. They come from the backend's seed (`backend/src/seed.js`).

Backend tests: `cd backend && npm test`. With your own MongoDB, copy `.env.template` to `.env` and use `npm run dev`.

## Frontend

Tailwind CSS **3.4.19** — the version the design pack was compiled with, so its class names
paste in unchanged. Theme tokens (`paper`, `ink`, `line`, `surface`, `muted`, `brand-*`,
`accent-*`, `rounded-card`, `font-display`, `font-body`) are in `frontend/tailwind.config.js`.
Fonts (Chivo, Karla) are embedded in `frontend/src/fonts.css`, so it works offline.

```
frontend/src/
  domain/gigStatus.js        GIG_STATUS, trackFor(status), acceptsOffers(gig)
  domain/offers.js           the house rule as pure functions: withAcceptedOffer(gig, id), canOffer, isPoster…
  lib/getJson.js             every request to the API: getJson, postJson, patchJson, deleteJson
  gigs/seed.js               the Phase 1 demo jobs, now only used by the tests (test/fakeApi.js)
  components/Badge.jsx       status vocabulary — <Badge status="open" />, "accepted", "yours"…
  components/StatusTrack.jsx the signature component — <StatusTrack gig={gig} />
  components/TextField.jsx   labelled input; error wired with aria-invalid/-describedby
  components/Button.jsx      variants: propose, commit, secondary, quiet, destroy
  auth/                      AuthProvider (API session), demoUsers, useAuth(), RequireAuth, validateRegister
  layout/                    site header (account menu) + page shell
  pages/                     surfaces (placeholders until built), auth pages, track preview
```

### The status track

`<StatusTrack gig={gig} className="…" />` draws Open → Assigned → Delivered → Closed from
`gig.status` alone. Cancelled is a stop, not a fifth step: every step greys and a line of text
says so. The caller frames it (`className`), because surfaces frame it differently.

Deviation from the pack: below `sm` the four labels do not fit beside their dots (the pack
itself overlaps at 390px), so each label sits under its dot. At `sm` and wider it matches.

## Backend

Same layout as our earlier Express projects:

```
backend/src/
  server.js                  loads .env, checks required vars, connects, listens
  app.js                     createApp(): middleware, routes, error handler (tests use this)
  config/                    db.js (Mongoose), upstash.js (optional global rate limit)
  models/                    User, RevokedToken, Gig, Offer
  controllers/               auth.controller.js, gig.controller.js, board.controller.js, me.controller.js
  routes/                    auth.route.js, gig.route.js, board.route.js, me.route.js, health.route.js
  Middleware/                verifyToken, requireJson, authLimits, rateLimiter, requestLogger
  utils/                     generateTokenAndSetCookie, validateUser, validateGig, httpError
  seed.js                    inserts the demo board for `npm run dev:memory` (password "password123")
  demoBoard.js               the Phase 1 board: 45 jobs from 13 people
```

Every response is `{ success, … }`; errors are `{ success: false, code, message }` with a
stable `code` the frontend switches on (`email_taken`, `wrong_login`, `signed_out`…).
Controllers `fail(status, code, message)` and the error handler in `app.js` answers.

| Route | | |
|---|---|---|
| `POST /api/auth/signup` | `{ name, email, skills, password }` | 201 + cookie |
| `POST /api/auth/login` | `{ email, password }` | 200 + cookie |
| `POST /api/auth/logout` | | clears cookie, revokes the token |
| `GET /api/auth/me` | | `{ user }` or `{ user: null }` |
| `GET /api/auth/check-auth` | behind `verifyToken` | `{ user }` or 401 |
| `GET /api/health`, `/api/health/db` | | liveness, database state |
| `GET /api/gigs` | `?status=open&category=Design` | `{ gigs }` cards with `offerCount` |
| `POST /api/gigs` | `{ title, category, description, budget, wantedBy }` | 201 `{ gig }` |
| `GET /api/gigs/:id` | | `{ gig }` — poster sees every offer, others only their own |
| `PATCH /api/gigs/:id` | poster, open job · `{ title, category, description, budget, wantedBy }` | `{ gig }` |
| `DELETE /api/gigs/:id` | poster, open job | `{ id }` — its offers are deleted too |
| `POST /api/gigs/:id/offers` | `{ amount, days, message }` | 201 `{ gig }` |
| `PATCH /api/gigs/:id/offers/:offerId` | its freelancer, pending offer · `{ amount, days, message }` | `{ gig }` — revise the offer |
| `DELETE /api/gigs/:id/offers/:offerId` | its freelancer, pending offer | `{ gig }` — withdraw it; you may offer again |
| `POST /api/gigs/:id/offers/:offerId/accept` | poster | `{ gig }` — one transaction |
| `POST /api/gigs/:id/offers/:offerId/reject` | poster | `{ gig }` |
| `POST /api/gigs/:id/cancel` · `/deliver` · `/close` | poster · accepted freelancer · poster | `{ gig }` |
| `GET /api/board` | `?q&cat&min&within&poster&page` | `{ gigs, total, page, pages, without }` — Find work |
| `GET /api/me/gigs` | token | `{ gigs }` — My jobs, Posted tab |
| `GET /api/me/offers` | token | `{ offers }` — My jobs, My offers tab |

Every gig write answers with the whole job as that viewer may now see it, the same shape as
`GET /api/gigs/:id`: the job page (`pages/gig/GigPage.jsx`) loads the job with that GET, sends each
action as the matching POST, and shows the `gig` it gets back. If the server refuses (`409`: someone
got there first), it shows the reason, says nothing changed, and loads the job again.

### Find work and My jobs (Giovanny)

`controllers/board.controller.js`, `controllers/me.controller.js`, `routes/board.route.js`,
`routes/me.route.js`, and the demo board in `demoBoard.js`. All three are reads; changing a job
happens on the job page's routes above.

**Revising or withdrawing an offer** (My offers → Revise → the job page). `reviseOffer` and
`withdrawOffer` in `controllers/gig.controller.js` load the offer from the database and compare its
freelancer with the user in the token; the page never sends who it is.

| Route | Token | Answers |
|---|---|---|
| `PATCH /api/gigs/:id/offers/:offerId` `{ amount, days, message }` | yes | **200** `{ gig }` · **400** bad field (`bad_amount`, `bad_days`, `bad_message`) · **401** signed out · **403** `not_yours` (not your offer) · **404** no such job or offer · **409** `offer_gone` (no longer pending, or the job is not open) |
| `DELETE /api/gigs/:id/offers/:offerId` | yes | **200** `{ gig }` without your offer · **401** · **403** `not_yours` · **404** · **409** `offer_gone` |

The revise checks `status: pending` again in the update itself, so an accept that lands first makes
it match nothing and answer 409 instead of changing an accepted price. On the job page, a pending
offer on an open job shows **Revise offer** (the offer form, filled in) and **Withdraw**.

The Find work and My jobs pages call these routes with `frontend/src/lib/getJson.js` (same origin,
the session cookie goes along). Their loading, error and empty states come from the real requests;
a 401 on My jobs shows "Sign in again" instead of an error. In development Vite proxies `/api` to
`http://localhost:5000` (set `API_URL` to point it elsewhere).

**`GET /api/board`** — the Find work board, one page at a time. No token needed; with one, each
row also says what became of your own offer.

| Query | Meaning | Ignored when |
|---|---|---|
| `q` | every word must appear in the title (`logo club`) | empty |
| `cat` | one category (`Design`) | empty |
| `min` | budget at least, in dollars | not a number above 0 |
| `within` | wanted within this many days from today | not a number above 0 |
| `poster` | the poster's email; an unknown email matches nothing | empty |
| `page` | 1, 2, … — kept between 1 and the last page | not a number |

Only Open, Assigned and Delivered jobs are on the board. Open jobs come first, then the soonest
deadline. 10 a page.

```json
{ "success": true, "total": 39, "page": 1, "pages": 4, "without": null,
  "gigs": [{ "id": "…", "title": "…", "category": "Video", "budget": 120, "wantedBy": "2026-12-05",
             "postedAt": "2026-11-29", "poster": { "name": "Kevin Assi", "email": "kevin.assi@lau.edu" },
             "status": "open", "offerCount": 2, "myOffer": "pending" }] }
```

`myOffer` is your offer's status on that job, or `null` (always `null` signed out). When nothing
matches, `without` counts what dropping each active filter would bring back, e.g.
`{ "cat": 3, "within": 5 }`, so the empty state can offer the most useful one. Status: **200**.

**`GET /api/me/gigs`** — jobs you posted, newest first. Token required.

```json
{ "success": true, "gigs": [{ "id": "…", "title": "…", "category": "Design", "budget": 40,
  "wantedBy": "…", "postedAt": "…", "status": "delivered", "offerCount": 3, "pendingCount": 0,
  "chosen": { "name": "Lea Haddad", "amount": 40 } }] }
```

`chosen` is the accepted offer (Assigned, Delivered, Closed), otherwise `null`. Status: **200**,
or **401** `signed_out` without a valid token.

**`GET /api/me/offers`** — every job you offered on, with your offer, newest job first. Token
required.

```json
{ "success": true, "offers": [{ "gig": { "id": "…", "title": "Fix our React routing", "category": "Web",
  "status": "open", "wantedBy": "…", "postedAt": "…", "poster": { "name": "Kevin Assi", "email": "…" } },
  "offer": { "id": "…", "amount": 110, "days": 3, "status": "pending" } }] }
```

Status: **200**, or **401** `signed_out`. Neither `/api/me` route takes a user id: both read the
user from the token, so there is no way to ask for someone else's jobs or offers, and no 403 case.

### Editing and deleting a job (Emma)

`updateGig` and `deleteGig` in `controllers/gig.controller.js`, routed in `routes/gig.route.js`
behind `verifyToken`. Both check, in this order:

| Check | Answer |
|---|---|
| Signed in (`verifyToken`) | **401** `signed_out` |
| The job exists (`findGig`) | **404** `not_found` |
| The signed-in user is the poster (`posterOnly`: the job's `poster` from the database against `req.userId` from the token, never an id the client sent) | **403** `not_poster` |
| The job is still Open | **409** `not_open` |
| The fields are valid (`cleanGig`, edit only) | **400** `bad_title`, `bad_budget`… |

**`PATCH /api/gigs/:id`** — body `{ title, category, description, budget, wantedBy }`. Only those five
fields change; `poster` and `status` cannot be set from the request. Answers **200** `{ gig }`, the
same shape as `GET /api/gigs/:id`.

**`DELETE /api/gigs/:id`** — no fields. Deletes the job's offers, then the job. Answers **200**
`{ success: true, id }`.

On the frontend, Post a job sends `POST /api/gigs`, edit mode loads with `GET /api/gigs/:id` and saves
with `PATCH`, and Delete job (behind a confirm dialog) sends `DELETE`. The form checks the same limits
as `cleanGig` while you type; a 401 signs the user out so `RequireAuth` sends them to sign in and back.

`Middleware/requestLogger.js` prints one line per request (`PATCH /api/gigs/… 403 8ms`): method, path,
status and time. It is the first `app.use` in `app.js`, so requests refused by later middleware are
logged too.

### Auth

- **Accounts**: full name, `@lau.edu` email (checked on the server, not just the form),
  "what you do", password of 8+ characters, hashed with bcrypt.
- **Session**: a 7-day JWT in an `HttpOnly` `authToken` cookie (`Secure` in production,
  `SameSite=Lax`). Logout records the token's id in `RevokedToken`, so a copied cookie stops
  working too; MongoDB deletes those rows once the token would have expired.
- **Sign-in errors** never say which half was wrong, and take as long either way.
- **Rate limits**: 5 new accounts an hour per address; 10 wrong passwords per 15 minutes per
  address and per account. Optional site-wide cap through Upstash, as in Alizone.
- **Writes** must be JSON (with the SameSite cookie, this blocks cross-site form posts).
- **Protect a route**: `router.post("/", verifyToken, handler)` — then `req.userId` is set.
  `<RequireAuth>` in the frontend is convenience only; the API must check on its own.
- In components: `const { user, status, signIn, register, signOut } = useAuth()`.
- **Frontend**: `AuthProvider` asks `GET /api/auth/me` once on load (`status` is `'loading'` until
  then), and `signIn` / `register` / `signOut` call login / signup / logout. Errors are
  `RequestError`s with the server's `code` (`wrong_login`, `email_taken`, `bad_*`), which the pages
  switch on. Requests go through `lib/getJson.js` (`getJson`, `postJson`, `patchJson`, `deleteJson`).
- **Tests** run against `test/fakeApi.js`, which replaces `fetch` with the same routes, shapes and
  status codes: `fakeApi({ signedIn: 'emma.chakkour@lau.edu' })`. `<AuthProvider initialUser={user}>`
  skips the request instead.
- Not built: password reset and email verification.

### Where the data lives

In the database, through the API. Every page asks the API for what it shows and sends every change
to it: Home and Find work (`GET /api/board`), the job page (`GET /api/gigs/:id` and its POST actions),
Post a job (`POST /api/gigs`; edit mode `GET` + `PATCH /api/gigs/:id`; Delete job `DELETE`), and
My jobs (`GET /api/me/gigs`, `/api/me/offers`). No page keeps its own copy of the jobs: after a
change, the page shows the job the server sends back. Requests go through `lib/getJson.js`, which
sends the session cookie and turns a failure into a `RequestError` with the server's status, code
and message.

Only the poster is shown the offer list and the poster's buttons. The API enforces that too: it
sends other viewers only their own offer, plus `offerCount`.

## House rule

A job may have exactly one accepted offer; accepting it rejects every other pending offer in
the same operation; a job that is not Open accepts no offers; nobody offers on their own job.
`acceptsOffers(gig)` covers the third on the frontend. On the backend (`gig.controller.js`),
accept, cancel and new offers each run in one MongoDB transaction and touch the job document,
so two of them racing conflict and only one commits; a partial unique index on `Offer` refuses a
second accepted offer even if a bug got past that. `gigs.test.js` races two accepts to prove it.

## Problems we hit

**The in-memory database timed out on Windows (Emma).** The first `npm run dev:memory` failed with
`Instance failed to start within 10000ms`: Windows was checking the newly downloaded `mongod.exe`
before letting it run. The second start worked. npm had also skipped `mongodb-memory-server`'s install
script (it pre-downloads MongoDB); that was harmless, since it downloads on first start instead.

**A DELETE with no body got 415 (Emma).** `requireJson` refuses any write that is not JSON, and a delete
has nothing to send. `deleteJson` sends `Content-Type: application/json` with an empty `{}` body.

**The form accepted what the server refused (Emma).** Post a job only checked that fields were filled
in, so a 5-character description passed the form and was refused by `cleanGig` after submitting.
`validateGig.js` now checks the same limits as the server, so the message appears under the field while
typing.

**React thought we were signed in after the session ended (Emma).** The page cannot read the HttpOnly
cookie, so its `user` and the real session can disagree, e.g. after signing out in another tab. The
form then got a 401. On a 401 it now calls `signOut()`, and `RequireAuth` sends the user to sign in.