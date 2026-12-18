import * as THREE from 'three';
import gsap from 'gsap';
import { escapeHtml } from '../state/store.js';
import { soundEngine } from '../utils/soundEngine.js';

const TURBO_DURATION_SEC = 30;
const TURBO_SPEED_MULTIPLIER = 1.45; // +%45 hız

export class InteractiveBooths {
  constructor({
    scene,
    overlayEl,
    camera,
    character,
    controls,
    stadium,
    spots = [],
    onPrepComplete = () => {},
    onStoreStateChange = () => {},
  }) {
    this.scene = scene;
    this.overlayEl = overlayEl;
    this.camera = camera;
    this.character = character;
    this.controls = controls;
    this.stadium = stadium;
    this.spots = spots;
    this.onPrepComplete = onPrepComplete;
    this.onStoreStateChange = onStoreStateChange;

    this.disposed = false;
    this.storeOpen = false;
    this.cameraTween = null;
    this.savedCamera = null;

    this.turboTimeLeft = 0;
    this.toastTimer = null;

    this.group = new THREE.Group();
    this.group.name = 'InteractiveBoothMarkers';
    this.markers = [];

    this._build3DMarkers();
    this._createDOM();
  }

  _build3DMarkers() {
    for (const spot of this.spots) {
      const color = spot.type === 'store' ? 0x38bdf8 : 0xf97316;
      const ringGroup = new THREE.Group();
      ringGroup.position.set(spot.pos.x, 0.12, spot.pos.z);

      const outerRing = new THREE.Mesh(
        new THREE.RingGeometry(1.5, 2.05, 32),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.72,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      outerRing.rotation.x = -Math.PI / 2;
      ringGroup.add(outerRing);

      const innerDisc = new THREE.Mesh(
        new THREE.CircleGeometry(1.42, 28),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      innerDisc.rotation.x = -Math.PI / 2;
      ringGroup.add(innerDisc);

      // Hafif dikey ışık kolonu
      const aura = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 1.35, 3.6, 18, 1, true),
        new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      aura.position.y = 1.8;
      ringGroup.add(aura);

      this.group.add(ringGroup);
      this.markers.push({ spot, group: ringGroup, outerRing, aura });
    }

    this.scene.add(this.group);
  }

  _createDOM() {
    const storeSpot = this.spots.find((s) => s.type === 'store');
    const storeTitle = storeSpot?.title || `${this.stadium.club_name} Store`;
    const storeSub = storeSpot?.subtitle || 'Resmi Taraftar Giyim Vitrini';

    this.rootEl = document.createElement('div');
    this.rootEl.className = 'booths-hud-root';
    this.rootEl.innerHTML = `
      <!-- Sağda Açılan Taraftar Giyim Vitrini -->
      <aside class="store-showcase-panel" data-role="store-panel" aria-label="Taraftar Giyim Vitrini">
        <div class="store-panel-head">
          <div>
            <div class="store-panel-eyebrow">CANLI 3D GİYİM VİTRİNİ</div>
            <h3 class="store-panel-title">${escapeHtml(storeTitle)}</h3>
            <p class="store-panel-sub">${escapeHtml(storeSub)}</p>
          </div>
          <button type="button" class="store-close-btn" data-store-action="close" title="Kapat (ESC)">✕</button>
        </div>

        <div class="store-section">
          <div class="store-section-label">Forma Seçimi</div>
          <div class="store-option-grid cols-3">
            <button type="button" class="store-opt-btn active" data-outfit-key="kit" data-outfit-val="home">
              <span class="store-opt-icon">👕</span>
              <span>İç Saha</span>
            </button>
            <button type="button" class="store-opt-btn" data-outfit-key="kit" data-outfit-val="away">
              <span class="store-opt-icon">🤍</span>
              <span>Deplasman</span>
            </button>
            <button type="button" class="store-opt-btn" data-outfit-key="kit" data-outfit-val="third">
              <span class="store-opt-icon">🖤</span>
              <span>3. Alternatif</span>
            </button>
          </div>
        </div>

        <div class="store-section">
          <div class="store-section-label">Atkı Stili</div>
          <div class="store-option-grid cols-3">
            <button type="button" class="store-opt-btn active" data-outfit-key="scarfStyle" data-outfit-val="classic">
              <span class="store-opt-icon">🧣</span>
              <span>Klasik</span>
            </button>
            <button type="button" class="store-opt-btn" data-outfit-key="scarfStyle" data-outfit-val="champion">
              <span class="store-opt-icon">⭐</span>
              <span>Şampiyonluk</span>
            </button>
            <button type="button" class="store-opt-btn" data-outfit-key="scarfStyle" data-outfit-val="none">
              <span class="store-opt-icon">✕</span>
              <span>Atkısız</span>
            </button>
          </div>
        </div>

        <div class="store-section">
          <div class="store-section-label">Taraftar Şapkası</div>
          <div class="store-option-grid cols-3">
            <button type="button" class="store-opt-btn active" data-outfit-key="hatStyle" data-outfit-val="none">
              <span class="store-opt-icon">🧑</span>
              <span>Şapkasız</span>
            </button>
            <button type="button" class="store-opt-btn" data-outfit-key="hatStyle" data-outfit-val="cap">
              <span class="store-opt-icon">🧢</span>
              <span>Kep Şapka</span>
            </button>
            <button type="button" class="store-opt-btn" data-outfit-key="hatStyle" data-outfit-val="beanie">
              <span class="store-opt-icon">🧶</span>
              <span>Taraftar Beresi</span>
            </button>
          </div>
        </div>

        <div class="store-section">
          <div class="store-section-label">El Bayrağı</div>
          <div class="store-option-grid cols-2">
            <button type="button" class="store-opt-btn active" data-outfit-key="hasFlag" data-outfit-val="false">
              <span class="store-opt-icon">✋</span>
              <span>Bayraksız</span>
            </button>
            <button type="button" class="store-opt-btn" data-outfit-key="hasFlag" data-outfit-val="true">
              <span class="store-opt-icon">🚩</span>
              <span>Kulüp Bayrağı</span>
            </button>
          </div>
        </div>

        <div class="store-panel-footer">
          <span class="store-live-note">Değişiklikler soldaki 3D karakterine anında yansır.</span>
          <button type="button" class="store-done-btn" data-store-action="close">
            ✓ Kombini Onayla &amp; Devam Et
          </button>
        </div>
      </aside>

      <!-- Sol Kenar Turbo Koşu Enerji Sayacı -->
      <div class="turbo-buff-badge" data-role="turbo-badge" aria-live="polite">
        <div class="turbo-buff-top">
          <span class="turbo-buff-title">⚡ TURBO KOŞU (+%45)</span>
          <strong class="turbo-buff-sec" data-role="turbo-sec">30s</strong>
        </div>
        <div class="turbo-buff-track">
          <div class="turbo-buff-fill" data-role="turbo-fill"></div>
        </div>
      </div>

      <!-- Enerji / Store Bildirim Bandı -->
      <div class="booth-toast" data-role="booth-toast"></div>
    `;

    this.overlayEl.appendChild(this.rootEl);

    this.storePanelEl = this.rootEl.querySelector('[data-role="store-panel"]');
    this.turboBadgeEl = this.rootEl.querySelector('[data-role="turbo-badge"]');
    this.turboSecEl = this.rootEl.querySelector('[data-role="turbo-sec"]');
    this.turboFillEl = this.rootEl.querySelector('[data-role="turbo-fill"]');
    this.toastEl = this.rootEl.querySelector('[data-role="booth-toast"]');

    this._onClick = (e) => {
      const closeBtn = e.target.closest('[data-store-action="close"]');
      if (closeBtn) {
        this.closeStore();
        return;
      }

      const optBtn = e.target.closest('[data-outfit-key]');
      if (optBtn) {
        const key = optBtn.getAttribute('data-outfit-key');
        const rawVal = optBtn.getAttribute('data-outfit-val');
        const val = key === 'hasFlag' ? rawVal === 'true' : rawVal;
        this.character.setOutfit({ [key]: val });
        this._syncOutfitButtons();
        soundEngine.playTurnstileSuccess();
        this.onPrepComplete('store');
      }
    };
    this.rootEl.addEventListener('click', this._onClick);
    this._syncOutfitButtons();
  }

  _syncOutfitButtons() {
    const outfit = this.character.getOutfit();
    this.storePanelEl.querySelectorAll('[data-outfit-key]').forEach((btn) => {
      const k = btn.getAttribute('data-outfit-key');
      const v = btn.getAttribute('data-outfit-val');
      const cur = String(outfit[k]);
      btn.classList.toggle('active', cur === v);
    });
  }

  _showToast(message) {
    if (!this.toastEl) return;
    this.toastEl.textContent = message;
    this.toastEl.classList.add('visible');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      if (!this.disposed) this.toastEl.classList.remove('visible');
    }, 3600);
  }

  getNearestSpot(pos) {
    let best = null;
    let bestDist = Infinity;
    for (const spot of this.spots) {
      const d = Math.hypot(pos.x - spot.pos.x, pos.z - spot.pos.z);
      if (d <= spot.radius && d < bestDist) {
        best = spot;
        bestDist = d;
      }
    }
    return best ? { spot: best, dist: bestDist } : null;
  }

  isStoreOpen() {
    return this.storeOpen;
  }

  getSpeedMultiplier() {
    return this.turboTimeLeft > 0 ? TURBO_SPEED_MULTIPLIER : 1.0;
  }

  interact(spot) {
    if (!spot) return;
    if (spot.type === 'store') {
      if (this.storeOpen) {
        this.closeStore();
      } else {
        this.openStore();
      }
    } else if (spot.type === 'food') {
      this.activateFoodBuff(spot);
    }
  }

  openStore() {
    if (this.storeOpen) return;
    this.storeOpen = true;
    this._syncOutfitButtons();
    this.storePanelEl.classList.add('visible');
    this.controls.setSuspended(true);
    this.onStoreStateChange(true);
    this.onPrepComplete('store');

    // Karakteri güzel bir 3/4 ön vitrin açısından izlet (solda karakter net görünsün)
    const p = this.controls.position;
    const h = this.controls.heading;
    const forwardX = Math.sin(h);
    const forwardZ = Math.cos(h);
    const rightX = Math.cos(h);
    const rightZ = -Math.sin(h);

    this.savedCamera = {
      pos: this.camera.position.clone(),
      look: this.controls.currentLookAt.clone(),
    };

    const camGoal = new THREE.Vector3(
      p.x + forwardX * 3.4 + rightX * 0.9,
      p.y + 1.55,
      p.z + forwardZ * 3.4 + rightZ * 0.9
    );
    const lookGoal = new THREE.Vector3(
      p.x - rightX * 0.65,
      p.y + 1.25,
      p.z - rightZ * 0.65
    );

    if (this.cameraTween) this.cameraTween.kill();
    const rig = {
      cx: this.camera.position.x,
      cy: this.camera.position.y,
      cz: this.camera.position.z,
      lx: this.controls.currentLookAt.x,
      ly: this.controls.currentLookAt.y,
      lz: this.controls.currentLookAt.z,
    };

    this.cameraTween = gsap.to(rig, {
      cx: camGoal.x,
      cy: camGoal.y,
      cz: camGoal.z,
      lx: lookGoal.x,
      ly: lookGoal.y,
      lz: lookGoal.z,
      duration: 0.65,
      ease: 'power2.out',
      onUpdate: () => {
        this.camera.position.set(rig.cx, rig.cy, rig.cz);
        this.camera.lookAt(rig.lx, rig.ly, rig.lz);
      },
      onComplete: () => {
        this.cameraTween = null;
      },
    });
  }

  closeStore() {
    if (!this.storeOpen) return;
    this.storeOpen = false;
    this.storePanelEl.classList.remove('visible');
    if (this.cameraTween) {
      this.cameraTween.kill();
      this.cameraTween = null;
    }
    this.controls.setSuspended(false);
    this.onStoreStateChange(false);
  }

  activateFoodBuff(spot) {
    this.turboTimeLeft = TURBO_DURATION_SEC;
    this.turboBadgeEl.classList.add('visible');
    soundEngine.playEnergyBoost();
    const label = spot?.id === 'coffee' ? '☕ Kahve' : '🥪 Köfte-Ekmek';
    this._showToast(`${label} • Maç Günü Enerjisi! 30 saniye Turbo Koşu aktif (+%45 Hız)`);
    this.onPrepComplete('food');
  }

  update(dt, elapsed) {
    if (this.disposed) return;

    // 3D etkileşim halkaları animasyonu
    const pulse = 1 + Math.sin(elapsed * 3.4) * 0.1;
    for (const m of this.markers) {
      m.outerRing.scale.set(pulse, pulse, 1);
      m.aura.rotation.y += dt * 0.7;
    }

    // Store açıkken karakterin bayrağı / hafif nefes animasyonu canlı kalsın
    if (this.storeOpen) {
      this.character.update(dt, 0, false);
    }

    // Turbo Koşu sayacı
    if (this.turboTimeLeft > 0) {
      this.turboTimeLeft = Math.max(0, this.turboTimeLeft - dt);
      const ratio = this.turboTimeLeft / TURBO_DURATION_SEC;
      if (this.turboSecEl) this.turboSecEl.textContent = `${Math.ceil(this.turboTimeLeft)}s`;
      if (this.turboFillEl) this.turboFillEl.style.width = `${(ratio * 100).toFixed(1)}%`;

      if (this.turboTimeLeft <= 0) {
        this.turboBadgeEl.classList.remove('visible');
      }
    }
  }

  dispose() {
    this.disposed = true;
    if (this.cameraTween) {
      this.cameraTween.kill();
      this.cameraTween = null;
    }
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    if (this.group && this.group.parent) {
      this.group.parent.remove(this.group);
    }
    if (this.rootEl) {
      this.rootEl.removeEventListener('click', this._onClick);
      this.rootEl.remove();
    }
  }
}
