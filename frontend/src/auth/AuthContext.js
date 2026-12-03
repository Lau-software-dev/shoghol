import { createContext, useContext } from 'react'

export const AuthContext = createContext(null)

/**
 * { user, status, signIn, register, signOut }
 * From the API's session cookie (see AuthProvider). status is 'loading' until the server has said who is
 * signed in, then 'ready'; user is null when signed out.
 */
export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>')
  return auth
}
