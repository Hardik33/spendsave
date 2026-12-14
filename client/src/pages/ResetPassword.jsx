// US3 Reset password: choose a new password from the link in the email
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import AuthLayout from '../components/AuthLayout.jsx';

const MIN_LENGTH = 8;

export default function ResetPassword() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') || '';
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setError('');
    setBusy(true);
    try {
      const data = await api('/auth/reset-password', { method: 'POST', body: { token, password } });
      // Anyone still logged in on this device logs in again with the new password
      if (user) logout();
      navigate('/login', { replace: true, state: { notice: data.message } });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <AuthLayout>
        <div className="auth-card">
          <h2>Link not complete</h2>
          <p className="alert alert-error" role="alert">
            This reset link is missing part of its address. Open the link from the email again, or ask for a
            new one.
          </p>
          <Link to="/forgot-password" className="btn btn-primary btn-block">Get a new link</Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <form className="auth-card" onSubmit={handleSubmit}>
        <h2>Choose a new password</h2>
        <p className="muted">After this, you'll log in with your new password.</p>
        {error && (
          <p className="alert alert-error" role="alert">
            {error}{' '}
            {error.includes('expired') && <Link to="/forgot-password">Get a new link</Link>}
          </p>
        )}

        <div className="field">
          <label htmlFor="new-password">New password</label>
          <input
            id="new-password"
            type="password"
            autoComplete="new-password"
            minLength={MIN_LENGTH}
            placeholder={`At least ${MIN_LENGTH} characters`}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            autoFocus
          />
        </div>
        <div className="field">
          <label htmlFor="confirm-password">Confirm new password</label>
          <input
            id="confirm-password"
            type="password"
            autoComplete="new-password"
            minLength={MIN_LENGTH}
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            required
          />
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Please wait…' : 'Reset password'}
        </button>
        <p className="small center muted"><Link to="/login">Back to log in</Link></p>
      </form>
    </AuthLayout>
  );
}
