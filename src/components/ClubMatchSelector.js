import {
  escapeHtml,
  formatMatchDate,
  renderClubLogo,
  resolveClubCodeByName,
} from '../state/store.js';

function renderInlineTeam(teamName) {
  const code = resolveClubCodeByName(teamName);
  return `
    <span class="match-team-inline">
      ${code ? renderClubLogo(code, teamName, 'xs') : ''}
      <span>${escapeHtml(teamName)}</span>
    </span>
  `;
}

/**
 * Adım 1: Sade ve ferah 4 Büyük Kulüp Seçimi (gereksiz alt istatistik yığını olmadan)
 */
export function renderClubSelectorStep(state) {
  if (state.loadingStadiums && !state.stadiums.length) {
    return `
      <div class="loading-box">
        <div class="spinner"></div>
        <p>Kulüpler ve stadyumlar hazırlanıyor...</p>
      </div>
    `;
  }

  const clubCardsHtml = state.stadiums
    .map((st) => {
      const isSelected = state.selectedClubCode === st.code;
      return `
        <button
          type="button"
          class="club-card ${isSelected ? 'selected' : ''}"
          style="--card-primary:${escapeHtml(st.primary_color)}; --card-secondary:${escapeHtml(
        st.secondary_color
      )};"
          data-action="select-club"
          data-code="${escapeHtml(st.code)}"
        >
          <div class="club-crest-wrap">
            ${renderClubLogo(st.code, st.club_name, 'lg')}
          </div>
          <div>
            <div class="club-name">${escapeHtml(st.club_name)}</div>
            <div class="club-stadium">${escapeHtml(st.name)}</div>
          </div>
          <span class="club-city-tag">${escapeHtml(st.city)}</span>
        </button>
      `;
    })
    .join('');

  return `
    <section>
      <div class="club-grid">${clubCardsHtml}</div>
    </section>
  `;
}

/**
 * Adım 2: Seçilen kulübün yaklaşan maçları (temiz, geniş kartlar)
 */
export function renderMatchSelectorStep(state) {
  if (state.loadingStadiumDetail || !state.stadiumDetail) {
    return `
      <div class="loading-box">
        <div class="spinner"></div>
        <p>Stadyum maç fikstürü getiriliyor...</p>
      </div>
    `;
  }

  const { stadium, matches } = state.stadiumDetail;

  const matchCards = matches
    .map((match) => {
      const isSelected = state.selectedMatch?.id === match.id;
      return `
        <article class="match-card ${isSelected ? 'selected' : ''}">
          <div>
            <div class="match-league">${escapeHtml(match.league)}</div>
            <div class="match-teams" style="margin-top:12px;">
              ${renderInlineTeam(match.home_team)}
              <span class="match-vs">VS</span>
              ${renderInlineTeam(match.away_team)}
            </div>
          </div>
          <div class="match-info-row">
            <strong>${escapeHtml(formatMatchDate(match.match_date))}</strong>
            <span>${escapeHtml(stadium.name)} • ${escapeHtml(stadium.city)}</span>
          </div>
          <button
            type="button"
            class="btn btn-primary"
            data-action="select-match"
            data-match-id="${match.id}"
            style="width:100%;"
          >
            Tribün &amp; Koltuk Seç →
          </button>
        </article>
      `;
    })
    .join('');

  return `
    <section class="panel">
      <div class="panel-header">
        <div style="display:flex; align-items:center; gap:16px;">
          ${renderClubLogo(stadium.code, stadium.club_name, 'md')}
          <div>
            <h2 class="panel-title">${escapeHtml(stadium.club_name)} — ${escapeHtml(stadium.name)}</h2>
            <p class="panel-subtitle">Bilet almak istediğiniz karşılaşmayı seçiniz.</p>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:10px; flex-wrap:wrap;">
          <button type="button" class="btn btn-secondary" data-action="back-to-step1">
            ← Kulüp Değiştir
          </button>
          <button type="button" class="btn btn-secondary" data-action="open-stadium-map">
            Stadyum Konumu &amp; Harita
          </button>
        </div>
      </div>

      <div class="match-grid">${matchCards}</div>
    </section>
  `;
}
