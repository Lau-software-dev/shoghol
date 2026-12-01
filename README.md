# Shoghol — Topic 04, Freelance Gig Board

CSC443 Web Programming · Fall 2026 · Team 404 — Emma Chakkour · Karim Hawa · Giovanny Raad

React rebuild of the design pack in `../topic-04-freelance-gig-board/` (the spec — not copied in).

```
frontend/   React 19 + Vite + Tailwind CSS 3.4.19 + React Router
backend/    Node + Express 5 + MongoDB (Mongoose) — JWT cookie auth
```

## Who builds what

> Agree this before writing code. The individual examination is built from this table.

| Surface | Spec | Route | Owner |
|---|---|---|---|
| Home | `01-home.html` | `/` | TBD |
| Find work | `02-browse.html` | `/browse` | TBD |
| Job detail | `03-gig.html` | `/gigs/:gigId` | Karim |
| Post a job | `04-post.html` | `/post` | TBD |
| My jobs | `05-mine.html` | `/mine` | TBD |
| Sign in & register | `06-auth.html` | `/signin`, `/register` | Karim |
| Status track (shared) | `components.html` | `/dev/status-track` (preview) | Karim |
| Auth API + session (shared) | — | `/api/auth/*` | Karim |

## Run it

Two terminals.

```sh
# 1 — backend on http://localhost:5000
cd backend
npm install
cp .env.template .env      # fill in MONGO_URI and JWT_SECRET
npm run dev                # or: npm run dev:memory  (no Atlas needed; data lost on stop)

# 2 — frontend on http://localhost:5173 (passes /api through to the backend)
cd frontend
npm install
npm run dev
```

Tests (no database or `.env` needed — the backend tests start an in-memory MongoDB):

```sh
cd backend && npm test
cd frontend && npm test
```

## Frontend

Tailwind CSS **3.4.19** — the version the design pack was compiled with, so its class names
paste in unchanged. Theme tokens (`paper`, `ink`, `line`, `surface`, `muted`, `brand-*`,
`accent-*`, `rounded-card`, `font-display`, `font-body`) are in `frontend/tailwind.config.js`.
Fonts (Chivo, Karla) are embedded in `frontend/src/fonts.css`, so it works offline.

```
frontend/src/
  domain/gigStatus.js        GIG_STATUS, trackFor(status), acceptsOffers(gig)
  domain/offers.js           the house rule as pure functions: withAcceptedOffer(gig, id), canOffer, isPoster…
  lib/gigs.js                Phase 1 stand-in for the gigs API (getGig, makeOffer, acceptOffer…), in memory
  components/Badge.jsx       status vocabulary — <Badge status="open" />, "accepted", "yours"…
  components/StatusTrack.jsx the signature component — <StatusTrack gig={gig} />
  components/TextField.jsx   labelled input; error wired with aria-invalid/-describedby
  components/Button.jsx      variants: propose, commit, secondary, quiet, destroy
  auth/                      AuthProvider, useAuth(), RequireAuth, validateRegister
  lib/api.js                 api(path, { method, body }) → JSON, throws ApiError(code, message)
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
  controllers/               auth.controller.js, gig.controller.js
  routes/                    auth.route.js, gig.route.js, health.route.js
  Middleware/                verifyToken, requireJson, authLimits, rateLimiter
  utils/                     generateTokenAndSetCookie, validateUser, validateGig, httpError
  seed.js                    demo people + jobs for `npm run dev:memory` (password "password123")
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
| `POST /api/gigs/:id/offers` | `{ amount, days, message }` | 201 `{ gig }` |
| `POST /api/gigs/:id/offers/:offerId/accept` | poster | `{ gig }` — one transaction |
| `POST /api/gigs/:id/offers/:offerId/reject` | poster | `{ gig }` |
| `POST /api/gigs/:id/cancel` · `/deliver` · `/close` | poster · accepted freelancer · poster | `{ gig }` |

Not wired to the frontend yet (Phase 1 keeps the jobs in `GigsProvider`). Every gig write
answers with the whole job as that viewer may now see it, the same shape the frontend's job objects
have, so in Phase 2 each `save(next)` becomes the matching request and stores the `gig` it returns.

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
- Not built: password reset and email verification.

## House rule

A job may have exactly one accepted offer; accepting it rejects every other pending offer in
the same operation; a job that is not Open accepts no offers; nobody offers on their own job.
`acceptsOffers(gig)` covers the third on the frontend. On the backend (`gig.controller.js`),
accept, cancel and new offers each run in one MongoDB transaction and touch the job document,
so two of them racing conflict and only one commits; a partial unique index on `Offer` refuses a
second accepted offer even if a bug got past that. `gigs.test.js` races two accepts to prove it.
