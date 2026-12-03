import { render, screen, waitFor } from '@testing-library/react';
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

describe('Admin pages and BorrowRequestPage API integration', () => {
  beforeEach(() => {
    localStorageMock.clear();
    axios.get.mockReset();
    axios.post.mockReset();
    axios.patch.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('blocks PATRON users from accessing /admin/borrow-requests', async () => {
    localStorageMock.setItem('token', 'patron-jwt');
    localStorageMock.setItem(
      'auth_user',
      JSON.stringify({ id: 2, email: 'patron@lib.com', role: 'PATRON' }),
    );

    render(
      <MemoryRouter initialEntries={['/admin/borrow-requests']}>
        <App />
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { name: /librarian access required/i }),
    ).toBeInTheDocument();
  });

  it('allows LIBRARIAN to view and update borrow requests including calculated fines', async () => {
    const user = userEvent.setup();
    localStorageMock.setItem('token', 'lib-jwt');
    localStorageMock.setItem(
      'auth_user',
      JSON.stringify({ id: 1, email: 'librarian@lib.com', role: 'LIBRARIAN' }),
    );

    const sampleRequest = {
      id: 42,
      userId: 2,
      bookId: 10,
      status: 'APPROVED',
      pickupDate: '2026-12-01T09:00:00.000Z',
      dueDate: '2026-12-05T00:00:00.000Z',
      returnedAt: null,
      fineAmount: 0,
      book: { id: 10, title: 'Dune', author: 'Frank Herbert' },
      user: { id: 2, email: 'patron@lib.com', role: 'PATRON' },
    };

    axios.get.mockImplementation((url) => {
      if (url.includes('/borrow-requests')) {
        return Promise.resolve({ data: [sampleRequest] });
      }
      return Promise.resolve({ data: [] });
    });

    axios.patch.mockResolvedValueOnce({
      data: {
        ...sampleRequest,
        status: 'RETURNED',
        returnedAt: '2026-12-08T10:00:00.000Z',
        fineAmount: 3,
      },
    });

    render(
      <MemoryRouter initialEntries={['/admin/borrow-requests']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText('Dune')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /mark returned/i }));

    await waitFor(() => {
      expect(axios.patch).toHaveBeenCalledWith(
        expect.stringContaining('/borrow-requests/42'),
        { status: 'RETURNED' },
        expect.objectContaining({
          headers: { Authorization: 'Bearer lib-jwt' },
        }),
      );
    });

    expect(await screen.findByText(/fine calculated: \$3\.00/i)).toBeInTheDocument();
  });

  it('allows LIBRARIAN to view and cancel bookings on /admin/bookings', async () => {
    const user = userEvent.setup();
    localStorageMock.setItem('token', 'lib-jwt');
    localStorageMock.setItem(
      'auth_user',
      JSON.stringify({ id: 1, email: 'librarian@lib.com', role: 'LIBRARIAN' }),
    );

    const sampleBooking = {
      id: 7,
      userId: 2,
      spaceId: 1,
      startTime: '2026-12-20T10:00:00.000Z',
      endTime: '2026-12-20T11:00:00.000Z',
      status: 'CONFIRMED',
      space: { id: 1, name: 'Quiet Study Room A (1–2 people)' },
      user: { id: 2, email: 'patron@lib.com', role: 'PATRON' },
    };

    axios.get.mockImplementation((url) => {
      if (url.includes('/spaces')) {
        return Promise.resolve({ data: [{ id: 1, name: 'Quiet Study Room A (1–2 people)' }] });
      }
      if (url.includes('/bookings')) {
        return Promise.resolve({ data: [sampleBooking] });
      }
      return Promise.resolve({ data: [] });
    });

    axios.patch.mockResolvedValueOnce({
      data: { ...sampleBooking, status: 'CANCELLED' },
    });

    render(
      <MemoryRouter initialEntries={['/admin/bookings']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText('patron@lib.com')).toBeInTheDocument();
    expect(screen.getAllByText('Quiet Study Room A (1–2 people)').length).toBeGreaterThanOrEqual(2);
    await user.click(screen.getByRole('button', { name: /cancel/i }));

    await waitFor(() => {
      expect(axios.patch).toHaveBeenCalledWith(
        expect.stringContaining('/bookings/7/cancel'),
        {},
        expect.objectContaining({
          headers: { Authorization: 'Bearer lib-jwt' },
        }),
      );
    });

    expect(await screen.findByText(/booking #7 cancelled/i)).toBeInTheDocument();
  });

  it('submits reading list items to POST /borrow-requests', async () => {
    const user = userEvent.setup();
    localStorageMock.setItem('token', 'patron-jwt');
    localStorageMock.setItem(
      'auth_user',
      JSON.stringify({ id: 2, email: 'patron@lib.com', role: 'PATRON' }),
    );
    localStorageMock.setItem(
      'readingList',
      JSON.stringify([{ id: 10, title: 'The Hobbit', author: 'J.R.R. Tolkien' }]),
    );

    axios.get.mockResolvedValue({ data: [] });
    axios.post.mockResolvedValueOnce({
      data: [
        {
          id: 101,
          bookId: 10,
          status: 'PENDING',
          book: { id: 10, title: 'The Hobbit', author: 'J.R.R. Tolkien' },
        },
      ],
    });

    render(
      <MemoryRouter initialEntries={['/borrow']}>
        <App />
      </MemoryRouter>,
    );

    expect(await screen.findByText('The Hobbit')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /confirm borrow request/i }));

    await waitFor(() => {
      expect(axios.post).toHaveBeenCalledWith(
        expect.stringContaining('/borrow-requests'),
        expect.objectContaining({ bookIds: [10] }),
        expect.objectContaining({
          headers: { Authorization: 'Bearer patron-jwt' },
        }),
      );
    });

    expect(await screen.findByText(/borrow request submitted/i)).toBeInTheDocument();
  });
});
