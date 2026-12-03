import { vi } from 'vitest'
import {
  RuleError,
  isPoster,
  withAcceptedOffer,
  withCancelled,
  withClosed,
  withDelivered,
  withNewOffer,
  withRejectedOffer,
} from '../domain/offers'
import { SEED } from '../gigs/seed'

// A stand-in for the backend in tests: replaces fetch with the auth and gig routes the pages call,
// answering in the API's shapes ({ success, user } / { success, gig } / { success: false, code, message })
// with the API's status codes. The session cookie is `api.signedIn` (an email, or null).
//
//   const api = fakeApi({ signedIn: 'emma.chakkour@lau.edu' })
//   api.gigs.get('logo-student-club').status     what the "server" now holds
//   api.failNext(500)                             the next request fails with that status
//   api.failNext(500, …, { on: 'GET /api/gigs/' })  …the next one that starts like that
//   api.calls                                     every request made, as 'METHOD /api/path'

const PASSWORD = 'password123'

const initialsOf = (name) =>
  name
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

const account = (name, email = `${name.toLowerCase().replace(/\s+/g, '.')}@lau.edu`) => ({
  id: `u-${email}`,
  name,
  initials: initialsOf(name),
  email,
  skills: 'Testing',
  password: PASSWORD,
})

export const ACCOUNTS = ['Emma Chakkour', 'Karim Hawa', 'Giovanny Raad', 'Lea Haddad', 'Njteh Balian', 'Tala Nasr'].map(
  (name) => account(name),
)

const publicUser = ({ password: _hidden, ...user }) => user

class Fail extends Error {
  constructor(status, code, message) {
    super(message)
    Object.assign(this, { status, code })
  }
}

// RuleError codes from domain/offers.js, as the API's status codes.
const STATUS_FOR = { own_job: 403, not_yours: 403, signed_out: 401 }

export function fakeApi({ signedIn = null, gigs = SEED, delay = 0 } = {}) {
  const api = {
    signedIn,
    accounts: ACCOUNTS.map((a) => ({ ...a })),
    gigs: new Map(gigs.map((g) => [g.id, structuredClone(g)])),
    calls: [],
    failures: [],
    failNext(status = 500, code = 'server_error', message = 'Something went wrong on our side. Try again.', { on = '' } = {}) {
      api.failures.push({ on, error: new Fail(status, code, message) })
    },
  }

  const me = () => api.accounts.find((a) => a.email === api.signedIn) ?? null
  const needMe = () => me() ?? fail(401, 'signed_out', 'Sign in first.')
  function fail(status, code, message) {
    throw new Fail(status, code, message)
  }

  // GET /api/gigs/:id: the poster sees every offer, anyone else only their own; everyone gets offerCount.
  const view = (gig) => {
    const user = me()
    const mine = isPoster(gig, user) ? gig.offers : gig.offers.filter((o) => o.freelancer.email === user?.email)
    return { ...gig, offerCount: gig.offers.length, offers: mine }
  }
  const findGig = (id) => api.gigs.get(id) ?? fail(404, 'not_found', 'There is no job at this address.')
  const posterOnly = (gig) =>
    isPoster(gig, needMe()) || fail(403, 'not_poster', 'Only the person who posted this job can do that.')

  // Apply a house rule to the stored job, as the server would; its refusal becomes the API's error.
  function change(gig, rule) {
    try {
      const next = rule(gig)
      api.gigs.set(gig.id, next)
      return { gig: view(next) }
    } catch (err) {
      if (err instanceof RuleError) fail(STATUS_FOR[err.code] ?? 409, err.code, err.message)
      throw err
    }
  }

  const routes = [
    ['GET', /^\/api\/auth\/me$/, () => ({ user: me() && publicUser(me()) })],
    [
      'POST',
      /^\/api\/auth\/login$/,
      (_, { email, password }) => {
        const found = api.accounts.find((a) => a.email === String(email).trim().toLowerCase())
        if (!found || found.password !== password) fail(401, 'wrong_login', 'That email and password do not match.')
        api.signedIn = found.email
        return { user: publicUser(found) }
      },
    ],
    [
      'POST',
      /^\/api\/auth\/signup$/,
      (_, fields) => {
        const email = fields.email.trim().toLowerCase()
        if (api.accounts.some((a) => a.email === email))
          fail(409, 'email_taken', 'An account already uses that email. Sign in instead.')
        const created = { ...account(fields.name.trim(), email), skills: fields.skills, password: fields.password }
        api.accounts.push(created)
        api.signedIn = email
        return { user: publicUser(created), status: 201 }
      },
    ],
    [
      'POST',
      /^\/api\/auth\/logout$/,
      () => {
        api.signedIn = null
        return {}
      },
    ],
    ['GET', /^\/api\/gigs\/([^/]+)$/, ([id]) => ({ gig: view(findGig(id)) })],
    [
      'POST',
      /^\/api\/gigs\/([^/]+)\/offers$/,
      ([id], fields) => {
        const user = needMe()
        const gig = findGig(id)
        return { ...change(gig, (g) => withNewOffer(g, user, fields, `${id}:${user.email}`)), status: 201 }
      },
    ],
    [
      'POST',
      /^\/api\/gigs\/([^/]+)\/offers\/([^/]+)\/(accept|reject)$/,
      ([id, offerId, verb]) => {
        const gig = findGig(id)
        posterOnly(gig)
        return change(gig, (g) => (verb === 'accept' ? withAcceptedOffer(g, offerId) : withRejectedOffer(g, offerId)))
      },
    ],
    [
      'POST',
      /^\/api\/gigs\/([^/]+)\/(cancel|close|deliver)$/,
      ([id, verb]) => {
        const user = needMe()
        const gig = findGig(id)
        if (verb === 'deliver') return change(gig, (g) => withDelivered(g, user))
        posterOnly(gig)
        return change(gig, verb === 'cancel' ? withCancelled : withClosed)
      },
    ],
  ]

  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, init = {}) => {
      const method = init.method ?? 'GET'
      const path = String(url).split('?')[0]
      api.calls.push(`${method} ${path}`)
      if (delay) await new Promise((resolve) => setTimeout(resolve, delay))
      if (init.signal?.aborted) throw new DOMException('Aborted', 'AbortError')

      let status = 200
      let body
      try {
        const queued = api.failures.findIndex(({ on }) => `${method} ${path}`.startsWith(on))
        if (queued !== -1) throw api.failures.splice(queued, 1)[0].error
        const route = routes.find(([m, re]) => m === method && re.test(path))
        if (!route) fail(404, 'not_found', 'Nothing here.')
        if (method !== 'GET' && init.headers?.['Content-Type'] !== 'application/json') fail(415, 'bad_type', 'Send JSON.')
        const params = path.match(route[1]).slice(1).map(decodeURIComponent)
        const { status: s = 200, ...rest } = route[2](params, init.body ? JSON.parse(init.body) : {})
        status = s
        body = { success: true, ...rest }
      } catch (err) {
        if (!(err instanceof Fail)) throw err
        status = err.status
        body = { success: false, code: err.code, message: err.message }
      }
      return { ok: status < 400, status, json: async () => structuredClone(body) }
    }),
  )

  return api
}

/** The account in the fake API with this email, as GET /api/auth/me would give it. */
export const userFor = (email) => publicUser(ACCOUNTS.find((a) => a.email === email))
