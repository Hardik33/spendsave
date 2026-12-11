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

export function monthLabel(month) {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString('en-CA', { month: 'long', year: 'numeric' });
}
