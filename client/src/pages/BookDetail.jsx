import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import axios from 'axios';
import BookReviews from '../components/BookReviews.jsx';
import { getCoverTheme } from '../config.js';
import { useReadingList } from '../context/ReadingListContext.jsx';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

/**
 * Displays full details for a single book fetched from GET /books/:id.
 */
export default function BookDetail() {
  const { id } = useParams();
  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isNotFound, setIsNotFound] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const [retryTick, setRetryTick] = useState(0);
  const [ratingStats, setRatingStats] = useState(null);
  const { addBook, removeBook, isInReadingList } = useReadingList();

  const handleStatsChange = useCallback((stats) => {
    setRatingStats(stats);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(null);
    setIsNotFound(false);
    setImgFailed(false);

    axios
      .get(`${API_URL}/books/${id}`, { signal: controller.signal })
      .then((res) => {
        setBook(res.data);
        setRatingStats({
          averageRating: res.data.averageRating ?? null,
          reviewCount: res.data.reviewCount ?? 0,
        });
        document.title = `${res.data.title} | Athenaeum`;
      })
      .catch((err) => {
        if (axios.isCancel(err) || err.name === 'AbortError' || err.name === 'CanceledError') {
          return;
        }
        if (err.response?.status === 404) {
          setIsNotFound(true);
          setError('This book could not be found in the catalog.');
        } else {
          setError(
            err.response?.data?.message || err.message || 'Unable to load book details.',
          );
        }
        document.title = 'Book Details | Athenaeum';
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [id, retryTick]);

  if (loading) {
    return (
      <article className="book-detail-page" aria-busy="true" aria-label="Loading book details">
        <div className="skeleton-line skeleton-line--short" aria-hidden="true" />
        <div className="book-detail-card book-detail-card--skeleton" aria-hidden="true">
          <div className="book-detail__cover skeleton-cover" />
          <div className="book-detail__body">
            <div className="skeleton-pill" />
            <div className="skeleton-line skeleton-line--title" />
            <div className="skeleton-line skeleton-line--subtitle" />
            <div className="skeleton-line" />
            <div className="skeleton-line" />
            <div className="skeleton-line skeleton-line--medium" />
          </div>
        </div>
        <span className="visually-hidden">Loading book details...</span>
      </article>
    );
  }

  if (error || !book) {
    return (
      <div className="book-detail-page">
        <nav aria-label="Breadcrumb" className="detail-breadcrumb">
          <Link to="/" className="back-link">
            <span aria-hidden="true">&larr;</span> Back to catalog
          </Link>
        </nav>

        <section className="state-panel state-panel--error" role="alert">
          <div className="state-panel__icon" aria-hidden="true">
            !
          </div>
          <h1>{isNotFound ? 'Book not found' : 'Unable to load book'}</h1>
          <p>{error || 'The requested book record is unavailable.'}</p>
          <div className="state-panel__actions">
            <Link to="/" className="btn btn--secondary">
              Browse all books
            </Link>
            {!isNotFound && (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => setRetryTick((prev) => prev + 1)}
              >
                Try again
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  const availableCopies = book.availableCopies ?? 0;
  const totalCopies = book.totalCopies ?? 0;
  const isAvailable = availableCopies > 0;
  const genreName = book.genre?.name;
  const theme = getCoverTheme(book.genre?.slug, book.title);

  const formattedDate = book.createdAt
    ? new Intl.DateTimeFormat('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      }).format(new Date(book.createdAt))
    : null;

  return (
    <div className="book-detail-page">
      <nav aria-label="Breadcrumb" className="detail-breadcrumb">
        <Link to="/" className="back-link">
          <span aria-hidden="true">&larr;</span> Back to catalog
        </Link>
      </nav>

      <article className="book-detail-card">
        <div className="book-detail__media">
          {book.coverImage && !imgFailed ? (
            <img
              src={book.coverImage}
              alt={`Cover of ${book.title}`}
              className="book-detail__cover-img"
              decoding="async"
              onError={() => setImgFailed(true)}
            />
          ) : (
            <div
              className={`media book-detail__cover-fallback book-cover--${theme}`}
              aria-hidden="true"
            >
              <span className="book-cover__spine" />
              <span className="book-cover__genre-tag">{genreName || 'Catalog'}</span>
              <span className="book-cover__title book-cover__title--lg">{book.title}</span>
              <span className="book-cover__author">{book.author}</span>
            </div>
          )}
        </div>

        <div className="book-detail__body">
          <div className="book-detail__badges">
            {genreName && <span className="genre-badge">{genreName}</span>}
            <span
              className={`availability-badge ${
                isAvailable ? 'availability-badge--available' : 'availability-badge--unavailable'
              }`}
            >
              <span aria-hidden="true" className="availability-badge__dot" />
              {isAvailable
                ? `${availableCopies} of ${totalCopies} ${totalCopies === 1 ? 'copy' : 'copies'} available`
                : `Checked out (0 of ${totalCopies} available)`}
            </span>
            {(ratingStats?.reviewCount ?? book.reviewCount ?? 0) > 0 &&
              (ratingStats?.averageRating ?? book.averageRating) !== null && (
                <span className="rating-badge">
                  <span aria-hidden="true">★</span>{' '}
                  {Number(ratingStats?.averageRating ?? book.averageRating).toFixed(1)} (
                  {ratingStats?.reviewCount ?? book.reviewCount}{' '}
                  {(ratingStats?.reviewCount ?? book.reviewCount) === 1 ? 'review' : 'reviews'})
                </span>
              )}
          </div>

          <h1 className="book-detail__title">{book.title}</h1>
          <p className="book-detail__author">by {book.author}</p>

          <div className="book-detail__actions">
            <button
              type="button"
              className={`btn ${isInReadingList(book.id) ? 'btn--secondary' : 'btn--primary'}`}
              aria-pressed={isInReadingList(book.id)}
              onClick={() =>
                isInReadingList(book.id) ? removeBook(book.id) : addBook(book)
              }
            >
              {isInReadingList(book.id) ? 'Remove from reading list' : 'Add to reading list'}
            </button>
            <Link to="/reading-list" className="btn btn--ghost">
              View reading list
            </Link>
          </div>

          <section className="book-detail__synopsis" aria-labelledby="synopsis-heading">
            <h2 id="synopsis-heading" className="book-detail__section-heading">
              About this book
            </h2>
            <p className="book-detail__description">
              {book.description || `${book.title} by ${book.author}.`}
            </p>
          </section>

          <section className="book-detail__details" aria-labelledby="details-heading">
            <h2 id="details-heading" className="book-detail__section-heading">
              Catalog details
            </h2>
            <dl className="book-meta-list">
              <div className="book-meta-list__item">
                <dt>ISBN</dt>
                <dd className="mono">{book.isbn}</dd>
              </div>
              <div className="book-meta-list__item">
                <dt>Genre</dt>
                <dd>{genreName || 'Uncategorized'}</dd>
              </div>
              <div className="book-meta-list__item">
                <dt>Available copies</dt>
                <dd>{availableCopies}</dd>
              </div>
              <div className="book-meta-list__item">
                <dt>Total copies</dt>
                <dd>{totalCopies}</dd>
              </div>
              {formattedDate && (
                <div className="book-meta-list__item">
                  <dt>Cataloged on</dt>
                  <dd>{formattedDate}</dd>
                </div>
              )}
            </dl>
          </section>
        </div>
      </article>

      <BookReviews
        bookId={book.id}
        initialReviews={book.reviews}
        initialAverageRating={book.averageRating ?? null}
        initialReviewCount={book.reviewCount ?? 0}
        onStatsChange={handleStatsChange}
      />
    </div>
  );
}
