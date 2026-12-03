import { useCallback, useEffect, useState } from 'react';
import axios from 'axios';
import { API_URL } from '../config.js';
import { TOKEN_STORAGE_KEY, useAuth } from '../context/AuthContext.jsx';

const BORROW_STATUSES = ['ALL', 'PENDING', 'APPROVED', 'BORROWED', 'RETURNED', 'REJECTED'];

function formatDate(value) {
  if (!value) return '—';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? String(value) : d.toLocaleDateString();
}

/**
 * Librarian admin view for listing and updating borrow requests and viewing calculated fines.
 */
export default function AdminBorrowRequestsPage() {
  const auth = useAuth();
  const token = auth?.token || localStorage.getItem(TOKEN_STORAGE_KEY);

  const [requests, setRequests] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = statusFilter !== 'ALL' ? { status: statusFilter } : undefined;
      const response = await axios.get(`${API_URL}/borrow-requests`, {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });
      setRequests(Array.isArray(response?.data) ? response.data : []);
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || 'Unable to load borrow requests.';
      setError(Array.isArray(msg) ? msg.join(', ') : msg);
    } finally {
      setLoading(false);
    }
  }, [statusFilter, token]);

  useEffect(() => {
    document.title = 'Manage Borrow Requests | Athenaeum';
    fetchRequests();
  }, [fetchRequests]);

  async function handleStatusUpdate(id, nextStatus) {
    setError('');
    setNotice('');
    setUpdatingId(id);

    try {
      const response = await axios.patch(
        `${API_URL}/borrow-requests/${id}`,
        { status: nextStatus },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      const updated = response?.data;
      if (updated) {
        setRequests((prev) =>
          prev
            .map((item) => (item.id === id ? updated : item))
            .filter((item) => statusFilter === 'ALL' || item.status === statusFilter),
        );

        const fineNote =
          nextStatus === 'RETURNED'
            ? ` Fine calculated: $${Number(updated.fineAmount ?? 0).toFixed(2)}.`
            : '';
        setNotice(`Request #${id} updated to ${nextStatus}.${fineNote}`);
      }
    } catch (err) {
      const msg =
        err.response?.data?.message || err.message || 'Failed to update borrow request.';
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
          <h1 className="catalog-hero__title">Manage Borrow Requests</h1>
          <p className="catalog-hero__subtitle">
            Approve pickups, mark books as borrowed or returned, and review overdue fines.
          </p>
        </div>

        <div className="admin-filter-group">
          <label htmlFor="borrow-status-filter" className="field-label">
            Status filter
          </label>
          <select
            id="borrow-status-filter"
            className="select-control"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
          >
            {BORROW_STATUSES.map((status) => (
              <option key={status} value={status}>
                {status === 'ALL' ? 'All statuses' : status}
              </option>
            ))}
          </select>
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
          <p>Loading borrow requests...</p>
        </section>
      ) : requests.length === 0 ? (
        <section className="state-panel state-panel--empty" role="status">
          <h2>No borrow requests found</h2>
          <p>No requests match the selected filter.</p>
        </section>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Book</th>
                <th>Patron</th>
                <th>Pickup</th>
                <th>Due Date</th>
                <th>Returned</th>
                <th>Fine</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {requests.map((item) => {
                const isUpdating = updatingId === item.id;
                return (
                  <tr key={item.id}>
                    <td>#{item.id}</td>
                    <td>
                      <strong>{item.book?.title || `Book #${item.bookId}`}</strong>
                      {item.book?.author && (
                        <div className="admin-table__sub">{item.book.author}</div>
                      )}
                    </td>
                    <td>{item.user?.email || `User #${item.userId}`}</td>
                    <td>{formatDate(item.pickupDate)}</td>
                    <td>{formatDate(item.dueDate)}</td>
                    <td>{formatDate(item.returnedAt)}</td>
                    <td>${Number(item.fineAmount ?? 0).toFixed(2)}</td>
                    <td>
                      <span
                        className={`status-pill status-pill--${String(item.status).toLowerCase()}`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td>
                      <div className="admin-actions">
                        {item.status === 'PENDING' && (
                          <>
                            <button
                              type="button"
                              className="btn btn--primary btn--compact"
                              disabled={isUpdating}
                              onClick={() => handleStatusUpdate(item.id, 'APPROVED')}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              className="btn btn--ghost btn--compact"
                              disabled={isUpdating}
                              onClick={() => handleStatusUpdate(item.id, 'REJECTED')}
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {item.status === 'APPROVED' && (
                          <>
                            <button
                              type="button"
                              className="btn btn--secondary btn--compact"
                              disabled={isUpdating}
                              onClick={() => handleStatusUpdate(item.id, 'BORROWED')}
                            >
                              Mark Borrowed
                            </button>
                            <button
                              type="button"
                              className="btn btn--primary btn--compact"
                              disabled={isUpdating}
                              onClick={() => handleStatusUpdate(item.id, 'RETURNED')}
                            >
                              Mark Returned
                            </button>
                          </>
                        )}
                        {item.status === 'BORROWED' && (
                          <button
                            type="button"
                            className="btn btn--primary btn--compact"
                            disabled={isUpdating}
                            onClick={() => handleStatusUpdate(item.id, 'RETURNED')}
                          >
                            Mark Returned
                          </button>
                        )}
                        {(item.status === 'RETURNED' || item.status === 'REJECTED') && (
                          <span className="admin-table__sub">Completed</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
