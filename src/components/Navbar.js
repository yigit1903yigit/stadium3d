import { escapeHtml, renderClubLogo } from '../state/store.js';

export function renderNavbar(state) {
  const activeClub = state.stadiums.find((s) => s.code === state.selectedClubCode);
  const myCount = state.myTicketCodes.length;

  return `
    <header class="navbar">
      <div class="navbar-inner">
        <button class="brand" data-action="go-home" type="button" title="Ana Ekrana Dön">
          <div class="brand-mark" aria-hidden="true">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
              <ellipse cx="12" cy="12" rx="9" ry="6.2" stroke="white" stroke-width="1.9" />
              <ellipse cx="12" cy="12" rx="4.5" ry="2.8" stroke="white" stroke-width="1.5" stroke-dasharray="2 2" />
              <circle cx="12" cy="12" r="1.4" fill="white" />
            </svg>
          </div>
          <div>
            <div class="brand-title">PassoStad 3D</div>
            <div class="brand-sub">Resmi Stadyum Biletleme &amp; 3D Görüş Platformu</div>
          </div>
        </button>

        <nav class="nav-tabs" aria-label="Ana Navigasyon">
          <button
            type="button"
            class="nav-tab ${state.activeTab === 'buy' ? 'active' : ''}"
            data-action="switch-tab"
            data-tab="buy"
          >
            <span>Bilet Al</span>
          </button>
          <button
            type="button"
            class="nav-tab ${state.activeTab === 'tickets' ? 'active' : ''}"
            data-action="switch-tab"
            data-tab="tickets"
          >
            <span>Biletlerim</span>
            ${myCount > 0 ? `<span class="nav-pill-count">${myCount}</span>` : ''}
          </button>
          <button
            type="button"
            class="nav-tab ${state.activeTab === 'analytics' ? 'active' : ''}"
            data-action="switch-tab"
            data-tab="analytics"
          >
            <span>Analitik Panel</span>
          </button>
        </nav>

        <div class="nav-right-group">
          <div class="nav-club-indicator">
            ${
              activeClub
                ? `
                  ${renderClubLogo(activeClub.code, activeClub.club_name, 'xs')}
                  <span>${escapeHtml(activeClub.club_name)}</span>
                `
                : '<span>Süper Lig • 4 Büyükler</span>'
            }
          </div>

          ${
            state.authUser
              ? `
                <div class="nav-user-group">
                  <span class="nav-user-badge" title="Aktif Oturum">
                    <span class="nav-user-dot" aria-hidden="true"></span>
                    <span>${escapeHtml(state.authUser.fullName)}</span>
                  </span>
                  <button type="button" class="nav-logout-btn" data-action="logout" title="Oturumu Kapat">
                    Çıkış
                  </button>
                </div>
              `
              : ''
          }
        </div>
      </div>
    </header>
  `;
}
