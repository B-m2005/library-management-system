import { useEffect, useMemo, useState } from 'react';
import { API_URL } from '../config.js';
import BookCard from './BookCard.jsx';

const SKELETON_ITEMS = Array.from({ length: 8 }, (_, index) => index);

function sortBooks(books, sortBy) {
  if (!sortBy || sortBy === 'default') {
    return books;
  }

  const copy = [...books];
  switch (sortBy) {
    case 'title-asc':
      return copy.sort((a, b) => a.title.localeCompare(b.title));
    case 'title-desc':
      return copy.sort((a, b) => b.title.localeCompare(a.title));
    case 'author-asc':
      return copy.sort((a, b) => a.author.localeCompare(b.author));
    case 'author-desc':
      return copy.sort((a, b) => b.author.localeCompare(a.author));
    default:
      return copy;
  }
}

function getSortDescription(sortBy, count) {
  const itemLabel = count === 1 ? 'book' : 'books';
  switch (sortBy) {
    case 'title-asc':
      return `Sorted by title A to Z, ${count} ${itemLabel}`;
    case 'title-desc':
      return `Sorted by title Z to A, ${count} ${itemLabel}`;
    case 'author-asc':
      return `Sorted by author A to Z, ${count} ${itemLabel}`;
    case 'author-desc':
      return `Sorted by author Z to A, ${count} ${itemLabel}`;
    default:
      return `${count} ${itemLabel} displayed`;
  }
}

/**
 * Fetches books from GET /books using `genreId` and `search`, handling
 * skeleton loading, error, empty, and sorted grid states.
 */
export default function BookGrid({
  genreId = '',
  search = '',
  sortBy = 'default',
  onClearFilters,
}) {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [retryTick, setRetryTick] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadBooks() {
      setLoading(true);
      setError(null);

      try {
        const params = new URLSearchParams();
        if (genreId) {
          params.set('genreId', String(genreId));
        }
        if (search.trim()) {
          params.set('search', search.trim());
        }
        params.set('limit', '100');

        const queryString = params.toString();
        const url = `${API_URL}/books${queryString ? `?${queryString}` : ''}`;

        const response = await fetch(url, { signal: controller.signal });
        if (!response.ok) {
          throw new Error(`Request failed with status ${response.status}`);
        }

        const payload = await response.json();
        const items = Array.isArray(payload) ? payload : (payload?.books ?? payload?.data ?? []);
        setBooks(items);
      } catch (err) {
        if (err.name === 'AbortError') {
          return;
        }
        setError(err.message || 'Could not reach the library catalog service.');
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadBooks();

    return () => controller.abort();
  }, [genreId, search, retryTick]);

  const sortedBooks = useMemo(() => sortBooks(books, sortBy), [books, sortBy]);
  const hasFilters = Boolean(genreId || search.trim());

  if (loading) {
    return (
      <section aria-busy="true" aria-label="Loading catalog books" className="catalog-results">
        <div className="results-meta results-meta--skeleton" aria-hidden="true">
          <span className="skeleton-line skeleton-line--short" />
        </div>
        <div className="book-grid">
          {SKELETON_ITEMS.map((item) => (
            <div key={item} className="book-card-skeleton" aria-hidden="true">
              <div className="skeleton-cover" />
              <div className="skeleton-body">
                <div className="skeleton-line skeleton-line--title" />
                <div className="skeleton-line skeleton-line--subtitle" />
                <div className="skeleton-line" />
                <div className="skeleton-line skeleton-line--medium" />
              </div>
              <div className="skeleton-footer">
                <div className="skeleton-pill" />
                <div className="skeleton-pill skeleton-pill--wide" />
              </div>
            </div>
          ))}
        </div>
        <span className="visually-hidden">Loading books from catalog...</span>
      </section>
    );
  }

  if (error) {
    return (
      <section className="state-panel state-panel--error" role="alert">
        <div className="state-panel__icon" aria-hidden="true">
          !
        </div>
        <h2>Unable to load the catalog</h2>
        <p>{error}</p>
        <button
          type="button"
          className="btn btn--primary"
          onClick={() => setRetryTick((prev) => prev + 1)}
        >
          Try again
        </button>
      </section>
    );
  }

  if (sortedBooks.length === 0) {
    return (
      <section className="state-panel state-panel--empty" role="status">
        <svg
          aria-hidden="true"
          className="state-panel__svg"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" />
          <path d="m9.5 10 5 5" />
          <path d="m14.5 10-5 5" />
        </svg>
        <h2>No books found</h2>
        <p>
          {hasFilters
            ? 'No titles or authors matched your current search and genre filters.'
            : 'There are currently no books listed in the catalog.'}
        </p>
        {hasFilters && onClearFilters && (
          <button type="button" className="btn btn--secondary" onClick={onClearFilters}>
            Clear filters
          </button>
        )}
      </section>
    );
  }

  return (
    <section className="catalog-results" aria-label="Book catalog results">
      <div className="results-meta">
        <p className="results-count">
          Showing <strong>{sortedBooks.length}</strong>{' '}
          {sortedBooks.length === 1 ? 'book' : 'books'}
        </p>
      </div>

      <p className="visually-hidden" role="status">
        {getSortDescription(sortBy, sortedBooks.length)}
      </p>

      <div className="book-grid">
        {sortedBooks.map((book) => (
          <BookCard key={book.id} book={book} />
        ))}
      </div>
    </section>
  );
}
