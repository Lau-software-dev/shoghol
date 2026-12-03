import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import AuthProvider from '../../auth/AuthProvider'
import { GIG_STATUS } from '../../domain/gigStatus'
import { withAcceptedOffer } from '../../domain/offers'
import { fakeApi } from '../../test/fakeApi'
import GigPage from './GigPage'
import { validateOffer } from './validateOffer'

const EMMA = 'emma.chakkour@lau.edu' // posted the logo job
const STRANGER = 'tala.nasr@lau.edu' // has not offered on it
const KARIM = 'karim.hawa@lau.edu' // has offered on it

// The page as the app runs it: AuthProvider asks the (fake) API who is signed in, then the page asks for the job.
function renderGig(who, id = 'logo-student-club', { before, ...apiOptions } = {}) {
  const api = fakeApi({ signedIn: who, ...apiOptions })
  before?.(api)
  render(
    <MemoryRouter initialEntries={[`/gigs/${id}`]}>
      <AuthProvider>
        <Routes>
          <Route path="/gigs/:gigId" element={<GigPage />} />
          <Route path="/signin" element={<p>sign in page</p>} />
        </Routes>
      </AuthProvider>
    </MemoryRouter>,
  )
  return api
}

describe('the poster', () => {
  it('sees every offer, with accept and reject', async () => {
    renderGig(EMMA)
    expect(await screen.findByText('You posted this.')).toBeInTheDocument()
    expect(screen.getByText('Four people have offered.')).toBeInTheDocument()
    expect(screen.getByText('Only you can read these')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Accept Giovanny Raad’s offer' })).toBeEnabled()
    expect(screen.getByText(/rejects the other three in the same action/)).toBeInTheDocument()
  })

  it('accepting changes the whole screen: one accepted, the rest rejected, track moved, no actions left', async () => {
    renderGig(EMMA)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Accept Giovanny Raad’s offer' }))

    expect(await screen.findByText('You accepted Giovanny Raad’s offer.')).toBeInTheDocument()
    const offers = within(screen.getByRole('region', { name: 'The offers' }))
    expect(offers.getAllByText('Rejected automatically')).toHaveLength(3)
    expect(offers.getByText('Accepted')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Accept / })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Cancel job' })).not.toBeInTheDocument()
    expect(screen.getByRole('listitem', { current: 'step' })).toHaveTextContent('Assigned')
  })

  it('the accept is sent to the server, which keeps it', async () => {
    const api = renderGig(EMMA)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Accept Lea Haddad’s offer' }))
    expect(await screen.findByText('You accepted Lea Haddad’s offer.')).toBeInTheDocument()
    expect(api.calls).toContain('POST /api/gigs/logo-student-club/offers/o4/accept')
    expect(api.gigs.get('logo-student-club').status).toBe(GIG_STATUS.ASSIGNED)
  })

  it('when someone got there first, says so, changes nothing, and shows the job as it now is', async () => {
    const api = renderGig(EMMA)
    const user = userEvent.setup()
    const accept = await screen.findByRole('button', { name: 'Accept Giovanny Raad’s offer' })
    // Meanwhile, in another tab, Emma accepted Lea's offer.
    api.gigs.set('logo-student-club', withAcceptedOffer(api.gigs.get('logo-student-club'), 'o4'))
    await user.click(accept)

    expect(await screen.findByRole('alert')).toHaveTextContent('This job is no longer taking offers.')
    expect(screen.getByText('Nothing was changed.')).toBeInTheDocument()
    expect(await screen.findByText('You accepted Lea Haddad’s offer.')).toBeInTheDocument()
  })

  it('cancelling asks first, then stops the track', async () => {
    renderGig(EMMA)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Cancel job' }))
    expect(screen.getByText(/The 4 offers waiting on it will be turned down/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Yes, cancel job' }))
    expect(await screen.findByText('You cancelled this job.')).toBeInTheDocument()
    expect(screen.getByText(/Cancelled by the poster/)).toBeInTheDocument()
  })
})

describe('another signed-in user', () => {
  it('sees only the count, never the offers', async () => {
    renderGig(STRANGER)
    expect(await screen.findByText('Four people have offered.')).toBeInTheDocument()
    expect(screen.queryByText('The offers')).not.toBeInTheDocument()
    expect(screen.queryByText(/debate society/)).not.toBeInTheDocument()
  })

  it('makes an offer, after which the form is gone and their offer shows as pending', async () => {
    const api = renderGig(STRANGER)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Make an offer' }))
    await user.click(screen.getByRole('button', { name: 'Send offer' }))
    expect(screen.getByText('Say how long it will take.')).toBeInTheDocument() // validated before sending
    expect(api.calls).not.toContain('POST /api/gigs/logo-student-club/offers')

    await user.type(screen.getByLabelText('Days to deliver'), '3')
    await user.type(screen.getByLabelText('A note to the poster'), 'I have done three club logos.')
    await user.click(screen.getByRole('button', { name: 'Send offer' }))

    expect(await screen.findByText('You offered.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Send offer' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Make an offer' })).not.toBeInTheDocument()
    expect(screen.getByText('Pending')).toBeInTheDocument()
    expect(screen.getByText('5')).toBeInTheDocument() // the offer count went up
  })

  it('keeps the form, with the server’s reason, when the offer is refused', async () => {
    const api = renderGig(STRANGER)
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Make an offer' }))
    await user.type(screen.getByLabelText('Days to deliver'), '3')
    await user.type(screen.getByLabelText('A note to the poster'), 'I have done three club logos.')
    api.failNext(409, 'not_open', 'This job is no longer taking offers.')
    await user.click(screen.getByRole('button', { name: 'Send offer' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('This job is no longer taking offers.')
    expect(screen.getByRole('button', { name: 'Send offer' })).toBeEnabled()
  })

  it('who already offered sees their own offer and no way to offer again', async () => {
    renderGig(KARIM)
    expect(await screen.findByText('You offered.')).toBeInTheDocument()
    expect(screen.getByText(/debate society/)).toBeInTheDocument() // their own words
    expect(screen.queryByText(/Two concepts first/)).not.toBeInTheDocument() // not anyone else's
    expect(screen.queryByRole('button', { name: 'Make an offer' })).not.toBeInTheDocument()
  })

  it('cannot offer on a job that is not open', async () => {
    renderGig(STRANGER, 'event-photos')
    expect(await screen.findByText('This job is no longer taking offers.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Make an offer' })).not.toBeInTheDocument()
  })
})

describe('signed out', () => {
  it('shows the job with sign-in where the action would be', async () => {
    renderGig(null)
    expect(await screen.findByText('Sign in to offer on this job.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign in' })).toHaveAttribute('href', '/signin')
    expect(screen.queryByRole('button', { name: 'Make an offer' })).not.toBeInTheDocument()
  })
})

describe('data states', () => {
  it('shows a skeleton while the job arrives, then the job', async () => {
    renderGig(null, 'logo-student-club', { delay: 20 })
    expect(screen.getByLabelText('Loading the job')).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Logo for a student club' })).toBeInTheDocument()
  })

  it('says plainly when there is no such job', async () => {
    renderGig(null, 'nope')
    expect(await screen.findByText('There is no job here')).toBeInTheDocument()
  })

  it('offers a retry when loading fails, with the reason in plain words', async () => {
    renderGig(null, 'logo-student-club', {
      before: (api) => api.failNext(502, 'offline', 'Can’t reach the server.', { on: 'GET /api/gigs/' }),
    })
    expect(await screen.findByText('This job would not load')).toBeInTheDocument()
    expect(screen.getByText(/Can’t reach the server\./)).toBeInTheDocument()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByRole('heading', { name: 'Logo for a student club' })).toBeInTheDocument()
  })
})

describe('validateOffer', () => {
  const ok = { amount: '80', days: '4', message: 'Happy to.' }
  it('accepts a sensible offer', () => expect(validateOffer(ok)).toEqual({}))
  it('wants whole dollars and days', () => {
    expect(validateOffer({ ...ok, amount: '79.5' }).amount).toBeTruthy()
    expect(validateOffer({ ...ok, days: '0' }).days).toBeTruthy()
    expect(validateOffer({ ...ok, message: '  ' }).message).toBeTruthy()
  })
})
