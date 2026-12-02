import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import ErrorState from '../../components/ErrorState'
import GigRow, { GigRowSkeleton } from '../../components/GigRow'
import { getJson } from '../../lib/getJson'
import FilterBar from './FilterBar'
import NoMatches from './NoMatches'
import Pagination from './Pagination'

const LINK = 'font-bold text-brand-700 underline decoration-accent-400 decoration-2 underline-offset-4'

// Find work (02-browse.html). The filters live in the URL, not in state: a refresh or a copied link shows
// the same results. Every time the URL's query changes, the page asks the API for that page of the board
// (GET /api/board?…); the server filters, sorts and pages, and answers with 10 jobs and the totals.
export default function BrowsePage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { user } = useAuth()
  const [attempt, setAttempt] = useState(0) // Try again bumps it, which asks again
  // The last answer, tagged with the request it answers: { key, board } or { key, failure }.
  const [result, setResult] = useState(null)

  const filters = Object.fromEntries(searchParams)
  const query = searchParams.toString()
  const key = `${query}#${attempt}`

  useEffect(() => {
    // A newer query (the next letter typed) cancels this one, so an old answer never lands last.
    const ctl = new AbortController()
    getJson(`/board?${query}`, { signal: ctl.signal })
      .then((board) => setResult({ key: `${query}#${attempt}`, board }))
      .catch((err) => {
        if (err.name !== 'AbortError') setResult({ key: `${query}#${attempt}`, failure: err.message })
      })
    return () => ctl.abort()
  }, [query, attempt])

  // Loading until the answer for *this* query arrives; then the jobs, or what went wrong.
  const status = result?.key !== key ? 'loading' : result.failure ? 'error' : 'ready'
  const board = status === 'ready' ? result.board : null
  const failure = result?.failure

  // The server keeps ?page= between 1 and the last page; show the page it actually answered.
  const page = board?.page ?? 1

  // A new page starts at the top, not where the last one was scrolled to.
  // Braces matter: an effect may only return a clean-up function, and scrollTo returns a promise in Chrome.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [page])

  // The same filters, on page n. Page 1 is the default, so it stays out of the URL.
  function pageLink(n) {
    const next = new URLSearchParams(searchParams)
    if (n === 1) next.delete('page')
    else next.set('page', n)
    return `?${next}`
  }

  // Change one filter in the URL. An empty value means "no filter", so the key is removed.
  function setFilter(key, value) {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    next.delete('page') // a different list starts again at page 1
    // While typing in the search box, each letter replaces the last history entry instead of adding one,
    // so Back undoes the whole search, not one letter at a time.
    setSearchParams(next, { replace: key === 'q' && searchParams.has('q') })
  }

  const clearFilters = () => setSearchParams({})

  // Arrives from a "posted by" link (My jobs); the filter bar has no control for it, so say it here.
  const posterName = filters.poster && board?.gigs.find((g) => g.poster.email === filters.poster)?.poster.name

  const ready = Boolean(board)
  return (
    <section>
      <h1 className="font-display text-4xl font-bold tracking-[-0.02em] text-ink">Find work</h1>
      <p className="mt-2 text-sm text-muted">
        Everything currently posted. Make one offer per job — you can revise it while it is still pending.
      </p>
      <div className="mt-6 space-y-5">
        <FilterBar filters={filters} count={ready ? board.total : null} onChange={setFilter} onClear={clearFilters} />
        {filters.poster && (
          <p className="text-sm text-muted">
            Jobs posted by <span className="font-bold text-ink">{posterName ?? filters.poster}</span> ·{' '}
            <button type="button" className={LINK} onClick={() => setFilter('poster', '')}>
              Show everyone
            </button>
          </p>
        )}
        {/* Rows and panels use <h3> like the design; this keeps the outline h1 → h2 → h3 for screen readers. */}
        <h2 className="sr-only">Jobs</h2>
        {/* The four data states, now from the real request: waiting, failed, nothing found, or the jobs. */}
        {status === 'loading' && (
          <ul aria-busy="true" aria-label="Loading jobs" className="space-y-3">
            <GigRowSkeleton />
            <GigRowSkeleton />
            <GigRowSkeleton />
          </ul>
        )}
        {status === 'error' && (
          <ErrorState title="The job board would not load" message={failure} onRetry={() => setAttempt((n) => n + 1)} />
        )}
        {ready && board.total === 0 && (
          <NoMatches
            filters={filters}
            without={board.without}
            posterName={posterName}
            onChange={setFilter}
            onClear={clearFilters}
          />
        )}
        {ready && board.total > 0 && (
          <>
            <ul className="space-y-3">
              {board.gigs.map((gig) => (
                <GigRow key={gig.id} gig={gig} user={user} />
              ))}
            </ul>
            <Pagination page={page} pages={board.pages} linkTo={pageLink} />
          </>
        )}
      </div>
    </section>
  )
}
