// US6 Manage categories (add, rename, remove)
import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { leastUsedColor } from '../categoryColors.js';
import CategoryBadge from '../components/CategoryBadge.jsx';
import ColorPicker from '../components/ColorPicker.jsx';
import Loading from '../components/Loading.jsx';
import { EditIcon, PlusIcon, TrashIcon } from '../components/Icons.jsx';

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [newName, setNewName] = useState('');
  const [pickedColor, setPickedColor] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(true);

  const newColor = pickedColor ?? leastUsedColor(categories);

  async function load() {
    setCategories(await api('/categories'));
  }

  useEffect(() => {
    load()
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  async function run(action, successMessage) {
    // Old messages stay until the result is in, so the page doesn't jump
    try {
      await action();
      await load();
      setError('');
      setMessage(successMessage);
      return true;
    } catch (err) {
      setMessage('');
      setError(err.message);
      return false;
    }
  }

  async function handleAdd(e) {
    e.preventDefault();
    const ok = await run(
      () => api('/categories', { method: 'POST', body: { name: newName, color: newColor } }),
      `Added "${newName.trim()}".`
    );
    if (ok) {
      setNewName('');
      setPickedColor(null);
    }
  }

  function startEdit(c) {
    setEditingId(c.id);
    setEditName(c.name);
    setEditColor(c.color);
  }

  async function handleEdit(e, id) {
    e.preventDefault();
    const ok = await run(
      () => api(`/categories/${id}`, { method: 'PUT', body: { name: editName, color: editColor } }),
      'Category updated.'
    );
    if (ok) setEditingId(null);
  }

  async function handleDelete(c) {
    const extra = c.transactionCount > 0
      ? ` Its ${c.transactionCount} transaction(s) will move to "Other".`
      : '';
    if (!window.confirm(`Remove the "${c.name}" category?${extra}`)) return;
    await run(() => api(`/categories/${c.id}`, { method: 'DELETE' }), `Removed "${c.name}".`);
  }

  if (loading) return <Loading />;

  return (
    <>
      <header className="page-header">
        <div>
          <p className="eyebrow">Organize your spending</p>
          <h1>Categories</h1>
        </div>
      </header>

      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {message && <p className="alert alert-success" role="status">{message}</p>}

      <form className="panel add-bar" onSubmit={handleAdd}>
        <label htmlFor="new-category" className="sr-only">New category name</label>
        <input
          id="new-category"
          type="text"
          maxLength={40}
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Add a category, e.g. Rent"
          required
        />
        <ColorPicker name="new-color" value={newColor} onChange={setPickedColor} />
        <button type="submit" className="btn btn-primary">
          <PlusIcon size={18} /> Add
        </button>
      </form>

      <div className="category-grid">
        {categories.map((c) => {
          const isOther = c.name.toLowerCase() === 'other';
          return (
            <section key={c.id} className="panel category-card">
              {editingId === c.id ? (
                <form className="rename-form" onSubmit={(e) => handleEdit(e, c.id)}>
                  <label htmlFor={`rename-${c.id}`} className="sr-only">New name for {c.name}</label>
                  <input
                    id={`rename-${c.id}`}
                    type="text"
                    maxLength={40}
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                    autoFocus
                  />
                  <ColorPicker name={`color-${c.id}`} value={editColor} onChange={setEditColor} />
                  <div className="actions">
                    <button type="submit" className="btn btn-primary btn-sm">Save</button>
                    <button type="button" className="btn btn-light btn-sm" onClick={() => setEditingId(null)}>
                      Cancel
                    </button>
                  </div>
                </form>
              ) : (
                <>
                  <CategoryBadge name={c.name} color={c.color} size={44} />
                  <div className="tx-main">
                    <strong>{c.name}</strong>
                    <span className="muted small">
                      {c.transactionCount} transaction{c.transactionCount === 1 ? '' : 's'}
                    </span>
                  </div>
                  {isOther ? (
                    <span className="pill">Default</span>
                  ) : (
                    <div className="row-actions">
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => startEdit(c)}
                        aria-label={`Edit ${c.name}`}
                      >
                        <EditIcon size={16} />
                      </button>
                      <button
                        type="button"
                        className="icon-btn danger"
                        onClick={() => handleDelete(c)}
                        aria-label={`Remove ${c.name}`}
                      >
                        <TrashIcon size={16} />
                      </button>
                    </div>
                  )}
                </>
              )}
            </section>
          );
        })}
      </div>
    </>
  );
}
