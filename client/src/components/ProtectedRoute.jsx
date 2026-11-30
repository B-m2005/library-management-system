import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { TOKEN_STORAGE_KEY, useAuth } from '../context/AuthContext.jsx';

/**
 * Route guard redirecting unauthenticated users to /login when no JWT is present.
 */
export default function ProtectedRoute({ children }) {
  const location = useLocation();
  const auth = useAuth();
  const token = auth?.token || localStorage.getItem(TOKEN_STORAGE_KEY);

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  return children ?? <Outlet />;
}
