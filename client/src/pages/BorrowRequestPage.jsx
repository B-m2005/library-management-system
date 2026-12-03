import { useCallback, useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { API_URL } from '../config.js';
import { TOKEN_STORAGE_KEY, useAuth } from '../context/AuthContext.jsx';
import { useReadingList } from '../context/ReadingListContext.jsx';

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function formatDate(value) {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleDateString();
}

/**
 * Protected route page for submitting a borrow request from the reading list.
 */
export default function BorrowRequestPage() {
  const pickupDateId = useId();
  const notesId = useId();

  const auth = useAuth();
  const { items, clearList } = useReadingList();

  const [pickupDate, setPickupDate] = useState(getTodayDateString);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedSummary, setSubmittedSummary] = useState(null);
  const [myRequests, setMyRequests] = useState([]);
  const [error, setError] = useState('');

  const token = auth?.token || localStorage.getItem(TOKEN_STORAGE_KEY);

  const loadMyRequests = useCallback(async () => {
    if (!token) return;
    try {
      const response = await axios.get(`${API_URL}/borrow-requests/my`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (Array.isArray(response?.data)) {
        setMyRequests(response.data);
      }
    } catch {
      // Ignore if backend is unavailable in isolated unit tests.
    }
  }, [token]);

  useEffect(() => {
    document.title = 'Submit Borrow Request | Athenaeum';
    loadMyRequests();
  }, [loadMyRequests]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmittedSummary(null);

    if (items.length === 0) {
      setError('Add at least one book to your reading list before submitting a request.');
      return;
    }

    if (!pickupDate) {
      setError('Please choose a preferred pickup date.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await axios.post(
        `${API_URL}/borrow-requests`,
        {
          bookIds: items.map((book) => Number(book.id)),
          pickupDate: new Date(`${pickupDate}T09:00:00`).toISOString(),
          notes: notes.trim() || undefined,
        },
        {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        },
      );

      const created = Array.isArray(response?.data)
        ? response.data
        : response?.data
          ? [response.data]
          : [];

      setSubmittedSummary({
        pickupDate,
        count: created.length || items.length,
      });
      setNotes('');
      clearList();
      if (created.length > 0) {
        setMyRequests((prev) => [...created, ...prev]);
      }
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || 'Unable to submit borrow request.';
      setError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="form-page">
      <div className="detail-breadcrumb">
        <Link to="/reading-list" className="back-link">
          <span aria-hidden="true">&larr;</span> Back to reading list
        </Link>
      </div>

      <section className="form-card">
        <p className="catalog-hero__eyebrow">Protected Patron Action</p>
        <h1 className="form-card__title">Submit Borrow Request</h1>
        <p className="form-card__subtitle">
          Confirm pickup details for the books in your reading list.
        </p>

        {submittedSummary && (
          <div className="status-banner status-banner--success" role="status">
            <strong>Borrow request submitted!</strong> Scheduled pickup for{' '}
            {submittedSummary.pickupDate} ({submittedSummary.count}{' '}
            {submittedSummary.count === 1 ? 'book' : 'books'}).
          </div>
        )}

        {error && (
          <div className="status-banner status-banner--error" role="alert">
            {error}
          </div>
        )}

        {items.length > 0 ? (
          <form className="stacked-form" onSubmit={handleSubmit}>
            <div className="borrow-summary">
              <h2 className="book-detail__section-heading">
                Books requested ({items.length})
              </h2>
              <ul className="borrow-summary__list">
                {items.map((book) => (
                  <li key={book.id}>
                    <strong>{book.title}</strong> — {book.author}
                  </li>
                ))}
              </ul>
            </div>

            <div className="form-field">
              <label htmlFor={pickupDateId} className="field-label">
                Preferred pickup date
              </label>
              <input
                id={pickupDateId}
                name="pickupDate"
                type="date"
                className="text-input"
                value={pickupDate}
                min={getTodayDateString()}
                onChange={(event) => setPickupDate(event.target.value)}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor={notesId} className="field-label">
                Pickup notes (optional)
              </label>
              <textarea
                id={notesId}
                name="notes"
                rows={3}
                className="text-input text-input--textarea"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Any accessibility or desk pickup preferences..."
              />
            </div>

            <button type="submit" className="btn btn--primary" disabled={submitting}>
              {submitting ? 'Submitting...' : 'Confirm borrow request'}
            </button>
          </form>
        ) : (
          !submittedSummary && (
            <div className="state-panel state-panel--empty">
              <p>Your reading list has no books to borrow right now.</p>
              <Link to="/" className="btn btn--primary">
                Browse catalog
              </Link>
            </div>
          )
        )}
      </section>

      {myRequests.length > 0 && (
        <section className="bookings-panel" aria-labelledby="my-borrow-requests-heading">
          <h2 id="my-borrow-requests-heading" className="form-card__section-title">
            Your borrow requests ({myRequests.length})
          </h2>
          <ul className="bookings-list" role="list">
            {myRequests.map((reqItem) => (
              <li key={reqItem.id} className="booking-item">
                <div>
                  <p className="booking-item__space">
                    {reqItem.book?.title || `Book #${reqItem.bookId}`}
                  </p>
                  <p className="booking-item__time">
                    Status: <strong>{reqItem.status}</strong>
                    {reqItem.dueDate ? ` · Due ${formatDate(reqItem.dueDate)}` : ''}
                    {reqItem.fineAmount > 0
                      ? ` · Fine: $${Number(reqItem.fineAmount).toFixed(2)}`
                      : ''}
                  </p>
                </div>
                <span className={`status-pill status-pill--${String(reqItem.status).toLowerCase()}`}>
                  {reqItem.status}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
