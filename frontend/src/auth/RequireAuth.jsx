import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'

// Wrap a route that needs a signed-in user. Signed-out visitors go to /signin and come back afterwards.
// Convenience only: the API refuses the same requests on its own when nobody is signed in.
export default function RequireAuth({ children }) {
  const { user, status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return null
  if (!user) return <Navigate to="/signin" replace state={{ from: location.pathname + location.search }} />
  return children
}
