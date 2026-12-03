import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { API_URL } from '../config.js';
import { TOKEN_STORAGE_KEY, useAuth } from '../context/AuthContext.jsx';

const BOOKING_STATUSES = ['ALL', 'CONFIRMED', 'PENDING', 'CANCELLED'];

function formatTimeRange(startTime, endTime) {
  const start = new Date(startTime);
  const end = new Date(endTime);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
    return `${startTime} – ${endTime}`;
  }
  const dateStr = start.toLocaleDateString();
  const startStr = start.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const endStr = end.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return `${dateStr} · ${startStr} – ${endStr}`;
}

/**
 * Librarian admin view for inspecting and cancelling space bookings.
 */
export default function AdminBookingsPage() {
  const auth = useAuth();
  const token = auth?.token || localStorage.getItem(TOKEN_STORAGE_KEY);

  const [bookings, setBookings] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [spaceFilter, setSpaceFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    axios
      .get(`${API_URL}/spaces`)
      .then((res) => {
        if (Array.isArray(res?.data)) setSpaces(res.data);
      })
      .catch(() => {});
  }, []);

  const fetchBookings = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {};
      if (spaceFilter !== 'ALL') params.spaceId = spaceFilter;
      if (statusFilter !== 'ALL') params.status = statusFilter;

      const response = await axios.get(`${API_URL}/bookings`, {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });
      setBookings(Array.isArray(response?.data) ? response.data : []);
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || 'Unable to load bookings.';
      setError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setLoading(false);
    }
  }, [spaceFilter, statusFilter, token]);

  useEffect(() => {
    document.title = 'Manage Space Bookings | Athenaeum';
    fetchBookings();
  }, [fetchBookings]);

  async function handleCancel(id) {
    setError('');
    setNotice('');
    setUpdatingId(id);

    try {
      const response = await axios.patch(
        `${API_URL}/bookings/${id}/cancel`,
        {},
        { headers: { Authorization: `Bearer ${token}` } },
      );
      const updated = response?.data;
      if (updated) {
        setBookings((prev) =>
          prev
            .map((item) => (item.id === id ? updated : item))
            .filter((item) => statusFilter === 'ALL' || item.status === statusFilter),
        );
        setNotice(`Booking #${id} cancelled.`);
      }
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || 'Failed to cancel booking.';
      setError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setUpdatingId(null);
    }
  }

  return (
    <div className="admin-page">
      <div className="page-header-row">
        <div>
          <p className="catalog-hero__eyebrow">Librarian Administration</p>
          <h1 className="catalog-hero__title">Manage Space Bookings</h1>
          <p className="catalog-hero__subtitle">
            View all patron room reservations across library study and meeting spaces.
          </p>
        </div>

        <div className="admin-filters-row">
          <div className="admin-filter-group">
            <label htmlFor="booking-space-filter" className="field-label">
              Space
            </label>
            <select
              id="booking-space-filter"
              className="select-control"
              value={spaceFilter}
              onChange={(event) => setSpaceFilter(event.target.value)}
            >
              <option value="ALL">All spaces</option>
              {spaces.map((space) => (
                <option key={space.id} value={String(space.id)}>
                  {space.name}
                </option>
              ))}
            </select>
          </div>

          <div className="admin-filter-group">
            <label htmlFor="booking-status-filter" className="field-label">
              Status
            </label>
            <select
              id="booking-status-filter"
              className="select-control"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
            >
              {BOOKING_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status === 'ALL' ? 'All statuses' : status}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="status-banner status-banner--error" role="alert">
          {error}
        </div>
      )}

      {notice && (
        <div className="status-banner status-banner--success" role="status">
          {notice}
        </div>
      )}

      {loading ? (
        <section className="state-panel" aria-busy="true">
          <p>Loading space bookings...</p>
        </section>
      ) : bookings.length === 0 ? (
        <section className="state-panel state-panel--empty" role="status">
          <h2>No bookings found</h2>
          <p>No space bookings match the current filters.</p>
        </section>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Space</th>
                <th>Patron</th>
                <th>Time Slot</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {bookings.map((booking) => (
                <tr key={booking.id}>
                  <td>#{booking.id}</td>
                  <td>
                    <strong>{booking.space?.name || `Space #${booking.spaceId}`}</strong>
                  </td>
                  <td>{booking.user?.email || `User #${booking.userId}`}</td>
                  <td>{formatTimeRange(booking.startTime, booking.endTime)}</td>
                  <td>
                    <span
                      className={`status-pill status-pill--${String(booking.status).toLowerCase()}`}
                    >
                      {booking.status}
                    </span>
                  </td>
                  <td>
                    {booking.status !== 'CANCELLED' ? (
                      <button
                        type="button"
                        className="btn btn--ghost btn--compact"
                        disabled={updatingId === booking.id}
                        onClick={() => handleCancel(booking.id)}
                      >
                        Cancel
                      </button>
                    ) : (
                      <span className="admin-table__sub">Cancelled</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
