import { Link, Route, Routes } from 'react-router-dom';
import HomePage from './pages/HomePage.jsx';
import BookDetail from './pages/BookDetail.jsx';

export default function App() {
  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link visually-hidden">
        Skip to main content
      </a>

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
            <Link to="/" className="site-nav__link">
              Browse Books
            </Link>
          </nav>
        </div>
      </header>

      <main id="main-content" className="site-main" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/books/:id" element={<BookDetail />} />
          <Route
            path="*"
            element={
              <section className="not-found-panel">
                <h1>Page not found</h1>
                <p>The page you requested is not in the library catalog.</p>
                <Link to="/" className="btn btn--primary">
                  Return to catalog
                </Link>
              </section>
            }
          />
        </Routes>
      </main>

      <footer className="site-footer">
        <p>Community Library Management System &middot; Patron Catalog</p>
      </footer>
    </div>
  );
}
