import { escapeHtml } from '../state/store.js';

export const DEMO_CREDENTIALS = {
  username: 'yigityucekurt',
  password: 'yucekurt2026',
  fullName: 'Yiğit Yüce Kurt',
};

export function renderLoginGate(state) {
  return `
    <div class="login-gate-shell">
      <div class="login-card" role="main" aria-label="PassoStad 3D Giriş Ekranı">
        <div class="login-top-strip">
          <span class="login-badge-pill">PASSOSTAD 3D • RESMİ GİRİŞ</span>
          <span class="login-badge-tag">2026 SEZONU</span>
        </div>

        <div class="login-head">
          <h1 class="login-title">STADYUM ATMOSFERİNE GİRİŞ YAP</h1>
          <p class="login-subtitle">
            4 Büyük Kulüp biletleme, 3D GTA yürüyüş, FPS kamera ve canlı maç deneyimi için taraftar hesabınızla oturum açın.
          </p>
        </div>

        ${
          state.loginError
            ? `<div class="login-error-box" role="alert">! ${escapeHtml(state.loginError)}</div>`
            : ''
        }

        <form id="login-gate-form" class="login-form" novalidate>
          <div class="form-group">
            <label class="form-label" for="login-username">Kullanıcı Adı</label>
            <input
              id="login-username"
              name="username"
              type="text"
              class="form-input"
              placeholder="Kullanıcı adınızı girin"
              autocomplete="username"
              required
            />
          </div>

          <div class="form-group">
            <label class="form-label" for="login-password">Şifre</label>
            <input
              id="login-password"
              name="password"
              type="password"
              class="form-input"
              placeholder="Şifrenizi girin"
              autocomplete="current-password"
              required
            />
          </div>

          <button type="submit" class="btn btn-primary login-submit-btn">
            <span>GİRİŞ YAP &amp; STADYUMA GEÇ</span>
            <span aria-hidden="true">→</span>
          </button>
        </form>

        <div class="login-demo-box">
          <div class="login-demo-info">
            <span class="login-demo-label">Demo Giriş</span>
            <div class="login-demo-creds">
              Kullanıcı Adı: <code>yigityucekurt</code> • Şifre: <code>yucekurt2026</code>
            </div>
          </div>
          <button type="button" class="btn btn-secondary login-autofill-btn" data-action="autofill-login">
            ⚡ Otomatik Doldur
          </button>
        </div>
      </div>
    </div>
  `;
}
