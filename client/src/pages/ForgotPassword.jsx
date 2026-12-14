// US3 Reset password: ask for a reset link by email
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api.js';
import AuthLayout from '../components/AuthLayout.jsx';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [sentMessage, setSentMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = await api('/auth/forgot-password', { method: 'POST', body: { email } });
      setSentMessage(data.message);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (sentMessage) {
    return (
      <AuthLayout>
        <div className="auth-card">
          <h2>Check your email</h2>
          <p className="alert alert-success" role="status">{sentMessage}</p>
          <p className="muted small auth-help">
            The link expires in 1 hour. If it doesn't arrive in a few minutes, check your spam folder or
            try again.
          </p>
          <Link to="/login" className="btn btn-primary btn-block">Back to log in</Link>
          <button type="button" className="btn btn-light btn-block" onClick={() => setSentMessage('')}>
            Use a different email
          </button>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <form className="auth-card" onSubmit={handleSubmit}>
        <h2>Forgot your password?</h2>
        <p className="muted">Enter the email you use for SpendSave and we'll send you a link to reset it.</p>
        {error && <p className="alert alert-error" role="alert">{error}</p>}

        <div className="field">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Please wait…' : 'Send reset link'}
        </button>
        <p className="small center muted">Remembered it? <Link to="/login">Back to log in</Link></p>
      </form>
    </AuthLayout>
  );
}
