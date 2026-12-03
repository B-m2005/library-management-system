import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import { TOKEN_STORAGE_KEY, useAuth } from '../context/AuthContext.jsx';

/**
 * Route guard redirecting unauthenticated users to /login when no JWT is present,
 * and optionally restricting access by user role.
 */
export default function ProtectedRoute({ children, allowedRoles }) {
  const location = useLocation();
  const auth = useAuth();
  const token = auth?.token || localStorage.getItem(TOKEN_STORAGE_KEY);

  if (!token) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (allowedRoles && allowedRoles.length > 0) {
    const role = auth?.user?.role;
    if (!role || !allowedRoles.includes(role)) {
      return (
        <section className="state-panel state-panel--error" role="alert">
          <div className="state-panel__icon" aria-hidden="true">
            !
          </div>
          <h1>Librarian access required</h1>
          <p>You do not have permission to view this administrative page.</p>
          <div className="state-panel__actions">
            <Link to="/" className="btn btn--primary">
              Return to catalog
            </Link>
          </div>
        </section>
      );
    }
  }

  return children ?? <Outlet />;
}
