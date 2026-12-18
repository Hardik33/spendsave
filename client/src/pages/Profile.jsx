// US21 Profile: change name, email and password; US18 Delete account
import { useState } from 'react';
import { api } from '../api.js';
import { useAuth } from '../AuthContext.jsx';
import { LogoutIcon } from '../components/Icons.jsx';

const CONFIRM_WORD = 'DELETE';
const EMPTY_PASSWORDS = { currentPassword: '', newPassword: '', confirmPassword: '' };

export default function Profile() {
  const { user, updateUser, logout } = useAuth();

  const [info, setInfo] = useState({ name: user?.name || '', email: user?.email || '' });
  const [infoStatus, setInfoStatus] = useState({ error: '', message: '' });
  const [savingInfo, setSavingInfo] = useState(false);

  const [passwords, setPasswords] = useState(EMPTY_PASSWORDS);
  const [passwordStatus, setPasswordStatus] = useState({ error: '', message: '' });
  const [savingPassword, setSavingPassword] = useState(false);

  const infoChanged = info.name.trim() !== (user?.name || '') || info.email.trim().toLowerCase() !== user?.email;
  const memberSince = user?.createdAt
    ? new Date(user.createdAt).toLocaleDateString('en-CA', { month: 'long', year: 'numeric' })
    : null;

  async function saveInfo(e) {
    e.preventDefault();
    setSavingInfo(true);
    try {
      const data = await api('/profile', { method: 'PUT', body: info });
      updateUser(data.user);
      setInfo({ name: data.user.name || '', email: data.user.email });
      setInfoStatus({ error: '', message: 'Your details were saved.' });
    } catch (err) {
      setInfoStatus({ error: err.message, message: '' });
    } finally {
      setSavingInfo(false);
    }
  }

  async function savePassword(e) {
    e.preventDefault();
    if (passwords.newPassword !== passwords.confirmPassword) {
      setPasswordStatus({ error: 'The new passwords don\'t match.', message: '' });
      return;
    }
    setSavingPassword(true);
    try {
      await api('/profile/password', {
        method: 'PUT',
        body: { currentPassword: passwords.currentPassword, newPassword: passwords.newPassword },
      });
      setPasswords(EMPTY_PASSWORDS);
      setPasswordStatus({ error: '', message: 'Your password was changed.' });
    } catch (err) {
      setPasswordStatus({ error: err.message, message: '' });
    } finally {
      setSavingPassword(false);
    }
  }

  function updatePassword(field, value) {
    setPasswords((p) => ({ ...p, [field]: value }));
  }

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Your account</p>
          <h1>Profile</h1>
        </div>
      </header>

      <section className="panel profile-card">
        <span className="avatar avatar-lg">{(user?.name || user?.email)?.[0]?.toUpperCase()}</span>
        <div className="tx-main">
          <strong>{user?.name || 'No name set'}</strong>
          <span className="muted small">
            {user?.email}
            {memberSince && ` · Member since ${memberSince}`}
          </span>
        </div>
      </section>

      <div className="profile-grid">
        <form className="panel" onSubmit={saveInfo}>
          <h2>Personal details</h2>
          {infoStatus.error && <p className="alert alert-error" role="alert">{infoStatus.error}</p>}
          {infoStatus.message && <p className="alert alert-success" role="status">{infoStatus.message}</p>}

          <div className="field">
            <label htmlFor="profile-name">Name <span className="muted">(optional)</span></label>
            <input
              id="profile-name"
              type="text"
              autoComplete="name"
              maxLength={50}
              placeholder="What should we call you?"
              value={info.name}
              onChange={(e) => setInfo((i) => ({ ...i, name: e.target.value }))}
            />
          </div>
          <div className="field">
            <label htmlFor="profile-email">Email</label>
            <input
              id="profile-email"
              type="email"
              autoComplete="email"
              value={info.email}
              onChange={(e) => setInfo((i) => ({ ...i, email: e.target.value }))}
              required
            />
            <p className="muted small field-hint">You'll use this email to log in.</p>
          </div>
          <button type="submit" className="btn btn-primary" disabled={!infoChanged || savingInfo}>
            {savingInfo ? 'Saving…' : 'Save details'}
          </button>
        </form>

        <form className="panel" onSubmit={savePassword}>
          <h2>Change password</h2>
          {passwordStatus.error && <p className="alert alert-error" role="alert">{passwordStatus.error}</p>}
          {passwordStatus.message && <p className="alert alert-success" role="status">{passwordStatus.message}</p>}

          <div className="field">
            <label htmlFor="current-password">Current password</label>
            <input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={passwords.currentPassword}
              onChange={(e) => updatePassword('currentPassword', e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="new-password">New password</label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              placeholder="At least 8 characters"
              value={passwords.newPassword}
              onChange={(e) => updatePassword('newPassword', e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="confirm-password">Confirm new password</label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              minLength={8}
              value={passwords.confirmPassword}
              onChange={(e) => updatePassword('confirmPassword', e.target.value)}
              required
            />
          </div>
          <button type="submit" className="btn btn-primary" disabled={savingPassword}>
            {savingPassword ? 'Saving…' : 'Change password'}
          </button>
        </form>
      </div>

      <DeleteAccount onDeleted={logout} />

      <section className="panel profile-logout">
        <div>
          <strong>Log out</strong>
          <p className="muted small">You'll need your email and password to log back in.</p>
        </div>
        <button type="button" className="btn btn-light" onClick={logout}>
          <LogoutIcon size={18} /> Log out
        </button>
      </section>
    </>
  );
}

// US18 Delete the account and all its data, after the user types their password and DELETE
function DeleteAccount({ onDeleted }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [word, setWord] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleDelete(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await api('/profile', { method: 'DELETE', body: { password } });
      onDeleted();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <section className="panel danger-zone" aria-labelledby="delete-heading">
      <div className="danger-head">
        <div>
          <h2 id="delete-heading">Delete account</h2>
          <p className="muted small">
            Permanently removes your account and all your transactions, categories, budgets, goals,
            recurring payments and semester plans. This can't be undone.
          </p>
        </div>
        {!open && (
          <button type="button" className="btn btn-danger" onClick={() => setOpen(true)}>
            Delete account
          </button>
        )}
      </div>
      {open && (
        <form className="danger-form" onSubmit={handleDelete}>
          {error && <p className="alert alert-error" role="alert">{error}</p>}
          <div className="field">
            <label htmlFor="delete-password">Your password</label>
            <input
              id="delete-password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>
          <div className="field">
            <label htmlFor="delete-confirm">Type {CONFIRM_WORD} to confirm</label>
            <input
              id="delete-confirm"
              type="text"
              autoComplete="off"
              value={word}
              onChange={(e) => setWord(e.target.value)}
              required
            />
          </div>
          <div className="actions">
            <button type="submit" className="btn btn-danger" disabled={busy || word !== CONFIRM_WORD}>
              {busy ? 'Deleting…' : 'Delete my account'}
            </button>
            <button
              type="button"
              className="btn btn-light"
              onClick={() => { setOpen(false); setPassword(''); setWord(''); setError(''); }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
