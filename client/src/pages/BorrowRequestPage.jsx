import { useEffect, useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useReadingList } from '../context/ReadingListContext.jsx';

const BORROW_REQUESTS_KEY = 'borrowRequests';

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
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
  const [submittedRequest, setSubmittedRequest] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Submit Borrow Request | Athenaeum';
  }, []);

  function handleSubmit(event) {
    event.preventDefault();
    setError('');

    if (items.length === 0) {
      setError('Add at least one book to your reading list before submitting a request.');
      return;
    }

    if (!pickupDate) {
      setError('Please choose a preferred pickup date.');
      return;
    }

    const record = {
      id: Date.now(),
      patronEmail: auth?.user?.email || 'Patron',
      pickupDate,
      notes: notes.trim(),
      books: items.map((book) => ({
        id: book.id,
        title: book.title,
        author: book.author,
      })),
      createdAt: new Date().toISOString(),
    };

    try {
      const existing = JSON.parse(localStorage.getItem(BORROW_REQUESTS_KEY) || '[]');
      localStorage.setItem(
        BORROW_REQUESTS_KEY,
        JSON.stringify([record, ...(Array.isArray(existing) ? existing : [])]),
      );
    } catch {
      // Ignore storage quota errors in restricted environments.
    }

    setSubmittedRequest(record);
    setNotes('');
    clearList();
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

        {submittedRequest && (
          <div className="status-banner status-banner--success" role="status">
            <strong>Borrow request submitted!</strong> Scheduled pickup for{' '}
            {submittedRequest.pickupDate} ({submittedRequest.books.length}{' '}
            {submittedRequest.books.length === 1 ? 'book' : 'books'}).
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

            <button type="submit" className="btn btn--primary">
              Confirm borrow request
            </button>
          </form>
        ) : (
          !submittedRequest && (
            <div className="state-panel state-panel--empty">
              <p>Your reading list has no books to borrow right now.</p>
              <Link to="/" className="btn btn--primary">
                Browse catalog
              </Link>
            </div>
          )
        )}
      </section>
    </div>
  );
}
