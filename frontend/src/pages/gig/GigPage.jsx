import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import Badge from '../../components/Badge'
import Button from '../../components/Button'
import StatusTrack from '../../components/StatusTrack'
import { buttonClass } from '../../components/buttonStyles'
import { acceptsOffers } from '../../domain/gigStatus'
import { isPoster, offerCount } from '../../domain/offers'
import { deleteJson, getJson, patchJson, postJson } from '../../lib/getJson'
import { longDate, money, shortDate } from '../../lib/format'
import OfferList from './OfferList'
import ViewerPanel from './ViewerPanel'

const LABEL = 'text-[11px] font-bold uppercase tracking-[0.12em] text-muted'

// Job detail (03-gig.html). Three viewers — the poster, another signed-in user, signed out — and the
// screen changes shape after an accept: the track moves, one offer is marked, the rest are rejected,
// and the offer form is gone.
//
// The job comes from the API (GET /api/gigs/:id), which decides what this viewer may see: the poster
// gets every offer, anyone else only their own, and everyone the offerCount. Every action is one POST
// that the server checks and applies whole (accepting runs in one transaction), and it answers with the
// job as it now stands, which replaces the one on screen. If the server refuses, nothing changed.
export default function GigPage() {
  const { gigId } = useParams()
  const { user } = useAuth()
  // A new job, or a new viewer, starts fresh: no last job's messages or half-written offer.
  return <GigView key={`${gigId}|${user?.id ?? ''}`} gigId={gigId} />
}

function GigView({ gigId }) {
  const { user, status: authStatus } = useAuth()
  const [attempt, setAttempt] = useState(0) // Try again bumps it, which asks again
  // The last answer, tagged with the request it answers: { key, gig } or { key, failure, missing }.
  const [result, setResult] = useState(null)
  const [busy, setBusy] = useState(false)
  const [failure, setFailure] = useState(null)
  const [announcement, setAnnouncement] = useState('')

  // What the server shows depends on who is asking, so signing in or out asks again.
  const key = `${gigId}|${user?.id ?? ''}|${attempt}`
  const path = `/gigs/${encodeURIComponent(gigId)}`

  useEffect(() => {
    if (authStatus === 'loading') return // wait to know who is asking, so the job loads once
    const ctl = new AbortController()
    getJson(path, { signal: ctl.signal })
      .then((data) => setResult({ key, gig: data.gig }))
      .catch((err) => {
        if (err.name !== 'AbortError') setResult({ key, failure: err.message, missing: err.status === 404 })
      })
    return () => ctl.abort()
  }, [key, path, authStatus])

  if (result?.key !== key) return <GigSkeleton />
  if (result.missing) return <Missing />
  if (result.failure) return <LoadError message={result.failure} onRetry={() => setAttempt((n) => n + 1)} />

  const { gig } = result
  const poster = isPoster(gig, user)
  const show = (next) => setResult((r) => (r?.key === key ? { ...r, gig: next } : r))

  // One action on this job. The server answers with the whole job, which replaces the one on screen.
  // If it refuses (someone else got there first, the job moved on), nothing changed there; the job is
  // asked for again so the screen shows where it actually is now.
  async function send(action, body, said, request = postJson) {
    setBusy(true)
    setFailure(null)
    try {
      const data = await request(`${path}${action}`, body)
      show(data.gig)
      setAnnouncement(said)
    } catch (err) {
      setFailure(err.message)
      if (err.status === 409) getJson(path).then((data) => show(data.gig), () => {})
    } finally {
      setBusy(false)
    }
  }

  const actions = {
    // The offer form shows its own errors, so this one throws instead of using `send`.
    offer: async (fields) => {
      const data = await postJson(`${path}/offers`, fields)
      show(data.gig)
      setAnnouncement('Your offer was sent.')
    },
    cancel: () => send('/cancel', {}, 'Job cancelled.'),
    close: () => send('/close', {}, 'Job closed.'),
    deliver: () => send('/deliver', {}, 'Marked as delivered.'),
    // Your own pending offer. Revise goes through the offer form (it shows its own errors, so it throws);
    // withdraw is one DELETE, and the job comes back without your offer, so you could offer again.
    revise: async (offer, fields) => {
      const data = await patchJson(`${path}/offers/${encodeURIComponent(offer.id)}`, fields)
      show(data.gig)
      setAnnouncement('Your offer was updated.')
    },
    withdraw: (offer) =>
      send(`/offers/${encodeURIComponent(offer.id)}`, undefined, 'Your offer was withdrawn.', (url) => deleteJson(url)),
  }
  const accept = (offer) =>
    send(
      `/offers/${encodeURIComponent(offer.id)}/accept`,
      {},
      `Accepted ${offer.freelancer.name}’s offer. Every other offer was rejected.`,
    )
  const reject = (offer) =>
    send(`/offers/${encodeURIComponent(offer.id)}/reject`, {}, `Rejected ${offer.freelancer.name}’s offer.`)

  return (
    <article>
      <nav className={LABEL} aria-label="Breadcrumb">
        <Link to="/browse" className="hover:text-ink">
          Find work
        </Link>{' '}
        <span className="text-accent-500" aria-hidden="true">
          /
        </span>{' '}
        {gig.category}
      </nav>

      <div className="mt-4 flex flex-wrap items-start justify-between gap-6">
        <div className="min-w-0 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2.5">
            <Badge status={gig.status} />
            <span className="text-xs text-muted">
              Posted {shortDate(gig.postedAt)} by{' '}
              {poster ? (
                'you'
              ) : (
                // From the job to the person who posted it, and on to their other jobs on Find work.
                <Link
                  to={`/browse?${new URLSearchParams({ poster: gig.poster.email })}`}
                  className="font-bold hover:text-ink hover:underline"
                >
                  {gig.poster.name}
                </Link>
              )}
            </span>
          </div>
          <h1 className="mt-3 break-words font-display text-4xl font-bold tracking-[-0.02em] text-ink">{gig.title}</h1>
          <p className="mt-3 whitespace-pre-line break-words text-sm text-ink/80">{gig.description}</p>
        </div>
        <dl className="w-full rounded-card border border-line bg-paper p-5 sm:w-56">
          <dt className={LABEL}>Budget</dt>
          <dd className="font-display text-3xl font-bold tabular-nums tracking-tight text-ink">{money(gig.budget)}</dd>
          <dt className={`mt-3 ${LABEL}`}>Wanted by</dt>
          <dd className="font-display text-base font-bold text-ink">{longDate(gig.wantedBy)}</dd>
          <dt className={`mt-3 ${LABEL}`}>Offers</dt>
          <dd className="font-display text-3xl font-bold tabular-nums tracking-tight text-brand-700">{offerCount(gig)}</dd>
        </dl>
      </div>

      <StatusTrack gig={gig} className="mt-6 rounded-card border border-line bg-paper p-5" />

      {failure && (
        <div role="alert" className="mt-6 rounded-card border border-red-200 bg-red-50 px-5 py-4">
          <p className="text-sm font-bold text-red-900">{failure}</p>
          <p className="mt-1 text-xs text-red-900/70">Nothing was changed.</p>
        </div>
      )}

      <ViewerPanel gig={gig} user={user} busy={busy} actions={actions} />

      {poster && (
        <OfferList
          offers={gig.offers}
          open={acceptsOffers(gig)}
          busy={busy}
          onAccept={accept}
          onReject={reject}
        />
      )}

      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>
    </article>
  )
}

const Bone = ({ className }) => <span className={`block animate-pulse rounded bg-line ${className}`} />

/** Keeps the shape of the page so the numbers do not shove things around when they land. */
function GigSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading the job">
      <Bone className="h-3 w-32" />
      <div className="mt-4 flex flex-wrap items-start justify-between gap-6">
        <div className="w-full max-w-2xl space-y-3">
          <Bone className="h-6 w-40" />
          <Bone className="h-9 w-3/4" />
          <Bone className="h-4 w-full" />
          <Bone className="h-4 w-5/6" />
        </div>
        <div className="w-full space-y-3 rounded-card border border-line bg-paper p-5 sm:w-56">
          <Bone className="h-3 w-16" />
          <Bone className="h-8 w-20" />
          <Bone className="h-3 w-16" />
          <Bone className="h-5 w-28" />
          <Bone className="h-3 w-16" />
          <Bone className="h-8 w-10" />
        </div>
      </div>
      <div className="mt-6 rounded-card border border-line bg-paper p-5">
        <Bone className="h-7 w-full" />
      </div>
    </div>
  )
}

/** Plain words, no status code, always a retry. */
function LoadError({ message, onRetry }) {
  return (
    <div role="alert" className="rounded-card border border-red-200 bg-red-50 px-6 py-14 text-center">
      <h1 className="font-display text-2xl font-bold tracking-tight text-red-900">This job would not load</h1>
      <p className="mx-auto mt-3 max-w-sm text-sm text-red-900/70">
        {message} This usually passes in a moment.
      </p>
      <div className="mt-7">
        <Button variant="commit" className="px-3 py-1.5 text-xs" onClick={onRetry}>
          Try again
        </Button>
      </div>
    </div>
  )
}

function Missing() {
  return (
    <div className="rounded-card border border-line bg-surface px-6 py-14 text-center">
      <h1 className="font-display text-2xl font-bold tracking-tight text-ink">There is no job here</h1>
      <p className="mx-auto mt-3 max-w-sm text-sm text-muted">
        It may have been taken down, or the link is not quite right.
      </p>
      <div className="mt-7">
        <Link to="/browse" className={buttonClass('secondary', 'px-3 py-1.5 text-xs')}>
          Back to Find work
        </Link>
      </div>
    </div>
  )
}
