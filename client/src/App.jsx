import { Link, Route, Routes } from 'react-router-dom';
import Navbar from './components/Navbar.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ReadingListProvider } from './context/ReadingListContext.jsx';
import AdminBookingsPage from './pages/AdminBookingsPage.jsx';
import AdminBorrowRequestsPage from './pages/AdminBorrowRequestsPage.jsx';
import BookDetail from './pages/BookDetail.jsx';
import BorrowRequestPage from './pages/BorrowRequestPage.jsx';
import HomePage from './pages/HomePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import ReadingListPage from './pages/ReadingListPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import SpaceBookingPage from './pages/SpaceBookingPage.jsx';

export default function App() {
  return (
    <AuthProvider>
      <ReadingListProvider>
        <div className="app-shell">
          <a href="#main-content" className="skip-link visually-hidden">
            Skip to main content
          </a>

          <Navbar />

          <main id="main-content" className="site-main" tabIndex={-1}>
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/books/:id" element={<BookDetail />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/reading-list" element={<ReadingListPage />} />
              <Route
                path="/borrow"
                element={
                  <ProtectedRoute>
                    <BorrowRequestPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/spaces"
                element={
                  <ProtectedRoute>
                    <SpaceBookingPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/borrow-requests"
                element={
                  <ProtectedRoute allowedRoles={['LIBRARIAN']}>
                    <AdminBorrowRequestsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/bookings"
                element={
                  <ProtectedRoute allowedRoles={['LIBRARIAN']}>
                    <AdminBookingsPage />
                  </ProtectedRoute>
                }
              />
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
      </ReadingListProvider>
    </AuthProvider>
  );
}
