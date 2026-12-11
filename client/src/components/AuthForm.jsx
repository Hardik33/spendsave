import { useState } from 'react';
import { CheckIcon, WalletIcon } from './Icons.jsx';

// Shared split-screen layout for the login and register pages.
export default function AuthForm({ title, subtitle, submitLabel, onSubmit, footer, minPasswordLength }) {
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
    <div className="auth-page">
      <section className="auth-hero">
        <div className="sidebar-brand">
          <span className="logo"><WalletIcon size={20} /></span>
          <span>SpendSave</span>
        </div>
        <div>
          <h1>Know where your money goes.</h1>
          <p>A simple budget tracker built for students. From OSAP to rent to the coffee run.</p>
          <ul className="auth-points">
            <li><CheckIcon size={18} /> Log income and expenses in seconds</li>
            <li><CheckIcon size={18} /> Set monthly budgets for each category</li>
            <li><CheckIcon size={18} /> Get a heads-up at 80% before you overspend</li>
          </ul>
        </div>
        <p className="auth-hero-foot">CPAN 359 · Budget Builders</p>
      </section>

      <section className="auth-form-side">
        <form className="auth-card" onSubmit={handleSubmit}>
          <h2>{title}</h2>
          <p className="muted">{subtitle}</p>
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
            <label htmlFor="password">Password</label>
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
      </section>
    </div>
  );
}
