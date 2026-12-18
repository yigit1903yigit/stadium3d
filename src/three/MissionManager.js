import { escapeHtml } from '../state/store.js';
import { soundEngine } from '../utils/soundEngine.js';

const INITIAL_DURATION_SEC = 90; // 01:30 santra geri sayımı

export class MissionManager {
  constructor({ overlayEl, stadium, targetBlock }) {
    this.overlayEl = overlayEl;
    this.stadium = stadium;
    this.targetBlock = targetBlock;

    this.timeLeft = INITIAL_DURATION_SEC;
    this.paused = false;
    this.hiddenByMode = false;
    this.collapsed = false;
    this.disposed = false;

    this.steps = {
      prep: false,
      gate: false,
      seat: false,
    };
    this.completed = false;
    this.expired = false;

    // Konfeti parçacık sistemi
    this.confettiCanvas = null;
    this.confettiCtx = null;
    this.confettiParticles = [];
    this.confettiActive = false;
    this.bannerTimer = null;

    this._createDOM();
    this._renderState();
  }

  _createDOM() {
    this.rootEl = document.createElement('div');
    this.rootEl.className = 'mission-hud-wrap';
    this.rootEl.innerHTML = `
      <div class="mission-timer-pill" data-role="mission-timer-pill">
        <span class="mission-timer-label">SANTRADA KALAN</span>
        <span class="mission-timer-val" data-role="mission-timer-val">01:30</span>
      </div>

      <aside class="mission-panel" data-role="mission-panel" aria-label="Maça Yetiş Görev Paneli">
        <div class="mission-header">
          <div class="mission-title-group">
            <span class="mission-dot"></span>
            <span class="mission-title">MAÇA YETİŞ!</span>
          </div>
          <button type="button" class="mission-toggle-btn" data-mission-action="toggle-collapse" title="Serbest Gez / Görevi Gizle">
            Serbest Gez
          </button>
        </div>

        <ul class="mission-list" data-role="mission-list">
          <li class="mission-item" data-step="prep">
            <span class="mission-check">1</span>
            <div class="mission-item-body">
              <div class="mission-item-title">Maç Günü Hazırlığı</div>
              <div class="mission-item-desc">Store veya Köfte-Ekmek Büfesi önünde <kbd>E</kbd> ile hazırlan</div>
            </div>
            <button type="button" class="mission-skip-btn" data-mission-action="skip-prep" title="İsteğe bağlı adımı atla">Atla</button>
          </li>

          <li class="mission-item" data-step="gate">
            <span class="mission-check">2</span>
            <div class="mission-item-body">
              <div class="mission-item-title">Turnikeden Geç</div>
              <div class="mission-item-desc" data-role="mission-gate-desc">
                ${escapeHtml(this.targetBlock.gate_name)} sarı ışık huzmesinde <kbd>E</kbd> ile Passolig okut
              </div>
            </div>
          </li>

          <li class="mission-item" data-step="seat">
            <span class="mission-check">3</span>
            <div class="mission-item-body">
              <div class="mission-item-title">Koltuğuna Otur</div>
              <div class="mission-item-desc" data-role="mission-seat-desc">
                Blok ${escapeHtml(this.targetBlock.code)} noktasına ulaşıp <kbd>F</kbd> ile koltuğa otur
              </div>
            </div>
          </li>
        </ul>

        <div class="mission-footer-expired" data-role="mission-expired-bar">
          <span>Santra düdüğü çaldı! Süreyi sıfırlayıp tekrar dene.</span>
          <button type="button" class="mission-retry-btn" data-mission-action="restart">↻ Yeniden Başlat</button>
        </div>
      </aside>

      <button type="button" class="mission-restore-btn" data-mission-action="toggle-collapse" data-role="mission-restore-btn">
        🎯 Görevi Göster (<span data-role="mission-mini-timer">01:30</span>)
      </button>

      <div class="mission-complete-banner" data-role="mission-complete-banner" aria-live="polite">
        <div class="mission-banner-tag">MAÇ GÜNÜ BAŞARISI</div>
        <div class="mission-banner-title">GÖREV TAMAM • MAÇA YETİŞTİN! +100 PUAN</div>
        <div class="mission-banner-sub" data-role="mission-banner-sub">Tribündeki yerini santra öncesi aldın!</div>
      </div>

      <canvas class="mission-confetti-canvas" data-role="confetti-canvas"></canvas>
    `;

    this.overlayEl.appendChild(this.rootEl);

    this.timerPillEl = this.rootEl.querySelector('[data-role="mission-timer-pill"]');
    this.timerValEl = this.rootEl.querySelector('[data-role="mission-timer-val"]');
    this.miniTimerEl = this.rootEl.querySelector('[data-role="mission-mini-timer"]');
    this.panelEl = this.rootEl.querySelector('[data-role="mission-panel"]');
    this.restoreBtnEl = this.rootEl.querySelector('[data-role="mission-restore-btn"]');
    this.expiredBarEl = this.rootEl.querySelector('[data-role="mission-expired-bar"]');
    this.bannerEl = this.rootEl.querySelector('[data-role="mission-complete-banner"]');
    this.bannerSubEl = this.rootEl.querySelector('[data-role="mission-banner-sub"]');
    this.gateDescEl = this.rootEl.querySelector('[data-role="mission-gate-desc"]');
    this.seatDescEl = this.rootEl.querySelector('[data-role="mission-seat-desc"]');
    this.confettiCanvas = this.rootEl.querySelector('[data-role="confetti-canvas"]');
    this.confettiCtx = this.confettiCanvas.getContext('2d');

    this._onClick = (e) => {
      const btn = e.target.closest('[data-mission-action]');
      if (!btn) return;
      const act = btn.getAttribute('data-mission-action');
      if (act === 'toggle-collapse') {
        this.collapsed = !this.collapsed;
        this._renderState();
      } else if (act === 'skip-prep') {
        this.completePrep(true);
      } else if (act === 'restart') {
        this.restart();
      }
    };
    this.rootEl.addEventListener('click', this._onClick);
  }

  _formatTime(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const mm = String(Math.floor(s / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${mm}:${ss}`;
  }

  _renderState() {
    if (this.disposed) return;
    this.rootEl.classList.toggle('is-hidden', this.hiddenByMode);
    this.panelEl.classList.toggle('is-collapsed', this.collapsed);
    this.timerPillEl.classList.toggle('is-collapsed', this.collapsed);
    this.restoreBtnEl.classList.toggle('visible', this.collapsed && !this.hiddenByMode);

    const formatted = this._formatTime(this.timeLeft);
    this.timerValEl.textContent = formatted;
    if (this.miniTimerEl) this.miniTimerEl.textContent = formatted;

    this.timerPillEl.classList.toggle('warn', this.timeLeft <= 30 && this.timeLeft > 15 && !this.completed);
    this.timerPillEl.classList.toggle('urgent', this.timeLeft <= 15 && !this.completed);
    this.timerPillEl.classList.toggle('done', this.completed);

    const activeStep = !this.steps.prep ? 'prep' : !this.steps.gate ? 'gate' : !this.steps.seat ? 'seat' : null;
    this.rootEl.querySelectorAll('.mission-item').forEach((li) => {
      const key = li.getAttribute('data-step');
      const done = Boolean(this.steps[key]);
      li.classList.toggle('done', done);
      li.classList.toggle('active', !done && key === activeStep);
      const checkEl = li.querySelector('.mission-check');
      if (checkEl) {
        checkEl.textContent = done ? '✓' : key === 'prep' ? '1' : key === 'gate' ? '2' : '3';
      }
    });

    this.expiredBarEl.classList.toggle('visible', this.expired && !this.completed);
  }

  updateTargetBlock(block) {
    this.targetBlock = block;
    if (this.gateDescEl) {
      this.gateDescEl.innerHTML = `${escapeHtml(block.gate_name)} sarı ışık huzmesinde <kbd>E</kbd> ile Passolig okut`;
    }
    if (this.seatDescEl) {
      this.seatDescEl.innerHTML = `Blok ${escapeHtml(block.code)} noktasına ulaşıp <kbd>F</kbd> ile koltuğa otur`;
    }
  }

  setPaused(flag) {
    this.paused = Boolean(flag);
  }

  setVisible(visible) {
    this.hiddenByMode = !visible;
    this._renderState();
  }

  completePrep() {
    if (this.steps.prep) return;
    this.steps.prep = true;
    this._renderState();
  }

  completeGate() {
    if (!this.steps.prep) {
      this.steps.prep = true;
    }
    if (this.steps.gate) return;
    this.steps.gate = true;
    this._renderState();
  }

  completeSeat() {
    if (this.completed) return;
    this.steps.prep = true;
    this.steps.gate = true;
    this.steps.seat = true;
    this.completed = true;
    this._renderState();
    this._triggerVictoryCelebration();
  }

  restart() {
    this.timeLeft = INITIAL_DURATION_SEC;
    this.expired = false;
    this.completed = false;
    this.steps = { prep: false, gate: false, seat: false };
    this.bannerEl.classList.remove('visible');
    this._renderState();
  }

  _triggerVictoryCelebration() {
    const remainingSec = Math.max(0, Math.ceil(this.timeLeft));
    if (this.bannerSubEl) {
      this.bannerSubEl.textContent =
        remainingSec > 0
          ? `Santraya ${remainingSec} saniye kala koltuğuna yerleştin • ${this.stadium.name}`
          : `Tribündeki yerini aldın • ${this.stadium.name}`;
    }

    this.bannerEl.classList.add('visible');
    soundEngine.playMissionComplete();
    this._launchConfetti();

    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      if (!this.disposed) {
        this.bannerEl.classList.remove('visible');
      }
    }, 5600);
  }

  _launchConfetti() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.confettiCanvas.width = w;
    this.confettiCanvas.height = h;
    this.confettiCanvas.classList.add('active');

    const colors = [
      this.stadium.primary_color || '#a90432',
      this.stadium.secondary_color || '#eab308',
      '#facc15',
      '#ffffff',
    ];

    this.confettiParticles = [];
    for (let i = 0; i < 130; i += 1) {
      const fromLeft = i % 2 === 0;
      this.confettiParticles.push({
        x: fromLeft ? w * (0.15 + Math.random() * 0.25) : w * (0.6 + Math.random() * 0.25),
        y: h * (0.28 + Math.random() * 0.14),
        vx: (Math.random() - 0.5) * 420,
        vy: -240 - Math.random() * 340,
        size: 6 + Math.random() * 7,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 11,
        color: colors[i % colors.length],
        life: 3.4 + Math.random() * 1.6,
        maxLife: 4.5,
      });
    }
    this.confettiActive = true;
  }

  update(dt) {
    if (this.disposed) return;

    // Geri sayım sayacı
    if (!this.paused && !this.hiddenByMode && !this.collapsed && !this.completed && !this.expired) {
      const prevSec = Math.ceil(this.timeLeft);
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      const nextSec = Math.ceil(this.timeLeft);
      if (nextSec !== prevSec) {
        if (this.timeLeft <= 0) {
          this.expired = true;
        }
        this._renderState();
      }
    }

    // 2D Canvas konfeti animasyonu (60 FPS hafif döngü)
    if (this.confettiActive && this.confettiCtx) {
      const ctx = this.confettiCtx;
      const w = this.confettiCanvas.width;
      const h = this.confettiCanvas.height;
      ctx.clearRect(0, 0, w, h);

      let aliveCount = 0;
      for (const p of this.confettiParticles) {
        p.life -= dt;
        if (p.life <= 0) continue;
        aliveCount += 1;

        p.vy += 640 * dt;
        p.vx *= 0.992;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;

        ctx.save();
        ctx.globalAlpha = Math.min(1, p.life / 0.85);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
        ctx.restore();
      }

      if (aliveCount === 0) {
        this.confettiActive = false;
        this.confettiCanvas.classList.remove('active');
        ctx.clearRect(0, 0, w, h);
      }
    }
  }

  dispose() {
    this.disposed = true;
    if (this.bannerTimer) {
      clearTimeout(this.bannerTimer);
      this.bannerTimer = null;
    }
    this.confettiActive = false;
    if (this.rootEl) {
      this.rootEl.removeEventListener('click', this._onClick);
      this.rootEl.remove();
    }
  }
}
