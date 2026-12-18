import * as THREE from 'three';
import { resolveClubCodeByName } from '../state/store.js';
import {
  getClubReferenceImages,
  loadLogoImage,
  loadReferenceTexture,
} from '../utils/assetLoader.js';
import { buildStadiumLandmarks } from './StadiumLandmarks.js';
import { buildRealisticTree, getAsphaltPBR, getCobblestonePBR } from './PBRTextures.js';
import { createRealisticHuman } from './RealisticHumanBuilder.js';

const STADIUM_RX = 64; // Doğu-Batı dış yarıçap (X)
const STADIUM_RZ = 76; // Kuzey-Güney dış yarıçap (Z)
const PITCH_HALF_W = 26; // Saha yarı genişliği (52m)
const PITCH_HALF_L = 39; // Saha yarı uzunluğu (78m)

export function normalizeAngleDeg(deg) {
  const n = Math.round(Number(deg) || 0) % 360;
  return n < 0 ? n + 360 : n;
}

/**
 * Veritabanındaki angle_deg, elevation_m, distance_m ve koltuk bilgisine göre
 * stadyum içi 3D insan gözü koltuk kamerası ve giriş koordinatlarını hesaplar.
 */
export function computeBlockCoordinates(block, seat = null) {
  const targetDir = normalizeAngleDeg(block.angle_deg);
  const targetRad = (targetDir * Math.PI) / 180;
  const isUpperTarget = block.tier === 'Üst';
  const interiorY = isUpperTarget ? 14.0 : 2.0;
  const walkwayRx = isUpperTarget ? 47.8 : 32.5;
  const walkwayRz = isUpperTarget ? 60.8 : 45.5;

  const blockEntryPosition = new THREE.Vector3(
    Math.sin(targetRad) * walkwayRx,
    interiorY,
    -Math.cos(targetRad) * walkwayRz
  );

  const spawnOffsetRad = targetRad - 0.24;
  const interiorSpawnPosition = new THREE.Vector3(
    Math.sin(spawnOffsetRad) * walkwayRx,
    interiorY,
    -Math.cos(spawnOffsetRad) * walkwayRz
  );

  const rowIndex = seat?.row_label === 'C' ? 2 : seat?.row_label === 'B' ? 1 : 0;
  const seatNum = Number(seat?.seat_number || 5);
  const lateralOffset = (seatNum - 5.5) * 0.72;

  const dirX = Math.sin(targetRad);
  const dirZ = -Math.cos(targetRad);
  const tanX = Math.cos(targetRad);
  const tanZ = Math.sin(targetRad);

  // Koltuk koordinatlarını doğrudan 3D eliptik tribün basamak geometrisinin ÖN hizasına yerleştir
  // (böylece hiçbir blokta kamera beton basamak veya duvar içine gömülmez)
  const stepIdx = 1 + rowIndex * 2; // A=1, B=3, C=5
  const seatRx = isUpperTarget
    ? 50.5 + stepIdx * 1.35 - 0.85
    : 35.5 + stepIdx * 1.45 - 0.85;
  const seatRz = isUpperTarget
    ? 63.5 + stepIdx * 1.35 - 0.85
    : 48.5 + stepIdx * 1.45 - 0.85;
  const seatBaseY = isUpperTarget
    ? 16.0 + stepIdx * 1.15
    : 3.35 + stepIdx * 1.05;
  const seatEyeY = seatBaseY + 1.35; // +1.35m göz hizası (ön sıranın üstünden sahayı net görür)

  const seatCameraPosition = new THREE.Vector3(
    dirX * seatRx + tanX * lateralOffset,
    seatEyeY,
    dirZ * seatRz + tanZ * lateralOffset
  );

  const seatBasePosition = new THREE.Vector3(
    seatCameraPosition.x,
    Math.max(2.2, seatBaseY + 0.15),
    seatCameraPosition.z
  );

  const seatLookTarget = new THREE.Vector3(0, 1.5, 0);
  const seatRadial = Math.hypot(seatCameraPosition.x, seatCameraPosition.z);

  return {
    targetDir,
    targetRad,
    dirX,
    dirZ,
    tanX,
    tanZ,
    isUpperTarget,
    interiorY,
    walkwayRx,
    walkwayRz,
    seatRadial,
    blockEntryPosition,
    interiorSpawnPosition,
    seatCameraPosition,
    seatBasePosition,
    seatLookTarget,
    interiorBounds: {
      rxMin: walkwayRx - 2.0,
      rxMax: walkwayRx + 2.0,
      rzMin: walkwayRz - 2.0,
      rzMax: walkwayRz + 2.0,
      rxCenter: walkwayRx,
      rzCenter: walkwayRz,
    },
  };
}

/**
 * Blok özelliklerine göre ticari Görüş Kalitesi Skoru ve etiketi üretir.
 */
export function computeViewQuality(block) {
  const cat = String(block.category || '');
  const dist = Number(block.distance_m || 20);
  const elev = Number(block.elevation_m || 10);
  const isSideline = normalizeAngleDeg(block.angle_deg) === 90 || normalizeAngleDeg(block.angle_deg) === 270;

  let score = 84;
  let label = 'Tribün Görüşü';

  if (cat === 'VIP') {
    score = 97;
    label = 'Panoramik VIP Görüş';
  } else if (cat === 'Kategori 1') {
    score = 94;
    label = 'Merkez Saha Görüşü';
  } else if (cat === 'Kategori 2') {
    score = 91;
    label = 'Geniş Taktik Görüş';
  } else if (cat === 'Kategori 3') {
    score = 88;
    label = 'Panoramik Üst Görüş';
  } else if (cat.includes('Kale Arkası Alt')) {
    score = 86;
    label = 'Kale Arkası Atmosfer';
  } else if (cat.includes('Kale Arkası Üst')) {
    score = 83;
    label = 'Kale Arkası Panoramik';
  } else if (isSideline) {
    score = 90;
    label = 'Yan Tribün Görüşü';
  }

  // Mesafe ve yüksekliğe göre hafif ince ayar
  const distAdj = Math.max(-2, Math.min(2, Math.round((24 - dist) * 0.08)));
  const elevAdj = elev >= 5.5 && elev <= 20 ? 1 : 0;
  const finalScore = Math.max(78, Math.min(99, score + distAdj + elevAdj));

  return { score: finalScore, label };
}

function createAsphaltTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#1f2633';
  ctx.fillRect(0, 0, 256, 256);

  let s = 9187;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 3600; i += 1) {
    const x = rand() * 256;
    const y = rand() * 256;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.08)';
    ctx.fillRect(x, y, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(22, 22);
  return tex;
}

function createPavingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#333e52';
  ctx.fillRect(0, 0, 256, 256);

  const tile = 32;
  ctx.strokeStyle = 'rgba(15, 20, 30, 0.42)';
  ctx.lineWidth = 2;
  for (let y = 0; y < 256; y += tile) {
    const offset = (y / tile) % 2 === 0 ? 0 : tile / 2;
    for (let x = -tile; x < 256 + tile; x += tile) {
      ctx.fillStyle = (x + y) % 64 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)';
      ctx.fillRect(x + offset, y, tile, tile);
      ctx.strokeRect(x + offset, y, tile, tile);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 14);
  return tex;
}

function createConcreteFacadeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#242c3d';
  ctx.fillRect(0, 0, 256, 256);

  // Yatay mimari beton panel derzleri
  ctx.strokeStyle = 'rgba(10, 14, 22, 0.45)';
  ctx.lineWidth = 3;
  for (let y = 0; y < 256; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  for (let x = 0; x < 256; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 2);
  return tex;
}

function createPitchTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1536;
  const ctx = canvas.getContext('2d');

  // İki tonlu profesyonel biçilmiş stadyum çimi şeritleri (yatay + ince dikey çapraz biçim dokusu)
  const stripes = 18;
  const stripeH = canvas.height / stripes;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#207a3b' : '#196630';
    ctx.fillRect(0, i * stripeH, canvas.width, stripeH + 1);
  }

  // Hafif çapraz biçim parlaması
  const vStripes = 12;
  const vStripeW = canvas.width / vStripes;
  for (let j = 0; j < vStripes; j += 1) {
    if (j % 2 === 0) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.028)';
      ctx.fillRect(j * vStripeW, 0, vStripeW, canvas.height);
    }
  }

  // Prosedürel ince çim dokusu greni (tekrarlanabilir hafif pürüz)
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let k = 0; k < 5500; k += 1) {
    const gx = rand() * canvas.width;
    const gy = rand() * canvas.height;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(gx, gy, 3, 2);
  }

  // Saha dış kenar koyu çim bandı
  const padX = 44;
  const padY = 48;
  const w = canvas.width - padX * 2;
  const h = canvas.height - padY * 2;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.12)';
  ctx.lineWidth = 18;
  ctx.strokeRect(padX - 9, padY - 9, w + 18, h + 18);

  // Keskin beyaz FIFA/UEFA saha çizgileri
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.lineWidth = 7.5;
  ctx.strokeRect(padX, padY, w, h);

  // Orta çizgi
  ctx.beginPath();
  ctx.moveTo(padX, canvas.height / 2);
  ctx.lineTo(padX + w, canvas.height / 2);
  ctx.stroke();

  // Orta yuvarlak & santra noktası
  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 118, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(canvas.width / 2, canvas.height / 2, 10, 0, Math.PI * 2);
  ctx.fill();

  // Ceza sahaları ve altıpaslar
  const penW = 468;
  const penH = 214;
  const goalW = 224;
  const goalH = 76;

  // Kuzey ceza sahası
  ctx.strokeRect((canvas.width - penW) / 2, padY, penW, penH);
  ctx.strokeRect((canvas.width - goalW) / 2, padY, goalW, goalH);
  ctx.beginPath();
  ctx.arc(canvas.width / 2, padY + 150, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(canvas.width / 2, padY + 150, 108, 0.21 * Math.PI, 0.79 * Math.PI);
  ctx.stroke();

  // Güney ceza sahası
  ctx.strokeRect((canvas.width - penW) / 2, padY + h - penH, penW, penH);
  ctx.strokeRect((canvas.width - goalW) / 2, padY + h - goalH, goalW, goalH);
  ctx.beginPath();
  ctx.arc(canvas.width / 2, padY + h - 150, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(canvas.width / 2, padY + h - 150, 108, 1.21 * Math.PI, 1.79 * Math.PI);
  ctx.stroke();

  // Köşe yayları
  const cr = 28;
  ctx.beginPath();
  ctx.arc(padX, padY, cr, 0, 0.5 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + w, padY, cr, 0.5 * Math.PI, Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX, padY + h, cr, 1.5 * Math.PI, 2 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(padX + w, padY + h, cr, Math.PI, 1.5 * Math.PI);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 12;
  return tex;
}

function createSignTexture({
  title,
  subtitle = '',
  bg = '#0e131e',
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
  ctx.font = `800 ${subtitle ? 38 : 48}px Inter, Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, width / 2, subtitle ? height * 0.43 : height * 0.52, width - 36);

  if (subtitle) {
    ctx.fillStyle = accent;
    ctx.font = '700 22px Inter, Arial, sans-serif';
    ctx.fillText(subtitle, width / 2, height * 0.77, width - 36);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createScoreboardController(stadium, match) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  const home = (match?.home_team || stadium.club_name).toUpperCase();
  const away = (match?.away_team || 'DEPLASMAN').toUpperCase();
  const homeCode = resolveClubCodeByName(match?.home_team) || stadium.code;
  const awayCode = resolveClubCodeByName(match?.away_team);

  let cachedHomeImg = null;
  let cachedAwayImg = null;
  let homeScore = 0;
  let awayScore = 0;
  let goalBannerActive = false;
  let goalFlashTick = 0;

  const drawBoard = () => {
    if (goalBannerActive) {
      const flashAlt = goalFlashTick % 2 === 0;
      ctx.fillStyle = flashAlt
        ? stadium.primary_color || '#a90432'
        : stadium.secondary_color || '#eab308';
      ctx.fillRect(0, 0, 768, 256);

      ctx.fillStyle = 'rgba(8, 12, 22, 0.72)';
      ctx.fillRect(24, 24, 720, 208);

      ctx.strokeStyle = flashAlt
        ? stadium.secondary_color || '#facc15'
        : '#ffffff';
      ctx.lineWidth = 8;
      ctx.strokeRect(24, 24, 720, 208);

      ctx.fillStyle = flashAlt ? '#facc15' : '#ffffff';
      ctx.font = '900 92px Inter, Arial, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('GOOOOL!', 384, 118);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 28px JetBrains Mono, monospace';
      ctx.fillText(`${home}  ${homeScore} - ${awayScore}  ${away}`, 384, 194, 680);
      return;
    }

    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 768, 256);

    ctx.fillStyle = stadium.primary_color || '#1e293b';
    ctx.fillRect(0, 0, 768, 52);

    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 22px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      `${stadium.name.toUpperCase()}  •  ${(match?.league || 'TRENDYOL SÜPER LİG').toUpperCase()}`,
      384,
      26,
      720
    );

    // Gerçek kulüp armaları (varsa)
    if (cachedHomeImg) {
      ctx.drawImage(cachedHomeImg, 36, 98, 66, 66);
    }
    if (cachedAwayImg) {
      ctx.drawImage(cachedAwayImg, 666, 98, 66, 66);
    }

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '800 30px Inter, Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(home, 304, 134, 194);

    ctx.textAlign = 'left';
    ctx.fillText(away, 464, 134, 194);

    ctx.fillStyle = '#151c2c';
    ctx.fillRect(320, 96, 128, 76);
    ctx.strokeStyle = stadium.secondary_color || '#eab308';
    ctx.lineWidth = 4;
    ctx.strokeRect(320, 96, 128, 76);

    ctx.fillStyle = '#FACC15';
    ctx.font = '800 44px JetBrains Mono, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${homeScore} - ${awayScore}`, 384, 136);

    ctx.fillStyle = '#94A3B8';
    ctx.font = '700 20px JetBrains Mono, monospace';
    ctx.fillText('MAÇ GÜNÜ • PASSOSTAD 3D CANLI', 384, 214);
  };

  drawBoard();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  Promise.all([loadLogoImage(homeCode), loadLogoImage(awayCode)]).then(([hImg, aImg]) => {
    cachedHomeImg = hImg;
    cachedAwayImg = aImg;
    if (hImg || aImg) {
      drawBoard();
      tex.needsUpdate = true;
    }
  });

  return {
    texture: tex,
    setGoalState(active, nextHomeScore = homeScore, flashTick = 0) {
      goalBannerActive = Boolean(active);
      homeScore = nextHomeScore;
      goalFlashTick = flashTick;
      drawBoard();
      tex.needsUpdate = true;
    },
    getScore() {
      return { homeScore, awayScore };
    },
  };
}

function buildPlazaBillboard({ x, z, rotY, title, subtitle, imageUrl, stadium, accent }) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;

  const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e2536, metalness: 0.55, roughness: 0.4 });
  const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.2, 0.32), metalMat);
  leftLeg.position.set(-2.9, 1.6, 0);
  group.add(leftLeg);

  const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 3.2, 0.32), metalMat);
  rightLeg.position.set(2.9, 1.6, 0);
  group.add(rightLeg);

  const frame = new THREE.Mesh(new THREE.BoxGeometry(7.2, 4.3, 0.42), metalMat);
  frame.position.set(0, 4.4, 0);
  frame.castShadow = true;
  group.add(frame);

  // Varsayılan yüksek kontrastlı ticari bilgi panosu (yerel referans fotoğrafı yoksa)
  const fallbackTex = createSignTexture({
    title,
    subtitle,
    bg: '#0d111a',
    accent,
    width: 640,
    height: 360,
  });

  const screenMat = new THREE.MeshStandardMaterial({
    map: fallbackTex,
    emissive: 0xffffff,
    emissiveMap: fallbackTex,
    emissiveIntensity: 0.28,
    roughness: 0.35,
  });

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(6.7, 3.8), screenMat);
  screen.position.set(0, 4.4, 0.24);
  group.add(screen);

  // public/references/{code}/ altında exterior.jpg / gate.jpg varsa panoyu otomatik fotoğrafla güncelle
  if (imageUrl) {
    loadReferenceTexture(imageUrl).then((photoTex) => {
      if (!photoTex) return;
      screenMat.map = photoTex;
      screenMat.emissiveMap = photoTex;
      screenMat.needsUpdate = true;
    });
  }

  return { group, screenMat };
}

function createAdBoardTexture(stadium) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0c111c';
  ctx.fillRect(0, 0, 1024, 96);

  ctx.fillStyle = stadium.primary_color || '#a90432';
  ctx.fillRect(0, 0, 1024, 12);
  ctx.fillStyle = stadium.secondary_color || '#eab308';
  ctx.fillRect(0, 84, 1024, 12);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 34px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    `PASSOSTAD 3D   •   ${stadium.club_name.toUpperCase()}   •   ${stadium.name.toUpperCase()}   •   SÜPER LİG`,
    512,
    48,
    980
  );

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.repeat.set(3, 1);
  return tex;
}

function createBannerTexture(stadium) {
  const slogans = {
    gs: 'SARI KIRMIZI • ALİ SAMİ YEN RUHU • KONSANTRASYON',
    fb: 'SARI LACİVERT • KADIKÖY CEHENNEMİ • SONSUZ DESTEK',
    bjk: 'SİYAH BEYAZ • DOLMABAHÇE • KARA KARTAL',
    ts: 'BORDO MAVİ • BİZE HER YER TRABZON • FIRTINA',
  };
  const text = slogans[stadium.code] || `${stadium.club_name.toUpperCase()} • ${stadium.name.toUpperCase()}`;

  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 112;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = stadium.primary_color || '#1e293b';
  ctx.fillRect(0, 0, 1024, 112);

  ctx.fillStyle = stadium.secondary_color || '#eab308';
  ctx.fillRect(0, 0, 1024, 14);
  ctx.fillRect(0, 98, 1024, 14);

  const textCol = stadium.code === 'bjk' ? '#ffffff' : '#ffffff';
  ctx.fillStyle = textCol;
  ctx.font = '900 34px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 512, 56, 970);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBeacon(colorHex = 0xfacc15, height = 38) {
  const group = new THREE.Group();

  const beamGeo = new THREE.CylinderGeometry(1.05, 1.75, height, 20, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beam = new THREE.Mesh(beamGeo, beamMat);
  beam.position.y = height / 2;
  group.add(beam);

  const coreGeo = new THREE.CylinderGeometry(0.35, 0.65, height, 14, 1, true);
  const coreMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.44,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const core = new THREE.Mesh(coreGeo, coreMat);
  core.position.y = height / 2;
  group.add(core);

  const ringGeo = new THREE.RingGeometry(1.3, 2.2, 32);
  const ringMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.09;
  group.add(ring);

  group.userData = { ring, beam, core };
  return group;
}

/**
 * GSAP Kuş Bakışı Aşama 3'te hedef koltuğu yumuşak ışık halkasıyla vurgular.
 */
function createSeatHighlightHalo() {
  const group = new THREE.Group();

  const outerRing = new THREE.Mesh(
    new THREE.RingGeometry(1.15, 1.85, 32),
    new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  outerRing.rotation.x = -Math.PI / 2;
  group.add(outerRing);

  const softAura = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.45, 5.2, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  softAura.position.y = 2.6;
  group.add(softAura);

  group.userData = { outerRing, softAura };
  return group;
}

function buildGoal(zPos) {
  const goal = new THREE.Group();
  goal.position.set(0, 0, zPos);
  const sign = zPos < 0 ? -1 : 1;

  const postMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3, metalness: 0.2 });
  const netMat = new THREE.MeshBasicMaterial({
    color: 0xe2e8f0,
    wireframe: true,
    transparent: true,
    opacity: 0.42,
  });

  const width = 9.2;
  const height = 3.1;
  const depth = 2.6;

  const leftPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, height, 10), postMat);
  leftPost.position.set(-width / 2, height / 2, 0);
  goal.add(leftPost);

  const rightPost = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, height, 10), postMat);
  rightPost.position.set(width / 2, height / 2, 0);
  goal.add(rightPost);

  const crossbar = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, width + 0.2, 10), postMat);
  crossbar.rotation.z = Math.PI / 2;
  crossbar.position.set(0, height, 0);
  goal.add(crossbar);

  const backNet = new THREE.Mesh(new THREE.PlaneGeometry(width, height, 12, 5), netMat);
  backNet.position.set(0, height / 2, sign * depth);
  goal.add(backNet);

  const topNet = new THREE.Mesh(new THREE.PlaneGeometry(width, depth, 12, 4), netMat);
  topNet.rotation.x = Math.PI / 2;
  topNet.position.set(0, height, sign * (depth / 2));
  goal.add(topNet);

  const sideNetGeo = new THREE.PlaneGeometry(depth, height, 4, 5);
  const leftNet = new THREE.Mesh(sideNetGeo, netMat);
  leftNet.rotation.y = Math.PI / 2;
  leftNet.position.set(-width / 2, height / 2, sign * (depth / 2));
  goal.add(leftNet);

  const rightNet = new THREE.Mesh(sideNetGeo, netMat);
  rightNet.rotation.y = Math.PI / 2;
  rightNet.position.set(width / 2, height / 2, sign * (depth / 2));
  goal.add(rightNet);

  return goal;
}

function buildTree(x, z, scale = 1) {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.9 });
  const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x1b5e36, roughness: 0.8 });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x227343, roughness: 0.8 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.32 * scale, 0.45 * scale, 2.8 * scale, 7), trunkMat);
  trunk.position.y = 1.4 * scale;
  trunk.castShadow = true;
  tree.add(trunk);

  const crown1 = new THREE.Mesh(new THREE.ConeGeometry(2.2 * scale, 3.6 * scale, 7), leafMat1);
  crown1.position.y = 4.0 * scale;
  crown1.castShadow = true;
  tree.add(crown1);

  const crown2 = new THREE.Mesh(new THREE.ConeGeometry(1.65 * scale, 3.0 * scale, 7), leafMat2);
  crown2.position.y = 5.9 * scale;
  crown2.castShadow = true;
  tree.add(crown2);

  return tree;
}

function buildStreetLamp(x, z, bulbMat) {
  const lamp = new THREE.Group();
  lamp.position.set(x, 0, z);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.65, roughness: 0.35 });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 7.2, 8), poleMat);
  pole.position.y = 3.6;
  lamp.add(pole);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.22, 0.45), poleMat);
  head.position.set(0.35, 7.2, 0);
  lamp.add(head);

  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.12, 0.32), bulbMat);
  bulb.position.set(0.35, 7.08, 0);
  lamp.add(bulb);

  return lamp;
}

function buildFlag(x, z, primaryColor, secondaryColor) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const poleMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.7, roughness: 0.25 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 10.5, 8), poleMat);
  pole.position.y = 5.25;
  group.add(pole);

  const flagCanvas = document.createElement('canvas');
  flagCanvas.width = 128;
  flagCanvas.height = 80;
  const ctx = flagCanvas.getContext('2d');
  ctx.fillStyle = primaryColor;
  ctx.fillRect(0, 0, 128, 40);
  ctx.fillStyle = secondaryColor;
  ctx.fillRect(0, 40, 128, 40);
  const flagTex = new THREE.CanvasTexture(flagCanvas);
  flagTex.colorSpace = THREE.SRGBColorSpace;

  const flagGeo = new THREE.PlaneGeometry(3.2, 1.9, 6, 2);
  const flagMat = new THREE.MeshStandardMaterial({
    map: flagTex,
    side: THREE.DoubleSide,
    roughness: 0.6,
  });
  const flagMesh = new THREE.Mesh(flagGeo, flagMat);
  flagMesh.position.set(1.65, 9.2, 0);
  group.add(flagMesh);

  return { group, flagMesh };
}

function buildGatePortal({ direction, gateName, tribuneName, isTarget, stadium }) {
  const group = new THREE.Group();
  const primary = stadium.primary_color || '#1e293b';
  const secondary = stadium.secondary_color || '#eab308';

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1b2232, roughness: 0.45, metalness: 0.4 });
  const accentMat = new THREE.MeshStandardMaterial({ color: primary, roughness: 0.4, metalness: 0.2 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.85 });

  let gx = 0;
  let gz = 0;
  let rotY = 0;
  if (direction === 0) {
    gx = 0;
    gz = -(STADIUM_RZ + 1.5);
    rotY = Math.PI;
  } else if (direction === 90) {
    gx = STADIUM_RX + 1.5;
    gz = 0;
    rotY = Math.PI / 2;
  } else if (direction === 180) {
    gx = 0;
    gz = STADIUM_RZ + 1.5;
    rotY = 0;
  } else {
    gx = -(STADIUM_RX + 1.5);
    gz = 0;
    rotY = -Math.PI / 2;
  }

  group.position.set(gx, 0, gz);
  group.rotation.y = rotY;

  const pillarGeo = new THREE.BoxGeometry(1.6, 8.6, 2.8);
  const leftPillar = new THREE.Mesh(pillarGeo, frameMat);
  leftPillar.position.set(-6.2, 4.3, 0);
  leftPillar.castShadow = true;
  group.add(leftPillar);

  const rightPillar = new THREE.Mesh(pillarGeo, frameMat);
  rightPillar.position.set(6.2, 4.3, 0);
  rightPillar.castShadow = true;
  group.add(rightPillar);

  const topBeam = new THREE.Mesh(new THREE.BoxGeometry(14.8, 2.4, 3.2), accentMat);
  topBeam.position.set(0, 9.2, 0);
  topBeam.castShadow = true;
  group.add(topBeam);

  const signTex = createSignTexture({
    title: gateName,
    subtitle: `${tribuneName.toUpperCase()} TRİBÜNÜ GİRİŞİ`,
    bg: '#0b0e14',
    accent: isTarget ? '#eab308' : secondary,
    width: 640,
    height: 150,
  });
  const signMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(13.2, 3.0),
    new THREE.MeshBasicMaterial({ map: signTex })
  );
  signMesh.position.set(0, 9.2, 1.66);
  group.add(signMesh);

  const tunnelBack = new THREE.Mesh(
    new THREE.PlaneGeometry(10.8, 7.8),
    new THREE.MeshBasicMaterial({ color: 0x070a10 })
  );
  tunnelBack.position.set(0, 3.9, -1.2);
  group.add(tunnelBack);

  const turnstileArms = [];
  const ledMaterials = [];
  const kioskOffsets = [-3.6, 0, 3.6];
  const primaryHex = stadium.primary_color || '#a90432';
  const secondaryHex = stadium.secondary_color || '#fdb912';

  for (const kx of kioskOffsets) {
    const kiosk = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.3, 1.8), frameMat);
    kiosk.position.set(kx, 0.65, 1.2);
    group.add(kiosk);

    // Turnike üstü belirgin Kırmızı / Yeşil LED gösterge direği ve ışığı
    const ledPole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 1.25, 6), chromeMat);
    ledPole.position.set(kx, 1.85, 1.85);
    group.add(ledPole);

    const ledHousing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.34, 0.24), frameMat);
    ledHousing.position.set(kx, 2.52, 1.85);
    group.add(ledHousing);

    // Başlangıçta kilitli kırmızı LED (#ef4444); kart okutulunca anında parlak yeşil (#22c55e) olur!
    const ledMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
    ledMaterials.push(ledMat);
    const ledLamp = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.28), ledMat);
    ledLamp.position.set(kx, 2.52, 1.86);
    group.add(ledLamp);

    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.14, 0.12), ledMat);
    ledStrip.position.set(kx, 1.22, 2.12);
    group.add(ledStrip);

    const armPivot = new THREE.Group();
    armPivot.position.set(kx + 0.38, 1.0, 1.45);

    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 1.55, 8), chromeMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.x = 0.75;
    armPivot.add(bar);

    group.add(armPivot);
    turnstileArms.push(armPivot);
  }

  // Ana giriş kapısı önünde sıraya girmiş 5 kişilik gerçekçi taraftar kuyruğu
  const queueOffsets = [
    [-2.4, 3.6],
    [-2.5, 5.1],
    [-2.35, 6.6],
    [2.4, 3.9],
    [2.5, 5.5],
  ];
  queueOffsets.forEach(([qx, qz], qIdx) => {
    const fan = createRealisticHuman({
      seedIndex: direction + qIdx * 5 + 11,
      primaryHex,
      secondaryHex,
      forceClubFan: qIdx % 3 !== 2,
      castShadow: false,
      includeBlobShadow: true,
    });
    fan.group.position.set(qx, 0, qz);
    fan.group.rotation.y = Math.PI; // Turnikeye doğru bakar
    group.add(fan.group);
  });

  const outward = new THREE.Vector3(0, 0, 4.4).applyAxisAngle(new THREE.Vector3(0, 1, 0), rotY);
  const triggerPos = new THREE.Vector3(gx + outward.x, 0, gz + outward.z);

  return {
    direction,
    gateName,
    tribuneName,
    isTarget,
    group,
    position: new THREE.Vector3(gx, 0, gz),
    triggerPos,
    turnstileArms,
    ledMaterials,
    opened: false,
    openProgress: 0,
  };
}

/**
 * InstancedMesh ile 60 FPS performansı koruyarak alt ve üst kat tribünlere
 * kulüp renklerinde binlerce 3D stadyum koltuğu yerleştirir.
 */
function buildInstancedStadiumSeats(primaryHex, secondaryHex) {
  const tierConfigs = [
    { steps: 8, rxStart: 35.5, rzStart: 48.5, stepDepth: 1.45, yStart: 3.35, stepRise: 1.05, perRing: 168 },
    { steps: 8, rxStart: 50.5, rzStart: 63.5, stepDepth: 1.35, yStart: 16.0, stepRise: 1.15, perRing: 220 },
  ];

  // Toplam koltuk sayısını hesapla (koridor boşlukları hariç)
  const transforms = [];
  const primaryCol = new THREE.Color(primaryHex);
  const secondaryCol = new THREE.Color(secondaryHex);
  const neutralDark = new THREE.Color(0x1f2937);

  const dummy = new THREE.Object3D();

  for (let tIdx = 0; tIdx < tierConfigs.length; tIdx += 1) {
    const cfg = tierConfigs[tIdx];
    for (let s = 0; s < cfg.steps; s += 1) {
      const rx = cfg.rxStart + s * cfg.stepDepth;
      const rz = cfg.rzStart + s * cfg.stepDepth;
      const y = cfg.yStart + s * cfg.stepRise;

      for (let i = 0; i < cfg.perRing; i += 1) {
        // Merdiven koridor boşlukları (her 21 koltukta 1 geçiş koridoru)
        if (i % 21 === 0) continue;

        const a = (i / cfg.perRing) * Math.PI * 2;
        const x = Math.sin(a) * rx;
        const z = -Math.cos(a) * rz;

        dummy.position.set(x, y, z);
        dummy.lookAt(0, y, 0);
        dummy.updateMatrix();

        // Kulüp mozaik deseni: alt/üst şeritler + blok içi renk kontrastı
        let col = primaryCol;
        if (s === 2 || s === 5 || (tIdx === 1 && i % 42 >= 18 && i % 42 <= 24)) {
          col = secondaryCol;
        } else if (s === 0) {
          col = neutralDark;
        }

        transforms.push({ matrix: dummy.matrix.clone(), color: col.clone() });
      }
    }
  }

  // Tek geometri ile ergonomik koltuk sırt + oturak görünümü
  const seatGeo = new THREE.BoxGeometry(0.58, 0.56, 0.44);
  const seatMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.08,
  });

  const instanced = new THREE.InstancedMesh(seatGeo, seatMat, transforms.length);
  for (let idx = 0; idx < transforms.length; idx += 1) {
    instanced.setMatrixAt(idx, transforms[idx].matrix);
    instanced.setColorAt(idx, transforms[idx].color);
  }
  instanced.instanceMatrix.needsUpdate = true;
  if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
  instanced.frustumCulled = false;

  return instanced;
}

export function buildStadiumWorld({ stadium, match, blocks, targetBlock, seat }) {
  const root = new THREE.Group();
  root.name = 'StadiumWorld';

  const primaryColor = stadium.primary_color || '#a90432';
  const secondaryColor = stadium.secondary_color || '#fdb912';
  const coords = computeBlockCoordinates(targetBlock, seat);
  const targetDir = coords.targetDir;

  const colliders = [];
  const animatedFlags = [];
  const floodlightSpots = [];
  const floodlightHeads = [];
  const scoreboardMaterials = [];

  // === 1. GECE/GÜNDÜZ GEÇİŞLİ GÖKYÜZÜ KUBBESİ (AtmosphereController tarafından yönetilir) ===
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 64;
  skyCanvas.height = 256;
  const sCtx = skyCanvas.getContext('2d');
  const grad = sCtx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#040712');
  grad.addColorStop(0.55, '#070b18');
  grad.addColorStop(0.84, '#111d36');
  grad.addColorStop(1, '#070b18');
  sCtx.fillStyle = grad;
  sCtx.fillRect(0, 0, 64, 256);
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;

  const nightSkyMat = new THREE.MeshBasicMaterial({
    map: skyTex,
    side: THREE.BackSide,
    depthWrite: false,
    transparent: true,
    opacity: 0.0, // Başlangıçta gündüz; gece modunda GSAP ile 1.0 olur
  });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(2200, 24, 16), nightSkyMat);
  root.add(skyDome);

  // Gece derbi modu için 900 yıldızlı gerçekçi yıldız kubbesi
  const starCount = 900;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(0.18 + Math.random() * 0.82); // Ufuk üstü yarım küre
    const r = 2050;
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starFieldMat = new THREE.PointsMaterial({
    color: 0xf8fafc,
    size: 5.5,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  const starField = new THREE.Points(starGeo, starFieldMat);
  root.add(starField);

  // === 2. 3000m x 3000m SONSUZ ZEMİN + UZAK ŞEHİR & YEŞİL TEPELER (BEYAZ BOŞLUK YOK) ===
  const outerGroundPBR = getAsphaltPBR(180, 180);
  const endlessGround = new THREE.Mesh(
    new THREE.PlaneGeometry(3200, 3200),
    new THREE.MeshStandardMaterial({
      map: outerGroundPBR.map,
      color: 0x3b483d, // Doğal şehir/toprak-yeşil harmanı
      roughness: 0.96,
    })
  );
  endlessGround.rotation.x = -Math.PI / 2;
  endlessGround.position.y = -0.35;
  endlessGround.receiveShadow = true;
  root.add(endlessGround);

  // Yürünebilir alanın dışından ufka kadar uzanan uzak şehir blokları, yeşil tepeler & yollar
  const codeLower = String(stadium.code || 'gs').toLowerCase();
  const isSeaZone = (x, z) => {
    if (codeLower === 'bjk' && z > 135) return true;
    if (codeLower === 'ts' && z < -125) return true;
    if (codeLower === 'fb' && z > 420) return true;
    return false;
  };

  // Uzak yeşil tepeler (ufuk çizgisini doğal kapatır)
  const hillMatA = new THREE.MeshStandardMaterial({ color: 0x2c6335, roughness: 0.95 });
  const hillMatB = new THREE.MeshStandardMaterial({ color: 0x36733f, roughness: 0.94 });
  for (let h = 0; h < 42; h += 1) {
    const ang = (h / 42) * Math.PI * 2;
    const dist = 680 + (h % 4) * 195;
    const hx = Math.sin(ang) * dist;
    const hz = -Math.cos(ang) * dist;
    if (isSeaZone(hx, hz)) continue;
    const radius = 135 + (h % 5) * 48;
    const height = 28 + (h % 6) * 18;
    const hill = new THREE.Mesh(
      new THREE.ConeGeometry(radius, height, 9),
      h % 2 === 0 ? hillMatA : hillMatB
    );
    hill.position.set(hx, height * 0.42 - 2, hz);
    hill.scale.set(1.6, 1, 1.3);
    root.add(hill);
  }

  // Uzak şehir blokları (InstancedMesh — tek draw-call ile canlı renkli 240 ufuk binası)
  const skylineTransforms = [];
  const skylineDummy = new THREE.Object3D();
  const skylineColors = [
    new THREE.Color('#c85a3a'),
    new THREE.Color('#f2e6d0'),
    new THREE.Color('#f0d68a'),
    new THREE.Color('#d97b54'),
    new THREE.Color('#7db8e8'),
    new THREE.Color('#e2c79d'),
  ];
  let skSeed = 4091;
  const skRand = () => {
    skSeed = (skSeed * 16807) % 2147483647;
    return (skSeed - 1) / 2147483646;
  };
  for (let i = 0; i < 240; i += 1) {
    const ang = (i / 240) * Math.PI * 2 + skRand() * 0.08;
    const dist = 395 + skRand() * 780;
    const bx = Math.sin(ang) * dist;
    const bz = -Math.cos(ang) * dist;
    if (isSeaZone(bx, bz)) continue;
    const bw = 18 + skRand() * 28;
    const bd = 16 + skRand() * 24;
    const bh = 16 + skRand() * (codeLower === 'gs' ? 68 : 42);
    skylineDummy.position.set(bx, bh / 2 - 0.3, bz);
    skylineDummy.rotation.set(0, skRand() * Math.PI, 0);
    skylineDummy.scale.set(bw, bh, bd);
    skylineDummy.updateMatrix();
    skylineTransforms.push({
      matrix: skylineDummy.matrix.clone(),
      color: skylineColors[i % skylineColors.length],
    });
  }
  if (skylineTransforms.length > 0) {
    const skGeo = new THREE.BoxGeometry(1, 1, 1);
    const skMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 });
    const skInst = new THREE.InstancedMesh(skGeo, skMat, skylineTransforms.length);
    for (let i = 0; i < skylineTransforms.length; i += 1) {
      skInst.setMatrixAt(i, skylineTransforms[i].matrix);
      skInst.setColorAt(i, skylineTransforms[i].color);
    }
    skInst.instanceMatrix.needsUpdate = true;
    if (skInst.instanceColor) skInst.instanceColor.needsUpdate = true;
    skInst.frustumCulled = false;
    root.add(skInst);
  }

  // Ufka uzanan ana bağlantı yolları
  const horizonRoadMat = new THREE.MeshStandardMaterial({ color: 0x262a33, roughness: 0.9 });
  for (const [rx, rz, rw, rl] of [
    [0, -760, 22, 1300],
    [0, 760, 22, 1300],
    [760, 0, 1300, 22],
    [-760, 0, 1300, 22],
  ]) {
    if (isSeaZone(rx, rz)) continue;
    const rMesh = new THREE.Mesh(new THREE.PlaneGeometry(rw, rl), horizonRoadMat);
    rMesh.rotation.x = -Math.PI / 2;
    rMesh.position.set(rx, -0.18, rz);
    root.add(rMesh);
  }

  // İç stadyum çevresi PBR asfalt & Arnavut kaldırımı
  const asphaltPBR = getAsphaltPBR(64, 64);
  const cobbleRingPBR = getCobblestonePBR(16, 16);
  const cobbleWalkPBR = getCobblestonePBR(3, 12);

  const asphaltMaterial = new THREE.MeshStandardMaterial({
    map: asphaltPBR.map,
    bumpMap: asphaltPBR.bumpMap,
    bumpScale: 0.08,
    roughness: 0.9,
    metalness: 0.04,
  });
  const plazaGround = new THREE.Mesh(new THREE.CircleGeometry(385, 72), asphaltMaterial);
  plazaGround.rotation.x = -Math.PI / 2;
  plazaGround.receiveShadow = true;
  root.add(plazaGround);

  const plazaRing = new THREE.Mesh(
    new THREE.RingGeometry(74, 118, 64),
    new THREE.MeshStandardMaterial({
      map: cobbleRingPBR.map,
      bumpMap: cobbleRingPBR.bumpMap,
      bumpScale: 0.14,
      color: 0xe5e7eb,
      roughness: 0.84,
    })
  );
  plazaRing.rotation.x = -Math.PI / 2;
  plazaRing.position.y = 0.02;
  plazaRing.receiveShadow = true;
  root.add(plazaRing);

  const walkwayMat = new THREE.MeshStandardMaterial({
    map: cobbleWalkPBR.map,
    bumpMap: cobbleWalkPBR.bumpMap,
    bumpScale: 0.14,
    roughness: 0.82,
  });
  const walkwayDefs = [
    { x: 0, z: -102, w: 15, l: 54 },
    { x: 0, z: 102, w: 15, l: 54 },
    { x: 92, z: 0, w: 56, l: 15 },
    { x: -92, z: 0, w: 56, l: 15 },
  ];
  for (const w of walkwayDefs) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w.w, 0.08, w.l), walkwayMat);
    mesh.position.set(w.x, 0.04, w.z);
    mesh.receiveShadow = true;
    root.add(mesh);
  }

  const startPlazaDisc = new THREE.Mesh(
    new THREE.CylinderGeometry(13.5, 14, 0.1, 32),
    new THREE.MeshStandardMaterial({ color: 0x263042, roughness: 0.85 })
  );
  startPlazaDisc.position.set(0, 0.05, 108);
  startPlazaDisc.receiveShadow = true;
  root.add(startPlazaDisc);

  const startPlazaRing = new THREE.Mesh(
    new THREE.RingGeometry(12.2, 13.4, 32),
    new THREE.MeshBasicMaterial({ color: secondaryColor, side: THREE.DoubleSide })
  );
  startPlazaRing.rotation.x = -Math.PI / 2;
  startPlazaRing.position.set(0, 0.11, 108);
  root.add(startPlazaRing);

  // === 3. DIŞ ÇEVRE AĞAÇLAR, AYDINLATMA DİREKLERİ & TAKIM BAYRAKLARI ===
  const treePositions = [
    [-16, 94],
    [16, 94],
    [-16, 112],
    [16, 112],
    [-16, -94],
    [16, -94],
    [-82, -16],
    [-82, 16],
    [82, -16],
    [82, 16],
    [-76, 62],
    [76, 62],
    [-76, -62],
    [76, -62],
    [-50, 92],
    [50, 92],
    [-50, -92],
    [50, -92],
    [-98, 42],
    [98, 42],
    [-98, -42],
    [98, -42],
  ];
  for (let i = 0; i < treePositions.length; i += 1) {
    const [tx, tz] = treePositions[i];
    const scale = 0.95 + (i % 3) * 0.2;
    root.add(buildRealisticTree(tx, tz, scale, i));
    colliders.push({ x: tx, z: tz, r: 1.1 });
  }

  const streetLampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfef08a,
    emissiveIntensity: 0.2,
    roughness: 0.3,
  });

  const lampPositions = [
    [-10, 88],
    [10, 88],
    [-10, 104],
    [10, 104],
    [-10, -88],
    [10, -88],
    [-76, -10],
    [-76, 10],
    [76, -10],
    [76, 10],
    [-56, 72],
    [56, 72],
    [-56, -72],
    [56, -72],
  ];
  for (const [lx, lz] of lampPositions) {
    root.add(buildStreetLamp(lx, lz, streetLampBulbMat));
    colliders.push({ x: lx, z: lz, r: 0.65 });
  }

  const flagPositions = [
    [-22, 85],
    [22, 85],
    [-22, -85],
    [22, -85],
    [74, -24],
    [74, 24],
    [-74, -24],
    [-74, 24],
  ];
  for (const [fx, fz] of flagPositions) {
    const flagObj = buildFlag(fx, fz, primaryColor, secondaryColor);
    root.add(flagObj.group);
    animatedFlags.push(flagObj.flagMesh);
    colliders.push({ x: fx, z: fz, r: 0.5 });
  }

  // Dış Meydan Bilgilendirme Panoları (public/references/{code}/exterior.jpg & gate.jpg slotları)
  const refImages = getClubReferenceImages(stadium.code);
  const leftBillboard = buildPlazaBillboard({
    x: -17.5,
    z: 99,
    rotY: 0.34,
    title: stadium.name.toUpperCase(),
    subtitle: `${stadium.club_name.toUpperCase()} • ${stadium.capacity.toLocaleString('tr-TR')} KAPASİTE`,
    imageUrl: refImages.exterior,
    stadium,
    accent: secondaryColor,
  });
  root.add(leftBillboard.group);
  scoreboardMaterials.push(leftBillboard.screenMat);
  colliders.push({ x: -17.5, z: 99, r: 2.6 });

  const rightBillboard = buildPlazaBillboard({
    x: 17.5,
    z: 99,
    rotY: -0.34,
    title: targetBlock.gate_name.toUpperCase(),
    subtitle: `BLOK ${targetBlock.code} • ${targetBlock.tribune_name.toUpperCase()} TRİBÜNÜ`,
    imageUrl: refImages.gate,
    stadium,
    accent: '#eab308',
  });
  root.add(rightBillboard.group);
  scoreboardMaterials.push(rightBillboard.screenMat);
  colliders.push({ x: 17.5, z: 99, r: 2.6 });

  // === DEV FANZONE LED EKRANI (Dış Meydan — Saniyede 1 kez güncellenir, 0 FPS maliyeti) ===
  const fanzoneCanvas = document.createElement('canvas');
  fanzoneCanvas.width = 768;
  fanzoneCanvas.height = 384;
  const fzCtx = fanzoneCanvas.getContext('2d');
  const fzTex = new THREE.CanvasTexture(fanzoneCanvas);
  fzTex.colorSpace = THREE.SRGBColorSpace;

  const homeLabel = (match?.home_team || stadium.club_name).toUpperCase();
  const awayLabel = (match?.away_team || 'RAKİP TAKIM').toUpperCase();
  let fzTick = 0;

  const drawFanzoneLed = (remainingSec = 90) => {
    const mins = Math.floor(Math.max(0, remainingSec) / 60);
    const secs = Math.floor(Math.max(0, remainingSec) % 60);
    const timerStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    const stripeShift = (fzTick % 4) * 48;

    fzCtx.fillStyle = '#090c14';
    fzCtx.fillRect(0, 0, 768, 384);

    // Üst ve alt animasyonlu kulüp şeritleri
    for (let sx = -96; sx < 864; sx += 96) {
      fzCtx.fillStyle = primaryColor;
      fzCtx.fillRect(sx + stripeShift, 0, 48, 22);
      fzCtx.fillRect(sx - stripeShift, 362, 48, 22);
      fzCtx.fillStyle = secondaryColor;
      fzCtx.fillRect(sx + 48 + stripeShift, 0, 48, 22);
      fzCtx.fillRect(sx + 48 - stripeShift, 362, 48, 22);
    }

    // Üst canlı yayın rozeti
    fzCtx.fillStyle = '#FFE600';
    fzCtx.fillRect(210, 38, 348, 36);
    fzCtx.fillStyle = '#000000';
    fzCtx.font = '800 20px "Space Grotesk", Inter, sans-serif';
    fzCtx.textAlign = 'center';
    fzCtx.textBaseline = 'middle';
    fzCtx.fillText('● CANLI FANZONE • MAÇ GÜNÜ', 384, 56);

    // Takımlar başlığı
    fzCtx.fillStyle = '#ffffff';
    fzCtx.font = '800 34px "Space Grotesk", Inter, sans-serif';
    fzCtx.fillText(`${homeLabel}  VS  ${awayLabel}`, 384, 128, 720);

    // Dev geri sayım kutusu
    fzCtx.fillStyle = primaryColor;
    fzCtx.fillRect(234, 162, 300, 96);
    fzCtx.strokeStyle = secondaryColor;
    fzCtx.lineWidth = 5;
    fzCtx.strokeRect(234, 162, 300, 96);

    fzCtx.fillStyle = '#ffffff';
    fzCtx.font = '800 56px "JetBrains Mono", monospace';
    fzCtx.fillText(timerStr, 384, 212);

    // Alt hoş geldiniz mesajı
    fzCtx.fillStyle = '#FFE600';
    fzCtx.font = '800 22px Inter, sans-serif';
    fzCtx.fillText('MAÇ BAŞLAMAK ÜZERE • STADA HOŞ GELDİNİZ', 384, 304, 720);

    fzCtx.fillStyle = '#cbd5e1';
    fzCtx.font = '700 17px Inter, sans-serif';
    fzCtx.fillText(`${stadium.name.toUpperCase()} • PASSOSTAD 3D`, 384, 338, 720);

    fzTex.needsUpdate = true;
  };
  drawFanzoneLed(90);

  const fanzoneGroup = new THREE.Group();
  const fzX = codeLower === 'ts' ? 28 : -28;
  const fzZ = 88;
  fanzoneGroup.position.set(fzX, 0, fzZ);
  fanzoneGroup.rotation.y = codeLower === 'ts' ? -0.45 : 0.45;

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.7, roughness: 0.35 });
  for (const px of [-5.2, 5.2]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.75, 11.2, 0.75), steelMat);
    leg.position.set(px, 5.6, -0.4);
    fanzoneGroup.add(leg);
  }
  const fzFrame = new THREE.Mesh(
    new THREE.BoxGeometry(14.8, 7.8, 0.9),
    new THREE.MeshStandardMaterial({ color: primaryColor, roughness: 0.4, metalness: 0.3 })
  );
  fzFrame.position.set(0, 7.8, 0);
  fanzoneGroup.add(fzFrame);

  const fzScreenMat = new THREE.MeshStandardMaterial({
    map: fzTex,
    emissive: 0xffffff,
    emissiveMap: fzTex,
    emissiveIntensity: 0.85,
    roughness: 0.25,
  });
  scoreboardMaterials.push(fzScreenMat);
  const fzScreen = new THREE.Mesh(new THREE.PlaneGeometry(14.0, 7.0), fzScreenMat);
  fzScreen.position.set(0, 7.8, 0.48);
  fanzoneGroup.add(fzScreen);

  root.add(fanzoneGroup);
  colliders.push({ x: fzX, z: fzZ, r: 5.5 });

  let fzAccum = 0;
  const fanzoneLedController = {
    update(dt, remainingSec) {
      fzAccum += dt;
      if (fzAccum >= 1.0) {
        fzAccum = 0;
        fzTick += 1;
        drawFanzoneLed(remainingSec);
      }
    },
  };

  // 4 Büyük Stadyuma Özel İkonik Dış Çevre Mimari Detayları
  const landmarks = buildStadiumLandmarks({ stadium, colliders });
  root.add(landmarks.group);
  const cityWindowMaterials = [];
  for (const accMat of landmarks.emissiveAccents) {
    scoreboardMaterials.push(accMat);
    cityWindowMaterials.push(accMat);
  }

  // === 4. STADYUM DIŞ CEPHESİ ===
  const facadeGroup = new THREE.Group();
  root.add(facadeGroup);

  const facadeConcreteTex = createConcreteFacadeTexture();
  const wallMat = new THREE.MeshStandardMaterial({
    map: facadeConcreteTex,
    roughness: 0.62,
    metalness: 0.24,
  });
  const ribMat = new THREE.MeshStandardMaterial({
    color: 0x334057,
    roughness: 0.42,
    metalness: 0.45,
  });
  const clubBandMat = new THREE.MeshStandardMaterial({
    color: primaryColor,
    emissive: primaryColor,
    emissiveIntensity: 0.2,
    roughness: 0.35,
  });
  const accentBandMat = new THREE.MeshStandardMaterial({
    color: secondaryColor,
    emissive: secondaryColor,
    emissiveIntensity: 0.2,
    roughness: 0.35,
  });

  const segments = 48;
  for (let i = 0; i < segments; i += 1) {
    const a1 = (i / segments) * Math.PI * 2;
    const a2 = ((i + 1) / segments) * Math.PI * 2;

    const x1 = Math.sin(a1) * STADIUM_RX;
    const z1 = -Math.cos(a1) * STADIUM_RZ;
    const x2 = Math.sin(a2) * STADIUM_RX;
    const z2 = -Math.cos(a2) * STADIUM_RZ;

    const segLen = Math.hypot(x2 - x1, z2 - z1) + 0.35;
    const mx = (x1 + x2) / 2;
    const mz = (z1 + z2) / 2;
    const rotY = Math.atan2(x2 - x1, z2 - z1);

    const panel = new THREE.Mesh(new THREE.BoxGeometry(2.6, 29.5, segLen), wallMat);
    panel.position.set(mx, 14.75, mz);
    panel.rotation.y = rotY;
    panel.castShadow = true;
    panel.receiveShadow = true;
    facadeGroup.add(panel);

    const rib = new THREE.Mesh(new THREE.BoxGeometry(3.5, 30.8, 0.9), ribMat);
    rib.position.set(x1, 15.4, z1);
    rib.rotation.y = rotY;
    facadeGroup.add(rib);

    const band1 = new THREE.Mesh(new THREE.BoxGeometry(3.15, 2.2, segLen), clubBandMat);
    band1.position.set(mx, 19.5, mz);
    band1.rotation.y = rotY;
    facadeGroup.add(band1);

    const band2 = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.9, segLen), accentBandMat);
    band2.position.set(mx, 22.0, mz);
    band2.rotation.y = rotY;
    facadeGroup.add(band2);
  }

  const stadiumSignTex = createSignTexture({
    title: stadium.name.toUpperCase(),
    subtitle: `${stadium.club_name.toUpperCase()} • RESMİ STADYUM`,
    bg: '#0b0e14',
    accent: secondaryColor,
    width: 768,
    height: 160,
  });
  const facadeSignDefs = [
    { x: 0, z: STADIUM_RZ + 2.2, ry: 0 },
    { x: 0, z: -(STADIUM_RZ + 2.2), ry: Math.PI },
    { x: STADIUM_RX + 2.2, z: 0, ry: Math.PI / 2 },
    { x: -(STADIUM_RX + 2.2), z: 0, ry: -Math.PI / 2 },
  ];
  for (const s of facadeSignDefs) {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(28, 5.8),
      new THREE.MeshBasicMaterial({ map: stadiumSignTex })
    );
    mesh.position.set(s.x, 25.4, s.z);
    mesh.rotation.y = s.ry;
    facadeGroup.add(mesh);
  }

  // === 5. 4 ANA GİRİŞ KAPISI & FİZİKSEL TURNİKELER ===
  const gates = [];
  const cardinalDirections = [0, 90, 180, 270];
  for (const dir of cardinalDirections) {
    const dirBlocks = blocks.filter((b) => normalizeAngleDeg(b.angle_deg) === dir);
    const matchingTarget = dir === targetDir ? targetBlock : null;
    const primaryBlock = matchingTarget || dirBlocks[0];
    const gateName = primaryBlock?.gate_name || `Kapı ${dir}`;
    const tribuneName = primaryBlock?.tribune_name || 'Tribün';

    const gateObj = buildGatePortal({
      direction: dir,
      gateName,
      tribuneName,
      isTarget: dir === targetDir,
      stadium,
    });
    root.add(gateObj.group);
    gates.push(gateObj);
  }

  const targetGate = gates.find((g) => g.isTarget) || gates[0];

  // === 6. STADYUM İÇİ: PROSEDÜREL ŞERİTLİ ÇİM SAHA, KALELER, REKLAM PANOLARI ===
  const surroundFloor = new THREE.Mesh(
    new THREE.PlaneGeometry(STADIUM_RX * 2 - 4, STADIUM_RZ * 2 - 4),
    new THREE.MeshStandardMaterial({ color: 0x16281f, roughness: 0.9 })
  );
  surroundFloor.rotation.x = -Math.PI / 2;
  surroundFloor.position.y = 0.06;
  root.add(surroundFloor);

  const pitchTex = createPitchTexture();
  const pitchMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(PITCH_HALF_W * 2, PITCH_HALF_L * 2),
    new THREE.MeshStandardMaterial({ map: pitchTex, roughness: 0.82, metalness: 0.02 })
  );
  pitchMesh.rotation.x = -Math.PI / 2;
  pitchMesh.position.y = 0.1;
  pitchMesh.receiveShadow = true;
  root.add(pitchMesh);

  root.add(buildGoal(-PITCH_HALF_L));
  root.add(buildGoal(PITCH_HALF_L));

  const cornerFlagCoords = [
    [-PITCH_HALF_W + 0.4, -PITCH_HALF_L + 0.4],
    [PITCH_HALF_W - 0.4, -PITCH_HALF_L + 0.4],
    [-PITCH_HALF_W + 0.4, PITCH_HALF_L - 0.4],
    [PITCH_HALF_W - 0.4, PITCH_HALF_L - 0.4],
  ];
  const cornerPoleMat = new THREE.MeshStandardMaterial({ color: 0xffffff });
  const cornerClothMat = new THREE.MeshBasicMaterial({ color: secondaryColor, side: THREE.DoubleSide });
  for (const [cx, cz] of cornerFlagCoords) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 6), cornerPoleMat);
    p.position.set(cx, 0.95, cz);
    root.add(p);
    const c = new THREE.Mesh(new THREE.PlaneGeometry(0.65, 0.42), cornerClothMat);
    c.position.set(cx + 0.32, 1.62, cz);
    root.add(c);
  }

  const adTex = createAdBoardTexture(stadium);
  const adMat = new THREE.MeshStandardMaterial({
    map: adTex,
    emissive: 0xffffff,
    emissiveMap: adTex,
    emissiveIntensity: 0.25,
    roughness: 0.4,
  });
  scoreboardMaterials.push(adMat);

  const adBoards = [
    { x: 0, z: -(PITCH_HALF_L + 3.2), w: PITCH_HALF_W * 2 + 4, ry: 0 },
    { x: 0, z: PITCH_HALF_L + 3.2, w: PITCH_HALF_W * 2 + 4, ry: Math.PI },
    { x: -(PITCH_HALF_W + 3.2), z: 0, w: PITCH_HALF_L * 2 + 4, ry: Math.PI / 2 },
    { x: PITCH_HALF_W + 3.2, z: 0, w: PITCH_HALF_L * 2 + 4, ry: -Math.PI / 2 },
  ];
  for (const b of adBoards) {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(b.w, 1.3), adMat);
    mesh.position.set(b.x, 0.78, b.z);
    mesh.rotation.y = b.ry;
    root.add(mesh);
  }

  // === 7. ALT & ÜST KAT TRİBÜN BASAMAKLARI + INSTANCED KOLTUKLAR + PANKARTLAR ===
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x242c3c, roughness: 0.85 });
  const stepTrimMat = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.88 });
  const glassRailMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    transparent: true,
    opacity: 0.32,
    roughness: 0.15,
    metalness: 0.3,
  });

  const buildTierRing = ({ steps, rxStart, rzStart, stepDepth, yStart, stepRise, isUpper }) => {
    const segs = 40;
    for (let s = 0; s < steps; s += 1) {
      const rx = rxStart + s * stepDepth;
      const rz = rzStart + s * stepDepth;
      const y = yStart + s * stepRise;
      const mat = s % 2 === 0 ? concreteMat : stepTrimMat;

      for (let i = 0; i < segs; i += 1) {
        const a1 = (i / segs) * Math.PI * 2;
        const a2 = ((i + 1) / segs) * Math.PI * 2;
        const x1 = Math.sin(a1) * rx;
        const z1 = -Math.cos(a1) * rz;
        const x2 = Math.sin(a2) * rx;
        const z2 = -Math.cos(a2) * rz;

        const len = Math.hypot(x2 - x1, z2 - z1) + 0.45;
        const mx = (x1 + x2) / 2;
        const mz = (z1 + z2) / 2;
        const rotY = Math.atan2(x2 - x1, z2 - z1);

        const stepMesh = new THREE.Mesh(
          new THREE.BoxGeometry(stepDepth + 0.3, isUpper ? stepRise + 0.55 : stepRise + 0.45, len),
          mat
        );
        stepMesh.position.set(mx, y, mz);
        stepMesh.rotation.y = rotY;
        stepMesh.receiveShadow = true;
        root.add(stepMesh);
      }
    }
  };

  buildTierRing({
    steps: 8,
    rxStart: 35.5,
    rzStart: 48.5,
    stepDepth: 1.45,
    yStart: 2.8,
    stepRise: 1.05,
    isUpper: false,
  });

  buildTierRing({
    steps: 8,
    rxStart: 50.5,
    rzStart: 63.5,
    stepDepth: 1.35,
    yStart: 15.4,
    stepRise: 1.15,
    isUpper: true,
  });

  // InstancedMesh 3D Koltuk Blokları (60 FPS tek draw-call)
  const instancedSeats = buildInstancedStadiumSeats(primaryColor, secondaryColor);
  root.add(instancedSeats);

  // Maç Günü Pankartları (Üst kat alın duvarında kulüp sloganlı pankartlar)
  const bannerTex = createBannerTexture(stadium);
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.65,
    side: THREE.DoubleSide,
  });
  const bannerAngles = [0, 45, 90, 135, 180, 225, 270, 315];
  for (const deg of bannerAngles) {
    const rad = (deg * Math.PI) / 180;
    const bx = Math.sin(rad) * 45.2;
    const bz = -Math.cos(rad) * 58.2;
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(16.5, 1.85), bannerMat);
    banner.position.set(bx, 13.1, bz);
    banner.lookAt(0, 13.1, 0);
    root.add(banner);
  }

  // Yürünebilir İç Koridor Halkaları
  const buildWalkwayRing = (rxCenter, rzCenter, width, yLevel) => {
    const segs = 44;
    const deckMat = new THREE.MeshStandardMaterial({ color: 0x262f40, roughness: 0.78 });
    for (let i = 0; i < segs; i += 1) {
      const a1 = (i / segs) * Math.PI * 2;
      const a2 = ((i + 1) / segs) * Math.PI * 2;
      const x1 = Math.sin(a1) * rxCenter;
      const z1 = -Math.cos(a1) * rzCenter;
      const x2 = Math.sin(a2) * rxCenter;
      const z2 = -Math.cos(a2) * rzCenter;
      const len = Math.hypot(x2 - x1, z2 - z1) + 0.5;
      const mx = (x1 + x2) / 2;
      const mz = (z1 + z2) / 2;
      const rotY = Math.atan2(x2 - x1, z2 - z1);

      const deck = new THREE.Mesh(new THREE.BoxGeometry(width, 0.55, len), deckMat);
      deck.position.set(mx, yLevel - 0.28, mz);
      deck.rotation.y = rotY;
      deck.receiveShadow = true;
      root.add(deck);

      const rxIn = rxCenter - width / 2 + 0.15;
      const rzIn = rzCenter - width / 2 + 0.15;
      const gx = (Math.sin(a1) + Math.sin(a2)) * 0.5 * rxIn;
      const gz = (-Math.cos(a1) - Math.cos(a2)) * 0.5 * rzIn;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.15, len * 0.94), glassRailMat);
      rail.position.set(gx, yLevel + 0.58, gz);
      rail.rotation.y = rotY;
      root.add(rail);
    }
  };

  buildWalkwayRing(32.5, 45.5, 4.8, 2.0);
  buildWalkwayRing(47.8, 60.8, 4.6, 14.0);

  // === 8. BLOK TABELALARI (Koltuk göz hizasını engellememesi için alın duvarında) ===
  for (const b of blocks) {
    const rad = (normalizeAngleDeg(b.angle_deg) * Math.PI) / 180;
    const isUpper = b.tier === 'Üst';
    const rx = isUpper ? 47.0 : 32.0;
    const rz = isUpper ? 60.0 : 45.0;
    const bx = Math.sin(rad) * rx;
    const bz = -Math.cos(rad) * rz;
    const by = isUpper ? 13.8 : 2.35;

    const isSelectedBlock = b.id === targetBlock.id || b.code === targetBlock.code;
    const blkTex = createSignTexture({
      title: `BLOK ${b.code}`,
      subtitle: `${b.tribune_name} ${b.tier}`,
      bg: isSelectedBlock ? '#1f1a08' : '#0f1420',
      accent: isSelectedBlock ? '#eab308' : secondaryColor,
      width: 320,
      height: 110,
    });
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 1.9),
      new THREE.MeshBasicMaterial({ map: blkTex, side: THREE.DoubleSide })
    );
    sign.position.set(bx, by, bz);
    sign.lookAt(0, by, 0);
    root.add(sign);
  }

  // === 9. ÇATI KONSTRÜKSİYONU, 4 DEV PROJEKTÖR & SKOR TABELASI ===
  const roofMat = new THREE.MeshStandardMaterial({
    color: 0x192132,
    roughness: 0.45,
    metalness: 0.45,
    side: THREE.DoubleSide,
  });
  const trussMat = new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.35 });

  const roofSegs = 48;
  for (let i = 0; i < roofSegs; i += 1) {
    const a1 = (i / roofSegs) * Math.PI * 2;
    const a2 = ((i + 1) / roofSegs) * Math.PI * 2;
    const rxMid = 51.5;
    const rzMid = 63.5;
    const x1 = Math.sin(a1) * rxMid;
    const z1 = -Math.cos(a1) * rzMid;
    const x2 = Math.sin(a2) * rxMid;
    const z2 = -Math.cos(a2) * rzMid;
    const len = Math.hypot(x2 - x1, z2 - z1) + 0.6;
    const mx = (x1 + x2) / 2;
    const mz = (z1 + z2) / 2;
    const rotY = Math.atan2(x2 - x1, z2 - z1);

    const canopy = new THREE.Mesh(new THREE.BoxGeometry(27, 0.85, len), roofMat);
    canopy.position.set(mx, 31.4, mz);
    canopy.rotation.y = rotY;
    root.add(canopy);

    if (i % 3 === 0) {
      const truss = new THREE.Mesh(new THREE.BoxGeometry(28.5, 1.25, 0.75), trussMat);
      truss.position.set(mx, 30.6, mz);
      truss.rotation.y = rotY;
      root.add(truss);
    }

    const xIn = Math.sin((a1 + a2) * 0.5) * 38.2;
    const zIn = -Math.cos((a1 + a2) * 0.5) * 50.2;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.55, len * 0.85), accentBandMat);
    rim.position.set(xIn, 30.9, zIn);
    rim.rotation.y = rotY;
    root.add(rim);
  }

  // 4 Köşe Dev Projektör Direkleri + SpotLight kaynakları (Gece Derbi Modu için!)
  const towerCoords = [
    [-58, -68],
    [58, -68],
    [-58, 68],
    [58, 68],
  ];
  const towerFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.6, roughness: 0.4 });
  const pitchCenterTarget = new THREE.Object3D();
  pitchCenterTarget.position.set(0, 0, 0);
  root.add(pitchCenterTarget);

  for (const [tx, tz] of towerCoords) {
    const tower = new THREE.Group();
    tower.position.set(tx, 0, tz);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.8, 46, 8), trussMat);
    mast.position.y = 23;
    tower.add(mast);

    const headBox = new THREE.Mesh(new THREE.BoxGeometry(9.5, 5.2, 1.4), towerFrameMat);
    headBox.position.y = 46.5;
    headBox.lookAt(0, 6, 0);
    tower.add(headBox);

    const lampFaceMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      emissive: 0xfffbeb,
      emissiveIntensity: 0.08, // Gündüz kısık, gece modunda GSAP ile 2.4'e çıkar
      roughness: 0.25,
    });
    floodlightHeads.push(lampFaceMat);

    const lightFace = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 4.3), lampFaceMat);
    lightFace.position.z = 0.76;
    headBox.add(lightFace);

    // Projektör SpotLight (sahaya yönlendirilmiş)
    const spot = new THREE.SpotLight(0xfffbeb, 0, 210, Math.PI / 3.4, 0.45, 0.8);
    spot.position.set(tx * 0.92, 46, tz * 0.92);
    spot.target = pitchCenterTarget;
    root.add(spot);
    floodlightSpots.push(spot);

    root.add(tower);
  }

  // Canlı Maç Skor Tabelaları
  const scoreboardController = createScoreboardController(stadium, match);
  const scoreTex = scoreboardController.texture;
  const scoreMat = new THREE.MeshStandardMaterial({
    map: scoreTex,
    emissive: 0xffffff,
    emissiveMap: scoreTex,
    emissiveIntensity: 0.35, // Gece modunda GSAP ile 1.25'e parlar
    roughness: 0.35,
  });
  scoreboardMaterials.push(scoreMat);
  const scoreFrameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.5, roughness: 0.4 });

  for (const sz of [-51.5, 51.5]) {
    const sbGroup = new THREE.Group();
    sbGroup.position.set(0, 26.8, sz);
    sbGroup.lookAt(0, 25.5, 0);

    const casing = new THREE.Mesh(new THREE.BoxGeometry(20.5, 7.2, 1.2), scoreFrameMat);
    sbGroup.add(casing);

    const screen = new THREE.Mesh(new THREE.PlaneGeometry(19.6, 6.4), scoreMat);
    screen.position.z = 0.64;
    sbGroup.add(screen);

    root.add(sbGroup);
  }

  // === 10. SARI IŞIK HUZMELERİ & HEDEF KOLTUK VURGU HALKASI ===
  const gateBeacon = createBeacon(0xfacc15, 44);
  gateBeacon.position.set(targetGate.triggerPos.x, 0, targetGate.triggerPos.z);
  root.add(gateBeacon);

  const blockBeacon = createBeacon(0xfacc15, 22);
  blockBeacon.position.set(coords.blockEntryPosition.x, coords.interiorY, coords.blockEntryPosition.z);
  blockBeacon.visible = false;
  root.add(blockBeacon);

  const seatHighlightHalo = createSeatHighlightHalo();
  seatHighlightHalo.position.copy(coords.seatBasePosition);
  seatHighlightHalo.visible = false;
  root.add(seatHighlightHalo);

  const spawnPosition = new THREE.Vector3(0, 0, 108);

  const worldObj = {
    group: root,
    gates,
    targetGate,
    spawnPosition,
    interiorSpawnPosition: coords.interiorSpawnPosition,
    interiorY: coords.interiorY,
    interiorBounds: coords.interiorBounds,
    stadiumBounds: {
      outerRx: STADIUM_RX + 2.0,
      outerRz: STADIUM_RZ + 2.0,
      worldRadius: 360,
    },
    blockEntryPosition: coords.blockEntryPosition,
    seatCameraPosition: coords.seatCameraPosition,
    seatBasePosition: coords.seatBasePosition,
    seatLookTarget: coords.seatLookTarget,
    targetCoords: coords,
    colliders,
    gateBeacon,
    blockBeacon,
    seatHighlightHalo,
    animatedFlags,
    animatedWaters: landmarks.animatedWaters,
    animatedVehicles: landmarks.animatedVehicles,
    animatedBoats: landmarks.animatedBoats,
    interactiveSpots: landmarks.interactiveSpots,
    scoreboardController,
    fanzoneLedController,
    // AtmosphereController (4 Atmosfer + Yağmur Islak Asfalt + Şehir Pencereleri + Projektörler) referansları
    atmosphereTargets: {
      nightSkyMat,
      starFieldMat,
      floodlightSpots,
      floodlightHeads,
      scoreboardMaterials,
      facadeLedMaterials: [clubBandMat, accentBandMat],
      streetLampBulbMat,
      asphaltMaterial,
      cityWindowMaterials,
    },
    /**
     * Hızlı blok kıyaslamada yeni bloğa geçerken hedef kapı, beacon ve koltuk koordinatlarını günceller.
     */
    setActiveTargetBlock(newBlock, newSeat = null) {
      const next = computeBlockCoordinates(newBlock, newSeat);
      worldObj.targetCoords = next;
      worldObj.interiorY = next.interiorY;
      worldObj.interiorBounds = next.interiorBounds;
      worldObj.interiorSpawnPosition.copy(next.interiorSpawnPosition);
      worldObj.blockEntryPosition.copy(next.blockEntryPosition);
      worldObj.seatCameraPosition.copy(next.seatCameraPosition);
      worldObj.seatBasePosition.copy(next.seatBasePosition);
      worldObj.seatLookTarget.copy(next.seatLookTarget);

      for (const g of worldObj.gates) {
        g.isTarget = g.direction === next.targetDir;
      }
      worldObj.targetGate = worldObj.gates.find((g) => g.isTarget) || worldObj.gates[0];
      worldObj.gateBeacon.position.set(worldObj.targetGate.triggerPos.x, 0, worldObj.targetGate.triggerPos.z);
      worldObj.blockBeacon.position.set(next.blockEntryPosition.x, next.interiorY, next.blockEntryPosition.z);
      worldObj.seatHighlightHalo.position.copy(next.seatBasePosition);
      return next;
    },
  };

  return worldObj;
}
