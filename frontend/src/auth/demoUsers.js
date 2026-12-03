// The demo accounts the backend seeds (backend/src/seed.js, with `npm run dev:memory` or SEED_DEMO=true).
// The sign-in page offers the first few as buttons that fill the form; the server does the checking.
// The names and emails match the posters and freelancers of the seeded jobs, so signing in as Emma
// makes you the poster of her jobs.

export const DEMO_PASSWORD = 'password123' // backend/src/seed.js DEMO_PASSWORD

const person = (name) => ({ name, email: `${name.toLowerCase().replace(/\s+/g, '.')}@lau.edu` })

export const DEMO_USERS = [
  person('Emma Chakkour'),
  person('Karim Hawa'),
  person('Giovanny Raad'),
  person('Lea Haddad'),
  person('Njteh Balian'),
]
