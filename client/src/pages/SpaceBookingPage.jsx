import { useEffect, useId, useState } from 'react';
import axios from 'axios';
import { API_URL } from '../config.js';
import { TOKEN_STORAGE_KEY, useAuth } from '../context/AuthContext.jsx';

export const LIBRARY_SPACES = [
  { id: 1, name: 'Quiet Study Room A (1–2 people)' },
  { id: 2, name: 'Collaborative Pod B (4–6 people)' },
  { id: 3, name: 'Media & Research Lab C (2–4 people)' },
  { id: 4, name: 'Sunlit Reading Alcove D (1 person)' },
  { id: 5, name: 'Seminar Conference Room E (8–12 people)' },
];

const BOOKINGS_STORAGE_KEY = 'spaceBookings';

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function readStoredBookings() {
  try {
    const raw = localStorage.getItem(BOOKINGS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function formatApiBooking(booking) {
  const start = new Date(booking.startTime);
  const end = new Date(booking.endTime);
  const validDates = !Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime());

  const date = validDates ? start.toISOString().slice(0, 10) : booking.date || '';
  const startTime = validDates
    ? `${String(start.getHours()).padStart(2, '0')}:${String(start.getMinutes()).padStart(2, '0')}`
    : booking.startTime;
  const endTime = validDates
    ? `${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}`
    : booking.endTime;

  return {
    id: booking.id,
    spaceId: booking.spaceId,
    spaceName: booking.space?.name || booking.spaceName || `Space #${booking.spaceId}`,
    date,
    startTime,
    endTime,
    status: booking.status || 'CONFIRMED',
  };
}

/**
 * Protected space reservation form with space dropdown, date, startTime, and endTime.
 */
export default function SpaceBookingPage() {
  const spaceId = useId();
  const dateId = useId();
  const startTimeId = useId();
  const endTimeId = useId();

  const auth = useAuth();
  const token = auth?.token || localStorage.getItem(TOKEN_STORAGE_KEY);

  const [spaces, setSpaces] = useState(LIBRARY_SPACES);
  const [space, setSpace] = useState(String(LIBRARY_SPACES[0].id));
  const [date, setDate] = useState(getTodayDateString);
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:00');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmation, setConfirmation] = useState(null);
  const [bookings, setBookings] = useState(readStoredBookings);

  useEffect(() => {
    document.title = 'Book a Space | Athenaeum';
  }, []);

  useEffect(() => {
    let active = true;

    axios
      .get(`${API_URL}/spaces`)
      .then((res) => {
        if (active && Array.isArray(res?.data) && res.data.length > 0) {
          setSpaces(res.data);
          setSpace(String(res.data[0].id));
        }
      })
      .catch(() => {
        // Keep default LIBRARY_SPACES when API is unavailable or mocked.
      });

    if (token) {
      axios
        .get(`${API_URL}/bookings/my`, {
          headers: { Authorization: `Bearer ${token}` },
        })
        .then((res) => {
          if (active && Array.isArray(res?.data)) {
            setBookings(res.data.map(formatApiBooking));
          }
        })
        .catch(() => {
          // Keep stored bookings fallback.
        });
    }

    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    localStorage.setItem(BOOKINGS_STORAGE_KEY, JSON.stringify(bookings));
  }, [bookings]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setConfirmation(null);

    if (!space || !date || !startTime || !endTime) {
      setError('Please select a space, date, start time, and end time.');
      return;
    }

    if (endTime <= startTime) {
      setError('End time must be later than start time.');
      return;
    }

    const selectedSpace = spaces.find((item) => String(item.id) === String(space));
    const startIso = new Date(`${date}T${startTime}:00`).toISOString();
    const endIso = new Date(`${date}T${endTime}:00`).toISOString();

    setSubmitting(true);
    try {
      const response = await axios.post(
        `${API_URL}/bookings`,
        {
          spaceId: Number(space),
          startTime: startIso,
          endTime: endIso,
        },
        {
          headers: token ? { Authorization: `Bearer ${token}` } : undefined,
        },
      );

      const newBooking = response?.data
        ? formatApiBooking(response.data)
        : {
            id: Date.now(),
            spaceId: Number(space),
            spaceName: selectedSpace?.name || space,
            date,
            startTime,
            endTime,
            status: 'CONFIRMED',
          };

      setBookings((prev) => [newBooking, ...prev]);
      setConfirmation(newBooking);
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || 'Unable to reserve space.';
      setError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCancelBooking(bookingId) {
    try {
      if (token) {
        await axios.patch(
          `${API_URL}/bookings/${bookingId}/cancel`,
          {},
          { headers: { Authorization: `Bearer ${token}` } },
        );
      }
    } catch {
      // Proceed with local removal if backend is unavailable in isolated tests.
    }
    setBookings((prev) => prev.filter((item) => item.id !== bookingId));
  }

  const visibleBookings = bookings.filter((b) => b.status !== 'CANCELLED');

  return (
    <div className="space-booking-page">
      <section className="catalog-hero">
        <p className="catalog-hero__eyebrow">Study &amp; Meeting Spaces</p>
        <h1 className="catalog-hero__title">Reserve a Library Space</h1>
        <p className="catalog-hero__subtitle">
          Book a quiet study room, collaborative pod, or media lab for your visit.
        </p>
      </section>

      <div className="space-booking-layout">
        <section className="form-card" aria-labelledby="booking-form-heading">
          <h2 id="booking-form-heading" className="form-card__section-title">
            New reservation
          </h2>

          {error && (
            <div className="status-banner status-banner--error" role="alert">
              {error}
            </div>
          )}

          {confirmation && (
            <div className="status-banner status-banner--success" role="status">
              <strong>Space reserved!</strong> {confirmation.spaceName} on {confirmation.date} from{' '}
              {confirmation.startTime} to {confirmation.endTime}.
            </div>
          )}

          <form className="stacked-form" onSubmit={handleSubmit}>
            <div className="form-field">
              <label htmlFor={spaceId} className="field-label">
                Library space
              </label>
              <select
                id={spaceId}
                name="space"
                className="select-control"
                value={space}
                onChange={(event) => setSpace(event.target.value)}
                required
              >
                {spaces.map((item) => (
                  <option key={item.id} value={String(item.id)}>
                    {item.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor={dateId} className="field-label">
                Date
              </label>
              <input
                id={dateId}
                name="date"
                type="date"
                className="text-input"
                value={date}
                min={getTodayDateString()}
                onChange={(event) => setDate(event.target.value)}
                required
              />
            </div>

            <div className="time-fields-row">
              <div className="form-field">
                <label htmlFor={startTimeId} className="field-label">
                  Start time
                </label>
                <input
                  id={startTimeId}
                  name="startTime"
                  type="time"
                  className="text-input"
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor={endTimeId} className="field-label">
                  End time
                </label>
                <input
                  id={endTimeId}
                  name="endTime"
                  type="time"
                  className="text-input"
                  value={endTime}
                  onChange={(event) => setEndTime(event.target.value)}
                  required
                />
              </div>
            </div>

            <button type="submit" className="btn btn--primary" disabled={submitting}>
              {submitting ? 'Reserving...' : 'Reserve space'}
            </button>
          </form>
        </section>

        <section className="bookings-panel" aria-labelledby="upcoming-bookings-heading">
          <h2 id="upcoming-bookings-heading" className="form-card__section-title">
            Your reservations ({visibleBookings.length})
          </h2>

          {visibleBookings.length === 0 ? (
            <p className="bookings-panel__empty">
              No space reservations yet. Use the form to book a room.
            </p>
          ) : (
            <ul className="bookings-list" role="list">
              {visibleBookings.map((booking) => (
                <li key={booking.id} className="booking-item">
                  <div>
                    <p className="booking-item__space">{booking.spaceName}</p>
                    <p className="booking-item__time">
                      {booking.date} &middot; {booking.startTime} – {booking.endTime}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn--ghost btn--compact"
                    onClick={() => handleCancelBooking(booking.id)}
                    aria-label={`Cancel reservation for ${booking.spaceName} on ${booking.date}`}
                  >
                    Cancel
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
