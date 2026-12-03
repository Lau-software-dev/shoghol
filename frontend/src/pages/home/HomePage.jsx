import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { buttonClass } from '../../components/buttonStyles'
import { getJson } from '../../lib/getJson'
import { GIG_STATUS } from '../../domain/gigStatus'
import { useAuth } from '../../auth/AuthContext'
import GigRow, { GigRowSkeleton } from '../../components/GigRow'
import ErrorState from '../../components/ErrorState'
import EmptyState from '../../components/EmptyState'
import StatusTrack from '../../components/StatusTrack'
import RuleCard from './RuleCard'

const RULES = [
  {
    title: 'Exactly one offer wins',
    text: 'Accepting an offer rejects every other one, in the same action. There is no half-accepted job.',
  },
  {
    title: 'A closed job takes no offers',
    text: 'Once a job is closed, the offer form is gone — not greyed out, gone.',
  },
  {
    title: 'You cannot bid on your own job',
    text: 'You choose from the offers on jobs you post. You can’t make one on them yourself.',
  },
]


export default function HomePage() {
  const { user } = useAuth()
  const [attempt, setAttempt] = useState(0) // Try again bumps it, which asks again
  // The last answer, tagged with the attempt it answers: { attempt, gigs } or { attempt, failure }.
  const [result, setResult] = useState(null)

  useEffect(() => {
    const ctl = new AbortController()
    getJson('/board', { signal: ctl.signal })
      .then((board) => setResult({ attempt, gigs: board.gigs }))
      .catch((err) => {
        if (err.name !== 'AbortError') setResult({ attempt, failure: err.message })
      })
    return () => ctl.abort()
  }, [attempt])

  const status = result?.attempt !== attempt ? 'loading' : result.failure ? 'error' : 'ready'
  const failure = result?.failure
  const openGigs = (result?.gigs ?? []).filter((gig) => gig.status === GIG_STATUS.OPEN).slice(0, 3)
  return (
    <>
      <section className="overflow-hidden rounded-card border border-line bg-ink text-paper px-6 py-14 sm:px-12 sm:py-20">
        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-accent-300">Student work, student rates</p>
        <h1 className="mt-5 max-w-3xl font-display text-5xl font-bold leading-[0.98] tracking-[-0.03em] sm:text-6xl">Somebody on this campus
          <br />
          can already do it.</h1>
        <p className="mt-6 max-w-xl text-base text-paper/65">
          Post what you need, people offer, you pick exactly one. Shoghol keeps the part everyone
          gets wrong — who agreed to what, and when it was done.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <Link to="/post" className={buttonClass('accent')}>
            Post a job
          </Link>
          <Link to="/browse" className={buttonClass('onDark')}>
            Find work
          </Link>

        </div>
      </section>
      <section className="mt-14">
        <div className="flex items-end justify-between gap-4">
          <h2 className="font-display text-2xl font-bold tracking-[-0.015em] text-ink">Open right now</h2>
          <Link to="/browse" className="text-sm font-bold text-brand-700 underline decoration-2 decoration-accent-400 underline-offset-4">All jobs</Link>
        </div>
        {status === 'loading' && (
          <ul aria-busy="true" aria-label="Loading jobs" className="mt-5 space-y-3">
            <GigRowSkeleton />
            <GigRowSkeleton />
            <GigRowSkeleton />
          </ul>
        )}
        {status === 'ready' && openGigs.length > 0 && (
          <ul className="mt-5 space-y-3">
            {openGigs.map((gig) => (
              <GigRow key={gig.id} gig={gig} user={user} />
            ))}
          </ul>
        )}
        {status === 'ready' && openGigs.length === 0 && (
          <div className="mt-5">
            <EmptyState
              title="Nothing is open right now"
              text="Every job has been taken. Post what you need, and people will start offering."
            >
              <Link to="/post" className={buttonClass('propose', 'px-3 py-1.5 text-xs')}>
                Post a job
              </Link>
            </EmptyState>
          </div>
        )}
        {status === 'error' && (
          <div className="mt-5">
            <ErrorState
              title="The open jobs would not load"
              message={failure}
              onRetry={() => setAttempt((n) => n + 1)}
            />
          </div>
        )}
      </section>
      <section className="mt-16">
        <h2 className="font-display text-2xl font-bold tracking-[-0.015em] text-ink">How a job runs</h2>
        <StatusTrack
          gig={{ status: GIG_STATUS.ASSIGNED }}
          className="mt-6 rounded-card border border-line bg-paper p-6"
        />
        <div className="mt-6 grid gap-5 sm:grid-cols-3">
          {RULES.map((rule) => (
            <RuleCard key={rule.title} title={rule.title} text={rule.text} />
          ))}
        </div>
      </section>
    </>
  )
}