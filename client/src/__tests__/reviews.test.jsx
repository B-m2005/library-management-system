import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';

vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    default: {
      ...actual.default,
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
      isCancel: actual.default.isCancel,
    },
  };
});

const localStorageMock = (() => {
  let store = {};
  return {
    getItem: vi.fn((key) => store[key] ?? null),
    setItem: vi.fn((key, value) => {
      store[key] = String(value);
    }),
    removeItem: vi.fn((key) => {
      delete store[key];
    }),
    clear: vi.fn(() => {
      store = {};
    }),
  };
})();

Object.defineProperty(window, 'localStorage', { value: localStorageMock });

const BOOK_WITH_REVIEWS = {
  id: 10,
  title: 'The Hobbit',
  author: 'J.R.R. Tolkien',
  isbn: '9780547928227',
  description: 'Bilbo Baggins embarks on an unexpected journey.',
  coverImage: null,
  totalCopies: 3,
  availableCopies: 2,
  genreId: 1,
  genre: { id: 1, name: 'Fantasy', slug: 'fantasy' },
  averageRating: 4.5,
  reviewCount: 2,
  reviews: [
    {
      id: 101,
      rating: 5,
      comment: 'An unforgettable classic.',
      userId: 2,
      user: { id: 2, email: 'reader1@lib.com', role: 'PATRON' },
      createdAt: '2026-12-01T12:00:00.000Z',
    },
    {
      id: 102,
      rating: 4,
      comment: 'Charming pacing and world-building.',
      userId: 3,
      user: { id: 3, email: 'reader2@lib.com', role: 'PATRON' },
      createdAt: '2026-12-02T12:00:00.000Z',
    },
  ],
};

describe('Book reviews UI and API integration', () => {
  beforeEach(() => {
    localStorageMock.clear();
    axios.get.mockReset();
    axios.post.mockReset();
    axios.patch.mockReset();
    axios.delete.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('displays rating summary on catalog BookCard and prompts guests to sign in on BookDetail', async () => {
    axios.get.mockImplementation((url) => {
      if (url.includes('/genres')) {
        return Promise.resolve({ data: [{ id: 1, name: 'Fantasy', slug: 'fantasy' }] });
      }
      if (url.includes('/books/10/reviews')) {
        return Promise.resolve({
          data: {
            bookId: 10,
            averageRating: 4.5,
            reviewCount: 2,
            reviews: BOOK_WITH_REVIEWS.reviews,
          },
        });
      }
      if (url.includes('/books/10')) {
        return Promise.resolve({ data: BOOK_WITH_REVIEWS });
      }
      if (url.includes('/books')) {
        return Promise.resolve({ data: [BOOK_WITH_REVIEWS] });
      }
      return Promise.reject(new Error('Not found'));
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByLabelText(/rated 4\.5 out of 5 from 2 reviews/i)).toBeInTheDocument();
    unmount();

    render(
      <MemoryRouter initialEntries={['/books/10']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /patron reviews/i })).toBeInTheDocument();
    expect(screen.getByText('An unforgettable classic.')).toBeInTheDocument();
    expect(screen.getByText('Charming pacing and world-building.')).toBeInTheDocument();
    const reviewsSection = screen.getByRole('region', { name: /patron reviews/i });
    expect(within(reviewsSection).getByRole('link', { name: /sign in/i })).toHaveAttribute(
      'href',
      '/login',
    );
    expect(screen.queryByRole('button', { name: /submit review/i })).not.toBeInTheDocument();
  });

  it('lets an authenticated patron submit, edit, and delete their own review', async () => {
    const user = userEvent.setup();

    localStorageMock.setItem('token', 'patron-jwt');
    localStorageMock.setItem(
      'auth_user',
      JSON.stringify({ id: 9, email: 'newreader@lib.com', role: 'PATRON' }),
    );

    const bookNoReviews = {
      ...BOOK_WITH_REVIEWS,
      averageRating: null,
      reviewCount: 0,
      reviews: [],
    };

    axios.get.mockImplementation((url) => {
      if (url.includes('/books/10/reviews')) {
        return Promise.resolve({
          data: { bookId: 10, averageRating: null, reviewCount: 0, reviews: [] },
        });
      }
      if (url.includes('/books/10')) {
        return Promise.resolve({ data: bookNoReviews });
      }
      return Promise.reject(new Error('Not found'));
    });

    axios.post.mockResolvedValueOnce({
      data: {
        id: 201,
        bookId: 10,
        userId: 9,
        rating: 4,
        comment: 'Loved Bilbo!',
        user: { id: 9, email: 'newreader@lib.com', role: 'PATRON' },
        createdAt: '2026-12-05T10:00:00.000Z',
      },
    });

    axios.patch.mockResolvedValueOnce({
      data: {
        id: 201,
        bookId: 10,
        userId: 9,
        rating: 5,
        comment: 'Even better on second read!',
        user: { id: 9, email: 'newreader@lib.com', role: 'PATRON' },
        createdAt: '2026-12-05T10:00:00.000Z',
      },
    });

    axios.delete.mockResolvedValueOnce({ data: { id: 201 } });

    render(
      <MemoryRouter initialEntries={['/books/10']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: /write a review/i });

    await user.click(screen.getByRole('radio', { name: '4 stars' }));
    await user.type(screen.getByLabelText(/review comment/i), 'Loved Bilbo!');
    await user.click(screen.getByRole('button', { name: /submit review/i }));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining('/books/10/reviews'),
        { rating: 4, comment: 'Loved Bilbo!' },
        expect.objectContaining({
          headers: { Authorization: 'Bearer patron-jwt' },
        }),
      );
    });

    expect(await screen.findByText('Loved Bilbo!')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /write a review/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^edit$/i }));
    await user.click(screen.getByRole('radio', { name: '5 stars' }));
    const editInput = screen.getByLabelText(/^review comment$/i);
    await user.clear(editInput);
    await user.type(editInput, 'Even better on second read!');
    await user.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() => {
      expect(axios.patch).toHaveBeenCalledWith(
        expect.stringContaining('/reviews/201'),
        { rating: 5, comment: 'Even better on second read!' },
        expect.objectContaining({
          headers: { Authorization: 'Bearer patron-jwt' },
        }),
      );
    });

    expect(await screen.findByText('Even better on second read!')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^delete$/i }));
    await waitFor(() => {
      expect(axios.delete).toHaveBeenCalledWith(
        expect.stringContaining('/reviews/201'),
        expect.objectContaining({
          headers: { Authorization: 'Bearer patron-jwt' },
        }),
      );
    });

    expect(screen.queryByText('Even better on second read!')).not.toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: /write a review/i })).toBeInTheDocument();
  });

  it('allows a librarian to delete another patron review without showing Edit', async () => {
    const user = userEvent.setup();

    localStorageMock.setItem('token', 'lib-jwt');
    localStorageMock.setItem(
      'auth_user',
      JSON.stringify({ id: 1, email: 'admin@lib.com', role: 'LIBRARIAN' }),
    );

    axios.get.mockImplementation((url) => {
      if (url.includes('/books/10/reviews')) {
        return Promise.resolve({
          data: {
            bookId: 10,
            averageRating: 5,
            reviewCount: 1,
            reviews: [BOOK_WITH_REVIEWS.reviews[0]],
          },
        });
      }
      if (url.includes('/books/10')) {
        return Promise.resolve({
          data: {
            ...BOOK_WITH_REVIEWS,
            averageRating: 5,
            reviewCount: 1,
            reviews: [BOOK_WITH_REVIEWS.reviews[0]],
          },
        });
      }
      return Promise.reject(new Error('Not found'));
    });

    axios.delete.mockResolvedValueOnce({ data: { id: 101 } });

    render(
      <MemoryRouter initialEntries={['/books/10']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText('An unforgettable classic.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^edit$/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^delete$/i }));

    await waitFor(() => {
      expect(axios.delete).toHaveBeenCalledWith(
        expect.stringContaining('/reviews/101'),
        expect.objectContaining({
          headers: { Authorization: 'Bearer lib-jwt' },
        }),
      );
    });

    expect(screen.queryByText('An unforgettable classic.')).not.toBeInTheDocument();
  });
});
