const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const message = typeof data === 'object' && data?.error ? data.error : `Request failed (${res.status})`;
    throw new Error(message);
  }

  return data;
}

export const bookstoreApi = {
  getBooks: ({ search = '', category = 'All', sort = 'id' } = {}) => {
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (category && category !== 'All') params.set('category', category);
    if (sort) params.set('sort', sort);
    const qs = params.toString();
    return request(`/api/books${qs ? `?${qs}` : ''}`);
  },
  getBook: (id) => request(`/api/books/${id}`),
  createBook: (payload) =>
    request('/api/books', { method: 'POST', body: JSON.stringify(payload) }),
  updateBook: (id, payload) =>
    request(`/api/books/${id}`, { method: 'PUT', body: JSON.stringify(payload) }),
  deleteBook: (id) =>
    request(`/api/books/${id}`, { method: 'DELETE' }),
  getOrders: () => request('/api/orders'),
  placeOrder: (payload) =>
    request('/api/orders', { method: 'POST', body: JSON.stringify(payload) }),
  getHealth: () => request('/health'),
  getMetricsText: () => request('/metrics'),
  simulateError: () => request('/api/simulate-error', { method: 'POST' }),
};
