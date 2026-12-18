import * as THREE from 'three';
import gsap from 'gsap';

export const CAMERA_MODES = [
  {
    id: 'tps',
    key: '1',
    short: 'TPS',
    label: '1 • GTA Klasik (TPS)',
    distance: 8.4,
    pitch: 0.28,
    height: 1.75,
    shoulderX: 0,
    fov: 60,
    isFps: false,
  },
  {
    id: 'fps',
    key: '2',
    short: 'FPS',
    label: '2 • İnsan Gözü (FPS)',
    distance: 0.01,
    pitch: 0.0,
    height: 1.72,
    shoulderX: 0,
    fov: 68,
    isFps: true,
  },
  {
    id: 'shoulder',
    key: '3',
    short: 'Omuz',
    label: '3 • Sinematik Omuz',
    distance: 3.4,
    pitch: 0.14,
    height: 1.66,
    shoulderX: 0.82,
    fov: 54,
    isFps: false,
  },
  {
    id: 'topdown',
    key: '4',
    short: 'Kuş Bakışı',
    label: '4 • Kuş Bakışı Takip',
    distance: 32.0,
    pitch: 0.98,
    height: 1.5,
    shoulderX: 0,
    fov: 56,
    isFps: false,
  },
  {
    id: 'panorama',
    key: '5',
    short: 'Panorama',
    label: '5 • Geniş Panorama',
    distance: 24.5,
    pitch: 0.42,
    height: 3.6,
    shoulderX: 0,
    fov: 68,
    isFps: false,
  },
];

export class CameraModes {
  constructor({ overlayEl, camera, controls, onModeChange = () => {} }) {
    this.overlayEl = overlayEl;
    this.camera = camera;
    this.controls = controls;
    this.onModeChange = onModeChange;

    this.disposed = false;
    this.activeIndex = 0;
    this.tween = null;

    // GSAP ile yumuşak geçiş yapan canlı kamera parametreleri
    const init = CAMERA_MODES[0];
    this.rig = {
      distance: init.distance,
      pitch: init.pitch,
      height: init.height,
      shoulderX: init.shoulderX,
      fov: init.fov,
    };

    this._createDOM();
    this._applyToControls(false);
  }

  _createDOM() {
    this.panelEl = document.createElement('div');
    this.panelEl.className = 'cam-modes-dock';
    this.panelEl.setAttribute('aria-label', 'Kamera Açısı Seçici');

    const pillsHtml = CAMERA_MODES.map(
      (m, idx) => `
        <button
          type="button"
          class="cam-mode-chip ${idx === 0 ? 'active' : ''}"
          data-cam-index="${idx}"
          title="${m.label} (Tuş: ${m.key})"
        >
          <span class="cam-chip-num">${m.key}</span>
          <span>${m.short}</span>
        </button>
      `
    ).join('');

    this.panelEl.innerHTML = `
      <div class="cam-modes-head">
        <span class="cam-modes-title" data-role="cam-active-label">1 • GTA Klasik (TPS)</span>
        <span class="cam-modes-hint"><kbd>C</kbd> / <kbd>1-5</kbd></span>
      </div>
      <div class="cam-modes-row">${pillsHtml}</div>
    `;

    this.overlayEl.appendChild(this.panelEl);
    this.activeLabelEl = this.panelEl.querySelector('[data-role="cam-active-label"]');

    this._onClick = (e) => {
      const btn = e.target.closest('[data-cam-index]');
      if (!btn) return;
      const idx = Number(btn.getAttribute('data-cam-index'));
      this.setModeByIndex(idx);
    };
    this.panelEl.addEventListener('click', this._onClick);
  }

  getActiveMode() {
    return CAMERA_MODES[this.activeIndex];
  }

  setVisible(visible) {
    if (this.panelEl) {
      this.panelEl.classList.toggle('is-hidden', !visible);
    }
  }

  cycleMode() {
    this.setModeByIndex((this.activeIndex + 1) % CAMERA_MODES.length);
  }

  setModeByIndex(index, { animate = true } = {}) {
    if (this.disposed) return;
    const clamped = ((index % CAMERA_MODES.length) + CAMERA_MODES.length) % CAMERA_MODES.length;
    this.activeIndex = clamped;
    const target = CAMERA_MODES[clamped];

    this._syncUI();
    this._applyToControls(animate);
    this.onModeChange(target);
  }

  _syncUI() {
    const cur = CAMERA_MODES[this.activeIndex];
    if (this.activeLabelEl) {
      this.activeLabelEl.textContent = cur.label;
    }
    this.panelEl.querySelectorAll('[data-cam-index]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.getAttribute('data-cam-index')) === this.activeIndex);
    });
  }

  _applyToControls(animate = true) {
    const target = CAMERA_MODES[this.activeIndex];

    if (this.tween) {
      this.tween.kill();
      this.tween = null;
    }

    if (this.controls) {
      this.controls.setCameraProfile(target);
    }

    if (!animate) {
      this.rig.distance = target.distance;
      this.rig.pitch = target.pitch;
      this.rig.height = target.height;
      this.rig.shoulderX = target.shoulderX;
      this.rig.fov = target.fov;
      this.camera.fov = target.fov;
      this.camera.updateProjectionMatrix();
      if (this.controls) this.controls.syncRigParams(this.rig, target.isFps);
      return;
    }

    // GSAP ile sarsıntısız yumuşak kamera geçişi
    this.tween = gsap.to(this.rig, {
      distance: target.distance,
      pitch: target.pitch,
      height: target.height,
      shoulderX: target.shoulderX,
      fov: target.fov,
      duration: 0.62,
      ease: 'power2.out',
      onUpdate: () => {
        this.camera.fov = this.rig.fov;
        this.camera.updateProjectionMatrix();
        if (this.controls) {
          this.controls.syncRigParams(this.rig, target.isFps);
        }
      },
      onComplete: () => {
        this.tween = null;
      },
    });
  }

  dispose() {
    this.disposed = true;
    if (this.tween) {
      this.tween.kill();
      this.tween = null;
    }
    if (this.panelEl) {
      this.panelEl.removeEventListener('click', this._onClick);
      this.panelEl.remove();
    }
  }
}
