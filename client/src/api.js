const BASE = '/api';

async function request(path, options) {
  const res = await fetch(`${BASE}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `Request failed: ${res.status}`);
  }
  return res.json();
}

export const api = {
  getCompetitors: () => request('/competitors'),
  updateCompetitor: (id, patch) =>
    request(`/competitors/${id}`, { method: 'PUT', body: JSON.stringify(patch) }),

  getEntries: (start, end) => request(`/entries?start=${start}&end=${end}`),
  saveEntriesBulk: (entries) =>
    request('/entries/bulk', { method: 'POST', body: JSON.stringify({ entries }) }),

  getDashboard: (start, end) => request(`/dashboard?start=${start}&end=${end}`),
  getTrend: (start, end) => request(`/trend?start=${start}&end=${end}`),
};
