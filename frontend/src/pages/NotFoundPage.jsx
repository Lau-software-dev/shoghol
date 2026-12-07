import { Link } from 'react-router-dom'
import { buttonClass } from '../components/buttonStyles'

// Any address the app does not know (the "*" route in App.jsx).
export default function NotFoundPage() {
  return (
    <section className="rounded-card border border-dashed border-line bg-surface px-6 py-14 text-center">
      <h1 className="font-display text-2xl font-bold tracking-[-0.015em] text-ink">Page not found</h1>
      <p className="mx-auto mt-3 max-w-sm text-sm text-muted">This address does not lead anywhere. The link may be wrong.</p>
      <div className="mt-7">
        <Link to="/" className={buttonClass('secondary', 'px-3 py-1.5 text-xs')}>Back home</Link>
      </div>
    </section>
  )
}