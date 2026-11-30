import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axios from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App.jsx';
import { readingListReducer } from '../context/ReadingListContext.jsx';

/* ───── axios mock ───── */
vi.mock('axios', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    default: {
      ...actual.default,
      get: vi.fn(),
      post: vi.fn(),
    },
  };
});

/* ───── localStorage mock ───── */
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
    _getStore: () => store,
  };
})();

Object.defineProperty(window, 'localStorage', { value: localStorageMock });

/* ───── sample data ───── */
const SAMPLE_GENRES = [
  { id: 1, name: 'Fantasy', slug: 'fantasy' },
];

const SAMPLE_BOOKS = [
  {
    id: 10,
    title: 'The Hobbit',
    author: 'J.R.R. Tolkien',
    isbn: '9780547928227',
    description: 'An adventure tale.',
    coverImage: null,
    totalCopies: 3,
    availableCopies: 2,
    genreId: 1,
    genre: { id: 1, name: 'Fantasy', slug: 'fantasy' },
    createdAt: '2026-01-15T10:00:00.000Z',
  },
];

function setupDefaultMocks() {
  axios.get.mockImplementation((url) => {
    if (url.includes('/genres')) return Promise.resolve({ data: SAMPLE_GENRES });
    if (url.includes('/books')) return Promise.resolve({ data: SAMPLE_BOOKS });
    return Promise.reject(new Error('Not found'));
  });
}

/* ─────────────────────────────────────────────────────────────────────────── */
/*  1. ReadingListContext — reducer unit tests                                */
/* ─────────────────────────────────────────────────────────────────────────── */

describe('ReadingListContext reducer', () => {
  const book1 = { id: 1, title: 'Book A' };
  const book2 = { id: 2, title: 'Book B' };

  it('ADD_BOOK adds a book to an empty list', () => {
    const state = { items: [] };
    const result = readingListReducer(state, { type: 'ADD_BOOK', payload: book1 });
    expect(result.items).toHaveLength(1);
    expect(result.items[0]).toEqual(book1);
  });

  it('ADD_BOOK does not duplicate an existing book', () => {
    const state = { items: [book1] };
    const result = readingListReducer(state, { type: 'ADD_BOOK', payload: book1 });
    expect(result.items).toHaveLength(1);
  });

  it('REMOVE_BOOK removes by id', () => {
    const state = { items: [book1, book2] };
    const result = readingListReducer(state, { type: 'REMOVE_BOOK', payload: 1 });
    expect(result.items).toHaveLength(1);
    expect(result.items[0].id).toBe(2);
  });

  it('REMOVE_BOOK accepts an object with id property', () => {
    const state = { items: [book1, book2] };
    const result = readingListReducer(state, { type: 'REMOVE_BOOK', payload: { id: 2 } });
    expect(result.items).toHaveLength(1);
    expect(result.items[0].id).toBe(1);
  });

  it('CLEAR_LIST empties the list', () => {
    const state = { items: [book1, book2] };
    const result = readingListReducer(state, { type: 'CLEAR_LIST' });
    expect(result.items).toHaveLength(0);
  });

  it('MERGE_LIST merges without duplicates', () => {
    const state = { items: [book1] };
    const result = readingListReducer(state, {
      type: 'MERGE_LIST',
      payload: [book1, book2],
    });
    expect(result.items).toHaveLength(2);
  });

  it('SET_LIST replaces the list', () => {
    const state = { items: [book1] };
    const result = readingListReducer(state, { type: 'SET_LIST', payload: [book2] });
    expect(result.items).toHaveLength(1);
    expect(result.items[0].id).toBe(2);
  });

  it('ADD_BOOK ignores null payload', () => {
    const state = { items: [] };
    const result = readingListReducer(state, { type: 'ADD_BOOK', payload: null });
    expect(result.items).toHaveLength(0);
  });
});

/* ─────────────────────────────────────────────────────────────────────────── */
/*  2. LoginPage                                                              */
/* ─────────────────────────────────────────────────────────────────────────── */

describe('LoginPage', () => {
  beforeEach(() => {
    localStorageMock.clear();
    axios.get.mockReset();
    axios.post.mockReset();
    setupDefaultMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders sign-in form with email and password fields', async () => {
    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: /email address/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
    // Password field exists (input[name=password])
    expect(document.querySelector('input[name="password"]')).toBeInTheDocument();
  });

  it('submits credentials and stores token on success', async () => {
    const user = userEvent.setup();

    axios.post.mockResolvedValueOnce({
      data: {
        access_token: 'jwt-token-123',
        user: { id: 1, email: 'patron@lib.com', role: 'PATRON' },
      },
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: /sign in/i });
    const passwordInput = document.querySelector('input[name="password"]');

    await user.type(screen.getByLabelText(/email address/i), 'patron@lib.com');
    await user.type(passwordInput, 'secret123');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining('/auth/login'),
        expect.objectContaining({ email: 'patron@lib.com', password: 'secret123' }),
      );
    });

    await waitFor(() => {
      expect(localStorageMock.setItem).toHaveBeenCalledWith('token', 'jwt-token-123');
    });
  });

  it('shows error message when login fails', async () => {
    const user = userEvent.setup();

    axios.post.mockRejectedValueOnce({
      response: { data: { message: 'Invalid credentials' } },
    });

    render(
      <MemoryRouter initialEntries={['/login']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: /sign in/i });
    const passwordInput = document.querySelector('input[name="password"]');

    await user.type(screen.getByLabelText(/email address/i), 'bad@lib.com');
    await user.type(passwordInput, 'wrongpw');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/invalid credentials/i);
  });
});

/* ─────────────────────────────────────────────────────────────────────────── */
/*  3. RegisterPage                                                           */
/* ─────────────────────────────────────────────────────────────────────────── */

describe('RegisterPage', () => {
  beforeEach(() => {
    localStorageMock.clear();
    axios.get.mockReset();
    axios.post.mockReset();
    setupDefaultMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders registration form', async () => {
    render(
      <MemoryRouter initialEntries={['/register']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: /create an account/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(document.querySelector('input[name="password"]')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /create account/i })).toBeInTheDocument();
  });

  it('submits registration and stores token on success', async () => {
    const user = userEvent.setup();

    axios.post.mockResolvedValueOnce({
      data: {
        access_token: 'jwt-new-user-456',
        user: { id: 2, email: 'new@lib.com', role: 'PATRON' },
      },
    });

    render(
      <MemoryRouter initialEntries={['/register']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: /create an account/i });
    const passwordInput = document.querySelector('input[name="password"]');

    await user.type(screen.getByLabelText(/email address/i), 'new@lib.com');
    await user.type(passwordInput, 'newpass123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining('/auth/register'),
        expect.objectContaining({ email: 'new@lib.com', password: 'newpass123' }),
      );
    });

    await waitFor(() => {
      expect(localStorageMock.setItem).toHaveBeenCalledWith('token', 'jwt-new-user-456');
    });
  });

  it('shows error message when registration fails', async () => {
    const user = userEvent.setup();

    axios.post.mockRejectedValueOnce({
      response: { data: { message: 'Email already exists' } },
    });

    render(
      <MemoryRouter initialEntries={['/register']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: /create an account/i });
    const passwordInput = document.querySelector('input[name="password"]');

    await user.type(screen.getByLabelText(/email address/i), 'existing@lib.com');
    await user.type(passwordInput, 'secret123');
    await user.click(screen.getByRole('button', { name: /create account/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/email already exists/i);
  });
});

/* ─────────────────────────────────────────────────────────────────────────── */
/*  4. ProtectedRoute                                                         */
/* ─────────────────────────────────────────────────────────────────────────── */

describe('ProtectedRoute', () => {
  beforeEach(() => {
    localStorageMock.clear();
    axios.get.mockReset();
    axios.post.mockReset();
    setupDefaultMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('redirects to /login when no token is present', async () => {
    render(
      <MemoryRouter initialEntries={['/spaces']}>
        <App />
      </MemoryRouter>,
    );

    // Should be redirected to login
    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
  });

  it('renders protected content when token is present', async () => {
    localStorageMock.setItem('token', 'valid-jwt');

    render(
      <MemoryRouter initialEntries={['/spaces']}>
        <App />
      </MemoryRouter>,
    );

    // Should see the space booking page
    expect(await screen.findByRole('heading', { name: /reserve a library space/i })).toBeInTheDocument();
  });
});

/* ─────────────────────────────────────────────────────────────────────────── */
/*  5. Navbar — reading list count                                            */
/* ─────────────────────────────────────────────────────────────────────────── */

describe('Navbar', () => {
  beforeEach(() => {
    localStorageMock.clear();
    axios.get.mockReset();
    setupDefaultMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('displays reading list count from ReadingListContext', async () => {
    // Pre-seed a reading list in localStorage
    localStorageMock.setItem(
      'readingList',
      JSON.stringify([{ id: 1, title: 'A' }, { id: 2, title: 'B' }]),
    );

    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'The Hobbit' });

    const badge = screen.getByTestId('reading-list-count');
    expect(badge).toHaveTextContent('2');
  });

  it('shows sign-in link when not authenticated', async () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByRole('heading', { name: 'The Hobbit' });
    expect(screen.getByRole('link', { name: /sign in/i })).toBeInTheDocument();
  });
});

/* ─────────────────────────────────────────────────────────────────────────── */
/*  6. SpaceBookingPage                                                       */
/* ─────────────────────────────────────────────────────────────────────────── */

describe('SpaceBookingPage', () => {
  beforeEach(() => {
    localStorageMock.clear();
    localStorageMock.setItem('token', 'valid-jwt');
    axios.get.mockReset();
    setupDefaultMocks();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders booking form with space dropdown, date, and time inputs', async () => {
    render(
      <MemoryRouter initialEntries={['/spaces']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByLabelText(/library space/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/date/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/start time/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/end time/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reserve space/i })).toBeInTheDocument();
  });

  it('shows all five library spaces in the dropdown', async () => {
    render(
      <MemoryRouter initialEntries={['/spaces']}>
        <App />
      </MemoryRouter>,
    );

    const select = await screen.findByLabelText(/library space/i);
    const options = select.querySelectorAll('option');
    expect(options.length).toBe(5);
  });

  it('shows error when end time is before or equal to start time', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/spaces']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByLabelText(/library space/i);

    // Set end time earlier than start time
    fireEvent.change(screen.getByLabelText(/start time/i), { target: { value: '14:00' } });
    fireEvent.change(screen.getByLabelText(/end time/i), { target: { value: '13:00' } });

    await user.click(screen.getByRole('button', { name: /reserve space/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/end time must be later/i);
  });

  it('creates a booking successfully', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/spaces']}>
        <App />
      </MemoryRouter>,
    );

    await screen.findByLabelText(/library space/i);

    fireEvent.change(screen.getByLabelText(/start time/i), { target: { value: '10:00' } });
    fireEvent.change(screen.getByLabelText(/end time/i), { target: { value: '11:00' } });

    await user.click(screen.getByRole('button', { name: /reserve space/i }));

    expect(await screen.findByText(/space reserved/i)).toBeInTheDocument();
  });
});
