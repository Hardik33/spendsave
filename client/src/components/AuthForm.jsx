import { useState } from 'react';
import AuthLayout from './AuthLayout.jsx';

// Email and password form for the login and register pages.
// notice is a success message shown above the form, passwordLink sits next to the password label.
export default function AuthForm({
  title,
  subtitle,
  submitLabel,
  onSubmit,
  footer,
  minPasswordLength,
  notice,
  passwordLink,
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await onSubmit(email, password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <form className="auth-card" onSubmit={handleSubmit}>
        <h2>{title}</h2>
        <p className="muted">{subtitle}</p>
        {notice && !error && <p className="alert alert-success" role="status">{notice}</p>}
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
          />
        </div>
        <div className="field">
          <div className="label-row">
            <label htmlFor="password">Password</label>
            {passwordLink}
          </div>
          <input
            id="password"
            type="password"
            autoComplete={minPasswordLength ? 'new-password' : 'current-password'}
            minLength={minPasswordLength}
            placeholder={minPasswordLength ? `At least ${minPasswordLength} characters` : '••••••••'}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? 'Please wait…' : submitLabel}
        </button>
        <p className="small center muted">{footer}</p>
      </form>
    </AuthLayout>
  );
}
