import { useCallback, useEffect, useMemo, useState } from 'react'
import { getJson, postJson, RequestError } from '../lib/getJson'
import { AuthContext } from './AuthContext'
import { validateRegister } from './validateRegister'

// Who is signed in, for the whole app. The session is an HttpOnly cookie the page cannot read, so the
// server is asked once on load (GET /api/auth/me); sign in, register and sign out then update `user`
// from the server's replies. Errors are RequestErrors carrying the server's code (wrong_login,
// email_taken, bad_email…) and a message ready to show.
//
// `initialUser` (a user object, or null for signed out) skips the question to the server: tests use it.
export default function AuthProvider({ children, initialUser }) {
  const given = initialUser !== undefined
  const [user, setUser] = useState(given ? initialUser : null)
  const [status, setStatus] = useState(given ? 'ready' : 'loading')

  useEffect(() => {
    if (given) return
    const ctl = new AbortController()
    getJson('/auth/me', { signal: ctl.signal })
      .then((data) => {
        setUser(data.user ?? null)
        setStatus('ready')
      })
      .catch((err) => {
        if (err.name === 'AbortError') return
        // The server could not say: treat the visitor as signed out. Pages that need the API say so themselves.
        setUser(null)
        setStatus('ready')
      })
    return () => ctl.abort()
  }, [given])

  const signIn = useCallback(async ({ email, password }) => {
    const data = await postJson('/auth/login', { email, password })
    setUser(data.user)
    return data.user
  }, [])

  const register = useCallback(async (fields) => {
    // Same rules as the server, so a mistake never costs a request; the server checks again anyway.
    const [field] = Object.keys(validateRegister(fields))
    if (field) throw new RequestError(400, `bad_${field}`, validateRegister(fields)[field])
    const data = await postJson('/auth/signup', fields)
    setUser(data.user)
    return data.user
  }, [])

  // Signed out here even if the server can't be reached: the page should not go on acting as someone
  // who asked to leave. The cookie then lasts until it expires or the next sign-out gets through.
  const signOut = useCallback(async () => {
    try {
      await postJson('/auth/logout')
    } catch {
      // see above
    }
    setUser(null)
  }, [])

  const value = useMemo(
    () => ({ user, status, signIn, register, signOut }),
    [user, status, signIn, register, signOut],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
