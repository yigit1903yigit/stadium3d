import * as THREE from 'three';
import { soundEngine } from '../utils/soundEngine.js';
import { chantPlayer } from '../utils/chantPlayer.js';

export const CLUB_CHANTS = {
  bjk: [
    'Gücüne Güç Katmaya Geldik!',
    'Çarşı Her Şeye Karşı!',
    'Siyah Beyaz Aşkımız, Kara Kartal!',
    'Beşiktaş Sen Bizim Her Şeyimizsin!',
  ],
  gs: [
    'Avrupa Fatihi Galatasaray!',
    'Sarı Kırmızı En Büyük Cimbom!',
    'Ali Sami Yen Cehennemi!',
    'Konsantrasyon! Şampiyon Cimbom!',
  ],
  fb: [
    'Fenerbahçe Çok Yaşa, Sarı Lacivert!',
    'Kadıköy’den Çıkış Yok!',
    'Yaşa Fenerbahçe, Sonsuz Destek!',
    'Çubuklu Ruh, Şampiyon Fener!',
  ],
  ts: [
    'Bize Her Yer Trabzon!',
    'Bordo Mavi Karadeniz Fırtınası!',
    'Hayde Trabzon, Bastır Fırtına!',
    'Şampiyon Trabzonspor, Akyazı Ayakta!',
  ],
};

function createFootballTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 64);

  ctx.fillStyle = '#0f172a';
  const spots = [
    [16, 16],
    [48, 44],
    [80, 18],
    [112, 44],
    [32, 32],
    [96, 32],
  ];
  for (const [x, y] of spots) {
    ctx.beginPath();
    ctx.arc(x, y, 7, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGiantFlagTexture(primary, secondary, shortName) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');

  // 4 şeritli canlı taraftar bayrağı
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? primary : secondary;
    ctx.fillRect(0, i * 40, 256, 40);
  }

  ctx.fillStyle = 'rgba(11, 14, 20, 0.82)';
  ctx.beginPath();
  ctx.arc(128, 80, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 26px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(shortName, 128, 82);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildMiniFootballer(jerseyHex, shortsHex, isKeeper = false) {
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({ color: 0xefc09b, roughness: 0.6 });
  const jerseyMat = new THREE.MeshStandardMaterial({
    color: isKeeper ? '#22c55e' : jerseyHex,
    roughness: 0.5,
  });
  const shortsMat = new THREE.MeshStandardMaterial({ color: shortsHex, roughness: 0.7 });

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.62, 0.28), jerseyMat);
  torso.position.y = 1.08;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), skinMat);
  head.position.y = 1.56;
  group.add(head);

  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.64, 0.18), shortsMat);
  leftLeg.position.set(-0.12, 0.42, 0);
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.64, 0.18), shortsMat);
  rightLeg.position.set(0.12, 0.42, 0);
  group.add(rightLeg);

  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.52, 0.15), jerseyMat);
  leftArm.position.set(-0.31, 1.08, 0);
  group.add(leftArm);

  const rightArm = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.52, 0.15), jerseyMat);
  rightArm.position.set(0.31, 1.08, 0);
  group.add(rightArm);

  return { group, leftLeg, rightLeg, leftArm, rightArm };
}

export class MatchShow {
  constructor({ scene, overlayEl, world, stadium, atmosphere }) {
    this.scene = scene;
    this.overlayEl = overlayEl;
    this.world = world;
    this.stadium = stadium;
    this.atmosphere = atmosphere;

    this.disposed = false;
    this.group = new THREE.Group();
    this.group.name = 'LiveMatchShow';

    this.players = [];
    this.giantFlags = [];
    this.ball = null;

    // InstancedMesh Dolu Tribün Taraftarları (~2500+ kişi, 3 draw-call = 60 FPS + Meksika Dalgası)
    this.crowdTorsoMesh = null;
    this.crowdHeadMesh = null;
    this.crowdArmsMesh = null;
    this.crowdBaseY = null;
    this.crowdPhases = null;
    this.crowdAngles = null;
    this.crowdCount = 0;

    // Canlı Meksika Dalgası (Mexican Wave) durumu
    this.waveActive = false;
    this.waveAngle = 0;
    this.waveLaps = 0;
    this.autoWaveCooldown = 14.0;

    // Kulüp Beste / Tezahürat Baloncuğu
    this.chantTimer = 3.5;
    this.chantHideTimer = null;
    this.chantIdx = 0;
    this.isInsideStadium = false;

    // Top pas / şut durumu
    this.ballStart = new THREE.Vector3(0, 0.34, 0);
    this.ballEnd = new THREE.Vector3(6, 0.34, -8);
    this.ballT = 0;
    this.ballDuration = 1.3;
    this.ballArcHeight = 1.2;
    this.passCount = 0;
    this.currentOwnerIdx = 1;

    // Gol sevinci & koreografi durumu
    this.goalActive = false;
    this.goalTimer = 0;
    this.goalDuration = 5.6;
    this.goalFlashTick = 0;
    this.goalFlashAccum = 0;
    this.homeScore = 0;

    this.smokeParticles = [];
    this.confettiParticles = [];
    this.effectsGroup = new THREE.Group();
    this.group.add(this.effectsGroup);

    this._buildPitchAction();
    this._buildPackedStadiumCrowd();
    this._buildGiantTribuneFlags();
    this._createDOM();

    this.scene.add(this.group);
  }

  /**
   * 4 stadyumun alt ve üst tribün sıralarını 2 InstancedMesh draw-call ile
   * ~2.450 canlı, hareketli kulüp taraftarıyla doldurur (60 FPS).
   */
  _buildPackedStadiumCrowd() {
    const tierConfigs = [
      { steps: 8, rxStart: 35.5, rzStart: 48.5, stepDepth: 1.45, yStart: 3.35, stepRise: 1.05, perRing: 168 },
      { steps: 8, rxStart: 50.5, rzStart: 63.5, stepDepth: 1.35, yStart: 16.0, stepRise: 1.15, perRing: 220 },
    ];

    const primaryCol = new THREE.Color(this.stadium.primary_color || '#a90432');
    const secondaryCol = new THREE.Color(this.stadium.secondary_color || '#fdb912');
    const whiteCol = new THREE.Color('#f1f5f9');
    const darkJacket = new THREE.Color('#1e293b');
    const altFanCol = new THREE.Color('#334155');
    const skinTones = [
      new THREE.Color('#f2c49e'),
      new THREE.Color('#e2ad84'),
      new THREE.Color('#c98e64'),
      new THREE.Color('#f6d3b5'),
    ];

    const fanData = [];
    const dummy = new THREE.Object3D();

    let seed = 1903;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    for (let tIdx = 0; tIdx < tierConfigs.length; tIdx += 1) {
      const cfg = tierConfigs[tIdx];
      for (let s = 0; s < cfg.steps; s += 1) {
        const rx = cfg.rxStart + s * cfg.stepDepth;
        const rz = cfg.rzStart + s * cfg.stepDepth;
        const ySeat = cfg.yStart + s * cfg.stepRise;

        for (let i = 0; i < cfg.perRing; i += 1) {
          // Merdiven koridorları ve %16 doğal boşluk
          if (i % 21 === 0) continue;
          if (rand() < 0.16) continue;

          const a = (i / cfg.perRing) * Math.PI * 2;
          const jitterR = (rand() - 0.5) * 0.18;
          const x = Math.sin(a) * (rx + jitterR);
          const z = -Math.cos(a) * (rz + jitterR);
          const scaleY = 0.88 + rand() * 0.24;

          dummy.position.set(x, ySeat + 0.45 * scaleY, z);
          dummy.lookAt(0, ySeat + 0.45 * scaleY, 0);
          dummy.scale.set(1, scaleY, 1);
          dummy.updateMatrix();
          const torsoMatrix = dummy.matrix.clone();

          dummy.position.set(x, ySeat + 0.92 * scaleY, z);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          const headMatrix = dummy.matrix.clone();

          const rCol = rand();
          let jersey = primaryCol;
          if (rCol < 0.52) jersey = primaryCol;
          else if (rCol < 0.78) jersey = secondaryCol;
          else if (rCol < 0.9) jersey = whiteCol;
          else if (rCol < 0.96) jersey = darkJacket;
          else jersey = altFanCol;

          const skin = skinTones[Math.floor(rand() * skinTones.length)];
          fanData.push({
            torsoMatrix,
            headMatrix,
            baseTorsoY: ySeat + 0.45 * scaleY,
            baseHeadY: ySeat + 0.92 * scaleY,
            angle: a,
            phase: a * 3 + s * 0.45 + rand() * 2.2,
            jersey,
            skin,
          });
        }
      }
    }

    this.crowdCount = fanData.length;
    this.crowdBaseY = new Float32Array(this.crowdCount * 2);
    this.crowdPhases = new Float32Array(this.crowdCount);
    this.crowdAngles = new Float32Array(this.crowdCount);

    const torsoGeo = new THREE.BoxGeometry(0.46, 0.62, 0.3);
    const torsoMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
    this.crowdTorsoMesh = new THREE.InstancedMesh(torsoGeo, torsoMat, this.crowdCount);

    const headGeo = new THREE.SphereGeometry(0.16, 6, 5);
    const headMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 });
    this.crowdHeadMesh = new THREE.InstancedMesh(headGeo, headMat, this.crowdCount);

    // Meksika Dalgası & Golde havaya kalkan kollar için tek hafif InstancedMesh
    const armsGeo = new THREE.BoxGeometry(0.76, 0.16, 0.16);
    const armsMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 });
    this.crowdArmsMesh = new THREE.InstancedMesh(armsGeo, armsMat, this.crowdCount);

    for (let i = 0; i < this.crowdCount; i += 1) {
      const f = fanData[i];
      this.crowdTorsoMesh.setMatrixAt(i, f.torsoMatrix);
      this.crowdTorsoMesh.setColorAt(i, f.jersey);
      this.crowdHeadMesh.setMatrixAt(i, f.headMatrix);
      this.crowdHeadMesh.setColorAt(i, f.skin);
      this.crowdArmsMesh.setMatrixAt(i, f.torsoMatrix);
      this.crowdArmsMesh.setColorAt(i, f.jersey);
      this.crowdBaseY[i * 2] = f.baseTorsoY;
      this.crowdBaseY[i * 2 + 1] = f.baseHeadY;
      this.crowdPhases[i] = f.phase;
      this.crowdAngles[i] = f.angle;
    }

    this.crowdTorsoMesh.instanceMatrix.needsUpdate = true;
    this.crowdHeadMesh.instanceMatrix.needsUpdate = true;
    this.crowdArmsMesh.instanceMatrix.needsUpdate = true;
    if (this.crowdTorsoMesh.instanceColor) this.crowdTorsoMesh.instanceColor.needsUpdate = true;
    if (this.crowdHeadMesh.instanceColor) this.crowdHeadMesh.instanceColor.needsUpdate = true;
    if (this.crowdArmsMesh.instanceColor) this.crowdArmsMesh.instanceColor.needsUpdate = true;
    this.crowdTorsoMesh.frustumCulled = false;
    this.crowdHeadMesh.frustumCulled = false;
    this.crowdArmsMesh.frustumCulled = false;

    this.group.add(this.crowdTorsoMesh);
    this.group.add(this.crowdHeadMesh);
    this.group.add(this.crowdArmsMesh);
  }

  _buildPitchAction() {
    const homeColor = this.stadium.primary_color || '#a90432';
    const homeShorts = this.stadium.secondary_color || '#fdb912';
    const awayColor = '#f1f5f9';
    const awayShorts = '#1e293b';

    // 6 Ev Sahibi + 6 Deplasman (2 kaleci dahil)
    const formations = [
      // Ev sahibi (Kuzey'e hücum)
      { team: 'home', keeper: true, bx: 0, bz: 36.2, rx: 3.5, rz: 0.8 },
      { team: 'home', keeper: false, bx: -11, bz: 16, rx: 5.5, rz: 6.5 },
      { team: 'home', keeper: false, bx: 11, bz: 14, rx: 5.5, rz: 6.5 },
      { team: 'home', keeper: false, bx: 0, bz: 4, rx: 7.5, rz: 8.0 },
      { team: 'home', keeper: false, bx: -12, bz: -14, rx: 6.5, rz: 7.5 },
      { team: 'home', keeper: false, bx: 10, bz: -17, rx: 6.5, rz: 7.5 },
      // Deplasman (Güney'e hücum)
      { team: 'away', keeper: true, bx: 0, bz: -36.2, rx: 3.5, rz: 0.8 },
      { team: 'away', keeper: false, bx: -10, bz: -16, rx: 5.0, rz: 6.0 },
      { team: 'away', keeper: false, bx: 12, bz: -13, rx: 5.0, rz: 6.0 },
      { team: 'away', keeper: false, bx: 2, bz: -3, rx: 7.0, rz: 8.0 },
      { team: 'away', keeper: false, bx: -10, bz: 14, rx: 6.0, rz: 7.0 },
      { team: 'away', keeper: false, bx: 12, bz: 16, rx: 6.0, rz: 7.0 },
    ];

    formations.forEach((f, idx) => {
      const p = buildMiniFootballer(
        f.team === 'home' ? homeColor : awayColor,
        f.team === 'home' ? homeShorts : awayShorts,
        f.keeper
      );
      p.group.position.set(f.bx, 0.12, f.bz);
      this.group.add(p.group);

      this.players.push({
        ...p,
        ...f,
        phase: idx * 1.15,
        speed: f.keeper ? 1.6 : 0.75 + (idx % 4) * 0.16,
      });
    });

    // 3D Futbol Topu
    const ballTex = createFootballTexture();
    this.ball = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 14, 12),
      new THREE.MeshStandardMaterial({ map: ballTex, roughness: 0.42, metalness: 0.05 })
    );
    this.ball.position.set(0, 0.46, 0);
    this.ball.castShadow = true;
    this.group.add(this.ball);
  }

  _buildGiantTribuneFlags() {
    const primary = this.stadium.primary_color || '#a90432';
    const secondary = this.stadium.secondary_color || '#fdb912';
    const shortName = String(this.stadium.code || 'GS').toUpperCase();

    const flagTex = createGiantFlagTexture(primary, secondary, shortName);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.3 });

    // 4 tribünün tamamında bol sayıda dalgalanan dev kulüp bayrağı (16 bayrak)
    const anglesDeg = [
      10, 32, 56, 78, 102, 124, 148, 170,
      190, 212, 236, 258, 282, 304, 328, 350,
    ];
    anglesDeg.forEach((deg, idx) => {
      const rad = (deg * Math.PI) / 180;
      const isUpper = idx % 2 === 0;
      const rx = isUpper ? 54.5 : 41.2;
      const rz = isUpper ? 67.5 : 54.2;
      const y = isUpper ? 20.8 : 7.8;

      const fg = new THREE.Group();
      fg.position.set(Math.sin(rad) * rx, y, -Math.cos(rad) * rz);
      fg.lookAt(0, y, 0);

      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 7.2, 6), poleMat);
      pole.position.y = 3.2;
      fg.add(pole);

      const clothGeo = new THREE.PlaneGeometry(5.6, 3.4, 8, 3);
      const basePos = clothGeo.attributes.position.array.slice();
      const clothMat = new THREE.MeshStandardMaterial({
        map: flagTex,
        side: THREE.DoubleSide,
        roughness: 0.55,
      });
      const cloth = new THREE.Mesh(clothGeo, clothMat);
      cloth.position.set(2.85, 5.1, 0);
      fg.add(cloth);

      this.group.add(fg);
      this.giantFlags.push({
        group: fg,
        cloth,
        basePos,
        phase: idx * 0.85,
      });
    });
  }

  _createDOM() {
    this.barEl = document.createElement('div');
    this.barEl.className = 'matchshow-bottom-bar';
    this.barEl.innerHTML = `
      <button type="button" class="goal-choreo-btn" data-show-action="trigger-goal">
        <span class="hud-keycap">G</span>
        <span>⚽ Gol Sevinci &amp; Koreografi</span>
      </button>
      <button type="button" class="wave-start-btn" data-show-action="trigger-wave">
        <span class="hud-keycap">W</span>
        <span>🌊 Dalga Başlat</span>
      </button>
      <button type="button" class="chant-sing-btn" data-show-action="play-chant">
        <span class="hud-keycap">B</span>
        <span>🎵 Beste Söyle (B)</span>
      </button>
    `;
    this.overlayEl.appendChild(this.barEl);

    this.goalBannerEl = document.createElement('div');
    this.goalBannerEl.className = 'goal-flash-banner';
    this.goalBannerEl.innerHTML = `
      <div class="goal-flash-text">GOOOOL!</div>
      <div class="goal-flash-sub" data-role="goal-sub">${this.stadium.club_name} TRİBÜNLERİ AYAKTA!</div>
    `;
    this.overlayEl.appendChild(this.goalBannerEl);

    // Kulübe özel tribün beste / tezahürat baloncuğu
    this.chantBubbleEl = document.createElement('div');
    this.chantBubbleEl.className = 'tribune-chant-bubble';
    this.chantBubbleEl.innerHTML = `
      <span class="chant-note-icon">📣</span>
      <span class="chant-text" data-role="chant-text"></span>
    `;
    this.overlayEl.appendChild(this.chantBubbleEl);
    this.chantTextEl = this.chantBubbleEl.querySelector('[data-role="chant-text"]');

    this._onClick = (e) => {
      if (e.target.closest('[data-show-action="trigger-goal"]')) {
        this.triggerGoalCelebration();
      } else if (e.target.closest('[data-show-action="trigger-wave"]')) {
        this.triggerMexicanWave();
      } else if (e.target.closest('[data-show-action="play-chant"]')) {
        chantPlayer.playNextChant(this.stadium.code, this.overlayEl);
      }
    };
    this.barEl.addEventListener('click', this._onClick);
  }

  setShowControlsVisible(visible) {
    if (this.barEl) {
      this.barEl.classList.toggle('visible', Boolean(visible));
    }
  }

  setInsideStadium(flag) {
    this.isInsideStadium = Boolean(flag);
  }

  _showNextClubChant() {
    if (!this.chantBubbleEl || !this.chantTextEl) return;
    const list = CLUB_CHANTS[this.stadium.code] || CLUB_CHANTS.gs;
    const chant = list[this.chantIdx % list.length];
    this.chantIdx += 1;

    this.chantTextEl.textContent = `“${chant}”`;
    this.chantBubbleEl.classList.add('visible');

    if (this.chantHideTimer) clearTimeout(this.chantHideTimer);
    this.chantHideTimer = setTimeout(() => {
      if (!this.disposed) this.chantBubbleEl.classList.remove('visible');
    }, 4200);
  }

  triggerMexicanWave() {
    if (this.disposed) return;
    this.waveActive = true;
    this.waveAngle = 0;
    this.waveLaps = 0;
    if (this.chantBubbleEl && this.chantTextEl) {
      this.chantTextEl.textContent = `🌊 MEKSİKA DALGASI! ${this.stadium.club_name} tribünleri dalgalanıyor!`;
      this.chantBubbleEl.classList.add('visible');
      if (this.chantHideTimer) clearTimeout(this.chantHideTimer);
      this.chantHideTimer = setTimeout(() => {
        if (!this.disposed) this.chantBubbleEl.classList.remove('visible');
      }, 3600);
    }
  }

  triggerGoalCelebration() {
    if (this.disposed) return;
    this.triggerMexicanWave();

    this.goalActive = true;
    this.goalTimer = this.goalDuration;
    this.goalFlashTick = 0;
    this.goalFlashAccum = 0;
    this.homeScore += 1;

    // Topu doğrudan kuzey kalesine şutla
    this.ballStart.copy(this.ball.position);
    this.ballEnd.set((Math.random() - 0.5) * 4.5, 1.5, -39.2);
    this.ballT = 0;
    this.ballDuration = 0.65;
    this.ballArcHeight = 2.6;

    // Skor tabelasını GOOOOL! animasyonuna geçir
    if (this.world.scoreboardController) {
      this.world.scoreboardController.setGoalState(true, this.homeScore, 0);
    }

    // UI GOOOOL! bandını göster
    if (this.goalBannerEl) {
      const sub = this.goalBannerEl.querySelector('[data-role="goal-sub"]');
      if (sub) {
        sub.textContent = `${this.stadium.club_name.toUpperCase()} • SKOR ${this.homeScore} - 0 • KOREOGRAFİ AKTİF!`;
      }
      this.goalBannerEl.classList.add('visible');
    }

    // Tribün meşale dumanı & konfeti patlamaları
    this._spawnTribuneChoreography();

    // Tribün gol tezahüratı ve korna
    soundEngine.playGoalRoar();
  }

  _spawnTribuneChoreography() {
    const primary = new THREE.Color(this.stadium.primary_color || '#a90432');
    const secondary = new THREE.Color(this.stadium.secondary_color || '#fdb912');
    const white = new THREE.Color('#ffffff');

    const flareAngles = [0, 45, 90, 135, 180, 225, 270, 315];

    // 1. Tribünlerden yükselen kulüp renkli meşale dumanları
    const smokeGeo = new THREE.SphereGeometry(1.15, 8, 6);
    for (let i = 0; i < flareAngles.length; i += 1) {
      const rad = (flareAngles[i] * Math.PI) / 180;
      const baseX = Math.sin(rad) * 39;
      const baseZ = -Math.cos(rad) * 52;
      const baseCol = i % 2 === 0 ? primary : secondary;

      for (let k = 0; k < 5; k += 1) {
        const mat = new THREE.MeshBasicMaterial({
          color: baseCol,
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
        });
        const puff = new THREE.Mesh(smokeGeo, mat);
        puff.position.set(
          baseX + (Math.random() - 0.5) * 4,
          4.5 + k * 1.2,
          baseZ + (Math.random() - 0.5) * 4
        );
        this.effectsGroup.add(puff);

        this.smokeParticles.push({
          mesh: puff,
          mat,
          vx: (Math.random() - 0.5) * 2.2 - Math.sin(rad) * 1.4,
          vy: 4.5 + Math.random() * 3.8,
          vz: (Math.random() - 0.5) * 2.2 + Math.cos(rad) * 1.4,
          age: -k * 0.18,
          maxAge: 3.4 + Math.random() * 1.4,
        });
      }
    }

    // 2. Havaya fırlayan kulüp renkli 3D konfeti parçacıkları
    const confettiGeo = new THREE.PlaneGeometry(0.55, 0.34);
    const palette = [primary, secondary, white];
    for (let i = 0; i < 110; i += 1) {
      const ang = (i / 110) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const rx = 34 + Math.random() * 16;
      const rz = 46 + Math.random() * 16;
      const mat = new THREE.MeshBasicMaterial({
        color: palette[i % palette.length],
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.95,
      });
      const card = new THREE.Mesh(confettiGeo, mat);
      card.position.set(Math.sin(ang) * rx, 5 + Math.random() * 8, -Math.cos(ang) * rz);
      card.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
      this.effectsGroup.add(card);

      this.confettiParticles.push({
        mesh: card,
        mat,
        vx: -Math.sin(ang) * (5 + Math.random() * 8) + (Math.random() - 0.5) * 5,
        vy: 12 + Math.random() * 11,
        vz: Math.cos(ang) * (5 + Math.random() * 8) + (Math.random() - 0.5) * 5,
        rx: (Math.random() - 0.5) * 9,
        ry: (Math.random() - 0.5) * 9,
        age: 0,
        maxAge: 4.4 + Math.random() * 1.4,
      });
    }
  }

  _restoreLightingAfterGoal() {
    const isNight = this.atmosphere?.isNightLike?.() || this.atmosphere?.mode === 'night';
    const isSunset = this.atmosphere?.mode === 'sunset';
    const targets = this.world.atmosphereTargets;
    if (!targets) return;

    for (const spot of targets.floodlightSpots || []) {
      spot.intensity = isNight ? 400 : isSunset ? 185 : 0;
    }
    for (const headMat of targets.floodlightHeads || []) {
      headMat.emissiveIntensity = isNight ? 2.2 : isSunset ? 1.15 : 0.06;
    }
    for (const ledMat of targets.facadeLedMaterials || []) {
      ledMat.emissiveIntensity = isNight ? 0.65 : isSunset ? 0.45 : 0.14;
    }
  }

  _pickNextBallTarget() {
    this.passCount += 1;
    this.ballStart.copy(this.ball.position);
    this.ballStart.y = 0.46;

    // Her 5 pasta bir kaleye şut çek!
    if (this.passCount % 5 === 0) {
      const targetNorth = Math.random() > 0.5;
      this.ballEnd.set((Math.random() - 0.5) * 6.5, 1.3, targetNorth ? -37.2 : 37.2);
      this.ballDuration = 1.05;
      this.ballArcHeight = 2.8;
    } else {
      const outfield = this.players.filter((p) => !p.keeper);
      const next = outfield[Math.floor(Math.random() * outfield.length)];
      this.ballEnd.set(next.group.position.x, 0.46, next.group.position.z);
      const dist = this.ballStart.distanceTo(this.ballEnd);
      this.ballDuration = THREE.MathUtils.clamp(dist / 16, 0.75, 1.85);
      this.ballArcHeight = Math.min(3.2, dist * 0.08 + 0.55);
    }
    this.ballT = 0;
  }

  update(dt, elapsed) {
    if (this.disposed) return;

    // 1. Mini 3D Futbolcular hareketi
    for (let i = 0; i < this.players.length; i += 1) {
      const p = this.players[i];
      const t = elapsed * p.speed + p.phase;
      const nextX = p.bx + Math.sin(t) * p.rx;
      const nextZ = p.bz + Math.cos(t * 0.85) * p.rz;
      const dx = nextX - p.group.position.x;
      const dz = nextZ - p.group.position.z;

      p.group.position.x = nextX;
      p.group.position.z = nextZ;
      if (Math.hypot(dx, dz) > 0.002) {
        p.group.rotation.y = Math.atan2(dx, dz);
      }

      // Koşu adımı & gol sevincinde kol kaldırma
      const stride = Math.sin(elapsed * 9.5 + p.phase) * 0.48;
      p.leftLeg.rotation.x = stride;
      p.rightLeg.rotation.x = -stride;

      if (this.goalActive && p.team === 'home') {
        p.leftArm.rotation.x = -2.6 + Math.sin(elapsed * 14 + i) * 0.25;
        p.rightArm.rotation.x = -2.6 - Math.sin(elapsed * 14 + i) * 0.25;
        p.group.position.y = 0.12 + Math.abs(Math.sin(elapsed * 9 + i)) * 0.45;
      } else {
        p.leftArm.rotation.x = -stride * 0.6;
        p.rightArm.rotation.x = stride * 0.6;
        p.group.position.y = 0.12;
      }
    }

    // 2. Top paslaşma & şut parabolü
    if (this.ball) {
      this.ballT += dt / Math.max(0.25, this.ballDuration);
      if (this.ballT >= 1) {
        this.ball.position.copy(this.ballEnd);
        if (!this.goalActive) {
          this._pickNextBallTarget();
        }
      } else {
        const u = this.ballT;
        this.ball.position.lerpVectors(this.ballStart, this.ballEnd, u);
        this.ball.position.y += Math.sin(u * Math.PI) * this.ballArcHeight;
        this.ball.rotation.x += dt * 10;
        this.ball.rotation.z += dt * 7;
      }
    }

    // 3. InstancedMesh tribün taraftarları + Canlı Meksika Dalgası (sıfır allocation = 60 FPS)
    if (this.isInsideStadium && !this.waveActive) {
      this.autoWaveCooldown -= dt;
      if (this.autoWaveCooldown <= 0) {
        this.triggerMexicanWave();
        this.autoWaveCooldown = 26.0;
      }
    }

    if (this.waveActive) {
      this.waveAngle += dt * 2.25; // ~2.8sn'de tam 360° stadyum turu
      if (this.waveAngle >= Math.PI * 2) {
        this.waveAngle -= Math.PI * 2;
        this.waveLaps += 1;
        if (this.waveLaps >= 2) {
          this.waveActive = false;
        }
      }
    }

    if (this.crowdTorsoMesh && this.crowdHeadMesh && this.crowdArmsMesh && this.crowdCount > 0) {
      const tArr = this.crowdTorsoMesh.instanceMatrix.array;
      const hArr = this.crowdHeadMesh.instanceMatrix.array;
      const aArr = this.crowdArmsMesh.instanceMatrix.array;
      const base = this.crowdBaseY;
      const phases = this.crowdPhases;
      const angles = this.crowdAngles;
      const speed = this.goalActive ? 13.5 : 3.2;
      const amp = this.goalActive ? 0.42 : 0.08;
      const wAng = this.waveAngle;
      const wOn = this.waveActive;

      for (let i = 0; i < this.crowdCount; i += 1) {
        let lift = Math.abs(Math.sin(elapsed * speed + phases[i])) * amp;
        let armExtra = this.goalActive ? 0.56 : 0.05;

        if (wOn) {
          let diff = angles[i] - wAng;
          if (diff > Math.PI) diff -= Math.PI * 2;
          else if (diff < -Math.PI) diff += Math.PI * 2;
          const absD = Math.abs(diff);
          if (absD < 0.72) {
            const crest = Math.cos((absD / 0.72) * (Math.PI * 0.5));
            const crestSq = crest * crest;
            lift += crestSq * 0.78;
            armExtra = Math.max(armExtra, 0.1 + crestSq * 0.68);
          }
        }

        const mOff = i * 16 + 13;
        tArr[mOff] = base[i * 2] + lift;
        hArr[mOff] = base[i * 2 + 1] + lift;
        aArr[mOff] = base[i * 2] + lift + armExtra;
      }
      this.crowdTorsoMesh.instanceMatrix.needsUpdate = true;
      this.crowdHeadMesh.instanceMatrix.needsUpdate = true;
      this.crowdArmsMesh.instanceMatrix.needsUpdate = true;
    }

    // Stadyum içindeyken kulübe özel beste/tezahürat baloncuklarını periyodik göster
    if (this.isInsideStadium) {
      this.chantTimer -= dt;
      if (this.chantTimer <= 0) {
        this._showNextClubChant();
        this.chantTimer = 7.5 + Math.random() * 4.0;
      }
    }

    // 4. Tribünlerdeki dev kulüp bayrakları (rüzgâr dalgası)
    const waveAmp = this.goalActive ? 0.58 : 0.3;
    const waveSpeed = this.goalActive ? 6.5 : 3.2;
    for (const f of this.giantFlags) {
      const posAttr = f.cloth.geometry.attributes.position;
      const arr = posAttr.array;
      const base = f.basePos;
      for (let i = 0; i < arr.length; i += 3) {
        const xLocal = base[i] + 2.8; // 0 (direk) .. 5.6 (uç)
        const factor = Math.max(0, xLocal / 5.6);
        arr[i + 2] = Math.sin(elapsed * waveSpeed + f.phase - xLocal * 1.15) * waveAmp * factor;
      }
      posAttr.needsUpdate = true;
      f.group.rotation.z = Math.sin(elapsed * (waveSpeed * 0.55) + f.phase) * (this.goalActive ? 0.16 : 0.06);
    }

    // 4. Gol Sevinci: Skorbord yanıp sönme & Projektör flaş şovu
    if (this.goalActive) {
      this.goalTimer -= dt;
      this.goalFlashAccum += dt;

      if (this.goalFlashAccum >= 0.34) {
        this.goalFlashAccum = 0;
        this.goalFlashTick += 1;
        if (this.world.scoreboardController) {
          this.world.scoreboardController.setGoalState(true, this.homeScore, this.goalFlashTick);
        }
      }

      // Stadyum projektörleri coşkulu biçimde yanıp sönsün
      const targets = this.world.atmosphereTargets;
      if (targets) {
        const strobe = Math.sin(elapsed * 16) > 0 ? 1 : 0.18;
        targets.floodlightSpots?.forEach((spot, idx) => {
          const alt = idx % 2 === 0 ? strobe : 1.18 - strobe;
          spot.intensity = 620 * alt;
        });
        targets.floodlightHeads?.forEach((head, idx) => {
          const alt = idx % 2 === 0 ? strobe : 1.18 - strobe;
          head.emissiveIntensity = 3.2 * alt;
        });
        targets.facadeLedMaterials?.forEach((led) => {
          led.emissiveIntensity = 0.4 + strobe * 1.1;
        });
      }

      if (this.goalTimer <= 0) {
        this.goalActive = false;
        if (this.world.scoreboardController) {
          this.world.scoreboardController.setGoalState(false, this.homeScore, 0);
        }
        if (this.goalBannerEl) {
          this.goalBannerEl.classList.remove('visible');
        }
        this._restoreLightingAfterGoal();
        this._pickNextBallTarget();
      }
    }

    // 5. Meşale dumanı parçacıkları
    for (let i = this.smokeParticles.length - 1; i >= 0; i -= 1) {
      const s = this.smokeParticles[i];
      s.age += dt;
      if (s.age < 0) {
        s.mesh.visible = false;
        continue;
      }
      s.mesh.visible = true;
      if (s.age >= s.maxAge) {
        this.effectsGroup.remove(s.mesh);
        s.mat.dispose();
        this.smokeParticles.splice(i, 1);
        continue;
      }
      const ratio = s.age / s.maxAge;
      s.mesh.position.x += s.vx * dt;
      s.mesh.position.y += s.vy * dt;
      s.mesh.position.z += s.vz * dt;
      s.mesh.scale.setScalar(1 + ratio * 3.4);
      s.mat.opacity = 0.62 * (1 - ratio);
    }

    // 6. 3D Konfeti parçacıkları
    for (let i = this.confettiParticles.length - 1; i >= 0; i -= 1) {
      const c = this.confettiParticles[i];
      c.age += dt;
      if (c.age >= c.maxAge) {
        this.effectsGroup.remove(c.mesh);
        c.mat.dispose();
        this.confettiParticles.splice(i, 1);
        continue;
      }
      c.vy -= 9.2 * dt;
      c.vx *= 0.985;
      c.vz *= 0.985;
      c.mesh.position.x += c.vx * dt;
      c.mesh.position.y = Math.max(0.2, c.mesh.position.y + c.vy * dt);
      c.mesh.position.z += c.vz * dt;
      c.mesh.rotation.x += c.rx * dt;
      c.mesh.rotation.y += c.ry * dt;
      if (c.age > c.maxAge - 1) {
        c.mat.opacity = Math.max(0, c.maxAge - c.age);
      }
    }
  }

  dispose() {
    this.disposed = true;
    this._restoreLightingAfterGoal();

    for (const s of this.smokeParticles) {
      this.effectsGroup.remove(s.mesh);
      s.mat.dispose();
    }
    for (const c of this.confettiParticles) {
      this.effectsGroup.remove(c.mesh);
      c.mat.dispose();
    }
    this.smokeParticles = [];
    this.confettiParticles = [];

    if (this.group && this.group.parent) {
      this.group.parent.remove(this.group);
    }
    if (this.chantHideTimer) {
      clearTimeout(this.chantHideTimer);
      this.chantHideTimer = null;
    }
    if (this.barEl) {
      this.barEl.removeEventListener('click', this._onClick);
      this.barEl.remove();
    }
    if (this.goalBannerEl) {
      this.goalBannerEl.remove();
    }
    if (this.chantBubbleEl) {
      this.chantBubbleEl.remove();
    }
  }
}
