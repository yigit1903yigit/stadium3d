import * as THREE from 'three';
import { CLUB_CHANTS } from './MatchShow.js';
import {
  animateRealisticHumanWalk,
  createRealisticHuman,
  resetRealisticHumanIdle,
} from './RealisticHumanBuilder.js';

const SKIN_TONES = [0xf2c49e, 0xe4b087, 0xcf9569, 0xf6d3b5, 0xba8058];
const HAIR_TONES = [0x1a1512, 0x3b271c, 0x5c3d28, 0x111827, 0x78553a];
const PANTS_TONES = [0x1e293b, 0x0f172a, 0x334155, 0x3f3f46, 0x1e3a5f, 0x4b5563];
const CASUAL_TOPS = [0xf8fafc, 0x1e293b, 0x334155, 0x475569, 0xe2e8f0];

function getClubNpcRoutes(clubCode) {
  const code = String(clubCode || 'gs').toLowerCase();
  const routes = [
    // Stadyum dış halka yürüyüşü (kapılara doğru akan taraftarlar)
    [
      [-72, 118],
      [-86, 56],
      [-86, -42],
      [-50, -96],
      [48, -96],
      [86, -40],
      [86, 52],
      [56, 108],
      [0, 114],
    ],
    // Güney meydan <-> Büfeler <-> Store hattı
    [
      [-46, 116],
      [-20, 112],
      [0, 104],
      [22, 112],
      [44, 104],
      [26, 94],
      [-18, 94],
    ],
  ];

  if (code === 'bjk') {
    routes.push(
      // Dolmabahçe Sahil Yolu (Boğaz hattı)
      [
        [-190, 126],
        [-95, 126],
        [0, 126],
        [95, 126],
        [185, 126],
        [95, 122],
        [-95, 122],
      ],
      // Maçka Demokrasi Parkı & KüçükÇiftlik Park yürüyüş patikaları
      [
        [-155, -90],
        [-185, -145],
        [-125, -170],
        [-40, -175],
        [25, -180],
        [65, -140],
        [0, -108],
        [-92, -92],
      ]
    );
  } else if (code === 'gs') {
    routes.push(
      // Aslanlı Yol & Seyrantepe Metro -> Store
      [
        [-58, 120],
        [-30, 108],
        [0, 145],
        [0, 92],
        [44, 104],
        [82, 84],
      ],
      // Vadi / Orman Yeşil Parkı patikaları
      [
        [115, 35],
        [165, 15],
        [195, -45],
        [155, -95],
        [115, -55],
      ]
    );
  } else if (code === 'fb') {
    routes.push(
      // Kadıköy Caddesi & Kafe Sokağı
      [
        [-175, 126],
        [-80, 126],
        [0, 126],
        [85, 126],
        [160, 124],
        [80, 120],
        [-80, 120],
      ],
      // Büyük Yoğurtçu Parkı & Kurbağalıdere Köprüsü
      [
        [105, 84],
        [145, 96],
        [182, 58],
        [165, 18],
        [112, 34],
      ]
    );
  } else {
    routes.push(
      // Uzun Karadeniz Sahil Yolu (Akyazı)
      [
        [-210, -120],
        [-105, -120],
        [0, -120],
        [110, -120],
        [210, -120],
        [105, -114],
        [-105, -114],
      ],
      // Akyazı Doğu & Batı Sahil Yeşil Parkları
      [
        [120, -25],
        [168, -45],
        [182, -92],
        [128, -96],
        [98, -56],
      ]
    );
  }

  return routes;
}

function getStandingFanSpots(clubCode) {
  const code = String(clubCode || 'gs').toLowerCase();
  const base = [
    { x: -24, z: 115, rotY: 0.4 }, // Köfteci önü
    { x: 24, z: 115, rotY: -0.4 }, // Kahve büfesi önü
    { x: -12, z: 102, rotY: 0.2 }, // Simitçi önü
    { x: 14, z: 103, rotY: -0.3 }, // Mısırcı önü
    { x: code === 'ts' ? -41 : 41, z: 100, rotY: code === 'ts' ? 0.5 : -0.5 }, // Store önü
    { x: 0, z: 96, rotY: 0 }, // Ana meydan taraftar grubu
  ];
  if (code === 'bjk') {
    base.push({ x: -155, z: -125, rotY: 0.8 }, { x: 15, z: 124, rotY: 3.1 });
  } else if (code === 'gs') {
    base.push({ x: 152, z: -20, rotY: -1.1 }, { x: -45, z: 105, rotY: 0.6 });
  } else if (code === 'fb') {
    base.push({ x: 148, z: 62, rotY: -0.8 }, { x: -48, z: 125, rotY: 0.2 });
  } else {
    base.push({ x: 155, z: -55, rotY: -0.9 }, { x: -16, z: -116, rotY: 0.1 });
  }
  return base;
}

export class CrowdNPCs {
  constructor({ scene, overlayEl, stadium, world }) {
    this.scene = scene;
    this.overlayEl = overlayEl;
    this.stadium = stadium;
    this.world = world;

    this.disposed = false;
    this.group = new THREE.Group();
    this.group.name = 'OpenWorldCrowdNPCs';
    this.npcs = [];

    // Dış meydan / park taraftar beste balonu
    this.bubbleAnchorNpc = null;
    this.bubbleTimer = 4.2;
    this.bubbleLife = 0;
    this.chantIdx = 0;
    this._projVec = new THREE.Vector3();

    this._spawnNPCs();
    this._createChantBubbleDOM();
    this.scene.add(this.group);
  }

  _createNPCMesh(idx, primaryHex, secondaryHex) {
    return createRealisticHuman({
      seedIndex: idx,
      primaryHex,
      secondaryHex,
      castShadow: false,
      includeBlobShadow: true,
    });
  }

  _spawnNPCs() {
    const primary = this.stadium.primary_color || '#a90432';
    const secondary = this.stadium.secondary_color || '#fdb912';
    const routes = getClubNpcRoutes(this.stadium.code);
    const standingSpots = getStandingFanSpots(this.stadium.code);

    // 20 yürüyen taraftar/vatandaş (stadyum çevresi, parklar, sahil, caddeler)
    const walkerCount = 20;
    for (let i = 0; i < walkerCount; i += 1) {
      const route = routes[i % routes.length];
      const wpStart = i % route.length;
      const wpNext = (wpStart + 1) % route.length;
      const tInit = ((i * 37) % 100) / 100;

      const x = route[wpStart][0] + (route[wpNext][0] - route[wpStart][0]) * tInit + ((i % 3) - 1) * 2.2;
      const z = route[wpStart][1] + (route[wpNext][1] - route[wpStart][1]) * tInit + (((i + 1) % 3) - 1) * 2.2;

      const parts = this._createNPCMesh(i, primary, secondary);
      parts.group.position.set(x, 0, z);
      this.group.add(parts.group);

      this.npcs.push({
        ...parts,
        kind: 'walker',
        route,
        wpIndex: wpNext,
        dir: i % 2 === 0 ? 1 : -1,
        speed: 2.3 + (i % 5) * 0.42,
        phase: i * 0.9,
      });
    }

    // 8 büfe, simitçi, store ve park buluşma alanında sohbet eden/tezahürat yapan taraftar
    standingSpots.forEach((sp, idx) => {
      const parts = this._createNPCMesh(walkerCount + idx, primary, secondary);
      parts.group.position.set(sp.x, 0, sp.z);
      parts.group.rotation.y = sp.rotY;
      this.group.add(parts.group);

      this.npcs.push({
        ...parts,
        kind: 'standing',
        baseRotY: sp.rotY,
        phase: (walkerCount + idx) * 1.15,
      });
    });
  }

  _createChantBubbleDOM() {
    this.bubbleEl = document.createElement('div');
    this.bubbleEl.className = 'npc-chant-bubble';
    this.bubbleEl.innerHTML = `<span data-role="npc-chant-text"></span>`;
    this.overlayEl.appendChild(this.bubbleEl);
    this.bubbleTextEl = this.bubbleEl.querySelector('[data-role="npc-chant-text"]');
  }

  _pickChantAnchor(camera) {
    let best = null;
    let bestDist = Infinity;
    for (const npc of this.npcs) {
      const d = camera.position.distanceTo(npc.group.position);
      if (d > 5 && d < 52 && d < bestDist) {
        best = npc;
        bestDist = d;
      }
    }
    return best;
  }

  getNpcList() {
    return this.npcs;
  }

  update(dt, elapsed, camera, isExterior) {
    if (this.disposed) return;

    const nowMs = performance.now();

    for (const npc of this.npcs) {
      if (npc.dialoguePaused) {
        resetRealisticHumanIdle(npc, dt);
        npc.leftArm.rotation.z = 0;
        npc.rightArm.rotation.z = 0;
        continue;
      }

      // 1. Aşama: Taraftarlar kavgayı ayırmak için olay yerine koşup kollarını açar
      if (npc.peacemakerTarget && nowMs < (npc.peacemakerUntil || 0)) {
        const dx = npc.peacemakerTarget.x - npc.group.position.x;
        const dz = npc.peacemakerTarget.z - npc.group.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.85) {
          const step = 6.2 * dt;
          npc.group.position.x += (dx / dist) * step;
          npc.group.position.z += (dz / dist) * step;
          npc.group.rotation.y = Math.atan2(dx, dz);
          animateRealisticHumanWalk(npc, elapsed * 11 + npc.phase, 1.0, true);
          npc.leftArm.rotation.z = 0.25;
          npc.rightArm.rotation.z = -0.25;
        } else {
          resetRealisticHumanIdle(npc, dt);
          npc.leftArm.rotation.x = -0.35;
          npc.rightArm.rotation.x = -0.35;
          npc.leftArm.rotation.z = 1.05;
          npc.rightArm.rotation.z = -1.05;
        }
        continue;
      } else if (npc.peacemakerTarget) {
        npc.peacemakerTarget = null;
        npc.leftArm.rotation.z = 0;
        npc.rightArm.rotation.z = 0;
      }

      if (npc.kind === 'walker') {
        const targetPt = npc.route[npc.wpIndex];
        const dx = targetPt[0] - npc.group.position.x;
        const dz = targetPt[1] - npc.group.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 2.4) {
          npc.wpIndex = (npc.wpIndex + npc.dir + npc.route.length) % npc.route.length;
        } else {
          const step = npc.speed * dt;
          npc.group.position.x += (dx / dist) * step;
          npc.group.position.z += (dz / dist) * step;
          npc.group.rotation.y = Math.atan2(dx, dz);
        }

        // Stadyum dış duvarına girmemeyi garantile
        const rx = this.world.stadiumBounds.outerRx + 3.0;
        const rz = this.world.stadiumBounds.outerRz + 3.0;
        const norm =
          (npc.group.position.x * npc.group.position.x) / (rx * rx) +
          (npc.group.position.z * npc.group.position.z) / (rz * rz);
        if (norm < 1 && norm > 0.0001) {
          const push = 1 / Math.sqrt(norm);
          npc.group.position.x *= push;
          npc.group.position.z *= push;
        }

        animateRealisticHumanWalk(npc, elapsed * (npc.speed * 2.6) + npc.phase, 0.92, false);
      } else {
        // Büfe / store / park buluşma noktasında canlı taraftar hareketi
        npc.group.rotation.y = npc.baseRotY + Math.sin(elapsed * 0.9 + npc.phase) * 0.18;
        npc.rightArm.rotation.x = -0.35 - Math.abs(Math.sin(elapsed * 2.6 + npc.phase)) * 0.42;
        npc.leftArm.rotation.x = -0.15 + Math.sin(elapsed * 1.8 + npc.phase) * 0.15;
        if (npc.rightElbow) npc.rightElbow.rotation.x = -0.45;
      }
    }

    // Dışarıdayken yakındaki taraftarların üzerinde kulüp bestesi baloncuğu göster
    if (!isExterior || !camera) {
      this.bubbleEl.classList.remove('visible');
      this.bubbleLife = 0;
      return;
    }

    if (this.bubbleLife > 0 && this.bubbleAnchorNpc) {
      this.bubbleLife -= dt;
      this._projVec.copy(this.bubbleAnchorNpc.group.position);
      this._projVec.y += 2.25 * this.bubbleAnchorNpc.heightScale;
      this._projVec.project(camera);

      const inFront = this._projVec.z > -1 && this._projVec.z < 1;
      const sx = (this._projVec.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-this._projVec.y * 0.5 + 0.5) * window.innerHeight;

      if (inFront && sx > 40 && sx < window.innerWidth - 40 && sy > 60 && sy < window.innerHeight - 90) {
        this.bubbleEl.style.left = `${sx.toFixed(1)}px`;
        this.bubbleEl.style.top = `${sy.toFixed(1)}px`;
        this.bubbleEl.classList.add('visible');
      } else {
        this.bubbleEl.classList.remove('visible');
      }

      if (this.bubbleLife <= 0) {
        this.bubbleEl.classList.remove('visible');
        this.bubbleAnchorNpc = null;
      }
    } else {
      this.bubbleTimer -= dt;
      if (this.bubbleTimer <= 0) {
        const anchor = this._pickChantAnchor(camera);
        if (anchor) {
          const chants = CLUB_CHANTS[this.stadium.code] || CLUB_CHANTS.gs;
          const text = chants[this.chantIdx % chants.length];
          this.chantIdx += 1;
          this.bubbleTextEl.textContent = `📣 ${text}`;
          this.bubbleAnchorNpc = anchor;
          this.bubbleLife = 3.8;
          this.bubbleTimer = 6.5 + Math.random() * 3.5;
        } else {
          this.bubbleTimer = 2.0;
        }
      }
    }
  }

  dispose() {
    this.disposed = true;
    if (this.group && this.group.parent) {
      this.group.parent.remove(this.group);
    }
    if (this.bubbleEl) {
      this.bubbleEl.remove();
    }
  }
}
