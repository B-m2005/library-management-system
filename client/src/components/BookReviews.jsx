import { useEffect, useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import { API_URL } from '../config.js';
import { TOKEN_STORAGE_KEY, useAuth } from '../context/AuthContext.jsx';

function computeReviewStats(list) {
  const count = list.length;
  if (count === 0) {
    return { averageRating: null, reviewCount: 0 };
  }
  const total = list.reduce((sum, item) => sum + Number(item.rating || 0), 0);
  return {
    averageRating: Math.round((total / count) * 10) / 10,
    reviewCount: count,
  };
}

function renderStars(rating) {
  const safeRating = Math.max(0, Math.min(5, Math.round(Number(rating) || 0)));
  return `${'★'.repeat(safeRating)}${'☆'.repeat(5 - safeRating)}`;
}

function formatReviewDate(value) {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(parsed);
}

/**
 * Displays patron reviews for a book and allows authenticated users to submit,
 * edit, or delete reviews.
 */
export default function BookReviews({
  bookId,
  initialReviews = [],
  initialAverageRating = null,
  initialReviewCount = 0,
  onStatsChange,
}) {
  const commentFieldId = useId();
  const editCommentFieldId = useId();

  const auth = useAuth();
  const token = auth?.token || localStorage.getItem(TOKEN_STORAGE_KEY);
  const currentUser = auth?.user || null;

  const [reviews, setReviews] = useState(() =>
    Array.isArray(initialReviews) ? initialReviews : [],
  );
  const [averageRating, setAverageRating] = useState(initialAverageRating);
  const [reviewCount, setReviewCount] = useState(initialReviewCount);

  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [editingReviewId, setEditingReviewId] = useState(null);
  const [editRating, setEditRating] = useState(5);
  const [editComment, setEditComment] = useState('');
  const [updatingId, setUpdatingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    const seeded = Array.isArray(initialReviews) ? initialReviews : [];
    setReviews(seeded);
    setAverageRating(initialAverageRating ?? null);
    setReviewCount(initialReviewCount ?? seeded.length);
  }, [bookId, initialReviews, initialAverageRating, initialReviewCount]);

  useEffect(() => {
    const controller = new AbortController();

    axios
      .get(`${API_URL}/books/${bookId}/reviews`, { signal: controller.signal })
      .then((res) => {
        const data = res?.data;
        if (!data || !Array.isArray(data.reviews)) {
          return;
        }
        setReviews(data.reviews);
        const nextAvg =
          data.averageRating !== undefined
            ? data.averageRating
            : computeReviewStats(data.reviews).averageRating;
        const nextCount =
          typeof data.reviewCount === 'number'
            ? data.reviewCount
            : data.reviews.length;
        setAverageRating(nextAvg);
        setReviewCount(nextCount);
        onStatsChange?.({ averageRating: nextAvg, reviewCount: nextCount });
      })
      .catch(() => {
        // Keep initial reviews from GET /books/:id if reviews endpoint is mocked out.
      });

    return () => controller.abort();
  }, [bookId, onStatsChange]);

  const userReview = useMemo(() => {
    if (!currentUser) return null;
    return (
      reviews.find(
        (review) =>
          (currentUser.id !== undefined &&
            (review.userId === currentUser.id ||
              review.user?.id === currentUser.id)) ||
          (currentUser.email && review.user?.email === currentUser.email),
      ) || null
    );
  }, [reviews, currentUser]);

  function applyReviewsUpdate(nextReviews) {
    setReviews(nextReviews);
    const stats = computeReviewStats(nextReviews);
    setAverageRating(stats.averageRating);
    setReviewCount(stats.reviewCount);
    onStatsChange?.(stats);
  }

  async function handleCreateSubmit(event) {
    event.preventDefault();
    setErrorMessage('');
    setStatusMessage('');

    if (!token) {
      setErrorMessage('Please sign in to submit a review.');
      return;
    }

    setSubmitting(true);
    try {
      const response = await axios.post(
        `${API_URL}/books/${bookId}/reviews`,
        {
          rating: Number(rating),
          comment: comment.trim() || undefined,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      const created = response?.data || {
        id: Date.now(),
        bookId,
        rating: Number(rating),
        comment: comment.trim() || null,
        userId: currentUser?.id,
        user: currentUser || { email: 'You' },
        createdAt: new Date().toISOString(),
      };

      const nextReviews = [created, ...reviews];
      applyReviewsUpdate(nextReviews);
      setComment('');
      setRating(5);
      setStatusMessage('Thank you! Your review has been published.');
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || 'Unable to submit review.';
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setSubmitting(false);
    }
  }

  function startEditing(review) {
    setErrorMessage('');
    setStatusMessage('');
    setEditingReviewId(review.id);
    setEditRating(Number(review.rating) || 5);
    setEditComment(review.comment || '');
  }

  function cancelEditing() {
    setEditingReviewId(null);
  }

  async function handleEditSubmit(event, reviewId) {
    event.preventDefault();
    setErrorMessage('');
    setStatusMessage('');
    setUpdatingId(reviewId);

    try {
      const response = await axios.patch(
        `${API_URL}/reviews/${reviewId}`,
        {
          rating: Number(editRating),
          comment: editComment.trim(),
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        },
      );

      const updated = response?.data;
      const nextReviews = reviews.map((item) =>
        item.id === reviewId
          ? {
              ...item,
              ...updated,
              rating: updated?.rating ?? Number(editRating),
              comment:
                updated?.comment !== undefined
                  ? updated.comment
                  : editComment.trim() || null,
            }
          : item,
      );

      applyReviewsUpdate(nextReviews);
      setEditingReviewId(null);
      setStatusMessage('Your review has been updated.');
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || 'Unable to update review.';
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setUpdatingId(null);
    }
  }

  async function handleDelete(reviewId) {
    setErrorMessage('');
    setStatusMessage('');
    setDeletingId(reviewId);

    try {
      await axios.delete(`${API_URL}/reviews/${reviewId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const nextReviews = reviews.filter((item) => item.id !== reviewId);
      applyReviewsUpdate(nextReviews);
      if (editingReviewId === reviewId) {
        setEditingReviewId(null);
      }
      setStatusMessage('Review removed.');
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || 'Unable to delete review.';
      setErrorMessage(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="book-reviews-panel" aria-labelledby="reviews-heading">
      <div className="book-reviews__header">
        <div>
          <h2 id="reviews-heading" className="book-reviews__title">
            Patron Reviews
          </h2>
          {reviewCount > 0 && averageRating !== null ? (
            <p className="book-reviews__summary">
              <span className="review-stars" aria-hidden="true">
                {renderStars(averageRating)}
              </span>{' '}
              <strong>{Number(averageRating).toFixed(1)}</strong> out of 5 &middot;{' '}
              {reviewCount} {reviewCount === 1 ? 'review' : 'reviews'}
            </p>
          ) : (
            <p className="book-reviews__summary">
              No reviews yet. Be the first patron to review this book.
            </p>
          )}
        </div>
      </div>

      {statusMessage && (
        <div className="status-banner status-banner--success" role="status">
          {statusMessage}
        </div>
      )}

      {errorMessage && (
        <div className="status-banner status-banner--error" role="alert">
          {errorMessage}
        </div>
      )}

      {!token ? (
        <div className="book-reviews__signin-prompt">
          <p>
            <Link to="/login">Sign in</Link> to rate this book and share your thoughts
            with fellow readers.
          </p>
        </div>
      ) : !userReview ? (
        <form className="book-review-form" onSubmit={handleCreateSubmit}>
          <h3 className="book-review-form__title">Write a review</h3>

          <fieldset className="rating-fieldset">
            <legend className="field-label">Your rating</legend>
            <div className="rating-options">
              {[1, 2, 3, 4, 5].map((value) => (
                <label
                  key={value}
                  className={`rating-option ${
                    rating === value ? 'rating-option--selected' : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="new-review-rating"
                    value={value}
                    checked={rating === value}
                    onChange={() => setRating(value)}
                  />
                  <span>
                    {value} {value === 1 ? 'star' : 'stars'}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="form-field">
            <label htmlFor={commentFieldId} className="field-label">
              Review comment (optional)
            </label>
            <textarea
              id={commentFieldId}
              className="text-input text-input--textarea"
              value={comment}
              onChange={(event) => setComment(event.target.value)}
              placeholder="Share what you liked or who would enjoy this book..."
              maxLength={2000}
            />
          </div>

          <div className="book-review-form__actions">
            <button
              type="submit"
              className="btn btn--primary"
              disabled={submitting}
            >
              {submitting ? 'Submitting...' : 'Submit review'}
            </button>
          </div>
        </form>
      ) : null}

      {reviews.length > 0 && (
        <ul className="reviews-list">
          {reviews.map((review) => {
            const isOwner = Boolean(
              currentUser &&
                ((currentUser.id !== undefined &&
                  (review.userId === currentUser.id ||
                    review.user?.id === currentUser.id)) ||
                  (currentUser.email && review.user?.email === currentUser.email)),
            );
            const canDelete = Boolean(
              token && (isOwner || currentUser?.role === 'LIBRARIAN'),
            );
            const isEditing = editingReviewId === review.id;
            const dateText = formatReviewDate(review.createdAt);

            return (
              <li key={review.id} className="review-card">
                {isEditing ? (
                  <form
                    className="book-review-form book-review-form--inline"
                    onSubmit={(event) => handleEditSubmit(event, review.id)}
                  >
                    <fieldset className="rating-fieldset">
                      <legend className="field-label">Update rating</legend>
                      <div className="rating-options">
                        {[1, 2, 3, 4, 5].map((value) => (
                          <label
                            key={value}
                            className={`rating-option ${
                              editRating === value ? 'rating-option--selected' : ''
                            }`}
                          >
                            <input
                              type="radio"
                              name={`edit-review-rating-${review.id}`}
                              value={value}
                              checked={editRating === value}
                              onChange={() => setEditRating(value)}
                            />
                            <span>
                              {value} {value === 1 ? 'star' : 'stars'}
                            </span>
                          </label>
                        ))}
                      </div>
                    </fieldset>

                    <div className="form-field">
                      <label htmlFor={editCommentFieldId} className="field-label">
                        Review comment
                      </label>
                      <textarea
                        id={editCommentFieldId}
                        className="text-input text-input--textarea"
                        value={editComment}
                        onChange={(event) => setEditComment(event.target.value)}
                        maxLength={2000}
                      />
                    </div>

                    <div className="book-review-form__actions">
                      <button
                        type="submit"
                        className="btn btn--primary btn--compact"
                        disabled={updatingId === review.id}
                      >
                        {updatingId === review.id ? 'Saving...' : 'Save changes'}
                      </button>
                      <button
                        type="button"
                        className="btn btn--ghost btn--compact"
                        onClick={cancelEditing}
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                ) : (
                  <>
                    <div className="review-card__top">
                      <div className="review-card__meta">
                        <span
                          className="review-stars"
                          aria-label={`${review.rating} out of 5 stars`}
                        >
                          {renderStars(review.rating)}
                        </span>
                        <span className="review-card__author">
                          {review.user?.email || 'Library Patron'}
                        </span>
                        {dateText && (
                          <span className="review-card__date">{dateText}</span>
                        )}
                      </div>

                      {(isOwner || canDelete) && (
                        <div className="review-card__actions">
                          {isOwner && (
                            <button
                              type="button"
                              className="btn btn--secondary btn--compact"
                              onClick={() => startEditing(review)}
                            >
                              Edit
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              className="btn btn--ghost btn--compact"
                              disabled={deletingId === review.id}
                              onClick={() => handleDelete(review.id)}
                            >
                              {deletingId === review.id ? 'Removing...' : 'Delete'}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {review.comment && (
                      <p className="review-card__comment">{review.comment}</p>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
