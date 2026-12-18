import * as THREE from 'three';
import {
  buildRealisticTree,
  createWaterNormalsTexture,
  getApartmentFacadePBR,
  getGrassPBR,
  getHistoricStoneFacadePBR,
  getModernTowerPBR,
} from './PBRTextures.js';

function createLandmarkSign({
  title,
  subtitle = '',
  bg = '#0b0e14',
  accent = '#eab308',
  textColor = '#ffffff',
  width = 512,
  height = 140,
}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, width, 10);
  ctx.fillRect(0, height - 6, width, 6);

  ctx.fillStyle = textColor;
  ctx.font = `800 ${subtitle ? 36 : 44}px Inter, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, width / 2, subtitle ? height * 0.42 : height * 0.52, width - 32);

  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = '700 21px Inter, Arial, sans-serif';
    ctx.fillText(subtitle, width / 2, height * 0.77, width - 32);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createAwningTexture(colorA, colorB) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const stripes = 8;
  const w = 256 / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(i * w, 0, w + 1, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHighwayRoadTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1e242e';
  ctx.fillRect(0, 0, 512, 512);

  // İnce asfalt greni
  for (let i = 0; i < 1800; i += 1) {
    const x = (i * 73) % 512;
    const y = (i * 139) % 512;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Dış beyaz kenar çizgileri
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.fillRect(18, 0, 6, 512);
  ctx.fillRect(488, 0, 6, 512);

  // Orta çift sarı otoban ayırıcı
  ctx.fillStyle = '#eab308';
  ctx.fillRect(249, 0, 5, 512);
  ctx.fillRect(258, 0, 5, 512);

  // Kesikli şerit çizgileri
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  for (let y = 16; y < 512; y += 64) {
    ctx.fillRect(132, y, 5, 34);
    ctx.fillRect(374, y, 5, 34);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 14);
  return tex;
}

function createApartmentFacadeTexture(wallColor) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = wallColor;
  ctx.fillRect(0, 0, 256, 512);

  // Zemin kat dükkan vitrini
  ctx.fillStyle = '#141a26';
  ctx.fillRect(10, 420, 236, 84);
  ctx.fillStyle = 'rgba(254, 240, 138, 0.52)';
  ctx.fillRect(22, 434, 92, 58);
  ctx.fillRect(136, 434, 96, 58);

  // Üst kat apartman pencereleri (bazıları sıcak ışıklı)
  for (let row = 0; row < 5; row += 1) {
    const wy = 28 + row * 74;
    for (let col = 0; col < 3; col += 1) {
      const wx = 26 + col * 74;
      const lit = (row * 3 + col) % 2 === 0;
      ctx.fillStyle = lit ? '#fde68a' : '#1e293b';
      ctx.fillRect(wx, wy, 48, 44);
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 3;
      ctx.strokeRect(wx, wy, 48, 44);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildClubStorePavilion({ x, z, rotY, title, subtitle, primary, secondary }) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x161c28, roughness: 0.55, metalness: 0.25 });
  const accentMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.45 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfde68a,
    emissiveIntensity: 0.32,
    roughness: 0.16,
    metalness: 0.35,
  });

  const building = new THREE.Mesh(new THREE.BoxGeometry(15.5, 5.6, 7.6), bodyMat);
  building.position.y = 2.8;
  building.castShadow = false;
  building.receiveShadow = true;
  group.add(building);

  const fascia = new THREE.Mesh(new THREE.BoxGeometry(16.2, 1.4, 8.2), accentMat);
  fascia.position.y = 5.9;
  group.add(fascia);

  for (const wx of [-4.5, 0, 4.5]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 3.2), glassMat);
    win.position.set(wx, 2.25, 3.83);
    group.add(win);
  }

  const signTex = createLandmarkSign({
    title,
    subtitle,
    bg: '#0b0e14',
    accent: secondary,
    width: 640,
    height: 150,
  });
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(14.2, 2.35),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signMesh.position.set(0, 7.2, 3.85);
  group.add(signMesh);

  return { group, glassMat };
}

/**
 * Her stadyumun dış meydanına eklenen Maç Günü Yeme-İçme Büfesi + Ayakta Masalar & Şemsiyeler
 */
function buildFoodBeverageZone({ primary, secondary, colliders }) {
  const zone = new THREE.Group();
  const emissiveList = [];

  const buildKiosk = ({ x, z, rotY, title, subtitle, awningA, awningB }) => {
    const kGroup = new THREE.Group();
    kGroup.position.set(x, 0, z);
    kGroup.rotation.y = rotY;

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x1a2130, roughness: 0.65 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a34, roughness: 0.78 });
    const warmLightMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfde68a,
      emissiveIntensity: 0.65,
    });
    emissiveList.push(warmLightMat);

    // Ana büfe kabini
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.3, 3.8), bodyMat);
    cabin.position.y = 1.65;
    cabin.castShadow = false;
    cabin.receiveShadow = true;
    kGroup.add(cabin);

    // Ahşap servis tezgahı
    const counter = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.1, 0.85), woodMat);
    counter.position.set(0, 0.55, 2.15);
    counter.castShadow = false;
    kGroup.add(counter);

    // Servis penceresi içi sıcak aydınlatma
    const interior = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.45), warmLightMat);
    interior.position.set(0, 1.9, 1.93);
    kGroup.add(interior);

    // Çizgili tente
    const awningTex = createAwningTexture(awningA, awningB);
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(7.6, 0.16, 2.3),
      new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.65 })
    );
    awning.position.set(0, 3.05, 2.45);
    awning.rotation.x = 0.28;
    awning.castShadow = false;
    kGroup.add(awning);

    // Büfe ışıklı üst tabelası
    const signTex = createLandmarkSign({
      title,
      subtitle,
      bg: '#0e131e',
      accent: awningA,
      width: 540,
      height: 130,
    });
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(6.8, 1.35),
      new THREE.MeshBasicMaterial({ map: signTex })
    );
    sign.position.set(0, 4.05, 1.96);
    kGroup.add(sign);

    zone.add(kGroup);
    colliders.push({ x, z, r: 4.2 });
  };

  // Sol Büfe: Maç Günü Köfte & Ekmek
  buildKiosk({
    x: -28,
    z: 109,
    rotY: 0.36,
    title: 'MAÇ GÜNÜ KÖFTE & EKMEK',
    subtitle: 'IZGARA KÖFTE • SUCUK • AYRAN',
    awningA: '#dc2626',
    awningB: '#f8fafc',
  });

  // Sağ Büfe: Taraftar Büfe / Kahve
  buildKiosk({
    x: 28,
    z: 109,
    rotY: -0.36,
    title: 'TARAFTAR BÜFE • KAHVE',
    subtitle: 'ESPRESSO • ÇAY • SOĞUK İÇECEK',
    awningA: primary,
    awningB: secondary,
  });

  // Ayakta bistro masalar & gölgelik şemsiyeler
  const tablePositions = [
    [-21, 114],
    [-34, 115],
    [21, 114],
    [34, 115],
  ];
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.6, roughness: 0.4 });
  const topMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });
  const umbrellaMatA = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.65, side: THREE.DoubleSide });
  const umbrellaMatB = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.65, side: THREE.DoubleSide });

  tablePositions.forEach(([tx, tz], idx) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, 0, tz);

    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.15, 8), metalMat);
    leg.position.y = 0.58;
    tGroup.add(leg);

    const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.07, 16), topMat);
    tableTop.position.y = 1.16;
    tableTop.castShadow = false;
    tGroup.add(tableTop);

    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.7, 6), metalMat);
    pole.position.y = 1.45;
    tGroup.add(pole);

    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.65, 0.55, 8),
      idx % 2 === 0 ? umbrellaMatA : umbrellaMatB
    );
    canopy.position.y = 2.85;
    canopy.castShadow = false;
    tGroup.add(canopy);

    zone.add(tGroup);
    colliders.push({ x: tx, z: tz, r: 0.9 });
  });

  return { group: zone, emissiveList };
}

function build3DCar(colorHex) {
  const car = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.45 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.5 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3 });
  const tailMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });

  const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.72, 4.4), bodyMat);
  chassis.position.y = 0.6;
  chassis.castShadow = false;
  car.add(chassis);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.62, 2.3), cabinMat);
  cabin.position.set(0, 1.22, -0.15);
  car.add(cabin);

  // Farlar (+Z ön) & stop lambaları (-Z arka)
  for (const fx of [-0.68, 0.68]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.2, 0.1), headMat);
    hl.position.set(fx, 0.62, 2.22);
    car.add(hl);

    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.2, 0.1), tailMat);
    tl.position.set(fx, 0.62, -2.22);
    car.add(tl);
  }

  for (const [wx, wz] of [
    [-0.98, 1.35],
    [0.98, 1.35],
    [-0.98, -1.35],
    [0.98, -1.35],
  ]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.28, 10), wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(wx, 0.36, wz);
    car.add(w);
  }

  return car;
}

function buildBosphorusFerry() {
  const ferry = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.5 });
  const funnelMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.5 });
  const winMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(22, 2.6, 5.2), hullMat);
  hull.position.y = 1.2;
  ferry.add(hull);

  const deck = new THREE.Mesh(new THREE.BoxGeometry(16, 2.2, 4.4), hullMat);
  deck.position.y = 3.5;
  ferry.add(deck);

  const band = new THREE.Mesh(new THREE.BoxGeometry(22.2, 0.55, 5.3), stripeMat);
  band.position.y = 1.8;
  ferry.add(band);

  const windows = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.85, 4.55), winMat);
  windows.position.y = 3.6;
  ferry.add(windows);

  const funnel = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, 3.2, 10), funnelMat);
  funnel.position.set(-1.5, 5.8, 0);
  ferry.add(funnel);

  return ferry;
}

function buildStreetSignPost({ x, z, rotY, line1, line2, accent = '#eab308' }) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7, roughness: 0.3 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 4.4, 8), poleMat);
  pole.position.y = 2.2;
  group.add(pole);

  const tex = createLandmarkSign({
    title: line1,
    subtitle: line2,
    bg: '#0f172a',
    accent,
    width: 480,
    height: 130,
  });
  const board = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 1.25, 0.14),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  board.position.set(0, 4.1, 0);
  group.add(board);

  return group;
}

function buildParkTree(x, z, scale = 1) {
  const variant = Math.abs(Math.round(x + z)) % 3;
  return buildRealisticTree(x, z, scale, variant);
}

/**
 * Canlı Parlak Deniz Mavisi (#0A6EBD / #1488CC) Three.js Water.js yansımalı ve dalgalı su yüzeyi.
 * Altındaki parlak deniz tabanı ile her açıdan canlı mavi deniz rengini korur ve ufka kadar uzanır.
 */
function buildWaterPlane({ x, z, width, depth, colorHex = 0x0a6ebd }) {
  const holder = new THREE.Group();
  holder.position.set(x, 0, z);

  // Alt canlı deniz mavisi tabanı (Water.js yansıma açısında asla siyaha düşmesini engeller)
  const seaBase = new THREE.Mesh(
    new THREE.PlaneGeometry(width, depth),
    new THREE.MeshStandardMaterial({
      color: 0x1488cc,
      emissive: 0x0a6ebd,
      emissiveIntensity: 0.42,
      roughness: 0.25,
      metalness: 0.12,
    })
  );
  seaBase.rotation.x = -Math.PI / 2;
  seaBase.position.y = -0.34;
  holder.add(seaBase);

  // 60 FPS Ultra Akıcı Parlak Deniz Mavisi Su Materyali (Ağır planar Water.js render geçişi yok!)
  const waterGeo = new THREE.PlaneGeometry(width, depth);
  const waterNormals = createWaterNormalsTexture().clone();
  waterNormals.needsUpdate = true;
  waterNormals.wrapS = THREE.RepeatWrapping;
  waterNormals.wrapT = THREE.RepeatWrapping;
  waterNormals.repeat.set(Math.max(4, Math.round(width / 42)), Math.max(4, Math.round(depth / 42)));

  const fastWaterMat = new THREE.MeshStandardMaterial({
    color: colorHex || 0x1488cc,
    emissive: 0x0a6ebd,
    emissiveIntensity: 0.36,
    normalMap: waterNormals,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.14,
    metalness: 0.32,
  });
  const water = new THREE.Mesh(waterGeo, fastWaterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.24;
  holder.add(water);

  return { mesh: holder, material: fastWaterMat, normalMap: waterNormals, isFastWater: true };
}

/**
 * Türk Maç Günü Sokak Satıcıları: Simitçi Arabası, Mısırcı Tezgâhı ve Atkı/Bayrak Standı
 */
function buildStreetVendorsZone({ primary, secondary, colliders }) {
  const zone = new THREE.Group();

  // 1. SİMİTÇİ ARABASI (Kırmızı ahşap camlı klasik araba + altın simit halkaları)
  const simitCart = new THREE.Group();
  simitCart.position.set(-14.5, 0, 102.5);
  simitCart.rotation.y = 0.25;

  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    transparent: true,
    opacity: 0.45,
    roughness: 0.12,
  });
  const simitMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.72 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 });

  const cartBase = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.95, 1.15), redMat);
  cartBase.position.y = 0.85;
  cartBase.castShadow = false;
  simitCart.add(cartBase);

  const glassCase = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.85, 1.0), glassMat);
  glassCase.position.y = 1.72;
  simitCart.add(glassCase);

  const cartRoof = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 1.25), redMat);
  cartRoof.position.y = 2.2;
  simitCart.add(cartRoof);

  // Altın simit yığınları
  for (let i = 0; i < 6; i += 1) {
    const simit = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.045, 7, 12), simitMat);
    simit.rotation.x = Math.PI / 2;
    simit.position.set(-0.55 + (i % 3) * 0.55, 1.42 + Math.floor(i / 3) * 0.12, 0);
    simitCart.add(simit);
  }

  for (const [wx, wz] of [[-0.85, 0.55], [0.85, 0.55], [-0.85, -0.55], [0.85, -0.55]]) {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 10), wheelMat);
    w.rotation.x = Math.PI / 2;
    w.position.set(wx, 0.32, wz);
    simitCart.add(w);
  }

  const simitSignTex = createLandmarkSign({
    title: 'TAZE SİMİT',
    subtitle: 'ÇITIR SİMİT • POĞAÇA',
    bg: '#7f1d1d',
    accent: '#facc15',
    width: 360,
    height: 110,
  });
  const simitSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 0.6),
    new THREE.MeshBasicMaterial({ map: simitSignTex })
  );
  simitSign.position.set(0, 2.55, 0.58);
  simitCart.add(simitSign);
  zone.add(simitCart);
  colliders.push({ x: -14.5, z: 102.5, r: 1.8 });

  // 2. MISIRCI TEZGÂHI (Süt Mısır & Közde Mısır)
  const cornCart = new THREE.Group();
  cornCart.position.set(14.5, 0, 102.5);
  cornCart.rotation.y = -0.25;

  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.78, roughness: 0.25 });

  const cornBody = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.05, 1.1), yellowMat);
  cornBody.position.y = 0.78;
  cornBody.castShadow = false;
  cornCart.add(cornBody);

  const kettle = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.56, 14), steelMat);
  kettle.position.set(-0.35, 1.56, 0);
  cornCart.add(kettle);

  const umbrellaPole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), steelMat);
  umbrellaPole.position.set(0, 1.6, 0);
  cornCart.add(umbrellaPole);

  const umbrellaTop = new THREE.Mesh(new THREE.ConeGeometry(1.65, 0.55, 8), redMat);
  umbrellaTop.position.set(0, 2.95, 0);
  cornCart.add(umbrellaTop);

  const cornSignTex = createLandmarkSign({
    title: 'SÜT MISIR',
    subtitle: 'BARDAKTA & KÖZDE MISIR',
    bg: '#1e293b',
    accent: '#facc15',
    width: 360,
    height: 110,
  });
  const cornSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.0, 0.6),
    new THREE.MeshBasicMaterial({ map: cornSignTex })
  );
  cornSign.position.set(0, 1.05, 0.58);
  cornCart.add(cornSign);
  zone.add(cornCart);
  colliders.push({ x: 14.5, z: 102.5, r: 1.8 });

  // 3. ATKI & BAYRAK TEZGÂHI (Kulüp renkli maç günü taraftar standı)
  const scarfStand = new THREE.Group();
  scarfStand.position.set(0, 0, 128);
  scarfStand.rotation.y = Math.PI;

  const standFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 });
  const pMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.5 });
  const sMat = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.5 });

  const table = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.0, 1.8), standFrameMat);
  table.position.y = 0.5;
  table.castShadow = false;
  scarfStand.add(table);

  const canopy = new THREE.Mesh(
    new THREE.BoxGeometry(6.0, 0.16, 2.4),
    new THREE.MeshStandardMaterial({ map: createAwningTexture(primary, secondary), roughness: 0.6 })
  );
  canopy.position.set(0, 2.85, 0);
  scarfStand.add(canopy);

  for (const px of [-2.7, 2.7]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.85, 6), standFrameMat);
    post.position.set(px, 1.42, 0.85);
    scarfStand.add(post);
  }

  // Askıda sarkan kulüp atkıları
  for (let i = 0; i < 8; i += 1) {
    const hangScarf = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 0.95, 0.08),
      i % 2 === 0 ? pMat : sMat
    );
    hangScarf.position.set(-2.1 + i * 0.6, 2.25, 0.88);
    scarfStand.add(hangScarf);
  }

  const scarfSignTex = createLandmarkSign({
    title: 'ATKI • BAYRAK TEZGÂHI',
    subtitle: 'MAÇ GÜNÜ TARAFTAR ÜRÜNLERİ',
    bg: '#0f172a',
    accent: secondary,
    width: 480,
    height: 110,
  });
  const scarfSign = new THREE.Mesh(
    new THREE.PlaneGeometry(5.2, 0.9),
    new THREE.MeshBasicMaterial({ map: scarfSignTex })
  );
  scarfSign.position.set(0, 3.4, 1.15);
  scarfStand.add(scarfSign);

  zone.add(scarfStand);
  colliders.push({ x: 0, z: 128, r: 3.1 });

  return zone;
}

/**
 * Tüm 4 stadyum çevresine eklenen geniş Yeşil Park, Yürüyüş Patikaları, Banklar & Taraftar Kamp Alanı
 */
function buildGreenParkZone({
  x,
  z,
  radiusX,
  radiusZ,
  title,
  subtitle,
  primary,
  secondary,
  colliders,
  treeCount = 20,
}) {
  const park = new THREE.Group();
  park.position.set(x, 0, z);

  const grassPBR = getGrassPBR(14, 14);
  const grassMat = new THREE.MeshStandardMaterial({
    map: grassPBR.map,
    bumpMap: grassPBR.bumpMap,
    bumpScale: 0.12,
    roughness: 0.9,
  });
  const grassInnerMat = new THREE.MeshStandardMaterial({
    map: grassPBR.map,
    color: 0xd9f99d,
    bumpMap: grassPBR.bumpMap,
    bumpScale: 0.1,
    roughness: 0.88,
  });
  const pathMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.88 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8b5a34, roughness: 0.82 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.4 });

  // Ana yeşil çim alanı
  const lawn = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.02, 0.16, 36), grassMat);
  lawn.scale.set(radiusX, 1, radiusZ);
  lawn.position.y = 0.06;
  lawn.receiveShadow = true;
  park.add(lawn);

  // İç tonlu piknik/buluşma çimi
  const innerLawn = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.7, 0.18, 28), grassInnerMat);
  innerLawn.scale.set(radiusX, 1, radiusZ);
  innerLawn.position.y = 0.08;
  park.add(innerLawn);

  // Park içi çapraz yürüyüş patikaları
  const pathA = new THREE.Mesh(new THREE.BoxGeometry(radiusX * 1.75, 0.09, 4.6), pathMat);
  pathA.position.y = 0.15;
  park.add(pathA);

  const pathB = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.09, radiusZ * 1.75), pathMat);
  pathB.position.y = 0.15;
  park.add(pathB);

  // Park tabelası
  park.add(
    buildStreetSignPost({
      x: 0,
      z: radiusZ * 0.68,
      rotY: 0,
      line1: title,
      line2: subtitle,
      accent: secondary,
    })
  );

  // Taraftar Kamp Çadırları / Gölgelik Çardaklar (2 adet)
  const tentMatA = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.6, side: THREE.DoubleSide });
  const tentMatB = new THREE.MeshStandardMaterial({ color: secondary, roughness: 0.6, side: THREE.DoubleSide });
  const tentCoords = [
    [-radiusX * 0.28, -radiusZ * 0.24],
    [radiusX * 0.28, radiusZ * 0.22],
  ];
  tentCoords.forEach(([tx, tz], i) => {
    const gazebo = new THREE.Group();
    gazebo.position.set(tx, 0, tz);
    for (const [px, pz] of [[-2.6, -2.6], [2.6, -2.6], [-2.6, 2.6], [2.6, 2.6]]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 3.2, 6), metalMat);
      pole.position.set(px, 1.6, pz);
      gazebo.add(pole);
    }
    const roof = new THREE.Mesh(
      new THREE.ConeGeometry(4.6, 1.65, 4),
      i % 2 === 0 ? tentMatA : tentMatB
    );
    roof.position.y = 3.95;
    roof.rotation.y = Math.PI / 4;
    roof.castShadow = false;
    gazebo.add(roof);
    park.add(gazebo);
    colliders.push({ x: x + tx, z: z + tz, r: 3.4 });
  });

  // Ahşap park bankları
  const benchOffsets = [
    [-radiusX * 0.35, 6],
    [radiusX * 0.35, 6],
    [-6, -radiusZ * 0.35],
    [6, radiusZ * 0.35],
    [-radiusX * 0.2, -radiusZ * 0.25],
    [radiusX * 0.22, -radiusZ * 0.22],
  ];
  for (const [bx, bz] of benchOffsets) {
    const bench = new THREE.Group();
    bench.position.set(bx, 0, bz);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.16, 0.72), woodMat);
    seat.position.y = 0.56;
    bench.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.45, 0.12), woodMat);
    back.position.set(0, 0.88, -0.32);
    bench.add(back);
    park.add(bench);
  }

  // Park çevresinde zengin ağaçlandırma
  for (let i = 0; i < treeCount; i += 1) {
    const a = (i / treeCount) * Math.PI * 2 + 0.18;
    const ringFactor = i % 3 === 0 ? 0.55 : 0.84;
    const tx = Math.cos(a) * radiusX * ringFactor;
    const tz = Math.sin(a) * radiusZ * ringFactor;
    // Yürüyüş patikalarını kapatma
    if (Math.abs(tx) < 5.2 || Math.abs(tz) < 5.2) continue;
    const scale = 0.95 + (i % 4) * 0.24;
    park.add(buildParkTree(tx, tz, scale));
    colliders.push({ x: x + tx, z: z + tz, r: 1.1 });
  }

  return park;
}

/**
 * Beşiktaş Dolmabahçe Caddesi için hareketli T1 Kabataş–Bağcılar Tramvayı
 */
function buildT1Tram() {
  const tram = new THREE.Group();
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.32, metalness: 0.5 });
  const blueBandMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 });
  const redNoseMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.35,
    roughness: 0.15,
  });

  // 3 vagonlu modern T1 tramvay seti (X ekseninde ilerler)
  for (let i = -1; i <= 1; i += 1) {
    const car = new THREE.Group();
    car.position.x = i * 9.8;

    const body = new THREE.Mesh(new THREE.BoxGeometry(9.2, 2.75, 2.6), silverMat);
    body.position.y = 1.68;
    body.castShadow = false;
    car.add(body);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(9.26, 0.45, 2.64), blueBandMat);
    stripe.position.y = 0.85;
    car.add(stripe);

    const windows = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.05, 2.66), winMat);
    windows.position.y = 1.95;
    car.add(windows);

    if (i !== 0) {
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.8, 2.52), redNoseMat);
      nose.position.set(i * 4.65, 1.5, 0);
      car.add(nose);
    }

    tram.add(car);
  }

  // Pantograf
  const panto = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.85, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x334155, wireframe: true })
  );
  panto.position.y = 3.5;
  tram.add(panto);

  return tram;
}

/**
 * Beşiktaş: Dolmabahçe Sarayı & Saat Kulesi
 */
function buildDolmabahcePalaceAndClockTower({ x, z, colliders }) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const historicPBR = getHistoricStoneFacadePBR();
  const marbleMat = new THREE.MeshStandardMaterial({
    map: historicPBR.map,
    bumpMap: historicPBR.bumpMap,
    bumpScale: 0.18,
    roughness: 0.68,
  });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.72 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.75 });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    emissive: 0xfde68a,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });

  // Ana saray kütlesi (Boğaz'a paralel neoklasik beyaz cephe)
  const mainWing = new THREE.Mesh(new THREE.BoxGeometry(58, 15, 18), marbleMat);
  mainWing.position.set(16, 7.5, 0);
  mainWing.castShadow = false;
  group.add(mainWing);

  const centerHall = new THREE.Mesh(new THREE.BoxGeometry(22, 20, 21), marbleMat);
  centerHall.position.set(16, 10, 0);
  centerHall.castShadow = false;
  group.add(centerHall);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(60, 1.4, 19.5), roofMat);
  roof.position.set(16, 15.6, 0);
  group.add(roof);

  // Neoklasik sütun dizisi
  for (let cx = -10; cx <= 42; cx += 4.5) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 14, 10), trimMat);
    col.position.set(cx, 7, -9.2);
    group.add(col);
  }

  // Saray pencereleri
  for (let wx = -8; wx <= 40; wx += 6) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 4.2), winMat);
    win.position.set(wx, 9.5, -9.15);
    win.rotation.y = Math.PI;
    group.add(win);
  }

  // DOLMABAHÇE SAAT KULESİ (4 katlı Osmanlı Barok kule)
  const tower = new THREE.Group();
  tower.position.set(-28, 0, -6);

  const tiers = [
    { w: 7.4, h: 6.5, y: 3.25 },
    { w: 5.8, h: 6.2, y: 9.6 },
    { w: 4.5, h: 5.8, y: 15.6 },
    { w: 3.4, h: 4.8, y: 20.9 },
  ];
  for (const t of tiers) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.w), marbleMat);
    box.position.y = t.y;
    box.castShadow = false;
    tower.add(box);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(t.w + 0.7, 0.55, t.w + 0.7), trimMat);
    cornice.position.y = t.y + t.h / 2;
    tower.add(cornice);
  }

  // 4 yüzde parlayan saat kadranı
  const clockFaceMat = new THREE.MeshBasicMaterial({ color: 0xfffbeb });
  const clockOffsets = [
    [0, 21.2, 1.76, 0],
    [0, 21.2, -1.76, Math.PI],
    [1.76, 21.2, 0, Math.PI / 2],
    [-1.76, 21.2, 0, -Math.PI / 2],
  ];
  for (const [fx, fy, fz, ry] of clockOffsets) {
    const dial = new THREE.Mesh(new THREE.CircleGeometry(1.05, 16), clockFaceMat);
    dial.position.set(fx, fy, fz);
    dial.rotation.y = ry;
    tower.add(dial);
  }

  const spire = new THREE.Mesh(new THREE.ConeGeometry(1.9, 4.2, 8), roofMat);
  spire.position.y = 25.5;
  tower.add(spire);
  group.add(tower);

  group.add(
    buildStreetSignPost({
      x: -22,
      z: -18,
      rotY: Math.PI,
      line1: 'DOLMABAHÇE SARAYI',
      line2: 'SAAT KULESİ & SALTANAT KAPISI',
      accent: '#eab308',
    })
  );

  colliders.push({ x: x + 16, z, r: 22 });
  colliders.push({ x: x - 28, z: z - 6, r: 4.8 });
  return group;
}

/**
 * Beşiktaş: Dolmabahçe Camii (Klasik Kubbe + Çift Minare)
 */
function buildDolmabahceMosque({ x, z, colliders }) {
  const mosque = new THREE.Group();
  mosque.position.set(x, 0, z);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.7 });
  const domeMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55, metalness: 0.25 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.85, roughness: 0.2 });

  const hall = new THREE.Mesh(new THREE.BoxGeometry(22, 13, 22), stoneMat);
  hall.position.y = 6.5;
  hall.castShadow = false;
  mosque.add(hall);

  const dome = new THREE.Mesh(new THREE.SphereGeometry(9.6, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
  dome.position.y = 13;
  mosque.add(dome);

  const finial = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.22, 2.8, 8), goldMat);
  finial.position.y = 23.6;
  mosque.add(finial);

  // Çift ince minare
  for (const mx of [-12.2, 12.2]) {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.92, 27, 12), stoneMat);
    shaft.position.set(mx, 13.5, -9.5);
    shaft.castShadow = false;
    mosque.add(shaft);

    const balcony = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.0, 0.9, 12), stoneMat);
    balcony.position.set(mx, 21.5, -9.5);
    mosque.add(balcony);

    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.75, 5.2, 10), domeMat);
    cone.position.set(mx, 29.5, -9.5);
    mosque.add(cone);
  }

  mosque.add(
    buildStreetSignPost({
      x: 0,
      z: -16,
      rotY: Math.PI,
      line1: 'DOLMABAHÇE CAMİİ',
      line2: 'BEZMİALEM VALİDE SULTAN',
      accent: '#ffffff',
    })
  );

  colliders.push({ x, z, r: 14 });
  return mosque;
}

/**
 * Trabzonspor: Karadeniz Balıkçı Teknesi
 */
function buildFishingBoat(hullHex = 0x1d4ed8) {
  const boat = new THREE.Group();
  const hullMat = new THREE.MeshStandardMaterial({ color: hullHex, roughness: 0.6 });
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const cabinMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.5 });

  const hull = new THREE.Mesh(new THREE.BoxGeometry(7.6, 1.35, 2.7), hullMat);
  hull.position.y = 0.65;
  boat.add(hull);

  const bow = new THREE.Mesh(new THREE.ConeGeometry(1.5, 2.2, 4), hullMat);
  bow.rotation.z = -Math.PI / 2;
  bow.rotation.x = Math.PI / 4;
  bow.position.set(4.8, 0.72, 0);
  boat.add(bow);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.5, 1.9), cabinMat);
  cabin.position.set(-0.9, 1.9, 0);
  boat.add(cabin);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 3.4, 6), deckMat);
  mast.position.set(1.2, 2.7, 0);
  boat.add(mast);

  return boat;
}

/**
 * 4 Büyük Kulübün 3 kat genişletilmiş gerçek coğrafyasına uygun 3D dış çevre,
 * yeşil parklar, sokak satıcıları, resmi store'lar, akan trafik ve kıyı şeritlerini üretir.
 */
export function buildStadiumLandmarks({ stadium, colliders }) {
  const group = new THREE.Group();
  group.name = `Landmarks_${stadium.code}`;

  const animatedWaters = [];
  const animatedVehicles = [];
  const animatedBoats = [];
  const emissiveAccents = [];
  const interactiveSpots = [];

  const code = String(stadium.code || 'gs').toLowerCase();
  const primary = stadium.primary_color || '#a90432';
  const secondary = stadium.secondary_color || '#eab308';

  // Tüm stadyumlarda maç günü dış meydan yeme-içme büfeleri + simitçi / mısırcı / atkı tezgâhı
  const foodZone = buildFoodBeverageZone({ primary, secondary, colliders });
  group.add(foodZone.group);
  emissiveAccents.push(...foodZone.emissiveList);

  const vendorsZone = buildStreetVendorsZone({ primary, secondary, colliders });
  group.add(vendorsZone);

  interactiveSpots.push(
    {
      id: 'kofte',
      type: 'food',
      title: 'Maç Günü Köfte-Ekmek Büfesi',
      prompt: 'Köfte-Ekmek Al (+%45 Turbo Koşu)',
      pos: new THREE.Vector3(-25.5, 0, 113.5),
      radius: 7.2,
    },
    {
      id: 'coffee',
      type: 'food',
      title: 'Taraftar Kahve & İçecek Büfesi',
      prompt: 'Maç Günü Kahvesi Al (+%45 Turbo Koşu)',
      pos: new THREE.Vector3(25.5, 0, 113.5),
      radius: 7.2,
    }
  );

  if (code === 'gs') {
    // === GALATASARAY — RAMS PARK (3x Genişletilmiş TEM Otoyolu + Seyrantepe Metro + Aslanlı Yol + Vadi Orman Parkı) ===
    // 1. Geniş Çok Şeritli TEM Otoyolu (720m boyunca akan 18 araç + üst geçit tabelası)
    const highwayTex = createHighwayRoadTexture();
    highwayTex.repeat.set(1, 28);
    const highway = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 720),
      new THREE.MeshStandardMaterial({ map: highwayTex, roughness: 0.85 })
    );
    highway.rotation.x = -Math.PI / 2;
    highway.position.set(-132, 0.05, 0);
    highway.receiveShadow = true;
    group.add(highway);

    const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.65, roughness: 0.35 });
    for (const gx of [-115.6, -148.4, -132]) {
      const barrier = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1.0, 720), railMat);
      barrier.position.set(gx, 0.5, 0);
      group.add(barrier);
    }

    // TEM Otoyolu dev yeşil üst geçit tabelası
    const gantryBeam = new THREE.Mesh(new THREE.BoxGeometry(36, 1.2, 1.2), railMat);
    gantryBeam.position.set(-132, 10.5, 42);
    group.add(gantryBeam);
    for (const gx of [-149, -115]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.55, 10.8, 8), railMat);
      leg.position.set(gx, 5.4, 42);
      group.add(leg);
    }
    const temGantryTex = createLandmarkSign({
      title: 'TEM OTOYOLU (O-2) • SEYRANTEPE',
      subtitle: 'RAMS PARK • FSM KÖPRÜSÜ • MASLAK →',
      bg: '#065f46',
      accent: '#ffffff',
      width: 760,
      height: 160,
    });
    const temGantrySign = new THREE.Mesh(
      new THREE.PlaneGeometry(24, 4.4),
      new THREE.MeshBasicMaterial({ map: temGantryTex, side: THREE.DoubleSide })
    );
    temGantrySign.position.set(-132, 11.4, 42.7);
    group.add(temGantrySign);

    // Hareketli TEM Otoyolu 3D arabaları (18 araç, çift yönlü sürekli akan şeritler)
    const carColors = [0xe2e8f0, 0x1e293b, 0xdc2626, 0x2563eb, 0xf59e0b, 0x475569, 0x10b981];
    for (let i = 0; i < 18; i += 1) {
      const dir = i % 2 === 0 ? 1 : -1;
      const laneOffset = (i % 3) * 3.8 - 3.8;
      const laneX = dir > 0 ? -123.5 + laneOffset * 0.8 : -140.5 + laneOffset * 0.8;
      const car = build3DCar(carColors[i % carColors.length]);
      const startZ = -320 + i * 37;
      car.position.set(laneX, 0.06, startZ);
      car.rotation.y = dir > 0 ? 0 : Math.PI;
      group.add(car);
      animatedVehicles.push({
        mesh: car,
        axis: 'z',
        dir,
        speed: 24 + (i % 4) * 5.2,
        min: -340,
        max: 340,
      });
    }

    // 2. Geniş Yeşil Vadi / Orman Parkı & Taraftar Kamp Alanı (Doğu & Kuzey-Doğu)
    group.add(
      buildGreenParkZone({
        x: 168,
        z: -24,
        radiusX: 74,
        radiusZ: 88,
        title: 'SEYRANTEPE VADİ ORMAN PARKI',
        subtitle: 'TARAFTAR BULUŞMA & KAMP ALANI',
        primary: '#A90432',
        secondary: '#FDB912',
        colliders,
        treeCount: 30,
      })
    );

    // Güneyde ek yeşil taraftar bahçesi & Vadi İstanbul silüeti
    group.add(
      buildGreenParkZone({
        x: 138,
        z: 158,
        radiusX: 52,
        radiusZ: 44,
        title: 'ASLANLI PARK BAHÇESİ',
        subtitle: 'MAÇ ÖNCESİ DİNLENME ALANI',
        primary: '#A90432',
        secondary: '#FDB912',
        colliders,
        treeCount: 16,
      })
    );

    // Vadi İstanbul modern cam kule silüeti (PBR cam cephe)
    const modernPBR = getModernTowerPBR();
    const towerMat = new THREE.MeshStandardMaterial({
      map: modernPBR.map,
      bumpMap: modernPBR.bumpMap,
      bumpScale: 0.08,
      metalness: 0.65,
      roughness: 0.22,
    });
    for (const [tx, tz, tw, th] of [
      [-195, -145, 22, 54],
      [-185, -80, 18, 44],
      [-195, 130, 24, 48],
      [255, -140, 20, 42],
    ]) {
      const tMesh = new THREE.Mesh(new THREE.BoxGeometry(tw, th, tw), towerMat);
      tMesh.position.set(tx, th / 2, tz);
      group.add(tMesh);
    }

    // 2. SEYRANTEPE METRO Çıkış Kemeri
    const metroGroup = new THREE.Group();
    metroGroup.position.set(-54, 0, 96);
    metroGroup.rotation.y = 0.52;

    const metroFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.4 });
    const metroRedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 });

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(1.2, 5.2, 6.4), metroFrameMat);
    leftWall.position.set(-5.2, 2.6, 0);
    metroGroup.add(leftWall);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(1.2, 5.2, 6.4), metroFrameMat);
    rightWall.position.set(5.2, 2.6, 0);
    metroGroup.add(rightWall);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(12.2, 1.3, 7.2), metroRedMat);
    canopy.position.set(0, 5.5, 0);
    metroGroup.add(canopy);

    const tunnel = new THREE.Mesh(
      new THREE.PlaneGeometry(9.2, 4.8),
      new THREE.MeshBasicMaterial({ color: 0x05080f })
    );
    tunnel.position.set(0, 2.4, -2.5);
    metroGroup.add(tunnel);

    const metroSignTex = createLandmarkSign({
      title: 'M2  SEYRANTEPE METRO',
      subtitle: 'STADYUM ÇIKIŞI • ASLANLI YOL',
      bg: '#0c1936',
      accent: '#ef4444',
      width: 640,
      height: 150,
    });
    const metroSign = new THREE.Mesh(
      new THREE.PlaneGeometry(11.4, 2.3),
      new THREE.MeshBasicMaterial({ map: metroSignTex })
    );
    metroSign.position.set(0, 6.9, 3.62);
    metroGroup.add(metroSign);

    group.add(metroGroup);
    colliders.push({ x: -54, z: 96, r: 6.2 });

    // 3. ASLANLI YOL yürüyüş bandı
    const crimsonStrip = new THREE.Mesh(
      new THREE.BoxGeometry(8.2, 0.11, 34),
      new THREE.MeshStandardMaterial({ color: 0x7f1028, roughness: 0.78 })
    );
    crimsonStrip.position.set(0, 0.06, 95);
    group.add(crimsonStrip);

    for (const bx of [-4.4, 4.4]) {
      const goldTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.13, 34),
        new THREE.MeshStandardMaterial({ color: 0xfdb912, roughness: 0.5 })
      );
      goldTrim.position.set(bx, 0.07, 95);
      group.add(goldTrim);
    }

    // 4. GALATASARAY STORE
    const gsStore = buildClubStorePavilion({
      x: 46,
      z: 92,
      rotY: -0.45,
      title: 'GALATASARAY STORE',
      subtitle: 'GS STORE • RESMİ TARAFTAR MAĞAZASI',
      primary: '#A90432',
      secondary: '#FDB912',
    });
    group.add(gsStore.group);
    emissiveAccents.push(gsStore.glassMat);
    colliders.push({ x: 46, z: 92, r: 7.4 });
    interactiveSpots.push({
      id: 'store',
      type: 'store',
      title: 'GS Store',
      subtitle: 'Galatasaray Resmi Taraftar Mağazası',
      prompt: 'GS Store Giyim Vitrinini Aç',
      pos: new THREE.Vector3(42.5, 0, 99.5),
      radius: 8.5,
    });

    // 5. Modern eğimli dış kabuk payandaları
    const finMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.35 });
    for (let i = 0; i < 16; i += 1) {
      const a = (i / 16) * Math.PI * 2 + Math.PI / 16;
      const fx = Math.sin(a) * 67.2;
      const fz = -Math.cos(a) * 79.2;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 31, 3.2), finMat);
      fin.position.set(fx, 14.5, fz);
      fin.lookAt(0, 18, 0);
      fin.rotateX(0.14);
      group.add(fin);
    }
  } else if (code === 'fb') {
    // === FENERBAHÇE — ÜLKER STADYUMU (Kadıköy Şehir Dokusu + Apartmanlar + Cadde + Yoğurtçu Parkı + Dere + FENERBAHÇE STORE) ===
    // 1. FENERBAHÇE STORE
    const fbStore = buildClubStorePavilion({
      x: 46,
      z: 90,
      rotY: -0.48,
      title: 'FENERBAHÇE STORE',
      subtitle: 'FENERİUM • MARATON ANA MAĞAZA',
      primary: '#002D72',
      secondary: '#FFED00',
    });
    group.add(fbStore.group);
    emissiveAccents.push(fbStore.glassMat);
    colliders.push({ x: 46, z: 90, r: 7.5 });
    interactiveSpots.push({
      id: 'store',
      type: 'store',
      title: 'Fenerium',
      subtitle: 'Fenerbahçe Resmi Taraftar Mağazası',
      prompt: 'Fenerium Giyim Vitrinini Aç',
      pos: new THREE.Vector3(42.2, 0, 97.6),
      radius: 8.5,
    });

    // 2. Geniş Kadıköy Şehir Caddeleri (Bağdat / Recep Peker Caddesi & Kafe Sokağı)
    const avenueTex = createHighwayRoadTexture();
    avenueTex.repeat.set(1, 24);
    const avenue = new THREE.Mesh(
      new THREE.PlaneGeometry(20, 620),
      new THREE.MeshStandardMaterial({ map: avenueTex, roughness: 0.86 })
    );
    avenue.rotation.x = -Math.PI / 2;
    avenue.rotation.z = Math.PI / 2;
    avenue.position.set(0, 0.05, 144);
    group.add(avenue);

    // Kadıköy Kuzey-Güney yan caddesi (Batı)
    const westStreet = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 460),
      new THREE.MeshStandardMaterial({ map: avenueTex, roughness: 0.86 })
    );
    westStreet.rotation.x = -Math.PI / 2;
    westStreet.position.set(-124, 0.05, 10);
    group.add(westStreet);

    const cityCarColors = [0xf59e0b, 0x3b82f6, 0xe2e8f0, 0x1e293b, 0xef4444, 0x10b981];
    for (let i = 0; i < 12; i += 1) {
      const dir = i % 2 === 0 ? 1 : -1;
      const car = build3DCar(cityCarColors[i % cityCarColors.length]);
      car.position.set(-260 + i * 46, 0.06, dir > 0 ? 148 : 140);
      car.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
      group.add(car);
      animatedVehicles.push({
        mesh: car,
        axis: 'x',
        dir,
        speed: 14 + (i % 3) * 3.5,
        min: -290,
        max: 290,
      });
    }

    // 3. Canlı Renkli Kadıköy Apartmanları & Zemin Kat Kafeleri (Tente + Işıklı Pencere)
    const aptPalette = ['#c85a3a', '#f2e6d0', '#f0d68a', '#d97b54', '#93c5fd'];
    const aptCoords = [
      [-175, 174, 20, 24, 14],
      [-142, 174, 18, 28, 14],
      [-104, 174, 18, 22, 14],
      [-68, 174, 20, 26, 14],
      [-34, 174, 16, 20, 14],
      [34, 174, 18, 24, 14],
      [68, 174, 18, 28, 14],
      [104, 174, 18, 22, 14],
      [-152, -74, 16, 24, 16],
      [-152, -32, 16, 20, 16],
      [-152, 18, 16, 26, 16],
      [-152, 62, 16, 22, 16],
      [-152, 102, 16, 24, 16],
    ];
    const cafeAwningTex = createAwningTexture('#002D72', '#FFED00');
    const cafeAwningMat = new THREE.MeshStandardMaterial({ map: cafeAwningTex, roughness: 0.6 });
    aptCoords.forEach(([ax, az, aw, ah, ad], idx) => {
      const pbr = getApartmentFacadePBR(aptPalette[idx % aptPalette.length]);
      const sideMat = new THREE.MeshStandardMaterial({ color: aptPalette[idx % aptPalette.length], roughness: 0.85 });
      const frontMat = new THREE.MeshStandardMaterial({
        map: pbr.map,
        bumpMap: pbr.bumpMap,
        bumpScale: 0.12,
        emissive: 0xffd97d,
        emissiveMap: pbr.emissiveMap,
        emissiveIntensity: 0.1,
        roughness: 0.72,
      });
      emissiveAccents.push(frontMat);
      const bldg = new THREE.Mesh(new THREE.BoxGeometry(aw, ah, ad), [
        frontMat,
        frontMat,
        sideMat,
        sideMat,
        frontMat,
        frontMat,
      ]);
      bldg.position.set(ax, ah / 2, az);
      group.add(bldg);
      colliders.push({ x: ax, z: az, r: Math.max(aw, ad) * 0.52 });

      // Zemin kat Kadıköy Kafe tenteleri
      if (az > 160 && idx % 2 === 0) {
        const awning = new THREE.Mesh(new THREE.BoxGeometry(aw * 0.78, 0.16, 3.2), cafeAwningMat);
        awning.position.set(ax, 3.5, az - ad / 2 - 1.5);
        awning.rotation.x = -0.25;
        group.add(awning);
      }
    });

    // 4. BÜYÜK YOĞURTÇU PARKI Yeşil Alanı & Taraftar Kampı (Doğu hattı) + KURBAĞALIDERE & KÖPRÜ
    group.add(
      buildGreenParkZone({
        x: 152,
        z: 58,
        radiusX: 54,
        radiusZ: 68,
        title: 'YOĞURTÇU PARKI',
        subtitle: 'KADIKÖY TARAFTAR BULUŞMA PARKI',
        primary: '#002D72',
        secondary: '#FFED00',
        colliders,
        treeCount: 24,
      })
    );

    // Kurbağalıdere Deresi (x = 222) + Güney ufukta canlı Marmara Denizi
    const stream = buildWaterPlane({ x: 222, z: 20, width: 22, depth: 780, colorHex: 0x1488cc });
    group.add(stream.mesh);
    animatedWaters.push(stream);

    const marmaraSea = buildWaterPlane({ x: 0, z: 1620, width: 3200, depth: 2400, colorHex: 0x0a6ebd });
    group.add(marmaraSea.mesh);
    animatedWaters.push(marmaraSea);

    // Kurbağalıdere Yaya & Araç Köprüsü (z = 144 ve z = 58)
    const bridgeDeckMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 });
    const bridgeArchMat = new THREE.MeshStandardMaterial({ color: 0x002d72, roughness: 0.45, metalness: 0.4 });
    for (const bz of [58, 144]) {
      const bridge = new THREE.Group();
      bridge.position.set(222, 0, bz);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(30, 0.85, 11), bridgeDeckMat);
      deck.position.y = 0.45;
      bridge.add(deck);

      for (const rz of [-5.2, 5.2]) {
        const arch = new THREE.Mesh(new THREE.TorusGeometry(13.5, 0.42, 8, 20, Math.PI), bridgeArchMat);
        arch.position.set(0, 0.5, rz);
        bridge.add(arch);
      }
      group.add(bridge);
    }

    // Dere ötesinde ek yeşil sahil parkı
    group.add(
      buildGreenParkZone({
        x: 278,
        z: 48,
        radiusX: 44,
        radiusZ: 64,
        title: 'MODA SAHİL PARKI',
        subtitle: 'KURBAĞALIDERE DOĞU YAKASI',
        primary: '#002D72',
        secondary: '#FFED00',
        colliders,
        treeCount: 16,
      })
    );

    // Sarı-Lacivert köşeli dış cephe pilonları
    const navyPylonMat = new THREE.MeshStandardMaterial({ color: 0x002d72, roughness: 0.45, metalness: 0.3 });
    const yellowTrimMat = new THREE.MeshStandardMaterial({ color: 0xffed00, roughness: 0.4 });
    for (const [cx, cz] of [
      [-52, -60],
      [52, -60],
      [-52, 60],
      [52, 60],
    ]) {
      const pylon = new THREE.Mesh(new THREE.BoxGeometry(6.8, 30.5, 6.8), navyPylonMat);
      pylon.position.set(cx, 15.25, cz);
      group.add(pylon);

      const stripe = new THREE.Mesh(new THREE.BoxGeometry(7.2, 2.2, 7.2), yellowTrimMat);
      stripe.position.set(cx, 27.5, cz);
      group.add(stripe);
    }

    group.add(
      buildStreetSignPost({
        x: -14,
        z: 96,
        rotY: 0.25,
        line1: 'KADIKÖY • BAĞDAT CAD.',
        line2: 'YOĞURTÇU PARKI & DERE KENARI →',
        accent: '#ffed00',
      })
    );
  } else if (code === 'bjk') {
    // === BEŞİKTAŞ — TÜPRAŞ STADYUMU (Canlı Mavi Boğaz 2600m+ Ufka Kadar + Vapurlar + T1 Tramvay + Dolmabahçe Sarayı & Saat Kulesi + Camii + Maçka & KüçükÇiftlik Park) ===
    // 1. Canlı Parlak Deniz Mavisi Boğaz (z = 146 rıhtımdan z = 2746 ufka kadar!)
    const bosphorus = buildWaterPlane({ x: 0, z: 1446, width: 3200, depth: 2600, colorHex: 0x0a6ebd });
    group.add(bosphorus.mesh);
    animatedWaters.push(bosphorus);

    // 3 adet hareketli Şehir Hatları Vapuru (Boğazda çift yönlü)
    const ferry1 = buildBosphorusFerry();
    ferry1.position.set(-140, -0.05, 194);
    group.add(ferry1);
    animatedBoats.push({ mesh: ferry1, speed: 7.4, minX: -480, maxX: 480 });

    const ferry2 = buildBosphorusFerry();
    ferry2.position.set(160, -0.05, 265);
    ferry2.rotation.y = Math.PI;
    group.add(ferry2);
    animatedBoats.push({ mesh: ferry2, speed: -6.0, minX: -480, maxX: 480 });

    const ferry3 = buildBosphorusFerry();
    ferry3.position.set(-40, -0.05, 390);
    group.add(ferry3);
    animatedBoats.push({ mesh: ferry3, speed: 5.2, minX: -560, maxX: 560 });

    // Dolmabahçe taş rıhtım duvarı & uzun ağaçlı sahil yolu
    const quayWall = new THREE.Mesh(
      new THREE.BoxGeometry(720, 2.2, 3.2),
      new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.8 })
    );
    quayWall.position.set(0, 0.2, 146);
    group.add(quayWall);

    const promenade = new THREE.Mesh(
      new THREE.BoxGeometry(700, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.82 })
    );
    promenade.position.set(0, 0.08, 136);
    group.add(promenade);

    // T1 Kabataş–Bağcılar Tramvay Hattı (Raylar + Hareketli T1 Tramvayı)
    const railMetal = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.75, roughness: 0.3 });
    for (const rz of [131.6, 133.4]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(680, 0.08, 0.14), railMetal);
      rail.position.set(0, 0.14, rz);
      group.add(rail);
    }

    const t1Tram = buildT1Tram();
    t1Tram.position.set(-180, 0.12, 132.5);
    group.add(t1Tram);
    animatedVehicles.push({
      mesh: t1Tram,
      axis: 'x',
      dir: 1,
      speed: 14.5,
      min: -320,
      max: 320,
    });

    const railMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.3 });
    for (let rx = -310; rx <= 310; rx += 14) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 6), railMat);
      post.position.set(rx, 0.75, 144.8);
      group.add(post);
    }
    const topRail = new THREE.Mesh(new THREE.BoxGeometry(624, 0.1, 0.12), railMat);
    topRail.position.set(0, 1.3, 144.8);
    group.add(topRail);

    // Dolmabahçe ağaçlı sahil yolu çınarları
    for (const tx of [-210, -165, -96, -62, 62, 96, 165, 210]) {
      group.add(buildParkTree(tx, 124, 1.25));
      colliders.push({ x: tx, z: 124, r: 1.1 });
    }

    group.add(
      buildStreetSignPost({
        x: -22,
        z: 123,
        rotY: 0,
        line1: 'DOLMABAHÇE CADDESİ • T1 TRAMVAY',
        line2: 'BOĞAZ SAHİL YOLU • KABATAŞ →',
        accent: '#ffffff',
      })
    );

    // 2. DOLMABAHÇE SARAYI & SAAT KULESİ (Güney-Doğu) + DOLMABAHÇE CAMİİ (Güney-Batı)
    group.add(buildDolmabahcePalaceAndClockTower({ x: 168, z: 112, colliders }));
    group.add(buildDolmabahceMosque({ x: -146, z: 112, colliders }));

    // 3. MAÇKA DEMOKRASİ PARKI (Kuzey-Batı) & KÜÇÜKÇİFTLİK PARK (Kuzey)
    group.add(
      buildGreenParkZone({
        x: -176,
        z: -132,
        radiusX: 74,
        radiusZ: 68,
        title: 'MAÇKA DEMOKRASİ PARKI',
        subtitle: 'BEŞİKTAŞ TARAFTAR BULUŞMA PARKI',
        primary: '#111111',
        secondary: '#FFFFFF',
        colliders,
        treeCount: 28,
      })
    );

    group.add(
      buildGreenParkZone({
        x: 18,
        z: -195,
        radiusX: 72,
        radiusZ: 54,
        title: 'KÜÇÜKÇİFTLİK PARK',
        subtitle: 'AÇIK HAVA ETKİNLİK & YEŞİL PARK',
        primary: '#111111',
        secondary: '#FFFFFF',
        colliders,
        treeCount: 20,
      })
    );

    // 2. Açık taş tonlu oval dış cephe kemerleri
    const stoneMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.78 });
    const archCount = 24;
    for (let i = 0; i < archCount; i += 1) {
      const a = (i / archCount) * Math.PI * 2;
      const ax = Math.sin(a) * 65.8;
      const az = -Math.cos(a) * 77.8;

      const archCol = new THREE.Mesh(new THREE.BoxGeometry(2.1, 12.5, 1.8), stoneMat);
      archCol.position.set(ax, 6.25, az);
      archCol.lookAt(0, 6.25, 0);
      group.add(archCol);

      const archTop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 8.2), stoneMat);
      archTop.position.set(ax, 12.6, az);
      archTop.lookAt(0, 12.6, 0);
      group.add(archTop);
    }

    // 3. BEŞİKTAŞ STORE
    const bjkStore = buildClubStorePavilion({
      x: 46,
      z: 90,
      rotY: -0.45,
      title: 'BEŞİKTAŞ STORE',
      subtitle: 'KARTAL YUVASI • DOLMABAHÇE',
      primary: '#111111',
      secondary: '#FFFFFF',
    });
    group.add(bjkStore.group);
    emissiveAccents.push(bjkStore.glassMat);
    colliders.push({ x: 46, z: 90, r: 7.4 });
    interactiveSpots.push({
      id: 'store',
      type: 'store',
      title: 'Kartal Yuvası',
      subtitle: 'Beşiktaş Resmi Taraftar Mağazası',
      prompt: 'Kartal Yuvası Giyim Vitrinini Aç',
      pos: new THREE.Vector3(42.5, 0, 97.5),
      radius: 8.5,
    });
  } else {
    // === TRABZONSPOR — PAPARA PARK (Canlı Mavi Karadeniz 2600m+ Ufka Kadar + Dalgakıran + Balıkçı Tekneleri + Uzun Akyazı Sahil Parkı) ===
    // 1. Canlı Parlak Deniz Mavisi Karadeniz (z = -138 dalgakırandan z = -2738 ufka kadar!)
    const blackSea = buildWaterPlane({ x: 0, z: -1438, width: 3200, depth: 2600, colorHex: 0x0a6ebd });
    group.add(blackSea.mesh);
    animatedWaters.push(blackSea);

    // 5 hareketli Karadeniz Balıkçı Teknesi
    const boatColors = [0x800020, 0x0284c7, 0xdc2626, 0x0f766e, 0xeab308];
    for (let b = 0; b < 5; b += 1) {
      const boat = buildFishingBoat(boatColors[b % boatColors.length]);
      const dir = b % 2 === 0 ? 1 : -1;
      boat.position.set(-220 + b * 115, -0.08, -172 - b * 24);
      boat.rotation.y = dir > 0 ? 0 : Math.PI;
      group.add(boat);
      animatedBoats.push({
        mesh: boat,
        speed: dir * (4.2 + (b % 3) * 1.4),
        minX: -360,
        maxX: 360,
      });
    }

    // Uzun Akyazı Sahil Yürüyüş Yolu (640m)
    const coastalPath = new THREE.Mesh(
      new THREE.BoxGeometry(640, 0.16, 14),
      new THREE.MeshStandardMaterial({ color: 0x2d3748, roughness: 0.84 })
    );
    coastalPath.position.set(0, 0.08, -124);
    group.add(coastalPath);

    // Uzun Kayalık Dalgakıran / Kıyı Şeridi
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.92, flatShading: true });
    for (let rx = -300; rx <= 300; rx += 8.5) {
      const radius = 2.4 + ((Math.abs(rx) * 13) % 15) * 0.14;
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(radius, 0), rockMat);
      rock.position.set(rx, 0.55, -138 - ((Math.abs(rx) % 3) * 1.6));
      rock.scale.set(1.35, 0.72, 1.2);
      rock.rotation.set(rx * 0.1, rx * 0.2, 0);
      group.add(rock);
    }

    group.add(
      buildStreetSignPost({
        x: 24,
        z: -114,
        rotY: Math.PI,
        line1: 'KARADENİZ SAHİL YOLU',
        line2: 'AKYAZI SAHİL YEŞİL PARKI & DALGAKIRAN',
        accent: '#38bdf8',
      })
    );

    // Uzun Akyazı Sahil Yeşil Parkı & Taraftar Kamp Alanları (Doğu ve Batı sahil boyunca!)
    group.add(
      buildGreenParkZone({
        x: 168,
        z: -48,
        radiusX: 72,
        radiusZ: 64,
        title: 'AKYAZI DOĞU SAHİL PARKI',
        subtitle: 'BORDO MAVİ TARAFTAR KAMP ALANI',
        primary: '#800020',
        secondary: '#38BDF8',
        colliders,
        treeCount: 26,
      })
    );

    group.add(
      buildGreenParkZone({
        x: -168,
        z: -48,
        radiusX: 72,
        radiusZ: 64,
        title: 'AKYAZI BATI SAHİL PARKI',
        subtitle: 'KARADENİZ YÜRÜYÜŞ & PİKNİK ALANI',
        primary: '#800020',
        secondary: '#38BDF8',
        colliders,
        treeCount: 24,
      })
    );

    // 2. Beyaz Dalgalı Membran Çatı Vurgusu
    const membraneMat = new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      roughness: 0.35,
      metalness: 0.1,
    });
    const waveSegs = 32;
    for (let i = 0; i < waveSegs; i += 1) {
      const a = (i / waveSegs) * Math.PI * 2;
      const waveY = 32.6 + Math.sin(a * 6) * 2.1;
      const wx = Math.sin(a) * 63.5;
      const wz = -Math.cos(a) * 75.5;
      const arch = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.4, 14.5), membraneMat);
      arch.position.set(wx, waveY, wz);
      arch.lookAt(0, waveY, 0);
      group.add(arch);
    }

    // 3. TRABZONSPOR STORE
    const tsStore = buildClubStorePavilion({
      x: -46,
      z: 90,
      rotY: 0.45,
      title: 'TRABZONSPOR STORE',
      subtitle: 'TS CLUB • AKYAZI RESMİ MAĞAZA',
      primary: '#800020',
      secondary: '#38BDF8',
    });
    group.add(tsStore.group);
    emissiveAccents.push(tsStore.glassMat);
    colliders.push({ x: -46, z: 90, r: 7.4 });
    interactiveSpots.push({
      id: 'store',
      type: 'store',
      title: 'TS Club',
      subtitle: 'Trabzonspor Resmi Taraftar Mağazası',
      prompt: 'TS Club Giyim Vitrinini Aç',
      pos: new THREE.Vector3(-42.5, 0, 97.5),
      radius: 8.5,
    });
  }

  return {
    group,
    animatedWaters,
    animatedVehicles,
    animatedBoats,
    emissiveAccents,
    interactiveSpots,
  };
}
