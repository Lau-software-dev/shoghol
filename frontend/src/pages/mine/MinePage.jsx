import { useEffect, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router-dom'
import EmptyState from '../../components/EmptyState'
import ErrorState from '../../components/ErrorState'
import { GigRowSkeleton } from '../../components/GigRow'
import { buttonClass } from '../../components/buttonStyles'
import { getJson } from '../../lib/getJson'
import OfferRow from './OfferRow'
import PostedCard, { PostedCardSkeleton } from './PostedCard'

const SMALL = 'px-3 py-1.5 text-xs'

// My jobs (05-mine.html). Two sides of your jobs: the ones you posted, and the ones you offered on.
// Which tab is open lives in the URL (?tab=offers), so a refresh or a shared link opens the same tab.
// Both lists come from the API (GET /api/me/gigs and /api/me/offers), which reads who you are from the
// session cookie: the page never sends a user id. They load together, so switching tabs is instant.
export default function MinePage() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const [attempt, setAttempt] = useState(0) // Try again bumps it, which asks again
  // The last answer, tagged with the attempt it answers: { attempt, posted, offered } or { attempt, failure, status }.
  const [result, setResult] = useState(null)

  useEffect(() => {
    const ctl = new AbortController()
    Promise.all([getJson('/me/gigs', { signal: ctl.signal }), getJson('/me/offers', { signal: ctl.signal })])
      .then(([mine, offers]) => setResult({ attempt, posted: mine.gigs, offered: offers.offers }))
      .catch((err) => {
        if (err.name === 'AbortError') return
        // 401: no session, or it expired. Not a server failure, so it gets its own panel, not Try again.
        setResult({ attempt, failure: err.message, status: err.status === 401 ? 'signed_out' : 'error' })
      })
    return () => ctl.abort()
  }, [attempt])

  // 'loading' | 'error' | 'signed_out' | 'ready'
  const status = result?.attempt !== attempt ? 'loading' : (result.status ?? 'ready')
  const failure = result?.failure
  const tab = searchParams.get('tab') === 'offers' ? 'offers' : 'posted'
  const ready = status === 'ready'
  const posted = ready ? result.posted : []
  const offered = ready ? result.offered : []
  const shown = tab === 'posted' ? posted : offered

  return (
    <section>
      <h1 className="font-display text-4xl font-bold tracking-[-0.02em] text-ink">My jobs</h1>
      {/* No counts until the jobs have arrived. */}
      <Tabs tab={tab} postedCount={ready ? posted.length : null} offeredCount={ready ? offered.length : null} />

      <div className="mt-5">
        {/* Cards and panels use <h3> like the design; this keeps the outline h1 → h2 → h3. */}
        <h2 className="sr-only">{tab === 'posted' ? 'Jobs you posted' : 'Your offers'}</h2>

        {/* The data states, from the real requests: waiting, failed, signed out, empty, or the jobs. */}
        {status === 'loading' && <Loading tab={tab} />}
        {status === 'error' && (
          <ErrorState title="My jobs would not load" message={failure} onRetry={() => setAttempt((n) => n + 1)} />
        )}
        {status === 'signed_out' && (
          <EmptyState title="Sign in again to see your jobs" text="Your session has ended. Sign in, and you will come back here.">
            <Link to="/signin" state={{ from: location.pathname + location.search }} className={buttonClass('propose', SMALL)}>
              Sign in
            </Link>
          </EmptyState>
        )}
        {ready && shown.length === 0 && <Empty tab={tab} />}
        {ready && shown.length > 0 && tab === 'posted' && (
          <ul className="space-y-4">
            {posted.map((gig) => (
              <PostedCard key={gig.id} gig={gig} />
            ))}
          </ul>
        )}
        {ready && shown.length > 0 && tab === 'offers' && (
          <ul className="space-y-3">
            {offered.map(({ gig, offer }) => (
              <OfferRow key={offer.id} gig={gig} offer={offer} />
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}

// Grey shapes of what is coming: cards for Posted, rows for My offers (the same shape as Find work's rows).
function Loading({ tab }) {
  return tab === 'posted' ? (
    <ul aria-busy="true" aria-label="Loading your jobs" className="space-y-4">
      <PostedCardSkeleton />
      <PostedCardSkeleton />
    </ul>
  ) : (
    <ul aria-busy="true" aria-label="Loading your offers" className="space-y-3">
      <GigRowSkeleton />
      <GigRowSkeleton />
      <GigRowSkeleton />
    </ul>
  )
}

// Nothing on this tab yet: say what would be here, and point at the action that fills it.
function Empty({ tab }) {
  return tab === 'posted' ? (
    <EmptyState
      title="You have not posted a job"
      text="Jobs you post appear here with their offers and where each one has got to."
    >
      <Link to="/post" className={buttonClass('propose', SMALL)}>
        Post a job
      </Link>
    </EmptyState>
  ) : (
    <EmptyState title="You have not made an offer" text="Offers you make appear here, with whether you got the job.">
      <Link to="/browse" className={buttonClass('propose', SMALL)}>
        Find work
      </Link>
    </EmptyState>
  )
}

const TAB = 'border-b-2 pb-2.5 font-display text-sm font-bold'
const CURRENT = `${TAB} border-accent-400 text-ink`
const OTHER = `${TAB} border-transparent text-muted hover:text-ink`
const COUNT = 'ml-1.5 rounded-full bg-surface px-2 py-0.5 font-mono text-[10px] tabular-nums text-muted'

// The two tabs. Each is a link to its own URL, and the open one is marked aria-current.
function Tabs({ tab, postedCount, offeredCount }) {
  return (
    <div className="mt-6 border-b border-line">
      <nav className="flex gap-8" aria-label="My jobs">
        <Link
          to="/mine"
          aria-current={tab === 'posted' ? 'page' : undefined}
          className={tab === 'posted' ? CURRENT : OTHER}
        >
          Posted {postedCount !== null && <span className={COUNT}>{postedCount}</span>}
        </Link>
        <Link
          to="/mine?tab=offers"
          aria-current={tab === 'offers' ? 'page' : undefined}
          className={tab === 'offers' ? CURRENT : OTHER}
        >
          My offers {offeredCount !== null && <span className={COUNT}>{offeredCount}</span>}
        </Link>
      </nav>
    </div>
  )
}
