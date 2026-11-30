import { useEffect, useId, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { TOKEN_STORAGE_KEY, useAuth } from '../context/AuthContext.jsx';
import { useReadingList } from '../context/ReadingListContext.jsx';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

/**
 * Patron registration page posting new credentials to POST /auth/register.
 */
export default function RegisterPage() {
  const emailId = useId();
  const passwordId = useId();
  const passwordHintId = useId();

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
    document.title = 'Create account | Athenaeum';
  }, []);

  const redirectTo = location.state?.from?.pathname || '/';

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      const response = await axios.post(`${API_URL}/auth/register`, {
        email: email.trim(),
        password,
      });

      const token = response.data?.access_token ?? response.data?.token;
      const user = response.data?.user ?? { email: email.trim() };

      if (!token) {
        throw new Error('Registration response did not include an access token.');
      }

      localStorage.setItem(TOKEN_STORAGE_KEY, token);
      auth?.login(token, user);
      readingList?.mergeGuestListOnLogin?.(user);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const message =
        err.response?.data?.message || err.message || 'Could not create account.';
      setError(Array.isArray(message) ? message.join(', ') : message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="form-page form-page--narrow">
      <section className="form-card">
        <p className="catalog-hero__eyebrow">Patron Registration</p>
        <h1 className="form-card__title">Create an account</h1>
        <p className="form-card__subtitle">
          Register as a library patron to borrow books and reserve study rooms.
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
            <span id={passwordHintId} className="field-hint">
              At least 6 characters.
            </span>
            <div className="password-input-wrap">
              <input
                id={passwordId}
                name="password"
                type={showPassword ? 'text' : 'password'}
                className="text-input text-input--password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                minLength={6}
                aria-describedby={passwordHintId}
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
            {submitting ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="form-card__footer">
          Already registered? <Link to="/login">Sign in</Link>
        </p>
      </section>
    </div>
  );
}
