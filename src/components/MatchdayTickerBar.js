import { escapeHtml, formatNumber } from '../state/store.js';

const CLUB_WEATHER = {
  default: { city: 'İstanbul • Süper Lig', temp: '18°C', desc: 'Maç Günü Açık', icon: '🌤️' },
  gs: { city: 'Seyrantepe • RAMS Park', temp: '18°C', desc: 'Az Bulutlu', icon: '⛅' },
  fb: { city: 'Kadıköy • Ülker Stadyumu', temp: '19°C', desc: 'Açık & Esintili', icon: '☀️' },
  bjk: { city: 'Dolmabahçe • Tüpraş Stadyumu', temp: '17°C', desc: 'Boğaz Esintisi', icon: '🌊' },
  ts: { city: 'Akyazı • Papara Park', temp: '15°C', desc: 'Karadeniz Rüzgârı', icon: '🌬️' },
};

// Dinamik derbi geri sayım hedefi (sayfa yüklendiğinde her zaman gelecekte 2 gün 04 saat 36 dk sonrasına ayarlı)
const DERBY_TARGET_MS = Date.now() + ((2 * 24 + 4) * 3600 + 36 * 60 + 48) * 1000;

let countdownTimerId = null;

function computeDerbyCountdown() {
  const diff = Math.max(0, DERBY_TARGET_MS - Date.now());
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return {
    days: pad(days),
    hours: pad(hours),
    mins: pad(mins),
    secs: pad(secs),
  };
}

function computeStadiumStats(stadiums = [], clubCode = null) {
  if (!stadiums.length) {
    return {
      fanCount: 142850,
      occupancy: 76.4,
      label: '4 Büyükler Toplam Doluluk',
    };
  }

  const target = clubCode ? stadiums.find((s) => s.code === clubCode) : null;
  if (target) {
    const occ = Number(target.occupancy_rate || 0);
    // Gerçek koltuk oranını stadyum kapasitesine yansıtarak canlı taraftar sayısı üret
    const scaledFans =
      Math.round(((target.capacity || 45000) * Math.max(12, occ)) / 100) +
      Number(target.sold_seats || 0);
    return {
      fanCount: scaledFans,
      occupancy: occ,
      label: `${target.name} Doluluk`,
    };
  }

  let totalSeats = 0;
  let soldSeats = 0;
  let totalCap = 0;
  for (const st of stadiums) {
    totalSeats += Number(st.total_seats || 0);
    soldSeats += Number(st.sold_seats || 0);
    totalCap += Number(st.capacity || 45000);
  }
  const occ = totalSeats > 0 ? Math.round((1000 * soldSeats) / totalSeats) / 10 : 72.5;
  const scaledFans = Math.round((totalCap * Math.max(15, occ)) / 100) + soldSeats;

  return {
    fanCount: scaledFans,
    occupancy: occ,
    label: 'Süper Lig Stadyum Doluluk',
  };
}

export function renderMatchdayTickerBar(state) {
  const activeCode = state.selectedClubCode || null;
  const weather = CLUB_WEATHER[activeCode] || CLUB_WEATHER.default;
  const stats = computeStadiumStats(state.stadiums, activeCode);
  const cd = computeDerbyCountdown();

  const derbyTitle =
    state.selectedMatch
      ? `${state.selectedMatch.home_team} - ${state.selectedMatch.away_team}`
      : 'Haftanın Derbisi: Galatasaray - Fenerbahçe';

  return `
    <div class="matchday-strip" data-role="matchday-strip" aria-label="Canlı Maç Günü Bilgi Şeridi">
      <div class="matchday-strip-inner">
        <div class="matchday-item matchday-live-group">
          <span class="matchday-live-dot" aria-hidden="true"></span>
          <span class="matchday-live-badge">MAÇ GÜNÜ</span>
          <span class="matchday-derby-name" data-role="ticker-derby">${escapeHtml(derbyTitle)}</span>
        </div>

        <div class="matchday-item matchday-countdown" title="Sıradaki Derbiye Kalan Süre">
          <span class="matchday-cd-label">SANTRA:</span>
          <div class="matchday-cd-cells">
            <span class="cd-cell"><b data-cd="days">${cd.days}</b><small>G</small></span>
            <span class="cd-sep">:</span>
            <span class="cd-cell"><b data-cd="hours">${cd.hours}</b><small>S</small></span>
            <span class="cd-sep">:</span>
            <span class="cd-cell"><b data-cd="mins">${cd.mins}</b><small>DK</small></span>
            <span class="cd-sep">:</span>
            <span class="cd-cell cd-sec"><b data-cd="secs">${cd.secs}</b><small>SN</small></span>
          </div>
        </div>

        <div class="matchday-item matchday-weather" data-role="ticker-weather">
          <span class="weather-icon" data-role="weather-icon">${weather.icon}</span>
          <span class="weather-temp" data-role="weather-temp">${escapeHtml(weather.temp)}</span>
          <span class="weather-desc" data-role="weather-desc">${escapeHtml(weather.city)} • ${escapeHtml(weather.desc)}</span>
        </div>

        <div class="matchday-item matchday-fans">
          <span class="fans-pill">
            <span class="fans-pulse" aria-hidden="true"></span>
            <strong data-role="ticker-fans">${escapeHtml(formatNumber(stats.fanCount))}</strong>
            <span>Anlık Taraftar</span>
          </span>
        </div>

        <div class="matchday-item matchday-occupancy" title="${escapeHtml(stats.label)}">
          <div class="occ-meta">
            <span class="occ-label" data-role="ticker-occ-label">Doluluk</span>
            <strong class="occ-val" data-role="ticker-occ-val">%${stats.occupancy.toFixed(1)}</strong>
          </div>
          <div class="occ-bar-track">
            <div class="occ-bar-fill" data-role="ticker-occ-bar" style="width:${Math.min(100, Math.max(4, stats.occupancy))}%;"></div>
          </div>
        </div>
      </div>
    </div>
  `;
}

/**
 * Geri sayım sayacını her saniye DOM üzerinden doğrudan günceller (tam re-render yapmadan 60 FPS).
 */
export function ensureMatchdayCountdownTicker() {
  if (countdownTimerId) return;
  countdownTimerId = window.setInterval(() => {
    const strip = document.querySelector('[data-role="matchday-strip"]');
    if (!strip) return;
    const cd = computeDerbyCountdown();
    const dEl = strip.querySelector('[data-cd="days"]');
    const hEl = strip.querySelector('[data-cd="hours"]');
    const mEl = strip.querySelector('[data-cd="mins"]');
    const sEl = strip.querySelector('[data-cd="secs"]');
    if (dEl) dEl.textContent = cd.days;
    if (hEl) hEl.textContent = cd.hours;
    if (mEl) mEl.textContent = cd.mins;
    if (sEl) sEl.textContent = cd.secs;
  }, 1000);
}

/**
 * Kulüp kartı üzerine gelindiğinde Maç Günü Şeridindeki hava durumu ve doluluk göstergesini canlı günceller.
 */
export function updateMatchdayTickerPreview(clubCode, stadiums = []) {
  const strip = document.querySelector('[data-role="matchday-strip"]');
  if (!strip) return;

  const weather = CLUB_WEATHER[clubCode] || CLUB_WEATHER.default;
  const stats = computeStadiumStats(stadiums, clubCode);

  const iconEl = strip.querySelector('[data-role="weather-icon"]');
  const tempEl = strip.querySelector('[data-role="weather-temp"]');
  const descEl = strip.querySelector('[data-role="weather-desc"]');
  const fansEl = strip.querySelector('[data-role="ticker-fans"]');
  const occValEl = strip.querySelector('[data-role="ticker-occ-val"]');
  const occBarEl = strip.querySelector('[data-role="ticker-occ-bar"]');

  if (iconEl) iconEl.textContent = weather.icon;
  if (tempEl) tempEl.textContent = weather.temp;
  if (descEl) descEl.textContent = `${weather.city} • ${weather.desc}`;
  if (fansEl) fansEl.textContent = formatNumber(stats.fanCount);
  if (occValEl) occValEl.textContent = `%${stats.occupancy.toFixed(1)}`;
  if (occBarEl) occBarEl.style.width = `${Math.min(100, Math.max(4, stats.occupancy))}%`;
}

/**
 * 4 Büyük Kulüp kartlarına yumuşak 3D perspective tilt + parlama + arka plan önizlemesi bağlar.
 */
export function bindClubCards3DTilt(rootEl, { onHoverClub, onLeaveGrid }) {
  const grid = rootEl.querySelector('.club-grid');
  if (!grid) return;

  const cards = Array.from(grid.querySelectorAll('.club-card'));
  if (!cards.length) return;

  cards.forEach((card) => {
    const code = card.getAttribute('data-code');

    card.addEventListener('mouseenter', () => {
      card.classList.add('is-tilting');
      if (code && onHoverClub) onHoverClub(code);
    });

    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rotateY = (px - 0.5) * 16; // -8deg .. +8deg
      const rotateX = (0.5 - py) * 14; // -7deg .. +7deg

      card.style.transform = `perspective(920px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(
        2
      )}deg) translateY(-8px) scale(1.025)`;
      card.style.setProperty('--glare-x', `${(px * 100).toFixed(1)}%`);
      card.style.setProperty('--glare-y', `${(py * 100).toFixed(1)}%`);
    });

    card.addEventListener('mouseleave', () => {
      card.classList.remove('is-tilting');
      card.style.transform = '';
    });
  });

  grid.addEventListener('mouseleave', () => {
    if (onLeaveGrid) onLeaveGrid();
  });
}
