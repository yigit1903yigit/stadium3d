const API_BASE = '/api';

async function request(path, options = {}) {
  const response = await fetch(`${API_BASE}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    ...options,
  });

  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const error = new Error(payload?.error || `İstek başarısız oldu (HTTP ${response.status}).`);
    error.status = response.status;
    error.payload = payload;
    throw error;
  }

  return payload;
}

export function fetchStadiums() {
  return request('/stadiums');
}

export function fetchStadiumDetail(code) {
  return request(`/stadiums/${encodeURIComponent(code)}`);
}

export function fetchBlockSeats(blockId) {
  return request(`/blocks/${encodeURIComponent(blockId)}/seats`);
}

export function purchaseTicket({ match_id, seat_id, buyer_name, buyer_passolig_no }) {
  return request('/tickets', {
    method: 'POST',
    body: JSON.stringify({ match_id, seat_id, buyer_name, buyer_passolig_no }),
  });
}

export function fetchTickets({ stadium = 'all', search = '', limit = 60 } = {}) {
  const params = new URLSearchParams();
  if (stadium && stadium !== 'all') params.set('stadium', stadium);
  if (search) params.set('search', search);
  if (limit) params.set('limit', String(limit));
  const query = params.toString();
  return request(`/tickets${query ? `?${query}` : ''}`);
}

export function fetchAnalytics() {
  return request('/analytics');
}

export function resetDemoData() {
  return request('/admin/reset-demo', {
    method: 'POST',
  });
}
