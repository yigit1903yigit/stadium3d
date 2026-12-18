import * as THREE from 'three';
import { soundEngine } from '../utils/soundEngine.js';

function getTrophyCoordinates(clubCode) {
  const code = String(clubCode || 'gs').toLowerCase();
  if (code === 'gs') {
    return [
      { x: 56, z: 80, label: 'GS Store Meydanı' },
      { x: -85, z: 48, label: 'TEM Otoyolu Seyir Kenarı' },
      { x: -58, z: 72, label: 'Seyrantepe Metro Meydanı' },
      { x: 84, z: -26, label: 'Doğu Yürüyüş Bulvarı' },
      { x: 0, z: -96, label: 'Kuzey Tribün Meydanı' },
    ];
  }
  if (code === 'fb') {
    return [
      { x: 56, z: 78, label: 'Fenerium Önü' },
      { x: 80, z: 54, label: 'Yoğurtçu Parkı Kenarı' },
      { x: -56, z: 78, label: 'Kadıköy Meydan Köşesi' },
      { x: 84, z: -24, label: 'Doğu Bulvarı' },
      { x: 0, z: -96, label: 'Kuzey Tribün Meydanı' },
    ];
  }
  if (code === 'bjk') {
    return [
      { x: 56, z: 78, label: 'Kartal Yuvası Önü' },
      { x: 38, z: 124, label: 'Dolmabahçe Boğaz Sahili' },
      { x: -46, z: 124, label: 'Kabataş Sahil Yolu' },
      { x: 84, z: -20, label: 'Doğu Yürüyüş Yolu' },
      { x: 0, z: -96, label: 'Kuzey Tribün Meydanı' },
    ];
  }
  // ts
  return [
    { x: -56, z: 78, label: 'TS Club Önü' },
    { x: 0, z: -116, label: 'Karadeniz Sahil Dolgu Yolu' },
    { x: 60, z: 76, label: 'Akyazı Meydan Köşesi' },
    { x: 84, z: -20, label: 'Doğu Sahil Bulvarı' },
    { x: -84, z: -24, label: 'Batı Sahil Bulvarı' },
  ];
}

function createTrophyMesh() {
  const group = new THREE.Group();

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xfacc15,
    emissive: 0xd97706,
    emissiveIntensity: 0.42,
    metalness: 0.85,
    roughness: 0.18,
  });
  const baseMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.4,
    roughness: 0.45,
  });

  // Siyah mermer kaide
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.28, 14), baseMat);
  pedestal.position.y = 0.14;
  group.add(pedestal);

  // Kupa ayağı & sapı
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 0.56, 12), goldMat);
  stem.position.y = 0.56;
  group.add(stem);

  // Kupa gövdesi (parlak çanak)
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.26, 0.82, 16), goldMat);
  cup.position.y = 1.18;
  group.add(cup);

  // Üst taç halkası
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 8, 22), goldMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.58;
  group.add(rim);

  // İki yan kulp
  for (const side of [-1, 1]) {
    const handle = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.055, 8, 16, Math.PI),
      goldMat
    );
    handle.position.set(side * 0.48, 1.24, 0);
    handle.rotation.z = side > 0 ? -Math.PI / 2 : Math.PI / 2;
    group.add(handle);
  }

  // Tepedeki parlayan yıldız küresi
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), goldMat);
  star.position.y = 1.92;
  group.add(star);

  return { group, star };
}

export class Collectibles {
  constructor({ scene, overlayEl, stadium, onEnterVipLoca = () => {} }) {
    this.scene = scene;
    this.overlayEl = overlayEl;
    this.stadium = stadium;
    this.onEnterVipLoca = onEnterVipLoca;

    this.disposed = false;
    this.total = 5;
    this.collectedCount = 0;
    this.vipUnlocked = false;
    this.toastTimer = null;

    this.group = new THREE.Group();
    this.group.name = 'GoldenTrophies';
    this.trophies = [];
    this.bursts = [];

    this._buildTrophies();
    this._createDOM();
  }

  _buildTrophies() {
    const coords = getTrophyCoordinates(this.stadium.code);

    const auraMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.58,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.16,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    coords.forEach((pt, idx) => {
      const holder = new THREE.Group();
      holder.position.set(pt.x, 0, pt.z);

      const { group: trophyMesh, star } = createTrophyMesh();
      trophyMesh.position.y = 1.15;
      holder.add(trophyMesh);

      const groundRing = new THREE.Mesh(new THREE.RingGeometry(1.0, 1.45, 28), auraMat.clone());
      groundRing.rotation.x = -Math.PI / 2;
      groundRing.position.y = 0.1;
      holder.add(groundRing);

      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.1, 6.5, 14, 1, true), beamMat.clone());
      beam.position.y = 3.25;
      holder.add(beam);

      this.group.add(holder);
      this.trophies.push({
        id: idx,
        x: pt.x,
        z: pt.z,
        label: pt.label,
        collected: false,
        holder,
        trophyMesh,
        star,
        groundRing,
      });
    });

    this.scene.add(this.group);
  }

  _createDOM() {
    this.hudEl = document.createElement('div');
    this.hudEl.className = 'collectibles-hud';
    this.hudEl.innerHTML = `
      <div class="trophy-counter-pill" data-role="trophy-pill" title="Stadyum çevresindeki 5 altın kupayı topla ve VIP Loca'yı aç!">
        <span class="trophy-icon">🏆</span>
        <span class="trophy-label">KUPA:</span>
        <strong class="trophy-count" data-role="trophy-count">0 / 5</strong>
      </div>

      <button type="button" class="vip-loca-unlock-btn" data-col-action="enter-vip" data-role="vip-btn">
        ★ VIP Locadan İzle
      </button>

      <div class="collectible-toast" data-role="collectible-toast"></div>

      <div class="vip-reward-banner" data-role="vip-reward-banner" aria-live="polite">
        <div class="vip-reward-eyebrow">5 / 5 KUPA TAMAMLANDI</div>
        <div class="vip-reward-title">TEBRİKLER! VIP LOCA ERİŞİMİ AÇILDI</div>
        <p class="vip-reward-sub">Stadyumun en özel yüksek orta VIP locasından sahayı panoramik izle.</p>
        <div class="vip-reward-actions">
          <button type="button" class="vip-reward-cta" data-col-action="enter-vip">
            ★ VIP Locadan İzle
          </button>
          <button type="button" class="vip-reward-close" data-col-action="dismiss-banner">
            Daha Sonra
          </button>
        </div>
      </div>
    `;

    this.overlayEl.appendChild(this.hudEl);

    this.pillEl = this.hudEl.querySelector('[data-role="trophy-pill"]');
    this.countEl = this.hudEl.querySelector('[data-role="trophy-count"]');
    this.vipBtnEl = this.hudEl.querySelector('[data-role="vip-btn"]');
    this.toastEl = this.hudEl.querySelector('[data-role="collectible-toast"]');
    this.rewardBannerEl = this.hudEl.querySelector('[data-role="vip-reward-banner"]');

    this._onClick = (e) => {
      const btn = e.target.closest('[data-col-action]');
      if (!btn) return;
      const act = btn.getAttribute('data-col-action');
      if (act === 'enter-vip') {
        this.rewardBannerEl.classList.remove('visible');
        this.onEnterVipLoca();
      } else if (act === 'dismiss-banner') {
        this.rewardBannerEl.classList.remove('visible');
      }
    };
    this.hudEl.addEventListener('click', this._onClick);
  }

  _spawnCollectBurst(x, z) {
    const burstGroup = new THREE.Group();
    burstGroup.position.set(x, 1.8, z);

    const mat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 1,
    });
    const geo = new THREE.OctahedronGeometry(0.18, 0);
    const particles = [];

    for (let i = 0; i < 16; i += 1) {
      const m = new THREE.Mesh(geo, mat);
      const ang = (i / 16) * Math.PI * 2;
      const speed = 4.5 + Math.random() * 3.5;
      particles.push({
        mesh: m,
        vx: Math.cos(ang) * speed,
        vy: 3.5 + Math.random() * 4.5,
        vz: Math.sin(ang) * speed,
      });
      burstGroup.add(m);
    }

    this.scene.add(burstGroup);
    this.bursts.push({ group: burstGroup, mat, particles, age: 0, maxAge: 0.9 });
  }

  _showMiniToast(msg) {
    if (!this.toastEl) return;
    this.toastEl.textContent = msg;
    this.toastEl.classList.add('visible');
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      if (!this.disposed) this.toastEl.classList.remove('visible');
    }, 2800);
  }

  getUncollectedPositions() {
    return this.trophies.filter((t) => !t.collected).map((t) => ({ x: t.x, z: t.z }));
  }

  setVisible(visible) {
    this.hudEl.classList.toggle('is-hidden', !visible);
  }

  update(dt, elapsed, playerPos, isExterior) {
    if (this.disposed) return;

    // Kupa dönüşü, süzülme ve toplama kontrolü
    for (const t of this.trophies) {
      if (t.collected) continue;

      t.trophyMesh.rotation.y += dt * 1.9;
      t.trophyMesh.position.y = 1.15 + Math.sin(elapsed * 3.1 + t.id * 1.2) * 0.28;
      t.star.rotation.y -= dt * 3.2;
      const s = 1 + Math.sin(elapsed * 4.0 + t.id) * 0.14;
      t.groundRing.scale.set(s, s, 1);

      if (isExterior && playerPos) {
        const dist = Math.hypot(playerPos.x - t.x, playerPos.z - t.z);
        if (dist < 4.6) {
          this._collectTrophy(t);
        }
      }
    }

    // Parıltı patlamalarını güncelle
    for (let i = this.bursts.length - 1; i >= 0; i -= 1) {
      const b = this.bursts[i];
      b.age += dt;
      if (b.age >= b.maxAge) {
        this.scene.remove(b.group);
        b.mat.dispose();
        this.bursts.splice(i, 1);
        continue;
      }
      const ratio = 1 - b.age / b.maxAge;
      b.mat.opacity = ratio;
      for (const p of b.particles) {
        p.vy -= 11 * dt;
        p.mesh.position.x += p.vx * dt;
        p.mesh.position.y += p.vy * dt;
        p.mesh.position.z += p.vz * dt;
        p.mesh.rotation.x += dt * 6;
        p.mesh.scale.setScalar(Math.max(0.05, ratio));
      }
    }
  }

  _collectTrophy(trophy) {
    trophy.collected = true;
    trophy.holder.visible = false;
    this.collectedCount += 1;

    this._spawnCollectBurst(trophy.x, trophy.z);
    soundEngine.playTrophyCollect(this.collectedCount);

    if (this.countEl) {
      this.countEl.textContent = `${this.collectedCount} / ${this.total}`;
    }
    this.pillEl.classList.remove('pop');
    void this.pillEl.offsetWidth;
    this.pillEl.classList.add('pop');

    if (this.collectedCount >= this.total) {
      this.vipUnlocked = true;
      this.pillEl.classList.add('completed');
      this.vipBtnEl.classList.add('visible');
      this.rewardBannerEl.classList.add('visible');
    } else {
      this._showMiniToast(`🏆 Kupa Bulundu (${this.collectedCount}/${this.total}) • ${trophy.label}`);
    }
  }

  dispose() {
    this.disposed = true;
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    for (const b of this.bursts) {
      this.scene.remove(b.group);
      b.mat.dispose();
    }
    this.bursts = [];
    if (this.group && this.group.parent) {
      this.group.parent.remove(this.group);
    }
    if (this.hudEl) {
      this.hudEl.removeEventListener('click', this._onClick);
      this.hudEl.remove();
    }
  }
}
