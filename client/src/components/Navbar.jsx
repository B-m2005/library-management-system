import { Link, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useReadingList } from '../context/ReadingListContext.jsx';

/**
 * Primary navigation bar displaying live reading list count, librarian links, and auth status.
 */
export default function Navbar() {
  const navigate = useNavigate();
  const auth = useAuth();
  const { count, detachAccountList } = useReadingList();

  const isAuthenticated = Boolean(auth?.token || localStorage.getItem('token'));
  const isLibrarian = auth?.user?.role === 'LIBRARIAN';

  function handleLogout() {
    auth?.logout();
    detachAccountList();
    navigate('/');
  }

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <Link to="/" className="site-brand">
          <svg
            aria-hidden="true"
            className="site-brand__icon"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
            <path d="M8 7h6" />
            <path d="M8 11h8" />
          </svg>
          <span className="site-brand__text">Athenaeum Catalog</span>
        </Link>

        <nav aria-label="Primary" className="site-nav">
          <NavLink to="/" end className="site-nav__link">
            Browse Books
          </NavLink>

          <NavLink to="/spaces" className="site-nav__link">
            Book a Space
          </NavLink>

          <NavLink to="/reading-list" className="site-nav__link site-nav__link--count">
            <span>Reading List</span>
            <span className="nav-count-badge" data-testid="reading-list-count">
              {count}
            </span>
          </NavLink>

          {isLibrarian && (
            <>
              <NavLink to="/admin/borrow-requests" className="site-nav__link">
                Manage Borrows
              </NavLink>
              <NavLink to="/admin/bookings" className="site-nav__link">
                Manage Bookings
              </NavLink>
            </>
          )}

          {isAuthenticated ? (
            <div className="site-nav__auth">
              {auth?.user?.email && (
                <span className="site-nav__user">{auth.user.email}</span>
              )}
              <button
                type="button"
                className="btn btn--ghost btn--compact"
                onClick={handleLogout}
              >
                Sign out
              </button>
            </div>
          ) : (
            <div className="site-nav__auth">
              <NavLink to="/login" className="site-nav__link">
                Sign in
              </NavLink>
              <NavLink to="/register" className="btn btn--primary btn--compact">
                Register
              </NavLink>
            </div>
          )}
        </nav>
      </div>
    </header>
  );
}
