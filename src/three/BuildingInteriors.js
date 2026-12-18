import * as THREE from 'three';
import { escapeHtml } from '../state/store.js';
import { soundEngine } from '../utils/soundEngine.js';
import { createRealisticHuman } from './RealisticHumanBuilder.js';

const ROOM_ORIGIN = new THREE.Vector3(1800, 0, 0);

function createSignCanvasTex({ title, subtitle = '', bg = '#111111', accent = '#FFE600', text = '#FFFFFF', w = 512, h = 140 }) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, w, 12);
  ctx.fillRect(0, h - 10, w, 10);

  ctx.fillStyle = text;
  ctx.font = `800 ${subtitle ? 36 : 46}px "Space Grotesk", Inter, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, w / 2, subtitle ? h * 0.43 : h * 0.52, w - 34);

  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = '700 21px Inter, sans-serif';
    ctx.fillText(subtitle, w / 2, h * 0.77, w - 34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createTvScreenTex(title, subtitle, primary, secondary) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#090d16';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = primary || '#a90432';
  ctx.fillRect(0, 0, 512, 48);

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 22px "Space Grotesk", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('● CANLI • MAÇ ÖNÜ ÖZEL YAYIN', 256, 24);

  // Mini saha grafiği
  ctx.fillStyle = '#15803d';
  ctx.fillRect(46, 68, 420, 120);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.strokeRect(56, 76, 400, 104);
  ctx.beginPath();
  ctx.arc(256, 128, 28, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = secondary || '#FFE600';
  ctx.font = '800 28px "Space Grotesk", sans-serif';
  ctx.fillText(title, 256, 128, 380);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 18px Inter, sans-serif';
  ctx.fillText(subtitle, 256, 224, 460);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildInteriorNPC({ x, z, rotY = 0, topHex, pantsHex = '#1e293b', seated = false, scarfHex = null }) {
  const rig = createRealisticHuman({
    seedIndex: Math.abs(Math.round(x * 13 + z * 7)),
    topHex,
    pantsHex,
    scarfHex,
    castShadow: false,
    includeBlobShadow: !seated,
    heightScale: 0.98,
  });
  rig.group.position.set(x, seated ? -0.34 : 0, z);
  rig.group.rotation.y = rotY;
  if (seated) {
    rig.leftLeg.rotation.x = -1.35;
    rig.rightLeg.rotation.x = -1.35;
    if (rig.leftKnee) rig.leftKnee.rotation.x = 1.35;
    if (rig.rightKnee) rig.rightKnee.rotation.x = 1.35;
  }
  return { ...rig, baseY: rig.group.position.y };
}

function buildExteriorPavilion({ x, z, rotY, width, height, depth, wallHex, trimHex, title, subtitle, doorColor = '#FFE600' }) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;

  const wallMat = new THREE.MeshStandardMaterial({ color: wallHex, roughness: 0.68 });
  const trimMat = new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.35,
    roughness: 0.2,
  });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), wallMat);
  body.position.y = height / 2;
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const cornice = new THREE.Mesh(new THREE.BoxGeometry(width + 0.6, 0.75, depth + 0.6), trimMat);
  cornice.position.y = height + 0.35;
  g.add(cornice);

  // Giriş kapısı (+Z ön yüz)
  const doorFrame = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 3.1, 0.28),
    new THREE.MeshStandardMaterial({ color: doorColor, roughness: 0.4 })
  );
  doorFrame.position.set(0, 1.55, depth / 2 + 0.08);
  g.add(doorFrame);

  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(2.15, 2.8, 0.32), doorMat);
  doorLeaf.position.set(0, 1.4, depth / 2 + 0.1);
  g.add(doorLeaf);

  // Yan vitrin pencereleri
  for (const wx of [-width * 0.32, width * 0.32]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(width * 0.24, 2.2), glassMat);
    win.position.set(wx, 2.1, depth / 2 + 0.06);
    g.add(win);
  }

  // Üst ışıklı tabela
  const signTex = createSignCanvasTex({
    title,
    subtitle,
    bg: '#111111',
    accent: doorColor,
    w: 580,
    h: 140,
  });
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(width * 0.9, 1.8),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  sign.position.set(0, height + 1.55, depth / 2 + 0.12);
  g.add(sign);

  return g;
}

export class BuildingInteriors {
  constructor({
    scene,
    overlayEl,
    stadium,
    world,
    controls,
    onOpenStoreShowcase = () => {},
    onTriggerPubDrink = () => {},
    onTriggerFoodBuff = () => {},
    onInsideStateChange = () => {},
  }) {
    this.scene = scene;
    this.overlayEl = overlayEl;
    this.stadium = stadium;
    this.world = world;
    this.controls = controls;
    this.onOpenStoreShowcase = onOpenStoreShowcase;
    this.onTriggerPubDrink = onTriggerPubDrink;
    this.onTriggerFoodBuff = onTriggerFoodBuff;
    this.onInsideStateChange = onInsideStateChange;

    this.disposed = false;
    this.isInside = false;
    this.activeBuilding = null;
    this.savedExteriorPos = new THREE.Vector3();
    this.savedExteriorHeading = 0;

    this.exteriorGroup = new THREE.Group();
    this.exteriorGroup.name = 'EnterableBuildingExteriors';
    this.scene.add(this.exteriorGroup);

    this.roomGroup = new THREE.Group();
    this.roomGroup.name = 'ActiveBuildingInteriorRoom';
    this.roomGroup.position.copy(ROOM_ORIGIN);
    this.roomGroup.visible = false;
    this.scene.add(this.roomGroup);

    this.buildings = [];
    this.doorRings = [];
    this.interiorNpcs = [];
    this.interiorInteractSpot = null;
    this.exitDoorPos = new THREE.Vector3(ROOM_ORIGIN.x, 0, ROOM_ORIGIN.z + 6.4);

    this.bubbleTimer = 1.6;
    this.bubbleIndex = 0;
    this.activeBubbleNpc = null;
    this.activeBubbleLife = 0;
    this._projVec = new THREE.Vector3();

    this._setupBuildingsForClub();
    this._createDOM();
  }

  _setupBuildingsForClub() {
    const code = String(this.stadium.code || 'gs').toLowerCase();
    const primary = this.stadium.primary_color || '#a90432';
    const secondary = this.stadium.secondary_color || '#FFE600';
    const isTs = code === 'ts';

    const storeNames = {
      gs: 'GS Store',
      fb: 'Fenerium',
      bjk: 'Beşiktaş Store',
      ts: 'Trabzonspor Store',
    };
    const metroNames = {
      gs: 'Seyrantepe Metro Salonu',
      fb: 'Kadıköy Metro Salonu',
      bjk: 'Dolmabahçe İskele Salonu',
      ts: 'Akyazı Sahil Terminali',
    };

    // 1. Resmi Kulüp Store (mevcut store binasının ön kapısı)
    const storePos = isTs ? new THREE.Vector3(-42.5, 0, 98) : new THREE.Vector3(42.5, 0, 99);
    this.buildings.push({
      id: 'store',
      name: storeNames[code] || 'Kulüp Store',
      doorPos: storePos,
      exitReturnPos: storePos.clone().add(new THREE.Vector3(0, 0, 4.2)),
      radius: 6.5,
      color: '#38bdf8',
    });

    // 2. Köfteci / Büfe (mevcut köfteci büfesinin kapısı)
    const koftePos = new THREE.Vector3(-25.5, 0, 113.5);
    this.buildings.push({
      id: 'kofteci',
      name: 'Köfteci & Büfe Salonu',
      doorPos: koftePos,
      exitReturnPos: new THREE.Vector3(-23.5, 0, 117.5),
      radius: 5.8,
      color: '#f97316',
    });

    // 3. TRİBÜN PUB & KAFE (yeni dış bina + girilebilir canlı pub iç mekânı)
    const pubX = isTs ? 52 : -52;
    const pubZ = 120;
    const pubRot = isTs ? -0.35 : 0.35;
    this.exteriorGroup.add(
      buildExteriorPavilion({
        x: pubX,
        z: pubZ,
        rotY: pubRot,
        width: 13,
        height: 4.8,
        depth: 7.4,
        wallHex: '#271e1a',
        trimHex: primary,
        title: 'TRİBÜN PUB & KAFE',
        subtitle: 'MAÇ ÖNÜ İÇECEK • DEV EKRAN',
        doorColor: '#FFE600',
      })
    );
    this.world.colliders.push({ x: pubX, z: pubZ, r: 6.8 });
    const pubDoor = new THREE.Vector3(
      pubX + Math.sin(pubRot) * 5.2,
      0,
      pubZ + Math.cos(pubRot) * 5.2
    );
    this.buildings.push({
      id: 'pub',
      name: 'Tribün Pub & Kafe',
      doorPos: pubDoor,
      exitReturnPos: pubDoor.clone().add(new THREE.Vector3(Math.sin(pubRot) * 2.5, 0, Math.cos(pubRot) * 2.5)),
      radius: 6.4,
      color: '#facc15',
    });

    // 4. TARAFTAR EVİ / APARTMAN DAİRESİ
    const aptX = isTs ? -66 : 66;
    const aptZ = 114;
    const aptRot = isTs ? 0.52 : -0.52;
    this.exteriorGroup.add(
      buildExteriorPavilion({
        x: aptX,
        z: aptZ,
        rotY: aptRot,
        width: 12.5,
        height: 9.2,
        depth: 8.0,
        wallHex: '#d6cec2',
        trimHex: '#334155',
        title: 'TARAFTAR APARTMANI',
        subtitle: 'MAÇ GÜNÜ HAZIRLIK DAİRESİ',
        doorColor: '#7DD3FC',
      })
    );
    this.world.colliders.push({ x: aptX, z: aptZ, r: 7.0 });
    const aptDoor = new THREE.Vector3(
      aptX + Math.sin(aptRot) * 5.5,
      0,
      aptZ + Math.cos(aptRot) * 5.5
    );
    this.buildings.push({
      id: 'apartment',
      name: 'Taraftar Evi / Apartman Dairesi',
      doorPos: aptDoor,
      exitReturnPos: aptDoor.clone().add(new THREE.Vector3(Math.sin(aptRot) * 2.5, 0, Math.cos(aptRot) * 2.5)),
      radius: 6.4,
      color: '#7dd3fc',
    });

    // 5. METRO / İSKELE SALONU
    let metroDoor;
    if (code === 'gs') {
      metroDoor = new THREE.Vector3(-49, 0, 102);
    } else {
      const mX = isTs ? 70 : -70;
      const mZ = 84;
      const mRot = isTs ? -1.1 : 1.1;
      this.exteriorGroup.add(
        buildExteriorPavilion({
          x: mX,
          z: mZ,
          rotY: mRot,
          width: 13.5,
          height: 5.2,
          depth: 7.4,
          wallHex: '#1e293b',
          trimHex: '#0284c7',
          title: metroNames[code].toUpperCase(),
          subtitle: 'STADYUM SEFERLERİ • TURNİKE',
          doorColor: '#38bdf8',
        })
      );
      this.world.colliders.push({ x: mX, z: mZ, r: 7.0 });
      metroDoor = new THREE.Vector3(
        mX + Math.sin(mRot) * 5.2,
        0,
        mZ + Math.cos(mRot) * 5.2
      );
    }
    this.buildings.push({
      id: 'metro',
      name: metroNames[code],
      doorPos: metroDoor,
      exitReturnPos: metroDoor.clone().add(new THREE.Vector3(0, 0, 3.8)),
      radius: 6.4,
      color: '#38bdf8',
    });

    // 6. TARAFTAR LOKALİ
    const lokX = isTs ? -68 : 68;
    const lokZ = 72;
    const lokRot = isTs ? 1.05 : -1.05;
    this.exteriorGroup.add(
      buildExteriorPavilion({
        x: lokX,
        z: lokZ,
        rotY: lokRot,
        width: 12.5,
        height: 5.0,
        depth: 7.2,
        wallHex: '#18181b',
        trimHex: secondary,
        title: `${this.stadium.club_name.toUpperCase()} LOKALİ`,
        subtitle: 'TARAFTAR DERNEĞİ • TEZAHÜRAT',
        doorColor: '#FF5C8A',
      })
    );
    this.world.colliders.push({ x: lokX, z: lokZ, r: 6.8 });
    const lokDoor = new THREE.Vector3(
      lokX + Math.sin(lokRot) * 5.0,
      0,
      lokZ + Math.cos(lokRot) * 5.0
    );
    this.buildings.push({
      id: 'lokal',
      name: `${this.stadium.club_name} Taraftar Lokali`,
      doorPos: lokDoor,
      exitReturnPos: lokDoor.clone().add(new THREE.Vector3(Math.sin(lokRot) * 2.5, 0, Math.cos(lokRot) * 2.5)),
      radius: 6.4,
      color: '#ff5c8a',
    });

    // Her girilebilir kapı önüne parlak etkileşim halkası koy
    for (const b of this.buildings) {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(1.25, 1.72, 28),
        new THREE.MeshBasicMaterial({
          color: b.color,
          transparent: true,
          opacity: 0.78,
          side: THREE.DoubleSide,
          depthWrite: false,
        })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(b.doorPos.x, 0.14, b.doorPos.z);
      this.exteriorGroup.add(ring);
      this.doorRings.push(ring);
    }
  }

  _createDOM() {
    this.fadeEl = document.createElement('div');
    this.fadeEl.className = 'interior-fade-curtain';
    this.overlayEl.appendChild(this.fadeEl);

    this.badgeEl = document.createElement('div');
    this.badgeEl.className = 'interior-room-badge';
    this.badgeEl.innerHTML = `
      <span class="interior-badge-dot"></span>
      <span data-role="int-room-name">İç Mekân</span>
      <span class="interior-badge-hint">Kapıdan <kbd>E</kbd> ile Dışarı Çık</span>
    `;
    this.overlayEl.appendChild(this.badgeEl);
    this.roomNameEl = this.badgeEl.querySelector('[data-role="int-room-name"]');

    this.bubbleEl = document.createElement('div');
    this.bubbleEl.className = 'npc-chant-bubble interior-npc-bubble';
    this.bubbleEl.innerHTML = `<span data-role="int-bubble-text"></span>`;
    this.overlayEl.appendChild(this.bubbleEl);
    this.bubbleTextEl = this.bubbleEl.querySelector('[data-role="int-bubble-text"]');
  }

  _clearRoomGroup() {
    this.interiorNpcs = [];
    this.interiorInteractSpot = null;
    while (this.roomGroup.children.length > 0) {
      const ch = this.roomGroup.children[0];
      this.roomGroup.remove(ch);
      ch.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m.map && m.map.isCanvasTexture) m.map.dispose();
            m.dispose();
          }
        }
      });
    }
  }

  _buildInteriorRoom(building) {
    this._clearRoomGroup();

    const primary = this.stadium.primary_color || '#a90432';
    const secondary = this.stadium.secondary_color || '#FFE600';

    const roomW = 18;
    const roomD = 15;
    const roomH = 5.4;

    const paletteMap = {
      apartment: { floor: 0x7c5334, wall: 0xe7dfd1, light: 0xfff3d6 },
      store: { floor: 0x1e2430, wall: 0xf1f5f9, light: 0xffffff },
      pub: { floor: 0x3b2618, wall: 0x2a1d17, light: 0xffd79c },
      kofteci: { floor: 0xd6d3d1, wall: 0xfef3c7, light: 0xfffbeb },
      metro: { floor: 0x334155, wall: 0xcbd5e1, light: 0xe0f2fe },
      lokal: { floor: 0x262626, wall: 0x18181b, light: 0xfef08a },
    };
    const pal = paletteMap[building.id] || paletteMap.store;

    // Zemin, Tavan ve 4 Duvar
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW, roomD),
      new THREE.MeshStandardMaterial({ color: pal.floor, roughness: 0.78 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.roomGroup.add(floor);

    const ceiling = new THREE.Mesh(
      new THREE.PlaneGeometry(roomW, roomD),
      new THREE.MeshStandardMaterial({ color: 0x1f2430, roughness: 0.85 })
    );
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = roomH;
    this.roomGroup.add(ceiling);

    const wallMat = new THREE.MeshStandardMaterial({ color: pal.wall, roughness: 0.72 });
    const walls = [
      { x: 0, z: -roomD / 2, w: roomW, ry: 0 },
      { x: 0, z: roomD / 2, w: roomW, ry: Math.PI },
      { x: -roomW / 2, z: 0, w: roomD, ry: Math.PI / 2 },
      { x: roomW / 2, z: 0, w: roomD, ry: -Math.PI / 2 },
    ];
    for (const w of walls) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w.w, roomH), wallMat);
      m.position.set(w.x, roomH / 2, w.z);
      m.rotation.y = w.ry;
      this.roomGroup.add(m);
    }

    // Sıcak iç mekân ışıkları
    const pt1 = new THREE.PointLight(pal.light, 2.8, 32, 0.9);
    pt1.position.set(0, roomH - 0.7, 0);
    this.roomGroup.add(pt1);
    const pt2 = new THREE.PointLight(0xffffff, 1.4, 24, 1.0);
    pt2.position.set(0, roomH - 0.8, 4.5);
    this.roomGroup.add(pt2);

    // Çıkış kapısı (Güney duvar +Z)
    const exitDoor = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 3.2, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.4 })
    );
    exitDoor.position.set(0, 1.6, roomD / 2 - 0.14);
    this.roomGroup.add(exitDoor);

    const exitSignTex = createSignCanvasTex({
      title: 'ÇIKIŞ • [E] DIŞARI ÇIK',
      bg: '#052e16',
      accent: '#4ade80',
      w: 440,
      h: 96,
    });
    const exitSign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 0.72),
      new THREE.MeshBasicMaterial({ map: exitSignTex })
    );
    exitSign.position.set(0, 3.65, roomD / 2 - 0.18);
    exitSign.rotation.y = Math.PI;
    this.roomGroup.add(exitSign);

    // Çıkış zemin halkası
    const exitRing = new THREE.Mesh(
      new THREE.RingGeometry(0.95, 1.35, 24),
      new THREE.MeshBasicMaterial({ color: 0x4ade80, side: THREE.DoubleSide })
    );
    exitRing.rotation.x = -Math.PI / 2;
    exitRing.position.set(0, 0.06, 6.2);
    this.roomGroup.add(exitRing);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.72 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.55 });
    const clubMatA = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.45 });
    const clubMatB = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.45 });

    // === BİNANIN TİPİNE ÖZEL DETAYLI İÇ MEKÂN & CANLI NPC'LER ===
    if (building.id === 'apartment') {
      // Dev TV'de maç önü programı
      const tvTex = createTvScreenTex(
        `${this.stadium.club_name.toUpperCase()} MAÇ ÖNÜ`,
        'İLK 11 AÇIKLANDI • TRİBÜNLER DOLUYOR',
        primary,
        secondary
      );
      const tv = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 2.2, 0.18),
        [darkMat, darkMat, darkMat, darkMat, new THREE.MeshBasicMaterial({ map: tvTex }), darkMat]
      );
      tv.position.set(0, 2.4, -roomD / 2 + 0.25);
      this.roomGroup.add(tv);

      // Koltuk takımı & sehpa & halı
      const rug = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 5.2), clubMatA);
      rug.rotation.x = -Math.PI / 2;
      rug.position.set(0, 0.04, -1.2);
      this.roomGroup.add(rug);

      const sofa = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.0, 1.5), darkMat);
      sofa.position.set(0, 0.5, 1.2);
      this.roomGroup.add(sofa);

      const coffeeTable = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.55, 1.2), woodMat);
      coffeeTable.position.set(0, 0.28, -1.3);
      this.roomGroup.add(coffeeTable);

      // Forma giyip atkı takan maça hazırlanan taraftarlar
      const lines = [
        'Hadi geç kalıyoruz, atkını al çıkalım!',
        'Televizyonda ilk 11 açıklandı, harika kadro!',
        'Passolig QR telefonunda hazır mı? Stada koşalım!',
      ];
      [
        { x: -2.2, z: -2.5, rotY: 0.5, top: primary, seated: false },
        { x: 1.4, z: 0.9, rotY: Math.PI, top: secondary, seated: true },
        { x: 3.4, z: -1.8, rotY: -0.6, top: primary, seated: false },
      ].forEach((cfg, i) => {
        const npc = buildInteriorNPC({
          x: cfg.x,
          z: cfg.z,
          rotY: cfg.rotY,
          topHex: cfg.top,
          seated: cfg.seated,
          scarfHex: secondary,
        });
        this.roomGroup.add(npc.group);
        this.interiorNpcs.push({ ...npc, phase: i * 1.4, line: lines[i], gesture: true });
      });
    } else if (building.id === 'store') {
      // Forma rafları (sol & sağ duvar boyunca)
      for (const side of [-1, 1]) {
        const rack = new THREE.Mesh(new THREE.BoxGeometry(0.6, 2.8, 9.5), darkMat);
        rack.position.set(side * 7.8, 1.4, -0.8);
        this.roomGroup.add(rack);
        for (let j = -3.4; j <= 2.4; j += 1.45) {
          const jersey = new THREE.Mesh(
            new THREE.BoxGeometry(0.45, 0.9, 0.72),
            Math.abs(Math.round(j)) % 2 === 0 ? clubMatA : clubMatB
          );
          jersey.position.set(side * 7.25, 1.75, j);
          this.roomGroup.add(jersey);
        }
      }

      // Kasa tezgâhı (arkada)
      const counter = new THREE.Mesh(new THREE.BoxGeometry(6.8, 1.15, 1.6), clubMatA);
      counter.position.set(0, 0.58, -4.6);
      this.roomGroup.add(counter);

      const storeSign = new THREE.Mesh(
        new THREE.PlaneGeometry(7.2, 1.6),
        new THREE.MeshBasicMaterial({
          map: createSignCanvasTex({
            title: building.name.toUpperCase(),
            subtitle: 'KASA ÖNÜNDE [E] İLE FORMA & ATKI DEĞİŞTİR',
            bg: '#0f172a',
            accent: secondary,
          }),
        })
      );
      storeSign.position.set(0, 3.6, -roomD / 2 + 0.15);
      this.roomGroup.add(storeSign);

      this.interiorInteractSpot = {
        action: 'open-store',
        prompt: 'Forma & Atkı Vitrinini Aç',
        pos: new THREE.Vector3(ROOM_ORIGIN.x, 0, ROOM_ORIGIN.z - 2.6),
        radius: 3.8,
      };

      const lines = [
        'Yeni sezon çubuklu/parçalı forma harika duruyor!',
        'Hoş geldiniz! Kasadan [E] ile forma ve atkı deneyebilirsiniz.',
        'Maç öncesi atkıyı kaptım, tribüne hazırım!',
      ];
      [
        { x: -5.4, z: -1.2, rotY: -Math.PI / 2, top: primary },
        { x: 0, z: -5.9, rotY: 0, top: secondary },
        { x: 5.2, z: 0.4, rotY: Math.PI / 2, top: '#f8fafc' },
      ].forEach((cfg, i) => {
        const npc = buildInteriorNPC({ x: cfg.x, z: cfg.z, rotY: cfg.rotY, topHex: cfg.top, scarfHex: primary });
        this.roomGroup.add(npc.group);
        this.interiorNpcs.push({ ...npc, phase: i * 1.2, line: lines[i], gesture: true });
      });
    } else if (building.id === 'pub' || building.id === 'lokal') {
      const isPub = building.id === 'pub';
      // Bar / lokal tezgâhı
      const bar = new THREE.Mesh(new THREE.BoxGeometry(8.5, 1.25, 1.6), woodMat);
      bar.position.set(0, 0.62, -4.6);
      this.roomGroup.add(bar);

      // Dev maç ekranı
      const tvTex = createTvScreenTex(
        isPub ? 'TRİBÜN PUB • CANLI MAÇ' : `${this.stadium.club_name.toUpperCase()} LOKALİ`,
        'STADYUM ATMOSFERİ • TEZAHÜRAT ZAMANI',
        primary,
        secondary
      );
      const tv = new THREE.Mesh(
        new THREE.PlaneGeometry(5.6, 2.5),
        new THREE.MeshBasicMaterial({ map: tvTex })
      );
      tv.position.set(0, 3.4, -roomD / 2 + 0.14);
      this.roomGroup.add(tv);

      // Ahşap masalar
      for (const [tx, tz] of [[-4.8, -0.5], [4.8, -0.5], [-4.8, 3.2], [4.8, 3.2]]) {
        const tbl = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.9, 1.6), woodMat);
        tbl.position.set(tx, 0.45, tz);
        this.roomGroup.add(tbl);
      }

      if (isPub) {
        this.interiorInteractSpot = {
          action: 'pub-drink',
          prompt: '1 İçecek Al (Tribün Pub)',
          pos: new THREE.Vector3(ROOM_ORIGIN.x, 0, ROOM_ORIGIN.z - 2.6),
          radius: 4.0,
        };
      }

      const lines = isPub
        ? [
            'Barmen! Maç öncesi şerefe, bugün 3 puan bizim!',
            'Bar tezgâhında [E] ile soğuk 1 içecek alabilirsin!',
            'Oley oley oley! Birazdan hep beraber stada yürüyoruz!',
          ]
        : [
            'Lokal tıklım tıklım, pankartlar hazırlandı!',
            'Bugün tribünleri inletmeye gidiyoruz!',
            'Atkını tak, kortej birazdan kapıya hareket edecek!',
          ];
      [
        { x: 0, z: -5.9, rotY: 0, top: '#111827', seated: false },
        { x: -4.8, z: -1.7, rotY: 0, top: primary, seated: true },
        { x: 4.8, z: -1.7, rotY: 0, top: secondary, seated: true },
        { x: -4.8, z: 2.0, rotY: 0, top: primary, seated: true },
      ].forEach((cfg, i) => {
        const npc = buildInteriorNPC({
          x: cfg.x,
          z: cfg.z,
          rotY: cfg.rotY,
          topHex: cfg.top,
          seated: cfg.seated,
          scarfHex: secondary,
        });
        this.roomGroup.add(npc.group);
        this.interiorNpcs.push({ ...npc, phase: i * 1.1, line: lines[i % lines.length], gesture: true });
      });
    } else if (building.id === 'kofteci') {
      const grillCounter = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.15, 1.7), woodMat);
      grillCounter.position.set(0, 0.58, -4.4);
      this.roomGroup.add(grillCounter);

      const menuSign = new THREE.Mesh(
        new THREE.PlaneGeometry(7.6, 1.7),
        new THREE.MeshBasicMaterial({
          map: createSignCanvasTex({
            title: 'IZGARA KÖFTE • KAHVE • SU',
            subtitle: 'TEZGÂHTA [E] İLE TURBO ENERJİ + AYILMA',
            bg: '#7f1d1d',
            accent: '#FFE600',
          }),
        })
      );
      menuSign.position.set(0, 3.6, -roomD / 2 + 0.14);
      this.roomGroup.add(menuSign);

      this.interiorInteractSpot = {
        action: 'food-buff',
        prompt: 'Köfte + Kahve / Su İç (+%45 Turbo & Ayıl)',
        pos: new THREE.Vector3(ROOM_ORIGIN.x, 0, ROOM_ORIGIN.z - 2.4),
        radius: 4.0,
      };

      const lines = [
        'Maç öncesi yarım ekmek köfte olmadan olmaz!',
        'Usta bol acılı olsun, santraya yetişeceğiz!',
        'Sıcak kahve ve su hemen zihin açıyor!',
      ];
      [
        { x: 0, z: -5.8, rotY: 0, top: '#ffffff' },
        { x: -2.4, z: -2.2, rotY: Math.PI, top: primary },
        { x: 2.6, z: 0.4, rotY: -0.6, top: secondary },
      ].forEach((cfg, i) => {
        const npc = buildInteriorNPC({ x: cfg.x, z: cfg.z, rotY: cfg.rotY, topHex: cfg.top, scarfHex: primary });
        this.roomGroup.add(npc.group);
        this.interiorNpcs.push({ ...npc, phase: i * 1.3, line: lines[i], gesture: true });
      });
    } else {
      // Metro / İskele Salonu: turnikeler, sefer panosu ve koşturan taraftarlar
      const board = new THREE.Mesh(
        new THREE.PlaneGeometry(8.2, 1.8),
        new THREE.MeshBasicMaterial({
          map: createSignCanvasTex({
            title: `${building.name.toUpperCase()}`,
            subtitle: 'STADYUM SEFERİ: 2 DK • KART OKUTUNUZ',
            bg: '#0c1936',
            accent: '#38bdf8',
          }),
        })
      );
      board.position.set(0, 3.6, -roomD / 2 + 0.14);
      this.roomGroup.add(board);

      for (const tx of [-4.5, -1.5, 1.5, 4.5]) {
        const turnstile = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.2, 1.8), darkMat);
        turnstile.position.set(tx, 0.6, -1.8);
        this.roomGroup.add(turnstile);
      }

      const lines = [
        'Kartı okuttum, haydi stada yetişelim!',
        'Vagon tıklım tıklım taraftarla dolu geldi!',
        'Dışarı çıkınca sarı ışık huzmesini takip et!',
      ];
      [
        { x: -3.0, z: -1.6, rotY: 0, top: primary },
        { x: 0.2, z: -0.8, rotY: 0, top: secondary },
        { x: 3.1, z: 0.5, rotY: 0, top: primary },
      ].forEach((cfg, i) => {
        const npc = buildInteriorNPC({ x: cfg.x, z: cfg.z, rotY: cfg.rotY, topHex: cfg.top, scarfHex: secondary });
        this.roomGroup.add(npc.group);
        this.interiorNpcs.push({ ...npc, phase: i * 1.5, line: lines[i], gesture: true });
      });
    }

    // Etkileşim tezgâhı varsa belirgin sarı halka koy
    if (this.interiorInteractSpot) {
      const localZ = this.interiorInteractSpot.pos.z - ROOM_ORIGIN.z;
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.95, 1.35, 24),
        new THREE.MeshBasicMaterial({ color: 0xffe600, side: THREE.DoubleSide })
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(0, 0.06, localZ);
      this.roomGroup.add(ring);
    }
  }

  getNearestExteriorDoor(pos) {
    if (this.isInside) return null;
    let best = null;
    let bestDist = Infinity;
    for (const b of this.buildings) {
      const d = Math.hypot(pos.x - b.doorPos.x, pos.z - b.doorPos.z);
      if (d <= b.radius && d < bestDist) {
        best = b;
        bestDist = d;
      }
    }
    return best ? { building: best, dist: bestDist } : null;
  }

  getInteriorPrompt(pos) {
    if (!this.isInside) return null;
    const exitDist = Math.hypot(pos.x - this.exitDoorPos.x, pos.z - this.exitDoorPos.z);
    if (exitDist <= 3.6) {
      return { action: 'exit-building', key: 'E', text: `Dışarı Çık — ${this.activeBuilding.name}` };
    }
    if (this.interiorInteractSpot) {
      const d = Math.hypot(
        pos.x - this.interiorInteractSpot.pos.x,
        pos.z - this.interiorInteractSpot.pos.z
      );
      if (d <= this.interiorInteractSpot.radius) {
        return {
          action: this.interiorInteractSpot.action,
          key: 'E',
          text: this.interiorInteractSpot.prompt,
        };
      }
    }
    return null;
  }

  handleInteriorAction(action) {
    if (action === 'exit-building') {
      this.exitBuilding();
    } else if (action === 'open-store') {
      this.onOpenStoreShowcase();
    } else if (action === 'pub-drink') {
      this.onTriggerPubDrink();
    } else if (action === 'food-buff') {
      this.onTriggerFoodBuff();
    }
  }

  enterBuilding(building) {
    if (this.isInside || !building) return;

    this.fadeEl.classList.add('active');
    soundEngine.playTurnstileSuccess();

    setTimeout(() => {
      if (this.disposed) return;
      this.savedExteriorPos.copy(building.exitReturnPos || this.controls.position);
      this.savedExteriorHeading = this.controls.heading;

      this.activeBuilding = building;
      this.isInside = true;
      this._buildInteriorRoom(building);
      this.roomGroup.visible = true;

      this.controls.enterRoomBounds(
        {
          minX: ROOM_ORIGIN.x - 7.8,
          maxX: ROOM_ORIGIN.x + 7.8,
          minZ: ROOM_ORIGIN.z - 6.2,
          maxZ: ROOM_ORIGIN.z + 6.4,
          y: 0,
        },
        new THREE.Vector3(ROOM_ORIGIN.x, 0, ROOM_ORIGIN.z + 4.4),
        Math.PI
      );

      if (this.roomNameEl) {
        this.roomNameEl.textContent = building.name;
      }
      this.badgeEl.classList.add('visible');
      this.onInsideStateChange(true, building);

      setTimeout(() => {
        if (!this.disposed) this.fadeEl.classList.remove('active');
      }, 120);
    }, 180);
  }

  exitBuilding() {
    if (!this.isInside) return;
    this.fadeEl.classList.add('active');

    setTimeout(() => {
      if (this.disposed) return;
      this.isInside = false;
      this.activeBuilding = null;
      this.roomGroup.visible = false;
      this.badgeEl.classList.remove('visible');
      this.bubbleEl.classList.remove('visible');
      this.activeBubbleNpc = null;

      this.controls.exitRoomBounds(this.savedExteriorPos, this.savedExteriorHeading);
      this.onInsideStateChange(false, null);

      setTimeout(() => {
        if (!this.disposed) this.fadeEl.classList.remove('active');
      }, 120);
    }, 180);
  }

  update(dt, elapsed, camera) {
    if (this.disposed) return;

    if (!this.isInside) {
      const pulse = 1 + Math.sin(elapsed * 3.5) * 0.1;
      for (const r of this.doorRings) {
        r.scale.set(pulse, pulse, 1);
      }
      this.bubbleEl.classList.remove('visible');
      return;
    }

    // İç mekândaki canlı NPC animasyonları
    for (const npc of this.interiorNpcs) {
      const wave = Math.sin(elapsed * 3.2 + npc.phase);
      npc.rightArm.rotation.x = -0.35 - Math.abs(wave) * 0.55;
      npc.leftArm.rotation.x = -0.15 + wave * 0.2;
      npc.head.rotation.y = Math.sin(elapsed * 1.6 + npc.phase) * 0.25;
    }

    // İç mekân NPC konuşma balonu
    if (this.activeBubbleLife > 0 && this.activeBubbleNpc && camera) {
      this.activeBubbleLife -= dt;
      this._projVec.set(
        ROOM_ORIGIN.x + this.activeBubbleNpc.group.position.x,
        2.15,
        ROOM_ORIGIN.z + this.activeBubbleNpc.group.position.z
      );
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
      if (this.activeBubbleLife <= 0) {
        this.bubbleEl.classList.remove('visible');
        this.activeBubbleNpc = null;
      }
    } else if (this.interiorNpcs.length > 0) {
      this.bubbleTimer -= dt;
      if (this.bubbleTimer <= 0) {
        const chosen = this.interiorNpcs[this.bubbleIndex % this.interiorNpcs.length];
        this.bubbleIndex += 1;
        this.activeBubbleNpc = chosen;
        this.activeBubbleLife = 4.0;
        this.bubbleTimer = 2.0;
        if (this.bubbleTextEl) {
          this.bubbleTextEl.textContent = `💬 ${chosen.line}`;
        }
      }
    }
  }

  dispose() {
    this.disposed = true;
    this._clearRoomGroup();
    if (this.exteriorGroup?.parent) this.exteriorGroup.parent.remove(this.exteriorGroup);
    if (this.roomGroup?.parent) this.roomGroup.parent.remove(this.roomGroup);
    this.fadeEl?.remove();
    this.badgeEl?.remove();
    this.bubbleEl?.remove();
  }
}
