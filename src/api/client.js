import {
  staticFetchAnalytics,
  staticFetchBlockSeats,
  staticFetchStadiumDetail,
  staticFetchStadiums,
  staticFetchTickets,
  staticPurchaseTicket,
  staticResetDemoData,
} from './staticDemoBackend.js';

const API_BASE = '/api';

// GitHub Pages veya statik barındırmada backend yoksa otomatik tarayıcı-içi demo veritabanına geç
let useStaticFallback =
  typeof window !== 'undefined' && window.location.hostname.endsWith('github.io');

async function request(path, options = {}, fallbackFn = null) {
  if (useStaticFallback && fallbackFn) {
    return fallbackFn();
  }

  try {
    const response = await fetch(`${API_BASE}${path}`, {
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {}),
      },
      ...options,
    });

    const contentType = response.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');

    let payload = null;
    if (isJson) {
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
    }

    // Statik sunucu HTML 404 döndürdüyse otomatik yerel demo verisine düş
    if (!isJson && !response.ok && fallbackFn) {
      useStaticFallback = true;
      return fallbackFn();
    }

    if (!response.ok) {
      const error = new Error(payload?.error || `İstek başarısız oldu (HTTP ${response.status}).`);
      error.status = response.status;
      error.payload = payload;
      throw error;
    }

    return payload;
  } catch (err) {
    if (fallbackFn && !err.status) {
      useStaticFallback = true;
      return fallbackFn();
    }
    throw err;
  }
}

export function fetchStadiums() {
  return request('/stadiums', {}, () => staticFetchStadiums());
}

export function fetchStadiumDetail(code) {
  return request(`/stadiums/${encodeURIComponent(code)}`, {}, () =>
    staticFetchStadiumDetail(code)
  );
}

export function fetchBlockSeats(blockId) {
  return request(`/blocks/${encodeURIComponent(blockId)}/seats`, {}, () =>
    staticFetchBlockSeats(blockId)
  );
}

export function purchaseTicket({ match_id, seat_id, buyer_name, buyer_passolig_no }) {
  return request(
    '/tickets',
    {
      method: 'POST',
      body: JSON.stringify({ match_id, seat_id, buyer_name, buyer_passolig_no }),
    },
    () => staticPurchaseTicket({ match_id, seat_id, buyer_name, buyer_passolig_no })
  );
}

export function fetchTickets({ stadium = 'all', search = '', limit = 60 } = {}) {
  const params = new URLSearchParams();
  if (stadium && stadium !== 'all') params.set('stadium', stadium);
  if (search) params.set('search', search);
  if (limit) params.set('limit', String(limit));
  const query = params.toString();
  return request(`/tickets${query ? `?${query}` : ''}`, {}, () =>
    staticFetchTickets({ stadium, search, limit })
  );
}

export function fetchAnalytics() {
  return request('/analytics', {}, () => staticFetchAnalytics());
}

export function resetDemoData() {
  return request(
    '/admin/reset-demo',
    {
      method: 'POST',
    },
    () => staticResetDemoData()
  );
}
