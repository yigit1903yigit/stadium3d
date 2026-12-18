import * as THREE from 'three';

const SKIN_TONES = [0xf2c49e, 0xe8b58d, 0xd49c72, 0xf7d6ba, 0xbf865c];
const HAIR_TONES = [0x1a1512, 0x3b271c, 0x5c3d28, 0x111827, 0x7a563b, 0x2c221e];
const PANTS_TONES = [0x1e293b, 0x0f172a, 0x334155, 0x374151, 0x1d3557, 0x4b5563, 0x292524];
const CIVILIAN_TOPS = [
  0x2563eb, 0x0d9488, 0xd97706, 0x475569, 0xf1f5f9,
  0x7c3aed, 0xbe123c, 0x15803d, 0x334155, 0xe11d48,
];

let sharedPool = null;
const matCache = new Map();

function getCachedStandardMat(key, params) {
  if (matCache.has(key)) return matCache.get(key);
  const mat = new THREE.MeshStandardMaterial(params);
  matCache.set(key, mat);
  return mat;
}

function createSubtleFaceTex(skinHex) {
  const key = `face_${skinHex}`;
  if (matCache.has(key)) return matCache.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = `#${skinHex.toString(16).padStart(6, '0')}`;
  ctx.fillRect(0, 0, 128, 64);

  // Gözler
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(54, 28, 3.8, 2.4, 0, 0, Math.PI * 2);
  ctx.ellipse(74, 28, 3.8, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1e2430';
  ctx.beginPath();
  ctx.arc(54, 28, 1.9, 0, Math.PI * 2);
  ctx.arc(74, 28, 1.9, 0, Math.PI * 2);
  ctx.fill();

  // Kaşlar
  ctx.strokeStyle = '#241c18';
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(49, 22);
  ctx.lineTo(59, 21.5);
  ctx.moveTo(69, 21.5);
  ctx.lineTo(79, 22);
  ctx.stroke();

  // Ağız
  ctx.strokeStyle = '#8b4e40';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(64, 36, 6, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.58, metalness: 0.02 });
  matCache.set(key, mat);
  return mat;
}

function createBlobShadowMat() {
  if (matCache.has('blob_shadow')) return matCache.get('blob_shadow');
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.42)');
  g.addColorStop(0.6, 'rgba(0, 0, 0, 0.18)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
  });
  matCache.set('blob_shadow', mat);
  return mat;
}

/**
 * 60 FPS için tüm NPC'ler ve gerçekçi karakterler tarafından paylaşılan hafif anatomik geometri havuzu.
 */
export function getSharedHumanPool() {
  if (sharedPool) return sharedPool;

  sharedPool = {
    blobShadow: new THREE.PlaneGeometry(0.92, 0.92),
    pelvis: new THREE.CylinderGeometry(0.185, 0.17, 0.16, 10),
    torso: new THREE.CylinderGeometry(0.225, 0.172, 0.52, 12),
    vest: new THREE.CylinderGeometry(0.236, 0.186, 0.44, 10),
    collar: new THREE.CylinderGeometry(0.11, 0.13, 0.06, 10),
    neck: new THREE.CylinderGeometry(0.058, 0.068, 0.11, 8),
    head: new THREE.SphereGeometry(0.138, 12, 10),
    hairShort: new THREE.SphereGeometry(0.145, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
    hairLongBack: new THREE.CylinderGeometry(0.135, 0.148, 0.24, 10, 1, false, Math.PI * 0.55, Math.PI * 0.9),
    capDome: new THREE.SphereGeometry(0.148, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
    capBrim: new THREE.BoxGeometry(0.19, 0.024, 0.14),
    beanieCrown: new THREE.SphereGeometry(0.15, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    beaniePom: new THREE.SphereGeometry(0.042, 6, 6),
    shoulder: new THREE.SphereGeometry(0.072, 8, 6),
    upperArm: new THREE.CylinderGeometry(0.062, 0.052, 0.27, 8),
    forearm: new THREE.CylinderGeometry(0.05, 0.042, 0.26, 8),
    hand: new THREE.SphereGeometry(0.046, 6, 6),
    thigh: new THREE.CylinderGeometry(0.096, 0.078, 0.42, 8),
    calf: new THREE.CylinderGeometry(0.075, 0.06, 0.4, 8),
    shoeUpper: new THREE.BoxGeometry(0.135, 0.085, 0.245),
    shoeSole: new THREE.BoxGeometry(0.145, 0.036, 0.26),
    scarfCollar: new THREE.TorusGeometry(0.138, 0.036, 6, 12),
    scarfTail: new THREE.BoxGeometry(0.095, 0.34, 0.03),
    blobShadowMat: createBlobShadowMat(),
    soleMat: getCachedStandardMat('shoe_sole', { color: 0xf8fafc, roughness: 0.55 }),
    shoeDarkMat: getCachedStandardMat('shoe_dark', { color: 0x1e293b, roughness: 0.62 }),
    shoeLightMat: getCachedStandardMat('shoe_light', { color: 0xe2e8f0, roughness: 0.55 }),
  };

  return sharedPool;
}

/**
 * Gerçek insan anatomisine uygun oranlı, dizden ve dirsekten bükülebilen,
 * yumuşak dairesel zemin gölgeli (blob shadow), 60 FPS optimize 3D karakter oluşturur.
 */
export function createRealisticHuman({
  seedIndex = 0,
  primaryHex = '#a90432',
  secondaryHex = '#fdb912',
  topHex = null,
  pantsHex = null,
  vestHex = null,
  capHex = null,
  scarfHex = null,
  forceClubFan = false,
  longHair = null,
  heightScale = null,
  castShadow = false,
  includeBlobShadow = true,
} = {}) {
  const pool = getSharedHumanPool();
  const idx = Math.abs(Math.floor(seedIndex));

  const group = new THREE.Group();
  const bodyRoot = new THREE.Group();
  group.add(bodyRoot);

  const scale = heightScale ?? 0.93 + ((idx * 17) % 16) * 0.01;
  group.scale.setScalar(scale);

  // Yumuşak zemin gölgesi (blob shadow — ağır realtime castShadow yerine sıfır kasma!)
  if (includeBlobShadow) {
    const shadow = new THREE.Mesh(pool.blobShadow, pool.blobShadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    group.add(shadow);
  }

  const skinHex = SKIN_TONES[idx % SKIN_TONES.length];
  const hairHex = HAIR_TONES[(idx * 3) % HAIR_TONES.length];
  const chosenPants = pantsHex ?? PANTS_TONES[(idx * 5) % PANTS_TONES.length];

  let chosenTop = topHex;
  let isClubKit = forceClubFan;
  if (chosenTop === null || chosenTop === undefined) {
    const mod = idx % 10;
    if (mod < 4) {
      chosenTop = primaryHex;
      isClubKit = true;
    } else if (mod < 6) {
      chosenTop = secondaryHex;
      isClubKit = true;
    } else {
      chosenTop = CIVILIAN_TOPS[idx % CIVILIAN_TOPS.length];
      isClubKit = false;
    }
  }

  const skinMat = getCachedStandardMat(`skin_${skinHex}`, { color: skinHex, roughness: 0.62 });
  const faceMat = createSubtleFaceTex(skinHex);
  const hairMat = getCachedStandardMat(`hair_${hairHex}`, { color: hairHex, roughness: 0.8 });
  const pantsMat = getCachedStandardMat(`pants_${chosenPants}`, { color: chosenPants, roughness: 0.8 });
  const topMat = getCachedStandardMat(`top_${chosenTop}`, { color: chosenTop, roughness: 0.56 });
  const sleeveMat = isClubKit
    ? getCachedStandardMat(`sleeve_${secondaryHex}_${idx % 2}`, {
        color: idx % 2 === 0 ? chosenTop : secondaryHex,
        roughness: 0.56,
      })
    : topMat;
  const shoeMat = idx % 2 === 0 ? pool.shoeDarkMat : pool.shoeLightMat;

  // === DİZDEN BÜKÜLEBİLEN ANATOMİK BACAKLAR ===
  const buildLeg = (xOff) => {
    const hip = new THREE.Group();
    hip.position.set(xOff, 0.86, 0);

    const thigh = new THREE.Mesh(pool.thigh, pantsMat);
    thigh.position.y = -0.21;
    thigh.castShadow = castShadow;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.41, 0);
    hip.add(knee);

    const calf = new THREE.Mesh(pool.calf, pantsMat);
    calf.position.y = -0.2;
    calf.castShadow = castShadow;
    knee.add(calf);

    const shoeUp = new THREE.Mesh(pool.shoeUpper, shoeMat);
    shoeUp.position.set(0, -0.4, 0.045);
    knee.add(shoeUp);

    const shoeSole = new THREE.Mesh(pool.shoeSole, pool.soleMat);
    shoeSole.position.set(0, -0.445, 0.045);
    knee.add(shoeSole);

    bodyRoot.add(hip);
    return { hip, knee };
  };

  const leftLegObj = buildLeg(-0.115);
  const rightLegObj = buildLeg(0.115);

  // === KALÇA & OMUZDAN BELE DARALAN ANATOMİK GÖVDE ===
  const pelvis = new THREE.Mesh(pool.pelvis, pantsMat);
  pelvis.scale.set(1.12, 1, 0.68);
  pelvis.position.y = 0.88;
  bodyRoot.add(pelvis);

  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.94;
  bodyRoot.add(torsoGroup);

  const torso = new THREE.Mesh(pool.torso, topMat);
  torso.scale.set(1.16, 1, 0.66);
  torso.position.y = 0.27;
  torso.castShadow = castShadow;
  torsoGroup.add(torso);

  if (vestHex !== null && vestHex !== undefined) {
    const vestMat = getCachedStandardMat(`vest_${vestHex}`, {
      color: vestHex,
      emissive: vestHex,
      emissiveIntensity: 0.16,
      roughness: 0.5,
    });
    const vest = new THREE.Mesh(pool.vest, vestMat);
    vest.scale.set(1.16, 1, 0.7);
    vest.position.y = 0.27;
    torsoGroup.add(vest);
  }

  // === DİRSEKTEN BÜKÜLEBİLEN ANATOMİK KOLLAR ===
  const buildArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.285, 0.49, 0);

    const cap = new THREE.Mesh(pool.shoulder, sleeveMat);
    shoulder.add(cap);

    const upper = new THREE.Mesh(pool.upperArm, sleeveMat);
    upper.position.y = -0.135;
    upper.castShadow = castShadow;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.265, 0);
    shoulder.add(elbow);

    const fore = new THREE.Mesh(pool.forearm, isClubKit ? skinMat : topMat);
    fore.position.y = -0.13;
    elbow.add(fore);

    const hand = new THREE.Mesh(pool.hand, skinMat);
    hand.position.y = -0.265;
    elbow.add(hand);

    torsoGroup.add(shoulder);
    return { shoulder, elbow };
  };

  const leftArmObj = buildArm(-1);
  const rightArmObj = buildArm(1);

  // === BOYUN, YUVARLATILMIŞ BAŞ & SAÇ / ŞAPKA ===
  const neck = new THREE.Mesh(pool.neck, skinMat);
  neck.position.y = 0.57;
  torsoGroup.add(neck);

  const headGroup = new THREE.Group();
  headGroup.position.y = 0.72;
  torsoGroup.add(headGroup);

  const head = new THREE.Mesh(pool.head, faceMat);
  head.scale.set(0.92, 1.07, 0.96);
  head.rotation.y = -Math.PI / 2; // Yüz dokusunu +Z'ye hizala
  head.castShadow = castShadow;
  headGroup.add(head);

  const hasLongHair = longHair !== null ? longHair : idx % 4 === 1;
  const hasCap = capHex !== null || (capHex === null && idx % 5 === 0 && !hasLongHair);

  if (hasCap) {
    const cColor = capHex ?? (isClubKit ? secondaryHex : primaryHex);
    const capMat = getCachedStandardMat(`cap_${cColor}`, { color: cColor, roughness: 0.58 });
    const dome = new THREE.Mesh(pool.capDome, capMat);
    dome.position.y = 0.03;
    headGroup.add(dome);
    const brim = new THREE.Mesh(pool.capBrim, capMat);
    brim.position.set(0, 0.045, 0.125);
    headGroup.add(brim);
  } else if (idx % 7 === 3) {
    // Bere
    const bMat = getCachedStandardMat(`beanie_${primaryHex}`, { color: primaryHex, roughness: 0.7 });
    const crown = new THREE.Mesh(pool.beanieCrown, bMat);
    crown.position.y = 0.035;
    headGroup.add(crown);
    const pom = new THREE.Mesh(
      pool.beaniePom,
      getCachedStandardMat(`pom_${secondaryHex}`, { color: secondaryHex, roughness: 0.7 })
    );
    pom.position.y = 0.19;
    headGroup.add(pom);
  } else {
    const hair = new THREE.Mesh(pool.hairShort, hairMat);
    hair.position.set(0, 0.025, -0.01);
    headGroup.add(hair);
    if (hasLongHair) {
      const longBack = new THREE.Mesh(pool.hairLongBack, hairMat);
      longBack.position.set(0, -0.06, -0.02);
      headGroup.add(longBack);
    }
  }

  // === OMUZDAN DOĞAL SARKAN TARAFTAR ATKISI ===
  const chosenScarf = scarfHex ?? (isClubKit && idx % 3 !== 2 ? (chosenTop === primaryHex ? secondaryHex : primaryHex) : null);
  if (chosenScarf) {
    const scarfMat = getCachedStandardMat(`scarf_${chosenScarf}`, { color: chosenScarf, roughness: 0.62 });
    const ring = new THREE.Mesh(pool.scarfCollar, scarfMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.53;
    torsoGroup.add(ring);

    const tailF = new THREE.Mesh(pool.scarfTail, scarfMat);
    tailF.position.set(0.08, 0.35, 0.13);
    torsoGroup.add(tailF);
  }

  return {
    group,
    bodyRoot,
    torsoGroup,
    head: headGroup,
    // Geriye dönük uyumluluk (eski CrowdNPCs / OutdoorActivities / Police kodları leftLeg/rightLeg/leftArm/rightArm kullanır)
    leftLeg: leftLegObj.hip,
    rightLeg: rightLegObj.hip,
    leftKnee: leftLegObj.knee,
    rightKnee: rightLegObj.knee,
    leftArm: leftArmObj.shoulder,
    rightArm: rightArmObj.shoulder,
    leftElbow: leftArmObj.elbow,
    rightElbow: rightArmObj.elbow,
    heightScale: scale,
  };
}

/**
 * Doğal diz-dirsek bükülmesi, hafif kalça/omuz salınımı ve gerçekçi adım ritmi uygular.
 */
export function animateRealisticHumanWalk(rig, phase, intensity = 1.0, isSprinting = false) {
  const amp = (isSprinting ? 0.68 : 0.46) * intensity;
  const sinP = Math.sin(phase);
  const cosP = Math.cos(phase);

  // Kalça ileri-geri salınımı
  rig.leftLeg.rotation.x = sinP * amp;
  rig.rightLeg.rotation.x = -sinP * amp;

  // Doğal diz bükülmesi (bacak geriye giderken diz kırılır)
  if (rig.leftKnee && rig.rightKnee) {
    rig.leftKnee.rotation.x = Math.max(0, -cosP) * (isSprinting ? 0.72 : 0.42) * intensity;
    rig.rightKnee.rotation.x = Math.max(0, cosP) * (isSprinting ? 0.72 : 0.42) * intensity;
  }

  // Omuz & dirsek bükülmesi (kol ileri giderken dirsek doğal kıvrılır)
  rig.leftArm.rotation.x = -sinP * amp * 0.75;
  rig.rightArm.rotation.x = sinP * amp * 0.75;
  if (rig.leftElbow && rig.rightElbow) {
    rig.leftElbow.rotation.x = (-0.22 - Math.max(0, sinP) * (isSprinting ? 0.62 : 0.32)) * intensity;
    rig.rightElbow.rotation.x = (-0.22 - Math.max(0, -sinP) * (isSprinting ? 0.62 : 0.32)) * intensity;
  }

  // Hafif omuz/gövde dönüşü ve adım yükselmesi
  if (rig.torsoGroup) {
    rig.torsoGroup.rotation.y = sinP * 0.07 * intensity;
  }
  if (rig.bodyRoot) {
    rig.bodyRoot.position.y = Math.abs(sinP) * (isSprinting ? 0.06 : 0.03) * intensity;
    rig.bodyRoot.rotation.z = sinP * 0.025 * intensity;
  }
}

export function resetRealisticHumanIdle(rig, dt) {
  const decay = Math.min(1, dt * 10);
  const keep = 1 - decay;
  rig.leftLeg.rotation.x *= keep;
  rig.rightLeg.rotation.x *= keep;
  if (rig.leftKnee) rig.leftKnee.rotation.x *= keep;
  if (rig.rightKnee) rig.rightKnee.rotation.x *= keep;
  rig.leftArm.rotation.x *= keep;
  rig.rightArm.rotation.x *= keep;
  if (rig.leftElbow) rig.leftElbow.rotation.x = THREE.MathUtils.lerp(rig.leftElbow.rotation.x, -0.1, decay);
  if (rig.rightElbow) rig.rightElbow.rotation.x = THREE.MathUtils.lerp(rig.rightElbow.rotation.x, -0.1, decay);
  if (rig.torsoGroup) rig.torsoGroup.rotation.y *= keep;
  if (rig.bodyRoot) {
    rig.bodyRoot.position.y *= keep;
    rig.bodyRoot.rotation.z *= keep;
  }
}
