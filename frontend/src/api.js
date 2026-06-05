/**
 * Тонкий клиент Synapse API.
 * Все запросы идут на /api/* и проксируются Vite на бэкенд (порт 8000).
 */

const BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(BASE + path, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  });
  if (res.status === 204) return null;
  if (!res.ok) {
    let detail = res.statusText;
    try {
      detail = (await res.json()).detail || detail;
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }
  return res.json();
}

export const api = {
  listNotes: ({ q = '', tag = '' } = {}) => {
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (tag) params.set('tag', tag);
    const qs = params.toString();
    return request(`/notes${qs ? `?${qs}` : ''}`);
  },
  getNote: (id) => request(`/notes/${id}`),
  createNote: (data) => request('/notes', { method: 'POST', body: JSON.stringify(data) }),
  updateNote: (id, data) =>
    request(`/notes/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
  deleteNote: (id) => request(`/notes/${id}`, { method: 'DELETE' }),
  backlinks: (id) => request(`/notes/${id}/backlinks`),
  related: (id) => request(`/notes/${id}/related?limit=5`),
  graph: (includeSimilar = false) =>
    request(`/graph${includeSimilar ? '?include_similar=true' : ''}`),
  tags: () => request('/tags'),
  stats: () => request('/stats'),
};
