import { useEffect, useId, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { TOKEN_STORAGE_KEY, useAuth } from '../context/AuthContext.jsx';
import { useReadingList } from '../context/ReadingListContext.jsx';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

/**
 * Patron sign-in page posting credentials to POST /auth/login and saving JWT.
 */
export default function LoginPage() {
  const emailId = useId();
  const passwordId = useId();

  const navigate = useNavigate();
  const location = useLocation();
  const auth = useAuth();
  const readingList = useReadingList();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    document.title = 'Sign in | Athenaeum';
  }, []);

  const redirectTo = location.state?.from?.pathname || '/';

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const response = await axios.post(`${API_URL}/auth/login`, {
        email: email.trim(),
        password,
      });

      const token = response.data?.access_token ?? response.data?.token;
      const user = response.data?.user ?? { email: email.trim() };

      if (!token) {
        throw new Error('Authentication response did not include an access token.');
      }

      localStorage.setItem(TOKEN_STORAGE_KEY, token);
      auth?.login(token, user);
      readingList?.mergeGuestListOnLogin?.(user);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const message =
        err.response?.data?.message || err.message || 'Invalid email or password.';
      setError(Array.isArray(message) ? message.join(', ') : message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="form-page form-page--narrow">
      <section className="form-card">
        <p className="catalog-hero__eyebrow">Patron Account</p>
        <h1 className="form-card__title">Sign in</h1>
        <p className="form-card__subtitle">
          Sign in to submit borrow requests, book library spaces, and sync your reading list.
        </p>

        {error && (
          <div className="status-banner status-banner--error" role="alert">
            {error}
          </div>
        )}

        <form className="stacked-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor={emailId} className="field-label">
              Email address
            </label>
            <input
              id={emailId}
              name="email"
              type="email"
              className="text-input"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              autoComplete="username"
              spellCheck={false}
              enterKeyHint="next"
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor={passwordId} className="field-label">
              Password
            </label>
            <div className="password-input-wrap">
              <input
                id={passwordId}
                name="password"
                type={showPassword ? 'text' : 'password'}
                className="text-input text-input--password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="current-password"
                enterKeyHint="done"
                required
              />
              <button
                type="button"
                className="password-toggle-btn"
                aria-pressed={showPassword}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? 'Hide' : 'Show'}
              </button>
            </div>
          </div>

          <button type="submit" className="btn btn--primary" disabled={submitting}>
            {submitting ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        <p className="form-card__footer">
          Need a patron account? <Link to="/register">Create an account</Link>
        </p>
      </section>
    </div>
  );
}
