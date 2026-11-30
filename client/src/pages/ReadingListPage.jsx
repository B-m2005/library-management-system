import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useReadingList } from '../context/ReadingListContext.jsx';

/**
 * Displays the user's persisted reading list with remove, clear, and borrow actions.
 */
export default function ReadingListPage() {
  const { items, count, removeBook, clearList } = useReadingList();

  useEffect(() => {
    document.title = 'Reading List | Athenaeum';
  }, []);

  return (
    <div className="reading-list-page">
      <div className="page-header-row">
        <div>
          <p className="catalog-hero__eyebrow">Patron Shelf</p>
          <h1 className="catalog-hero__title">Your Reading List</h1>
          <p className="catalog-hero__subtitle">
            Save titles you plan to borrow. Your list stays saved in this browser and merges into
            your account when you sign in.
          </p>
        </div>

        {count > 0 && (
          <div className="page-header-actions">
            <button type="button" className="btn btn--secondary" onClick={clearList}>
              Clear list
            </button>
            <Link to="/borrow" className="btn btn--primary">
              Submit borrow request
            </Link>
          </div>
        )}
      </div>

      {count === 0 ? (
        <section className="state-panel state-panel--empty" role="status">
          <h2>Your reading list is empty</h2>
          <p>Browse the catalog and add books you want to borrow or read later.</p>
          <Link to="/" className="btn btn--primary">
            Browse catalog
          </Link>
        </section>
      ) : (
        <section aria-label="Saved reading list books">
          <p className="results-count">
            <strong>{count}</strong> {count === 1 ? 'book' : 'books'} saved
          </p>
          <ul className="reading-list-items" role="list">
            {items.map((book) => {
              const isAvailable = (book.availableCopies ?? 0) > 0;
              return (
                <li key={book.id} className="reading-list-item">
                  <div className="reading-list-item__info">
                    <Link to={`/books/${book.id}`} className="reading-list-item__title">
                      {book.title}
                    </Link>
                    <p className="reading-list-item__author">by {book.author}</p>
                    <div className="reading-list-item__badges">
                      {book.genre?.name && (
                        <span className="genre-badge">{book.genre.name}</span>
                      )}
                      <span
                        className={`availability-badge ${
                          isAvailable
                            ? 'availability-badge--available'
                            : 'availability-badge--unavailable'
                        }`}
                      >
                        <span aria-hidden="true" className="availability-badge__dot" />
                        {isAvailable
                          ? `${book.availableCopies} of ${book.totalCopies} available`
                          : 'Checked out'}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn--ghost"
                    onClick={() => removeBook(book.id)}
                    aria-label={`Remove ${book.title} from reading list`}
                  >
                    Remove
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
