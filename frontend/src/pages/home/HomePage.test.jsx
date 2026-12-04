import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import AuthProvider from '../../auth/AuthProvider'
import HomePage from './HomePage'

// A few jobs shaped like GET /api/board's answer. The 2nd is assigned, the 5th is a 4th open one.
const poster = { name: 'Lea Haddad', email: 'lea.haddad@lau.edu' }
const job = (id, title, status) => ({
  id, title, status, category: 'Design', budget: 50, wantedBy: '2099-01-01', poster, offerCount: 0, myOffer: null,
})
const BOARD = [
  job('1', 'Logo for a student club', 'open'),
  job('2', 'Instagram carousel, 6 slides', 'assigned'),
  job('3', 'Fix our React routing', 'open'),
  job('4', 'Edit a 4-minute promo video', 'open'),
  job('5', 'Arabic proofreading, 12 pages', 'open'),
]

// Replaces fetch for this test: every request gets this answer, straight away.
function serverAnswers(ok, body) {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok, status: ok ? 200 : 500, json: async () => body })))
}

// Draws Home with what it needs around it: a router, and a signed-out visitor.
function renderHome() {
  return render(
    <MemoryRouter>
      <AuthProvider initialUser={null}>
        <HomePage />
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('Home page', () => {
  it('shows the first three open jobs from the server', async () => {
    serverAnswers(true, { success: true, gigs: BOARD })
    renderHome()

    expect(await screen.findByText('Logo for a student club')).toBeInTheDocument()
    expect(screen.getByText('Fix our React routing')).toBeInTheDocument()
    expect(screen.getByText('Edit a 4-minute promo video')).toBeInTheDocument()
    // The assigned job is removed by .filter(), the 4th open job by .slice(0, 3)
    expect(screen.queryByText('Instagram carousel, 6 slides')).not.toBeInTheDocument()
    expect(screen.queryByText('Arabic proofreading, 12 pages')).not.toBeInTheDocument()
  })

  it('shows the error box with the server’s message when the request fails', async () => {
    serverAnswers(false, { success: false, code: 'server_error', message: 'Something went wrong on our side.' })
    renderHome()

    expect(await screen.findByText('The open jobs would not load')).toBeInTheDocument()
    expect(screen.getByText('Something went wrong on our side.')).toBeInTheDocument()
  })
})