import { applyClubBackground, getClubLogoUrl } from '../utils/assetLoader.js';

const MY_TICKETS_STORAGE_KEY = 'passostad_my_ticket_codes_v1';
const AUTH_SESSION_KEY = 'passostad_auth_user_v1';

function loadAuthUser() {
  try {
    const raw = sessionStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && parsed.username ? parsed : null;
  } catch {
    return null;
  }
}

export function saveAuthUser(user) {
  try {
    if (user) {
      sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(user));
    } else {
      sessionStorage.removeItem(AUTH_SESSION_KEY);
    }
  } catch {
    // SessionStorage kısıtlıysa sessizce yoksay
  }
}

function loadMyTicketCodes() {
  try {
    const raw = localStorage.getItem(MY_TICKETS_STORAGE_KEY);
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveMyTicketCodes(codes) {
  try {
    localStorage.setItem(MY_TICKETS_STORAGE_KEY, JSON.stringify(codes));
  } catch {
    // Depolama kısıtlıysa sessizce yoksay
  }
}

const state = {
  authUser: loadAuthUser(), // { username: 'yigityucekurt', fullName: 'Yiğit Yüce Kurt' } | null
  loginError: null,

  activeTab: 'buy', // 'buy' | 'tickets' | 'analytics'
  step: 1, // 1: Takım & Maç, 2: Stadyum Krokisi & Koltuk, 3: Satın Alma & Passolig Kartı

  stadiums: [],
  loadingStadiums: false,

  selectedClubCode: null,
  stadiumDetail: null, // { stadium, matches, blocks }
  loadingStadiumDetail: false,

  selectedMatch: null,
  selectedBlock: null,
  seats: [],
  loadingSeats: false,
  selectedSeat: null,

  purchasing: false,
  purchaseError: null,
  purchasedTicket: null,

  tickets: [],
  loadingTickets: false,
  ticketFilterStadium: 'all',
  ticketSearch: '',
  myTicketCodes: loadMyTicketCodes(),

  analytics: null,
  loadingAnalytics: false,

  // Modal & 3D Sahne durumu
  inspectTicket: null,
  launch3DPickerContext: null, // { stadium, match, blocks, targetBlock, seat, ticketCode }
  active3DContext: null, // { stadium, match, blocks, targetBlock, seat, ticketCode }
};

const listeners = new Set();

export function getState() {
  return state;
}

export function setState(patch) {
  Object.assign(state, patch);
  notify();
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function notify() {
  for (const listener of listeners) {
    listener(state);
  }
}

export function applyClubTheme(code) {
  if (code) {
    document.documentElement.setAttribute('data-club', code);
  } else {
    document.documentElement.removeAttribute('data-club');
  }
  applyClubBackground(code);
}

export function rememberMyTicketCode(ticketCode) {
  if (!ticketCode) return;
  const next = [ticketCode, ...state.myTicketCodes.filter((c) => c !== ticketCode)].slice(0, 50);
  saveMyTicketCodes(next);
  state.myTicketCodes = next;
}

export function clearMyTicketCodes() {
  saveMyTicketCodes([]);
  state.myTicketCodes = [];
}

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function resolveClubCodeByName(teamName) {
  const n = String(teamName || '').toLowerCase();
  if (n.includes('galatasaray')) return 'gs';
  if (n.includes('fenerbahçe') || n.includes('fenerbahce')) return 'fb';
  if (n.includes('beşiktaş') || n.includes('besiktas')) return 'bjk';
  if (n.includes('trabzon')) return 'ts';
  return null;
}

export function renderClubLogo(code, clubName = '', size = 'md') {
  const base = import.meta.env.BASE_URL || './';
  const safeCode = escapeHtml(String(code || '').toLowerCase());
  const safeAlt = escapeHtml(clubName ? `${clubName} Arması` : `${safeCode.toUpperCase()} Arması`);
  const logoSrc = escapeHtml(getClubLogoUrl(safeCode) || `${base}assets/logos/${safeCode}.png`);
  const svgFallback = escapeHtml(`${base}assets/logos/${safeCode}.svg`);
  return `<img
    class="club-logo club-logo--${escapeHtml(size)}"
    src="${logoSrc}"
    alt="${safeAlt}"
    loading="eager"
    onerror="if(!this.dataset.fb){this.dataset.fb='1';this.src='${svgFallback}';}"
  />`;
}

export function formatCurrency(amount) {
  return new Intl.NumberFormat('tr-TR', {
    style: 'currency',
    currency: 'TRY',
    maximumFractionDigits: 0,
  }).format(Number(amount || 0));
}

export function formatNumber(value) {
  return new Intl.NumberFormat('tr-TR').format(Number(value || 0));
}

export function formatMatchDate(isoLike) {
  if (!isoLike) return '-';
  const normalized = String(isoLike).includes('T')
    ? String(isoLike)
    : String(isoLike).replace(' ', 'T');
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return String(isoLike);
  return new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatShortDateTime(isoLike) {
  if (!isoLike) return '-';
  const normalized = String(isoLike).includes('T')
    ? String(isoLike)
    : String(isoLike).replace(' ', 'T');
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return String(isoLike);
  return new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function maskPassolig(no) {
  const s = String(no || '');
  if (s.length <= 5) return s;
  return `${s.slice(0, 3)}${'*'.repeat(Math.max(2, s.length - 6))}${s.slice(-3)}`;
}
