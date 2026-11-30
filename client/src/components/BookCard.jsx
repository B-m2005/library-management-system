import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getCoverTheme } from '../config.js';

/**
 * Single catalog book card linking to its detail page.
 */
export default function BookCard({ book }) {
  const [imgFailed, setImgFailed] = useState(false);
  const availableCopies = book.availableCopies ?? 0;
  const totalCopies = book.totalCopies ?? 0;
  const isAvailable = availableCopies > 0;
  const genreName = book.genre?.name;
  const theme = getCoverTheme(book.genre?.slug, book.title);

  return (
    <Link to={`/books/${book.id}`} className="book-card-link">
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
          <h2 className="book-card__title">{book.title}</h2>
          <p className="book-card__author">by {book.author}</p>
        </header>

        <p className="book-card__description">
          {book.description || `${book.title} by ${book.author}.`}
        </p>

        <footer className="book-card__footer">
          {genreName && <span className="genre-badge">{genreName}</span>}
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
        </footer>
      </article>
    </Link>
  );
}
