import * as THREE from 'three';

const cache = new Map();

function seededRand(seedInit) {
  let s = seedInit >>> 0;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return { canvas: c, ctx: c.getContext('2d') };
}

function toTexture(canvas, { repeatX = 1, repeatY = 1, isColor = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  return tex;
}

/**
 * Gerçekçi asfalt yol PBR seti (map + bumpMap)
 */
export function getAsphaltPBR(repeatX = 56, repeatY = 56) {
  const key = `asphalt_${repeatX}_${repeatY}`;
  if (cache.has(key)) return cache.get(key);

  const { canvas: cMap, ctx: m } = makeCanvas(512, 512);
  const { canvas: cBump, ctx: b } = makeCanvas(512, 512);
  const rand = seededRand(1013);

  m.fillStyle = '#24272e';
  m.fillRect(0, 0, 512, 512);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, 512, 512);

  // Mikro agrega taş dokusu
  for (let i = 0; i < 16000; i += 1) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = rand();
    m.fillStyle = v > 0.55 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.12)';
    m.fillRect(x, y, 2, 2);

    const bv = Math.floor(95 + v * 70);
    b.fillStyle = `rgb(${bv},${bv},${bv})`;
    b.fillRect(x, y, 2, 2);
  }

  // Hafif asfalt aşınma izleri ve ince derz çizgileri
  m.strokeStyle = 'rgba(0, 0, 0, 0.22)';
  m.lineWidth = 1.5;
  b.strokeStyle = '#383838';
  b.lineWidth = 2;
  for (let i = 0; i < 6; i += 1) {
    const sx = rand() * 512;
    const sy = rand() * 512;
    m.beginPath();
    b.beginPath();
    m.moveTo(sx, sy);
    b.moveTo(sx, sy);
    let cx = sx;
    let cy = sy;
    for (let s = 0; s < 5; s += 1) {
      cx += (rand() - 0.5) * 70;
      cy += (rand() - 0.5) * 70;
      m.lineTo(cx, cy);
      b.lineTo(cx, cy);
    }
    m.stroke();
    b.stroke();
  }

  const pair = {
    map: toTexture(cMap, { repeatX, repeatY, isColor: true }),
    bumpMap: toTexture(cBump, { repeatX, repeatY, isColor: false }),
  };
  cache.set(key, pair);
  return pair;
}

/**
 * Gerçekçi Arnavut kaldırımı / parke taşı yürüyüş yolu PBR seti
 */
export function getCobblestonePBR(repeatX = 8, repeatY = 18) {
  const key = `cobble_${repeatX}_${repeatY}`;
  if (cache.has(key)) return cache.get(key);

  const { canvas: cMap, ctx: m } = makeCanvas(512, 512);
  const { canvas: cBump, ctx: b } = makeCanvas(512, 512);
  const rand = seededRand(2049);

  // Derz harcı tabanı
  m.fillStyle = '#2b2e35';
  m.fillRect(0, 0, 512, 512);
  b.fillStyle = '#282828';
  b.fillRect(0, 0, 512, 512);

  const rows = 16;
  const cols = 10;
  const rowH = 512 / rows;
  const colW = 512 / cols;

  for (let r = 0; r < rows; r += 1) {
    const offset = r % 2 === 0 ? 0 : colW * 0.5;
    for (let c = -1; c <= cols; c += 1) {
      const px = c * colW + offset + 2.5;
      const py = r * rowH + 2.5;
      const pw = colW - 5;
      const ph = rowH - 5;

      const shade = Math.floor(108 + (rand() - 0.5) * 34);
      const warm = Math.floor((rand() - 0.5) * 14);
      m.fillStyle = `rgb(${shade + warm}, ${shade + Math.floor(warm * 0.5)}, ${shade - 4})`;
      m.fillRect(px, py, pw, ph);

      // Üst kenar ışık vurgusu
      m.fillStyle = 'rgba(255,255,255,0.12)';
      m.fillRect(px, py, pw, 3);

      const bv = Math.floor(185 + rand() * 50);
      b.fillStyle = `rgb(${bv},${bv},${bv})`;
      b.fillRect(px, py, pw, ph);
    }
  }

  const pair = {
    map: toTexture(cMap, { repeatX, repeatY, isColor: true }),
    bumpMap: toTexture(cBump, { repeatX, repeatY, isColor: false }),
  };
  cache.set(key, pair);
  return pair;
}

/**
 * Gerçekçi doğal park çimi PBR seti
 */
export function getGrassPBR(repeatX = 12, repeatY = 12) {
  const key = `grass_${repeatX}_${repeatY}`;
  if (cache.has(key)) return cache.get(key);

  const { canvas: cMap, ctx: m } = makeCanvas(512, 512);
  const { canvas: cBump, ctx: b } = makeCanvas(512, 512);
  const rand = seededRand(3077);

  m.fillStyle = '#255c2e';
  m.fillRect(0, 0, 512, 512);
  b.fillStyle = '#707070';
  b.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 18000; i += 1) {
    const x = rand() * 512;
    const y = rand() * 512;
    const len = 3 + rand() * 6;
    const gTone = Math.floor(82 + rand() * 64);
    const rTone = Math.floor(28 + rand() * 34);
    const bTone = Math.floor(24 + rand() * 24);
    m.fillStyle = `rgb(${rTone},${gTone},${bTone})`;
    m.fillRect(x, y, 2, len);

    const bv = Math.floor(90 + rand() * 120);
    b.fillStyle = `rgb(${bv},${bv},${bv})`;
    b.fillRect(x, y, 2, len);
  }

  const pair = {
    map: toTexture(cMap, { repeatX, repeatY, isColor: true }),
    bumpMap: toTexture(cBump, { repeatX, repeatY, isColor: false }),
  };
  cache.set(key, pair);
  return pair;
}

/**
 * Gerçekçi renkli İstanbul / Trabzon apartman cephesi PBR seti
 * (pencereler, balkon çıkıntıları, renkli zemin kat kafe/dükkan tenteleri, gece ışıklı pencere emissiveMap)
 */
export function getApartmentFacadePBR(wallHex = '#e6c79c') {
  const key = `apt_${wallHex}`;
  if (cache.has(key)) return cache.get(key);

  const { canvas: cMap, ctx: m } = makeCanvas(512, 512);
  const { canvas: cBump, ctx: b } = makeCanvas(512, 512);
  const { canvas: cEmissive, ctx: e } = makeCanvas(512, 512);
  const rand = seededRand(wallHex.charCodeAt(1) * 97 + wallHex.charCodeAt(3) * 13);

  m.fillStyle = wallHex;
  m.fillRect(0, 0, 512, 512);
  b.fillStyle = '#c8c8c8';
  b.fillRect(0, 0, 512, 512);
  e.fillStyle = '#000000';
  e.fillRect(0, 0, 512, 512);

  // İnce sıcak sıva dokusu
  for (let i = 0; i < 3600; i += 1) {
    m.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.045)';
    m.fillRect(rand() * 512, rand() * 512, 3, 3);
  }

  // Üst çatı kornişi / kiremit silmesi
  m.fillStyle = '#7c2d12';
  m.fillRect(0, 0, 512, 14);
  m.fillStyle = 'rgba(255,255,255,0.22)';
  m.fillRect(0, 14, 512, 5);

  const awningColors = [
    ['#dc2626', '#fef3c7'],
    ['#0284c7', '#f8fafc'],
    ['#15803d', '#fef9c3'],
    ['#d97706', '#ffffff'],
    ['#7c3aed', '#f8fafc'],
  ];
  const [awnA, awnB] = awningColors[Math.floor(rand() * awningColors.length)];

  // Katlar (en alt kat renkli kafe/dükkan vitrini + tente, üst 5 kat balkonlu pencereler)
  const floors = 6;
  const fh = 512 / floors;
  for (let f = 0; f < floors; f += 1) {
    const fy = f * fh;
    m.fillStyle = 'rgba(0,0,0,0.12)';
    m.fillRect(0, fy, 512, 4);
    b.fillStyle = '#ffffff';
    b.fillRect(0, fy, 512, 5);

    if (f === floors - 1) {
      // Zemin kat kafe/dükkan vitrini & renkli çizgili tente
      m.fillStyle = '#1f2937';
      m.fillRect(0, fy + 4, 512, fh - 4);
      for (let s = 0; s < 16; s += 1) {
        m.fillStyle = s % 2 === 0 ? awnA : awnB;
        m.fillRect(s * 32, fy + 4, 32, 22);
      }
      // Sıcak dükkan vitrin camları
      for (let col = 0; col < 3; col += 1) {
        const sx = 22 + col * 164;
        m.fillStyle = '#fde68a';
        m.fillRect(sx, fy + 30, 140, fh - 38);
        e.fillStyle = '#ffcf70';
        e.fillRect(sx, fy + 30, 140, fh - 38);
      }
      continue;
    }

    const cols = 4;
    const cw = 512 / cols;
    for (let c = 0; c < cols; c += 1) {
      const wx = c * cw + 20;
      const wy = fy + 16;
      const ww = cw - 40;
      const wh = fh - 28;

      b.fillStyle = '#303030';
      b.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);

      // Beyaz/krem pencere sövesi
      m.fillStyle = '#f8fafc';
      m.fillRect(wx - 4, wy - 4, ww + 8, wh + 8);
      m.fillStyle = '#272b33';
      m.fillRect(wx - 2, wy - 2, ww + 4, wh + 4);

      const isLit = rand() < 0.44;
      const grad = m.createLinearGradient(wx, wy, wx, wy + wh);
      if (isLit) {
        grad.addColorStop(0, '#fef3c7');
        grad.addColorStop(1, '#f59e0b');
        e.fillStyle = '#ffd67a';
        e.fillRect(wx, wy, ww, wh);
      } else {
        grad.addColorStop(0, '#4f6d8a');
        grad.addColorStop(0.55, '#2b3e52');
        grad.addColorStop(1, '#1a2634');
      }
      m.fillStyle = grad;
      m.fillRect(wx, wy, ww, wh);

      // Pencere kayıtları
      m.fillStyle = 'rgba(255,255,255,0.72)';
      m.fillRect(wx + ww / 2 - 1.5, wy, 3, wh);
      m.fillRect(wx, wy + wh * 0.45, ww, 2.5);

      // Balkon çıkıntısı ve demir korkuluk
      if (c % 2 === 1) {
        m.fillStyle = '#e2e8f0';
        m.fillRect(wx - 8, wy + wh - 8, ww + 16, 12);
        m.fillStyle = '#334155';
        m.fillRect(wx - 7, wy + wh - 16, ww + 14, 9);
        b.fillStyle = '#f5f5f5';
        b.fillRect(wx - 8, wy + wh - 16, ww + 16, 20);
      }
    }
  }

  const pair = {
    map: toTexture(cMap, { repeatX: 1, repeatY: 1, isColor: true }),
    bumpMap: toTexture(cBump, { repeatX: 1, repeatY: 1, isColor: false }),
    emissiveMap: toTexture(cEmissive, { repeatX: 1, repeatY: 1, isColor: true }),
  };
  cache.set(key, pair);
  return pair;
}

/**
 * Dolmabahçe / Beşiktaş tarihi fildişi-altın kesme taş & kemerli cephe PBR seti
 */
export function getHistoricStoneFacadePBR() {
  const key = 'historic_stone_facade';
  if (cache.has(key)) return cache.get(key);

  const { canvas: cMap, ctx: m } = makeCanvas(512, 512);
  const { canvas: cBump, ctx: b } = makeCanvas(512, 512);
  const { canvas: cEmissive, ctx: e } = makeCanvas(512, 512);

  m.fillStyle = '#f4ecda';
  m.fillRect(0, 0, 512, 512);
  b.fillStyle = '#c0c0c0';
  b.fillRect(0, 0, 512, 512);
  e.fillStyle = '#000000';
  e.fillRect(0, 0, 512, 512);

  // Altın bezemeli yatay kornişler
  m.fillStyle = '#d4af37';
  m.fillRect(0, 0, 512, 12);
  m.fillRect(0, 250, 512, 10);

  // Kesme taş blok derzleri
  m.strokeStyle = 'rgba(130, 110, 78, 0.24)';
  m.lineWidth = 2;
  b.strokeStyle = '#555555';
  b.lineWidth = 3;
  for (let y = 0; y < 512; y += 32) {
    m.beginPath();
    b.beginPath();
    m.moveTo(0, y);
    b.moveTo(0, y);
    m.lineTo(512, y);
    b.lineTo(512, y);
    m.stroke();
    b.stroke();
    const off = (y / 32) % 2 === 0 ? 0 : 32;
    for (let x = off; x < 512; x += 64) {
      m.beginPath();
      b.beginPath();
      m.moveTo(x, y);
      b.moveTo(x, y);
      m.lineTo(x, y + 32);
      b.lineTo(x, y + 32);
      m.stroke();
      b.stroke();
    }
  }

  // Neoklasik kemerli yüksek pencereler (2 kat x 4 pencere)
  for (let row = 0; row < 2; row += 1) {
    const baseY = row * 256 + 44;
    for (let col = 0; col < 4; col += 1) {
      const cx = col * 128 + 64;
      const lit = (row + col) % 2 === 0;
      m.fillStyle = lit ? '#fde68a' : '#2c3d52';
      b.fillStyle = '#252525';
      m.beginPath();
      b.beginPath();
      m.arc(cx, baseY + 34, 30, Math.PI, 0);
      b.arc(cx, baseY + 34, 30, Math.PI, 0);
      m.lineTo(cx + 30, baseY + 158);
      b.lineTo(cx + 30, baseY + 158);
      m.lineTo(cx - 30, baseY + 158);
      b.lineTo(cx - 30, baseY + 158);
      m.closePath();
      b.closePath();
      m.fill();
      b.fill();

      if (lit) {
        e.fillStyle = '#ffd98a';
        e.beginPath();
        e.arc(cx, baseY + 34, 28, Math.PI, 0);
        e.lineTo(cx + 28, baseY + 156);
        e.lineTo(cx - 28, baseY + 156);
        e.closePath();
        e.fill();
      }

      // Altın-fildişi taş kemer pervazı
      m.strokeStyle = '#e5cfa0';
      m.lineWidth = 6;
      m.stroke();
    }
  }

  const pair = {
    map: toTexture(cMap, { repeatX: 1, repeatY: 1, isColor: true }),
    bumpMap: toTexture(cBump, { repeatX: 1, repeatY: 1, isColor: false }),
    emissiveMap: toTexture(cEmissive, { repeatX: 1, repeatY: 1, isColor: true }),
  };
  cache.set(key, pair);
  return pair;
}

/**
 * Modern açık mavi cam & alüminyum ofis kulesi PBR seti (Seyrantepe / Skyland / Vadistanbul)
 */
export function getModernTowerPBR() {
  const key = 'modern_tower_pbr';
  if (cache.has(key)) return cache.get(key);

  const { canvas: cMap, ctx: m } = makeCanvas(512, 512);
  const { canvas: cBump, ctx: b } = makeCanvas(512, 512);
  const { canvas: cEmissive, ctx: e } = makeCanvas(512, 512);
  const rand = seededRand(7741);

  m.fillStyle = '#38bdf8';
  m.fillRect(0, 0, 512, 512);
  b.fillStyle = '#606060';
  b.fillRect(0, 0, 512, 512);
  e.fillStyle = '#000000';
  e.fillRect(0, 0, 512, 512);

  const floors = 8;
  const cols = 8;
  const fh = 512 / floors;
  const cw = 512 / cols;

  for (let f = 0; f < floors; f += 1) {
    for (let c = 0; c < cols; c += 1) {
      const x = c * cw + 3;
      const y = f * fh + 6;
      const w = cw - 6;
      const h = fh - 12;

      const lit = rand() < 0.36;
      const g = m.createLinearGradient(x, y, x + w, y + h);
      if (lit) {
        g.addColorStop(0, '#fef3c7');
        g.addColorStop(1, '#93c5fd');
        e.fillStyle = '#ffe18c';
        e.fillRect(x, y, w, h);
      } else {
        g.addColorStop(0, '#7dd3fc');
        g.addColorStop(0.5, '#3b82f6');
        g.addColorStop(1, '#1d4ed8');
      }
      m.fillStyle = g;
      m.fillRect(x, y, w, h);

      b.fillStyle = '#303030';
      b.fillRect(x, y, w, h);
    }
    // Parlak gümüş alüminyum kat kuşağı
    m.fillStyle = '#cbd5e1';
    m.fillRect(0, f * fh, 512, 6);
    b.fillStyle = '#e8e8e8';
    b.fillRect(0, f * fh, 512, 6);
  }

  const pair = {
    map: toTexture(cMap, { repeatX: 1, repeatY: 1, isColor: true }),
    bumpMap: toTexture(cBump, { repeatX: 1, repeatY: 1, isColor: false }),
    emissiveMap: toTexture(cEmissive, { repeatX: 1, repeatY: 1, isColor: true }),
  };
  cache.set(key, pair);
  return pair;
}

/**
 * Ağaç kabuğu PBR seti
 */
function getBarkPBR() {
  if (cache.has('bark')) return cache.get('bark');
  const { canvas: cMap, ctx: m } = makeCanvas(256, 256);
  const { canvas: cBump, ctx: b } = makeCanvas(256, 256);
  const rand = seededRand(8123);

  m.fillStyle = '#4e3829';
  m.fillRect(0, 0, 256, 256);
  b.fillStyle = '#808080';
  b.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 420; i += 1) {
    const x = rand() * 256;
    const w = 2 + rand() * 5;
    const dark = rand() > 0.45;
    m.fillStyle = dark ? 'rgba(32,20,12,0.55)' : 'rgba(116,92,72,0.32)';
    m.fillRect(x, 0, w, 256);
    b.fillStyle = dark ? '#383838' : '#c8c8c8';
    b.fillRect(x, 0, w, 256);
  }

  const pair = {
    map: toTexture(cMap, { repeatX: 1, repeatY: 2, isColor: true }),
    bumpMap: toTexture(cBump, { repeatX: 1, repeatY: 2, isColor: false }),
  };
  cache.set('bark', pair);
  return pair;
}

/**
 * Alpha-cutout çok yapraklı gerçekçi ağaç dalı dokusu (koni/küre yerine!)
 */
function getLeafClusterTexture(variant = 0) {
  const key = `leaf_cluster_${variant}`;
  if (cache.has(key)) return cache.get(key);

  const { canvas, ctx } = makeCanvas(512, 512);
  const rand = seededRand(4411 + variant * 57);

  ctx.clearRect(0, 0, 512, 512);

  // Merkez ince dallar
  ctx.strokeStyle = '#3f2d1f';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (let br = 0; br < 5; br += 1) {
    const ang = (br / 5) * Math.PI * 2 + 0.3;
    ctx.beginPath();
    ctx.moveTo(256, 256);
    ctx.lineTo(256 + Math.cos(ang) * 145, 256 + Math.sin(ang) * 145);
    ctx.stroke();
  }

  // 90 adet tekil yaprak (gölge -> orta -> güneşli üst tonlar)
  const palettes = [
    ['#1b4322', '#265c2e', '#32733a', '#448c45', '#5aa34e'],
    ['#1e4a2b', '#2b663b', '#3a7d47', '#4e9652', '#64ad5c'],
    ['#274a22', '#35632a', '#467d34', '#5c963d', '#73ad49'],
  ];
  const pal = palettes[variant % palettes.length];

  for (let i = 0; i < 95; i += 1) {
    const dist = Math.sqrt(rand()) * 195;
    const ang = rand() * Math.PI * 2;
    const lx = 256 + Math.cos(ang) * dist;
    const ly = 256 + Math.sin(ang) * dist;
    const rx = 24 + rand() * 24;
    const ry = 13 + rand() * 14;
    const rot = rand() * Math.PI * 2;

    const shadeIdx = Math.min(pal.length - 1, Math.floor((1 - dist / 240) * pal.length * 0.5 + rand() * 3.2));
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = pal[shadeIdx];
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Yaprak orta damarı
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-rx * 0.7, 0);
    ctx.lineTo(rx * 0.7, 0);
    ctx.stroke();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  cache.set(key, tex);
  return tex;
}

let sharedTreeMaterials = null;
let sharedTreeGeos = null;
function getTreeMaterials() {
  if (sharedTreeMaterials && sharedTreeGeos) return { ...sharedTreeMaterials, ...sharedTreeGeos };
  const bark = getBarkPBR();

  const shCanvas = document.createElement('canvas');
  shCanvas.width = 64;
  shCanvas.height = 64;
  const sCtx = shCanvas.getContext('2d');
  const sg = sCtx.createRadialGradient(32, 32, 4, 32, 32, 30);
  sg.addColorStop(0, 'rgba(0,0,0,0.36)');
  sg.addColorStop(0.65, 'rgba(0,0,0,0.14)');
  sg.addColorStop(1, 'rgba(0,0,0,0)');
  sCtx.fillStyle = sg;
  sCtx.fillRect(0, 0, 64, 64);

  sharedTreeMaterials = {
    trunkMat: new THREE.MeshStandardMaterial({
      map: bark.map,
      bumpMap: bark.bumpMap,
      bumpScale: 0.14,
      roughness: 0.92,
    }),
    leafMats: [0, 1, 2].map(
      (v) =>
        new THREE.MeshStandardMaterial({
          map: getLeafClusterTexture(v),
          alphaTest: 0.42,
          side: THREE.DoubleSide,
          roughness: 0.78,
          metalness: 0.02,
        })
    ),
    blobShadowMat: new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(shCanvas),
      transparent: true,
      depthWrite: false,
    }),
  };
  sharedTreeGeos = {
    trunkGeo: new THREE.CylinderGeometry(0.18, 0.34, 3.2, 7),
    limbGeo: new THREE.CylinderGeometry(0.08, 0.14, 1.85, 5),
    cardGeo: new THREE.PlaneGeometry(3.8, 3.8),
    shadowGeo: new THREE.PlaneGeometry(4.2, 4.2),
  };
  return { ...sharedTreeMaterials, ...sharedTreeGeos };
}

/**
 * 60 FPS optimize: Paylaşımlı geometrili, blob shadow'lu (realtime castShadow'suz) gerçekçi 3D ağaç.
 */
export function buildRealisticTree(x, z, scale = 1, variant = 0) {
  const { trunkMat, leafMats, blobShadowMat, trunkGeo, limbGeo, cardGeo, shadowGeo } = getTreeMaterials();
  const leafMat = leafMats[Math.abs(variant) % leafMats.length];

  const tree = new THREE.Group();
  tree.position.set(x, 0, z);
  tree.scale.setScalar(scale);

  // Yumuşak zemin gölgesi (blob shadow)
  const blob = new THREE.Mesh(shadowGeo, blobShadowMat);
  blob.rotation.x = -Math.PI / 2;
  blob.position.y = 0.04;
  tree.add(blob);

  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1.6;
  tree.add(trunk);

  const branchConfigs = [
    { rx: 0.45, rz: 0.38, y: 2.85, x: 0.38, z: 0.25 },
    { rx: -0.42, rz: -0.35, y: 2.95, x: -0.36, z: -0.22 },
  ];
  for (const br of branchConfigs) {
    const limb = new THREE.Mesh(limbGeo, trunkMat);
    limb.position.set(br.x, br.y, br.z);
    limb.rotation.set(br.rx, 0, br.rz);
    tree.add(limb);
  }

  // 5 kesişen alpha-cutout yaprak kartı (düşük draw call, dolu organik görünüm)
  const canopyOffsets = [
    [0, 4.6, 0, 0, 0, 0.1],
    [0, 4.7, 0, 0, Math.PI / 2, -0.1],
    [0, 4.75, 0, 0, Math.PI / 4, 0.14],
    [0.85, 4.05, 0.75, 0.22, 0.9, 0.15],
    [-0.85, 4.05, -0.75, -0.22, 2.2, -0.15],
  ];

  for (const [cx, cy, cz, rx, ry, rz] of canopyOffsets) {
    const card = new THREE.Mesh(cardGeo, leafMat);
    card.position.set(cx, cy, cz);
    card.rotation.set(rx, ry, rz);
    tree.add(card);
  }

  return tree;
}

/**
 * Three.js Water.js yansımalı su shader'ı için kesintisiz (seamless) prosedürel tangent-space normal map.
 * Harici PNG indirme gerektirmez, sıfır 404, 60 FPS akıcı dalga yansıması üretir.
 */
export function createWaterNormalsTexture() {
  if (cache.has('water_normals')) return cache.get('water_normals');

  const size = 256;
  const { canvas, ctx } = makeCanvas(size, size);
  const imgData = ctx.createImageData(size, size);
  const data = imgData.data;

  // Kesintisiz periyodik dalga yüksekliği (2*PI tam katları)
  const heightAt = (u, v) => {
    const a = u * Math.PI * 2;
    const b = v * Math.PI * 2;
    return (
      Math.sin(a * 3 + b * 2) * 0.32 +
      Math.cos(a * 5 - b * 4) * 0.24 +
      Math.sin(a * 9 + b * 7) * 0.14 +
      Math.cos(a * 13 - b * 11) * 0.08
    );
  };

  const eps = 1 / size;
  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const hL = heightAt(u - eps, v);
      const hR = heightAt(u + eps, v);
      const hD = heightAt(u, v - eps);
      const hU = heightAt(u, v + eps);

      const dx = (hR - hL) * 1.4;
      const dy = (hU - hD) * 1.4;
      const dz = 1.0;
      const invLen = 1 / Math.hypot(dx, dy, dz);

      const idx = (y * size + x) * 4;
      data[idx] = Math.round((dx * invLen * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.round((dy * invLen * 0.5 + 0.5) * 255);
      data[idx + 2] = Math.round((dz * invLen * 0.5 + 0.5) * 255);
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  cache.set('water_normals', tex);
  return tex;
}
