import * as THREE from 'three';
import { soundEngine } from '../utils/soundEngine.js';
import { animateRealisticHumanWalk, createRealisticHuman } from './RealisticHumanBuilder.js';

function createSmallSignTex(title, sub, bg = '#111111', accent = '#FFE600') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 512, 12);
  ctx.fillRect(0, 118, 512, 10);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 34px "Space Grotesk", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, 54, 470);
  ctx.fillStyle = accent;
  ctx.font = '700 20px Inter, sans-serif';
  ctx.fillText(sub, 256, 94, 470);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSimplePerson({ topHex, pantsHex = 0x1e293b, capHex = null, vestHex = null, seedIndex = 3 }) {
  return createRealisticHuman({
    seedIndex,
    topHex,
    pantsHex,
    capHex,
    vestHex,
    castShadow: false,
    includeBlobShadow: true,
    heightScale: 1.0,
  });
}

export class OutdoorActivities {
  constructor({ scene, overlayEl, canvasHost, stadium, world }) {
    this.scene = scene;
    this.overlayEl = overlayEl;
    this.canvasHost = canvasHost;
    this.stadium = stadium;
    this.world = world;

    this.disposed = false;
    this.group = new THREE.Group();
    this.group.name = 'OutdoorMatchdayActivities';
    this.scene.add(this.group);

    // 1. Tribün Pub Dalgalanma (Tipsy) Durumu
    this.tipsyRemaining = 0;
    this.tipsyDuration = 10.0;
    this.pubTerracePos = null;

    // 2. Mini Penaltı / Şut Köşesi Durumu
    this.penaltySpotPos = null;
    this.penaltyGoals = 0;
    this.penaltyShots = 0;
    this.ballShot = null;
    this.penaltyBall = null;
    this.penaltyKeeper = null;
    this.penaltyGoalCenter = null;

    // 3. Davulcu & Taraftar Korteji
    this.cortegeMembers = [];
    this.cortegeAngle = 0;
    this.cortegeCenter = new THREE.Vector3(0, 0, 108);

    // 4. Karaborsa Biletçi NPC
    this.scalperNpc = null;

    // 5. Turnike Güvenlik Görevlisi
    this.securityNpc = null;

    this.extraTalkableNpcs = [];
    this.toastTimer = null;
    this._projVec = new THREE.Vector3();

    this._buildPubTerrace();
    this._buildMiniPenaltyCorner();
    this._buildFanCortege();
    this._buildScalperNpc();
    this._buildSecurityOfficer();
    this._createDOM();
  }

  _buildPubTerrace() {
    const isTs = String(this.stadium.code || 'gs').toLowerCase() === 'ts';
    const tx = isTs ? 41.5 : -41.5;
    const tz = 122.5;
    this.pubTerracePos = new THREE.Vector3(tx, 0, tz);

    const g = new THREE.Group();
    g.position.set(tx, 0, tz);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x5c361e, roughness: 0.7 });
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.45 });

    // Dış teras bar tezgâhı
    const bar = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.15, 1.35), woodMat);
    bar.position.y = 0.575;
    bar.castShadow = true;
    bar.receiveShadow = true;
    g.add(bar);

    const top = new THREE.Mesh(
      new THREE.BoxGeometry(4.85, 0.14, 1.55),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.4 })
    );
    top.position.y = 1.2;
    g.add(top);

    // Şemsiye & ışıklı tabela
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.1, 8), metalMat);
    pole.position.y = 1.55;
    g.add(pole);

    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(2.6, 0.85, 8),
      new THREE.MeshStandardMaterial({ color: this.stadium.primary_color || '#a90432', roughness: 0.65 })
    );
    canopy.position.y = 3.25;
    g.add(canopy);

    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.8, 0.92),
      new THREE.MeshBasicMaterial({
        map: createSmallSignTex('TRİBÜN PUB TERAS', '[E] 1 İçecek Al • Maç Havası', '#111111', '#FFE600'),
      })
    );
    sign.position.set(0, 2.35, 0.78);
    g.add(sign);

    // 2 bar taburesi
    for (const sx of [-1.2, 1.2]) {
      const stool = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.72, 10), metalMat);
      stool.position.set(sx, 0.36, 1.25);
      g.add(stool);
    }

    // Sarı etkileşim halkası
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.4, 1.75, 28),
      new THREE.MeshBasicMaterial({ color: 0xffe600, side: THREE.DoubleSide, transparent: true, opacity: 0.78 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.08, 2.2);
    g.add(ring);
    this.pubRing = ring;

    this.group.add(g);
    this.world.colliders.push({ x: tx, z: tz, r: 2.3 });
  }

  _buildMiniPenaltyCorner() {
    const isTs = String(this.stadium.code || 'gs').toLowerCase() === 'ts';
    const px = isTs ? -82 : 82;
    const pz = 98;
    const g = new THREE.Group();
    g.position.set(px, 0, pz);

    // Mini halı saha zemini
    const pitch = new THREE.Mesh(
      new THREE.PlaneGeometry(14, 18),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.88 })
    );
    pitch.rotation.x = -Math.PI / 2;
    pitch.position.y = 0.06;
    pitch.receiveShadow = true;
    g.add(pitch);

    // Beyaz penaltı çizgisi & noktası
    const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const boxLine = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.32, 16), lineMat);
    boxLine.rotation.x = -Math.PI / 2;
    boxLine.position.set(0, 0.08, 3.6);
    g.add(boxLine);

    // Kale direkleri (Z = -6.5)
    const postMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
    const leftPost = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 10), postMat);
    leftPost.position.set(-3.2, 1.3, -6.4);
    g.add(leftPost);
    const rightPost = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 2.6, 10), postMat);
    rightPost.position.set(3.2, 1.3, -6.4);
    g.add(rightPost);
    const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 6.5, 10), postMat);
    crossbar.rotation.z = Math.PI / 2;
    crossbar.position.set(0, 2.6, -6.4);
    g.add(crossbar);

    // Kale filesi
    const netMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      wireframe: true,
      transparent: true,
      opacity: 0.45,
    });
    const backNet = new THREE.Mesh(new THREE.BoxGeometry(6.4, 2.55, 1.5), netMat);
    backNet.position.set(0, 1.28, -7.15);
    g.add(backNet);

    // Tabela
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.3),
      new THREE.MeshBasicMaterial({
        map: createSmallSignTex('MİNİ PENALTI KÖŞESİ', '[E] Kaleye Şut Çek & Gol At!', '#0f172a', '#FFE600'),
      })
    );
    sign.position.set(0, 3.85, -6.4);
    g.add(sign);

    // Kaleci NPC
    const keeper = buildSimplePerson({ topHex: 0x22c55e, pantsHex: 0x0f172a, capHex: 0x111111 });
    keeper.group.position.set(0, 0, -5.8);
    g.add(keeper.group);
    this.penaltyKeeper = keeper;

    // Futbol topu
    const ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 })
    );
    ball.position.set(0, 0.26, 3.6);
    ball.castShadow = true;
    g.add(ball);
    this.penaltyBall = ball;

    // Penaltı atış halkası
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.45, 24),
      new THREE.MeshBasicMaterial({ color: 0xffe600, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.09, 3.6);
    g.add(ring);
    this.penaltyRing = ring;

    this.group.add(g);
    this.penaltyGroupOrigin = new THREE.Vector3(px, 0, pz);
    this.penaltySpotPos = new THREE.Vector3(px, 0, pz + 3.6);
    this.penaltyGoalCenter = new THREE.Vector3(px, 1.2, pz - 6.4);
  }

  _buildFanCortege() {
    const primary = this.stadium.primary_color || '#a90432';
    const secondary = this.stadium.secondary_color || '#FFE600';
    const isTs = String(this.stadium.code || 'gs').toLowerCase() === 'ts';

    // 5 kişilik kol kola yürüyen maç günü korteji (en önde davulcu)
    const route = [
      new THREE.Vector3(-34, 0, 107),
      new THREE.Vector3(-12, 0, 114),
      new THREE.Vector3(14, 0, 114),
      new THREE.Vector3(34, 0, 106),
      new THREE.Vector3(18, 0, 99),
      new THREE.Vector3(-18, 0, 99),
    ];
    if (isTs) route.reverse();
    this.cortegeRoute = route;
    this.cortegeWp = 1;
    this.cortegeLeadPos = route[0].clone();

    const offsets = [
      { x: 0, z: 0, drummer: true, name: 'Davulcu Ali (Kortej)' },
      { x: -1.1, z: -1.15, drummer: false, name: 'Kortej Taraftarı' },
      { x: 1.1, z: -1.15, drummer: false, name: 'Kortej Taraftarı' },
      { x: -0.75, z: -2.2, drummer: false, name: 'Kortej Taraftarı' },
      { x: 0.75, z: -2.2, drummer: false, name: 'Kortej Taraftarı' },
    ];

    offsets.forEach((off, idx) => {
      const p = buildSimplePerson({
        topHex: idx % 2 === 0 ? primary : secondary,
        pantsHex: 0x0f172a,
        capHex: idx === 0 ? primary : null,
      });

      if (off.drummer) {
        // Davulcunun önünde büyük tribün davulu
        const drum = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 0.36, 14),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 })
        );
        drum.rotation.z = Math.PI / 2;
        drum.position.set(0, 1.02, 0.36);
        p.group.add(drum);
      }

      p.group.position.set(this.cortegeLeadPos.x + off.x, 0, this.cortegeLeadPos.z + off.z);
      this.group.add(p.group);

      const npcObj = {
        ...p,
        offsetX: off.x,
        offsetZ: off.z,
        isDrummer: off.drummer,
        isCortege: true,
        displayName: off.name,
        phase: idx * 0.65,
      };
      this.cortegeMembers.push(npcObj);
      this.extraTalkableNpcs.push(npcObj);
    });
  }

  _buildScalperNpc() {
    const isTs = String(this.stadium.code || 'gs').toLowerCase() === 'ts';
    const sx = isTs ? 17 : -17;
    const sz = 96;
    const p = buildSimplePerson({
      topHex: 0x18181b,
      pantsHex: 0x27272a,
      capHex: 0x09090b,
      skinHex: 0xdeb08a,
    });
    p.group.position.set(sx, 0, sz);
    p.group.rotation.y = isTs ? -0.4 : 0.4;
    this.group.add(p.group);

    this.scalperNpc = {
      ...p,
      isScalper: true,
      displayName: 'Karaborsacı Recai',
      phase: 2.2,
    };
    this.extraTalkableNpcs.push(this.scalperNpc);
  }

  _buildSecurityOfficer() {
    const gatePos = this.world?.targetGate?.triggerPos;
    if (!gatePos) return;
    // Hedef kapının hemen sağında üniformalı güvenlik görevlisi
    const out = new THREE.Vector3(gatePos.x, 0, gatePos.z).normalize();
    const right = new THREE.Vector3(-out.z, 0, out.x);
    const pos = gatePos.clone().addScaledVector(right, 3.4);

    const p = buildSimplePerson({
      topHex: 0x0f172a,
      pantsHex: 0x0f172a,
      capHex: 0x1e3a8a,
      vestHex: 0x84cc16,
    });
    p.group.position.set(pos.x, 0, pos.z);
    p.group.rotation.y = Math.atan2(out.x, out.z);
    this.group.add(p.group);

    this.securityNpc = {
      ...p,
      isSecurity: true,
      displayName: 'Turnike Güvenlik Görevlisi',
      phase: 1.1,
    };
    this.extraTalkableNpcs.push(this.securityNpc);
  }

  _createDOM() {
    // 1. Pub Dalgalanma (Tipsy) Geri Sayım Rozeti
    this.tipsyBadgeEl = document.createElement('div');
    this.tipsyBadgeEl.className = 'activity-tipsy-badge';
    this.tipsyBadgeEl.innerHTML = `
      <span>🍺 TRİBÜN PUB ETKİSİ</span>
      <strong data-role="tipsy-timer">10sn</strong>
      <small>Kahve/Su ile geçer</small>
    `;
    this.overlayEl.appendChild(this.tipsyBadgeEl);
    this.tipsyTimerEl = this.tipsyBadgeEl.querySelector('[data-role="tipsy-timer"]');

    // 2. Mini Penaltı Gol Sayacı Rozeti
    this.penaltyBadgeEl = document.createElement('div');
    this.penaltyBadgeEl.className = 'activity-penalty-badge';
    this.penaltyBadgeEl.innerHTML = `⚽ PENALTI: <strong data-role="pen-score">0 / 0</strong>`;
    this.overlayEl.appendChild(this.penaltyBadgeEl);
    this.penaltyScoreEl = this.penaltyBadgeEl.querySelector('[data-role="pen-score"]');

    // 3. Karaborsa Biletçi Konuşma Balonu
    this.scalperBubbleEl = document.createElement('div');
    this.scalperBubbleEl.className = 'npc-chant-bubble scalper-bubble';
    this.scalperBubbleEl.textContent = '🤫 Kardeş kale arkası var, lazım mı? ([T] Konuş)';
    this.overlayEl.appendChild(this.scalperBubbleEl);

    // 4. Kortej Konuşma Balonu
    this.cortegeBubbleEl = document.createElement('div');
    this.cortegeBubbleEl.className = 'npc-chant-bubble cortege-bubble';
    this.cortegeBubbleEl.textContent = `🥁 ŞAMPİYON ${this.stadium.club_name.toUpperCase()}!`;
    this.overlayEl.appendChild(this.cortegeBubbleEl);

    // 5. Ortak Etkinlik Bildirim Bandı (Pub / Penaltı / Güvenlik)
    this.toastEl = document.createElement('div');
    this.toastEl.className = 'activity-toast-banner';
    this.overlayEl.appendChild(this.toastEl);
  }

  showToast(text, variant = 'yellow', durationMs = 3600) {
    if (!this.toastEl) return;
    this.toastEl.textContent = text;
    this.toastEl.className = `activity-toast-banner visible is-${variant}`;
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      if (!this.disposed) this.toastEl.classList.remove('visible');
    }, durationMs);
  }

  showSecurityCheckToast() {
    this.showToast(
      '🛡️ Güvenlik Kontrolü: Üst araması tamam, bozuk para ve çakmak yasak — iyi seyirler!',
      'blue',
      4200
    );
  }

  triggerPubDrink() {
    this.tipsyRemaining = this.tipsyDuration;
    this.canvasHost?.classList.add('scene-tipsy-wave');
    this.tipsyBadgeEl?.classList.add('visible');
    soundEngine.playEnergyBoost();
    this.showToast(
      '🍺 1 İçecek Alındı! 10 saniye boyunca Tribün Pub keyfi & ekran dalgalanması aktif!',
      'pink',
      3800
    );
  }

  clearTipsy(showMessage = true) {
    if (this.tipsyRemaining <= 0) return;
    this.tipsyRemaining = 0;
    this.canvasHost?.classList.remove('scene-tipsy-wave');
    this.tipsyBadgeEl?.classList.remove('visible');
    if (showMessage) {
      this.showToast('☕ Kahve / Su içtin — ekran dalgalanması anında geçti!', 'blue', 3000);
    }
  }

  getTipsyIntensity() {
    if (this.tipsyRemaining <= 0) return 0;
    // Son 2 saniyede yumuşakça sıfırlanır
    return Math.min(1, this.tipsyRemaining / 2.2);
  }

  shootPenalty() {
    if (this.ballShot) return; // Zaten şut havada
    soundEngine.playKickBall?.();
    this.penaltyShots += 1;

    const isGoal = this.penaltyShots % 4 !== 0; // %75 gol keyfi
    const targetSide = Math.random() > 0.5 ? 1 : -1;
    const keeperSide = isGoal ? -targetSide : targetSide;

    this.ballShot = {
      t: 0,
      dur: 0.78,
      isGoal,
      startX: 0,
      startZ: 3.6,
      endX: targetSide * (1.5 + Math.random() * 1.15),
      endY: 0.65 + Math.random() * 1.45,
      endZ: isGoal ? -6.9 : -5.6,
      keeperSide,
      resolved: false,
    };
  }

  getNearestActivityPrompt(playerPos) {
    if (this.pubTerracePos) {
      const dPub = Math.hypot(playerPos.x - this.pubTerracePos.x, playerPos.z - this.pubTerracePos.z);
      if (dPub <= 4.4) {
        return {
          action: 'pub-terrace-drink',
          key: 'E',
          text: '1 İçecek Al — Tribün Pub Terası',
        };
      }
    }
    if (this.penaltySpotPos) {
      const dPen = Math.hypot(playerPos.x - this.penaltySpotPos.x, playerPos.z - this.penaltySpotPos.z);
      if (dPen <= 4.8) {
        return {
          action: 'mini-penalty-shoot',
          key: 'E',
          text: 'Kaleye Penaltı Şutu Çek',
        };
      }
    }
    return null;
  }

  getExtraNpcs() {
    return this.extraTalkableNpcs;
  }

  update(dt, elapsed, camera, playerPos, isExterior) {
    if (this.disposed) return;

    // 1. Pub Dalgalanma geri sayımı
    if (this.tipsyRemaining > 0) {
      this.tipsyRemaining = Math.max(0, this.tipsyRemaining - dt);
      if (this.tipsyTimerEl) {
        this.tipsyTimerEl.textContent = `${Math.ceil(this.tipsyRemaining)}sn`;
      }
      if (this.tipsyRemaining <= 0) {
        this.canvasHost?.classList.remove('scene-tipsy-wave');
        this.tipsyBadgeEl?.classList.remove('visible');
      }
    }

    // Halka nabızları
    const pulse = 1 + Math.sin(elapsed * 3.8) * 0.12;
    if (this.pubRing) this.pubRing.scale.set(pulse, pulse, 1);
    if (this.penaltyRing) this.penaltyRing.scale.set(pulse, pulse, 1);

    // 2. Mini Penaltı top ve kaleci animasyonu
    if (this.ballShot && this.penaltyBall && this.penaltyKeeper) {
      const s = this.ballShot;
      s.t += dt;
      const p = Math.min(1, s.t / s.dur);
      const x = THREE.MathUtils.lerp(s.startX, s.endX, p);
      const z = THREE.MathUtils.lerp(s.startZ, s.endZ, p);
      const y = THREE.MathUtils.lerp(0.26, s.endY, p) + Math.sin(p * Math.PI) * 1.1;
      this.penaltyBall.position.set(x, y, z);

      // Kaleci atlayışı
      this.penaltyKeeper.group.position.x = THREE.MathUtils.lerp(0, s.keeperSide * 1.9, Math.min(1, p * 1.35));
      this.penaltyKeeper.group.rotation.z = -s.keeperSide * Math.min(1, p * 1.35) * 0.85;

      if (p >= 1 && !s.resolved) {
        s.resolved = true;
        if (s.isGoal) {
          this.penaltyGoals += 1;
          soundEngine.playMissionComplete();
          this.showToast(`⚽ GOOOOL! Harika penaltı! Toplam: ${this.penaltyGoals}/${this.penaltyShots}`, 'yellow', 2800);
        } else {
          soundEngine.playTurnstileError();
          this.showToast(`🧤 Kaleci çıkardı! Tekrar dene (${this.penaltyGoals}/${this.penaltyShots})`, 'pink', 2400);
        }
        if (this.penaltyScoreEl) {
          this.penaltyScoreEl.textContent = `${this.penaltyGoals} / ${this.penaltyShots}`;
        }
        this.penaltyBadgeEl?.classList.add('visible');

        setTimeout(() => {
          if (this.disposed) return;
          this.ballShot = null;
          this.penaltyBall?.position.set(0, 0.26, 3.6);
          if (this.penaltyKeeper) {
            this.penaltyKeeper.group.position.x = 0;
            this.penaltyKeeper.group.rotation.z = 0;
          }
        }, 700);
      }
    } else if (this.penaltyKeeper) {
      this.penaltyKeeper.group.position.x = Math.sin(elapsed * 2.1) * 0.9;
    }

    // 3. Davulcu & Taraftar Korteji yürüyüşü
    if (this.cortegeRoute && this.cortegeMembers.length > 0) {
      const paused = this.cortegeMembers.some((m) => m.dialoguePaused);
      if (!paused) {
        const target = this.cortegeRoute[this.cortegeWp];
        const dx = target.x - this.cortegeLeadPos.x;
        const dz = target.z - this.cortegeLeadPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 1.8) {
          this.cortegeWp = (this.cortegeWp + 1) % this.cortegeRoute.length;
        } else {
          const speed = 2.6;
          this.cortegeLeadPos.x += (dx / dist) * speed * dt;
          this.cortegeLeadPos.z += (dz / dist) * speed * dt;
          const heading = Math.atan2(dx, dz);
          const cos = Math.cos(heading);
          const sin = Math.sin(heading);

          for (const m of this.cortegeMembers) {
            const wx = this.cortegeLeadPos.x + m.offsetX * cos + m.offsetZ * sin;
            const wz = this.cortegeLeadPos.z - m.offsetX * sin + m.offsetZ * cos;
            m.group.position.set(wx, 0, wz);
            m.group.rotation.y = heading;

            animateRealisticHumanWalk(m, elapsed * 6.4 + m.phase, 0.85, false);
            if (m.isDrummer) {
              // Davula vurma hareketi
              m.rightArm.rotation.x = -0.75 + Math.sin(elapsed * 11) * 0.35;
              m.leftArm.rotation.x = -0.75 - Math.sin(elapsed * 11) * 0.35;
            } else {
              // Kol kola / tezahürat hareketi
              m.leftArm.rotation.z = 0.32;
              m.rightArm.rotation.z = -0.32;
            }
          }
        }
      }
    }

    // 4. Karaborsa & Kortej yüzen konuşma balonları
    if (!isExterior || !camera || !playerPos) {
      this.scalperBubbleEl?.classList.remove('visible');
      this.cortegeBubbleEl?.classList.remove('visible');
      return;
    }

    this._updateProjectedBubble(
      this.scalperNpc,
      this.scalperBubbleEl,
      camera,
      playerPos,
      14.5
    );
    this._updateProjectedBubble(
      this.cortegeMembers[0],
      this.cortegeBubbleEl,
      camera,
      playerPos,
      20.0
    );
  }

  _updateProjectedBubble(npc, el, camera, playerPos, maxDist) {
    if (!npc || !el) return;
    const dist = Math.hypot(
      npc.group.position.x - playerPos.x,
      npc.group.position.z - playerPos.z
    );
    if (dist > maxDist) {
      el.classList.remove('visible');
      return;
    }

    this._projVec.copy(npc.group.position);
    this._projVec.y += 2.25;
    this._projVec.project(camera);
    const inFront = this._projVec.z > -1 && this._projVec.z < 1;
    const sx = (this._projVec.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-this._projVec.y * 0.5 + 0.5) * window.innerHeight;

    if (inFront && sx > 40 && sx < window.innerWidth - 40 && sy > 60 && sy < window.innerHeight - 90) {
      el.style.left = `${sx.toFixed(1)}px`;
      el.style.top = `${sy.toFixed(1)}px`;
      el.classList.add('visible');
    } else {
      el.classList.remove('visible');
    }
  }

  dispose() {
    this.disposed = true;
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.canvasHost?.classList.remove('scene-tipsy-wave');
    if (this.group?.parent) this.group.parent.remove(this.group);
    this.tipsyBadgeEl?.remove();
    this.penaltyBadgeEl?.remove();
    this.scalperBubbleEl?.remove();
    this.cortegeBubbleEl?.remove();
    this.toastEl?.remove();
  }
}
