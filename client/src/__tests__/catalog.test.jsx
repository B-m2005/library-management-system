import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';
import SearchBar from '../components/SearchBar.jsx';

vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    default: {
      ...actual.default,
      get: vi.fn(),
      isCancel: actual.default.isCancel,
    },
  };
});

const SAMPLE_GENRES = [
  { id: 1, name: 'Fantasy', slug: 'fantasy' },
  { id: 2, name: 'Science Fiction', slug: 'science-fiction' },
];

const SAMPLE_BOOKS = [
  {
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
    createdAt: '2026-01-15T10:00:00.000Z',
  },
  {
    id: 20,
    title: 'Dune',
    author: 'Frank Herbert',
    isbn: '9780441172719',
    description: 'A mythic sci-fi epic set on Arrakis.',
    coverImage: null,
    totalCopies: 2,
    availableCopies: 0,
    genreId: 2,
    genre: { id: 2, name: 'Science Fiction', slug: 'science-fiction' },
    createdAt: '2026-02-01T10:00:00.000Z',
  },
];

function createAxiosError(status, message) {
  const err = new Error(message);
  err.response = { status, data: { message } };
  return err;
}

describe('SearchBar', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('debounces rapid typing for 400ms before calling onSearch', () => {
    const onSearch = vi.fn();
    render(<SearchBar onSearch={onSearch} />);

    const input = screen.getByLabelText(/search catalog/i);

    fireEvent.change(input, { target: { value: 'D' } });
    act(() => vi.advanceTimersByTime(200));
    expect(onSearch).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: 'Dune' } });
    act(() => vi.advanceTimersByTime(399));
    expect(onSearch).not.toHaveBeenCalled();

    act(() => vi.advanceTimersByTime(1));
    expect(onSearch).toHaveBeenCalledTimes(1);
    expect(onSearch).toHaveBeenCalledWith('Dune');
  });

  it('cancels pending debounce timeout on unmount', () => {
    const onSearch = vi.fn();
    const { unmount } = render(<SearchBar onSearch={onSearch} />);

    const input = screen.getByLabelText(/search catalog/i);
    fireEvent.change(input, { target: { value: 'Hobbit' } });
    unmount();

    act(() => vi.advanceTimersByTime(500));
    expect(onSearch).not.toHaveBeenCalled();
  });
});

describe('Library catalog app', () => {
  beforeEach(() => {
    axios.get.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders skeleton loading state then displays book cards from GET /books', async () => {
    let resolveBooks;
    const pendingBooks = new Promise((resolve) => {
      resolveBooks = resolve;
    });

    axios.get.mockImplementation((url) => {
      if (url.includes('/genres')) {
        return Promise.resolve({ data: SAMPLE_GENRES });
      }
      if (url.includes('/books')) {
        return pendingBooks;
      }
      return Promise.reject(createAxiosError(404, 'Not found'));
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(screen.getByLabelText(/loading catalog books/i)).toHaveAttribute('aria-busy', 'true');

    resolveBooks({ data: SAMPLE_BOOKS });

    expect(await screen.findByRole('heading', { name: 'The Hobbit' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Dune' })).toBeInTheDocument();
    expect(screen.getByText('2 of 3 available')).toBeInTheDocument();
    expect(screen.getByText('Checked out')).toBeInTheDocument();
  });

  it('filters by genre via GenreFilter and sorts by title and author', async () => {
    const user = userEvent.setup();

    axios.get.mockImplementation((url, config) => {
      if (url.includes('/genres')) {
        return Promise.resolve({ data: SAMPLE_GENRES });
      }
      if (url.includes('/books') && config?.params?.genreId === '2') {
        return Promise.resolve({ data: [SAMPLE_BOOKS[1]] });
      }
      if (url.includes('/books')) {
        return Promise.resolve({ data: SAMPLE_BOOKS });
      }
      return Promise.reject(createAxiosError(404, 'Not found'));
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'The Hobbit' });

    const sortSelect = screen.getByLabelText(/sort by/i);
    await user.selectOptions(sortSelect, 'title-asc');

    const headingsAfterTitleSort = screen
      .getAllByRole('heading', { level: 2 })
      .map((el) => el.textContent);
    expect(headingsAfterTitleSort).toEqual(['Dune', 'The Hobbit']);

    await user.selectOptions(sortSelect, 'author-desc');
    const headingsAfterAuthorSort = screen
      .getAllByRole('heading', { level: 2 })
      .map((el) => el.textContent);
    expect(headingsAfterAuthorSort).toEqual(['The Hobbit', 'Dune']);

    const genreSelect = screen.getByLabelText(/genre/i);
    await user.selectOptions(genreSelect, '2');

    await waitFor(() => {
      expect(axios.get).toHaveBeenCalledWith(
        expect.stringContaining('/books'),
        expect.objectContaining({
          params: expect.objectContaining({ genreId: '2' }),
        }),
      );
    });
    expect(screen.queryByRole('heading', { name: 'The Hobbit' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Dune' })).toBeInTheDocument();
  });

  it('shows empty state and resets filters when no books match', async () => {
    const user = userEvent.setup();

    axios.get.mockImplementation((url, config) => {
      if (url.includes('/genres')) {
        return Promise.resolve({ data: SAMPLE_GENRES });
      }
      if (config?.params?.genreId === '1') {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: SAMPLE_BOOKS });
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'The Hobbit' });
    await user.selectOptions(screen.getByLabelText(/genre/i), '1');

    expect(await screen.findByRole('heading', { name: /no books found/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /clear filters/i }));
    expect(await screen.findByRole('heading', { name: 'The Hobbit' })).toBeInTheDocument();
  });

  it('shows graceful error state and retries when GET /books fails', async () => {
    const user = userEvent.setup();
    let bookCalls = 0;

    axios.get.mockImplementation((url) => {
      if (url.includes('/genres')) {
        return Promise.resolve({ data: SAMPLE_GENRES });
      }
      bookCalls += 1;
      if (bookCalls === 1) {
        return Promise.reject(createAxiosError(500, 'Server error'));
      }
      return Promise.resolve({ data: SAMPLE_BOOKS });
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(/unable to load the catalog/i);

    await user.click(screen.getByRole('button', { name: /try again/i }));
    expect(await screen.findByRole('heading', { name: 'The Hobbit' })).toBeInTheDocument();
  });

  it('triggers debounced GET /books search request from SearchBar inside HomePage', async () => {
    const user = userEvent.setup();

    axios.get.mockImplementation((url, config) => {
      if (url.includes('/genres')) {
        return Promise.resolve({ data: SAMPLE_GENRES });
      }
      if (config?.params?.search === 'Tolkien') {
        return Promise.resolve({ data: [SAMPLE_BOOKS[0]] });
      }
      return Promise.resolve({ data: SAMPLE_BOOKS });
    });

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'The Hobbit' });

    const searchInput = screen.getByLabelText(/search catalog/i);
    await user.type(searchInput, 'Tolkien');

    await waitFor(
      () => {
        expect(axios.get).toHaveBeenCalledWith(
          expect.stringContaining('/books'),
          expect.objectContaining({
            params: expect.objectContaining({ search: 'Tolkien' }),
          }),
        );
      },
      { timeout: 1500 },
    );

    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Dune' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('heading', { name: 'The Hobbit' })).toBeInTheDocument();
  });

  it('navigates to /books/:id and renders full BookDetail information', async () => {
    axios.get.mockImplementation((url) => {
      if (url.includes('/books/10')) {
        return Promise.resolve({ data: SAMPLE_BOOKS[0] });
      }
      return Promise.reject(createAxiosError(404, 'Not found'));
    });

    render(
      <MemoryRouter initialEntries={['/books/10']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'The Hobbit' })).toBeInTheDocument();
    expect(screen.getByText('by J.R.R. Tolkien')).toBeInTheDocument();
    expect(screen.getByText('9780547928227')).toBeInTheDocument();
    expect(screen.getByText('Bilbo Baggins embarks on an unexpected journey.')).toBeInTheDocument();
    expect(screen.getByText('2 of 3 copies available')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to catalog/i })).toHaveAttribute('href', '/');
  });

  it('renders 404 state gracefully on BookDetail when book does not exist', async () => {
    axios.get.mockImplementation(() => Promise.reject(createAxiosError(404, 'Not found')));

    render(
      <MemoryRouter initialEntries={['/books/999']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /book not found/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /browse all books/i })).toHaveAttribute('href', '/');
  });
});
