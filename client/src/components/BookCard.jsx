import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getCoverTheme } from '../config.js';
import { useReadingList } from '../context/ReadingListContext.jsx';

/**
 * Single catalog book card with stretched link to detail page and reading list action.
 */
export default function BookCard({ book }) {
  const [imgFailed, setImgFailed] = useState(false);
  const { addBook, removeBook, isInReadingList } = useReadingList();

  const availableCopies = book.availableCopies ?? 0;
  const totalCopies = book.totalCopies ?? 0;
  const isAvailable = availableCopies > 0;
  const genreName = book.genre?.name;
  const theme = getCoverTheme(book.genre?.slug, book.title);
  const saved = isInReadingList(book.id);

  function handleToggleReadingList() {
    if (saved) {
      removeBook(book.id);
    } else {
      addBook(book);
    }
  }

  return (
    <article className="book-card">
      {book.coverImage && !imgFailed ? (
        <img
          src={book.coverImage}
          alt={`Cover of ${book.title}`}
          className="book-card__cover-img"
          loading="lazy"
          decoding="async"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <div
          className={`media book-card__cover-fallback book-cover--${theme}`}
          aria-hidden="true"
        >
          <span className="book-cover__spine" />
          <span className="book-cover__genre-tag">{genreName || 'Catalog'}</span>
          <span className="book-cover__title">{book.title}</span>
          <span className="book-cover__author">{book.author}</span>
        </div>
      )}

      <header className="book-card__header">
        <h2 className="book-card__title">
          <Link to={`/books/${book.id}`} className="card-link">
            {book.title}
          </Link>
        </h2>
        <p className="book-card__author">by {book.author}</p>
      </header>

      <p className="book-card__description">
        {book.description || `${book.title} by ${book.author}.`}
      </p>

      <footer className="book-card__footer">
        <div className="book-card__meta">
          {genreName && <span className="genre-badge">{genreName}</span>}
          {book.reviewCount > 0 && book.averageRating !== null && book.averageRating !== undefined && (
            <span
              className="rating-badge"
              aria-label={`Rated ${Number(book.averageRating).toFixed(1)} out of 5 from ${book.reviewCount} ${book.reviewCount === 1 ? 'review' : 'reviews'}`}
            >
              <span aria-hidden="true">★</span> {Number(book.averageRating).toFixed(1)} ({book.reviewCount})
            </span>
          )}
          <span
            className={`availability-badge ${
              isAvailable ? 'availability-badge--available' : 'availability-badge--unavailable'
            }`}
          >
            <span aria-hidden="true" className="availability-badge__dot" />
            {isAvailable
              ? `${availableCopies} of ${totalCopies} available`
              : 'Checked out'}
          </span>
        </div>

        <button
          type="button"
          className={`btn btn--compact ${saved ? 'btn--secondary' : 'btn--primary'}`}
          aria-pressed={saved}
          onClick={handleToggleReadingList}
        >
          {saved ? 'Remove from list' : 'Add to reading list'}
        </button>
      </footer>
    </article>
  );
}
