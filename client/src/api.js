// Small wrapper around fetch for talking to the SpendSave API.

const TOKEN_KEY = 'spendsave_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

// Called when the server says the token is missing or expired.
let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    // Response had no JSON body
  }

  if (!res.ok) {
    if (res.status === 401 && token) onUnauthorized();
    if (!data?.error) {
      throw new Error(
        `Can't reach the SpendSave server (error ${res.status}). Check that the API is running in the server terminal.`
      );
    }
    throw new Error(data.error);
  }
  return data;
}

// Turns { from: '2026-12-01', categoryId: '' } into '?from=2026-12-01', skipping empty values.
export function queryString(params) {
  const qs = new URLSearchParams(
    Object.entries(params).filter(([, value]) => value !== '' && value !== null && value !== undefined)
  ).toString();
  return qs ? `?${qs}` : '';
}

// Downloads a file from the API (used for the CSV export) with the login token attached.
export async function apiDownload(path) {
  const token = getToken();
  const res = await fetch(`/api${path}`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    let message = `Download failed (error ${res.status}).`;
    try {
      message = (await res.json()).error || message;
    } catch {
      // No JSON error body
    }
    if (res.status === 401 && token) onUnauthorized();
    throw new Error(message);
  }
  const disposition = res.headers.get('Content-Disposition') || '';
  const filename = disposition.match(/filename="([^"]+)"/)?.[1] || 'spendsave-export.csv';
  const url = URL.createObjectURL(await res.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

// Money is shown in Canadian dollars with two decimal places.
const money = new Intl.NumberFormat('en-CA', { style: 'currency', currency: 'CAD' });
export function formatMoney(value) {
  return money.format(Number(value) || 0);
}

export function todayString() {
  const d = new Date();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

// 'YYYY-MM' for this month, in the user's time zone
export function currentMonth() {
  return todayString().slice(0, 7);
}

// Moves a 'YYYY-MM' month forward or back, e.g. shiftMonth('2026-01', -1) -> '2025-12'
export function shiftMonth(month, delta) {
  const [y, m] = month.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function monthLabel(month) {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-CA', { month: 'long', year: 'numeric' });
}
