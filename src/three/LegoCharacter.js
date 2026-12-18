import * as THREE from 'three';

export const TEAM_PALETTES = {
  gs: {
    name: 'Galatasaray',
    short: 'GS',
    primary: '#A90432',
    secondary: '#FDB912',
    pants: '#1e293b',
    shoes: '#f8fafc',
  },
  fb: {
    name: 'Fenerbahçe',
    short: 'FB',
    primary: '#002D72',
    secondary: '#FFED00',
    pants: '#1b263b',
    shoes: '#f8fafc',
  },
  bjk: {
    name: 'Beşiktaş',
    short: 'BJK',
    primary: '#121214',
    secondary: '#F8FAFC',
    pants: '#181c24',
    shoes: '#e2e8f0',
  },
  ts: {
    name: 'Trabzonspor',
    short: 'TS',
    primary: '#800020',
    secondary: '#38BDF8',
    pants: '#1e2536',
    shoes: '#f8fafc',
  },
};

function createRealisticFaceTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  // Doğal sıcak ten tonu
  ctx.fillStyle = '#efc09b';
  ctx.fillRect(0, 0, 256, 128);

  // Hafif yanak derinliği
  ctx.fillStyle = 'rgba(210, 120, 95, 0.16)';
  ctx.beginPath();
  ctx.arc(98, 72, 13, 0, Math.PI * 2);
  ctx.arc(158, 72, 13, 0, Math.PI * 2);
  ctx.fill();

  // Göz beyazları & irisler
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(108, 56, 7.5, 5.2, 0, 0, Math.PI * 2);
  ctx.ellipse(148, 56, 7.5, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1f2430';
  ctx.beginPath();
  ctx.arc(108, 56, 3.8, 0, Math.PI * 2);
  ctx.arc(148, 56, 3.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(109.5, 54.5, 1.3, 0, Math.PI * 2);
  ctx.arc(149.5, 54.5, 1.3, 0, Math.PI * 2);
  ctx.fill();

  // Kaşlar
  ctx.strokeStyle = '#231c18';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(98, 44);
  ctx.quadraticCurveTo(108, 41, 117, 44);
  ctx.moveTo(139, 44);
  ctx.quadraticCurveTo(148, 41, 158, 44);
  ctx.stroke();

  // Burun gölgesi
  ctx.strokeStyle = 'rgba(155, 100, 72, 0.55)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(128, 56);
  ctx.lineTo(126, 68);
  ctx.lineTo(130, 69);
  ctx.stroke();

  // Doğal gülümseme
  ctx.strokeStyle = '#8b4a3d';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(128, 72, 13, 0.18 * Math.PI, 0.82 * Math.PI);
  ctx.stroke();

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createJerseyTexture(palette, kit = 'home') {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  if (kit === 'away') {
    // Deplasman: Şık beyaz zemin + kulüp renkli diagonal kuşak
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);

    ctx.save();
    ctx.fillStyle = palette.primary;
    ctx.beginPath();
    ctx.moveTo(0, 175);
    ctx.lineTo(256, 45);
    ctx.lineTo(256, 108);
    ctx.lineTo(0, 238);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = palette.secondary;
    ctx.beginPath();
    ctx.moveTo(0, 232);
    ctx.lineTo(256, 102);
    ctx.lineTo(256, 120);
    ctx.lineTo(0, 250);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = palette.primary;
    ctx.fillRect(0, 0, 256, 18);
  } else if (kit === 'third') {
    // 3. Alternatif: Modern karbon-siyah zemin + çift parlak kulüp şeridi
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = palette.primary;
    ctx.fillRect(92, 0, 34, 256);
    ctx.fillStyle = palette.secondary;
    ctx.fillRect(130, 0, 34, 256);

    ctx.fillStyle = palette.secondary;
    ctx.fillRect(0, 0, 256, 14);
  } else if (palette.short === 'GS') {
    ctx.fillStyle = palette.primary;
    ctx.fillRect(0, 0, 128, 256);
    ctx.fillStyle = palette.secondary;
    ctx.fillRect(128, 0, 128, 256);
  } else {
    const stripeCount = 6;
    const stripeW = 256 / stripeCount;
    for (let i = 0; i < stripeCount; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? palette.primary : palette.secondary;
      ctx.fillRect(i * stripeW, 0, stripeW + 1, 256);
    }
  }

  // Atletik forma dikiş gölgesi ve yaka
  ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
  ctx.fillRect(0, 236, 256, 20);
  if (kit === 'home') {
    ctx.fillStyle = palette.primary;
    ctx.fillRect(0, 0, 256, 18);
  }

  // Kulüp göğüs arması
  ctx.fillStyle = 'rgba(11, 14, 20, 0.88)';
  ctx.beginPath();
  ctx.arc(172, 76, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = palette.secondary;
  ctx.lineWidth = 3.5;
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 16px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(palette.short, 172, 77);

  // Göğüs sponsor / forma şeridi
  ctx.fillStyle = kit === 'away' ? '#0f172a' : 'rgba(255, 255, 255, 0.92)';
  ctx.font = '800 20px Inter, Arial, sans-serif';
  ctx.fillText('PASSOSTAD', 128, 142);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function createHandFlagTexture(palette) {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 104;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = palette.primary;
  ctx.fillRect(0, 0, 160, 52);
  ctx.fillStyle = palette.secondary;
  ctx.fillRect(0, 52, 160, 52);

  ctx.fillStyle = 'rgba(11, 14, 20, 0.85)';
  ctx.beginPath();
  ctx.arc(80, 52, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = '900 18px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(palette.short, 80, 53);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Gerçekçi insan oranlarına sahip modern stilize GTA taraftar karakteri
 * (kulüp forması, kot/eşofman alt, spor ayakkabı ve 2 renkli takım atkısı).
 */
export class LegoCharacter {
  constructor(initialClubCode = 'gs') {
    this.clubCode = TEAM_PALETTES[initialClubCode] ? initialClubCode : 'gs';
    this.group = new THREE.Group();
    this.group.name = 'StadiumFanCharacter';

    this.bodyRoot = new THREE.Group();
    this.group.add(this.bodyRoot);

    this.walkPhase = 0;
    this.flagPhase = 0;
    this.outfit = {
      kit: 'home', // 'home' | 'away' | 'third'
      scarfStyle: 'classic', // 'classic' | 'champion' | 'none'
      hatStyle: 'none', // 'none' | 'cap' | 'beanie'
      hasFlag: false,
    };

    this._buildCharacter();
    this.setTeam(this.clubCode);
  }

  _buildCharacter() {
    const skinMat = new THREE.MeshStandardMaterial({
      color: 0xefc09b,
      roughness: 0.55,
      metalness: 0.02,
    });
    const hairMat = new THREE.MeshStandardMaterial({
      color: 0x1b1715,
      roughness: 0.78,
    });
    const soleMat = new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      roughness: 0.5,
    });
    const sneakerUpperMat = new THREE.MeshStandardMaterial({
      color: 0x1e2430,
      roughness: 0.6,
    });

    this.primaryMat = new THREE.MeshStandardMaterial({ roughness: 0.52, metalness: 0.04 });
    this.secondaryMat = new THREE.MeshStandardMaterial({ roughness: 0.52, metalness: 0.04 });
    this.sleeveLeftMat = new THREE.MeshStandardMaterial({ roughness: 0.52, metalness: 0.04 });
    this.sleeveRightMat = new THREE.MeshStandardMaterial({ roughness: 0.52, metalness: 0.04 });
    this.scarfMatA = new THREE.MeshStandardMaterial({ roughness: 0.58, metalness: 0.06 });
    this.scarfMatB = new THREE.MeshStandardMaterial({ roughness: 0.58, metalness: 0.06 });
    this.pantsMat = new THREE.MeshStandardMaterial({ roughness: 0.78 });
    this.jerseyMat = new THREE.MeshStandardMaterial({ roughness: 0.48, metalness: 0.04 });
    this.handFlagMat = new THREE.MeshStandardMaterial({
      roughness: 0.55,
      side: THREE.DoubleSide,
    });

    // Yumuşak zemin temas gölgesi
    const shadowDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.46, 24),
      new THREE.MeshBasicMaterial({
        color: 0x000000,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.03;
    this.group.add(shadowDisc);

    // === DİZDEN BÜKÜLEBİLEN GERÇEKÇİ ANATOMİK BACAKLAR ===
    const buildLeg = (xOffset) => {
      const pivot = new THREE.Group();
      pivot.position.set(xOffset, 0.9, 0);

      // Üst bacak (kalça -> diz)
      const thigh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.105, 0.086, 0.44, 12),
        this.pantsMat
      );
      thigh.position.y = -0.22;
      thigh.castShadow = true;
      pivot.add(thigh);

      // Diz eklemi (bükülebilir alt bacak + spor ayakkabı)
      const knee = new THREE.Group();
      knee.position.set(0, -0.43, 0);
      pivot.add(knee);

      const calf = new THREE.Mesh(
        new THREE.CylinderGeometry(0.084, 0.068, 0.4, 12),
        this.pantsMat
      );
      calf.position.y = -0.2;
      calf.castShadow = true;
      knee.add(calf);

      const shoeUpper = new THREE.Mesh(
        new THREE.BoxGeometry(0.15, 0.095, 0.27),
        sneakerUpperMat
      );
      shoeUpper.position.set(0, -0.41, 0.05);
      shoeUpper.castShadow = true;
      knee.add(shoeUpper);

      const shoeSole = new THREE.Mesh(
        new THREE.BoxGeometry(0.16, 0.04, 0.29),
        soleMat
      );
      shoeSole.position.set(0, -0.46, 0.05);
      knee.add(shoeSole);

      this.bodyRoot.add(pivot);
      return { hip: pivot, knee };
    };

    const lLeg = buildLeg(-0.125);
    const rLeg = buildLeg(0.125);
    this.leftLegPivot = lLeg.hip;
    this.rightLegPivot = rLeg.hip;
    this.leftKneePivot = lLeg.knee;
    this.rightKneePivot = rLeg.knee;

    // Bel & Kalça geçişi
    const pelvis = new THREE.Mesh(
      new THREE.CylinderGeometry(0.205, 0.19, 0.17, 14),
      this.pantsMat
    );
    pelvis.scale.set(1.14, 1, 0.7);
    pelvis.position.y = 0.92;
    pelvis.castShadow = true;
    this.bodyRoot.add(pelvis);

    // === OMUZDAN BELE DARALAN ANATOMİK GÖVDE (Üst Gövde Grubu: hafif omuz salınımı) ===
    this.upperBodyGroup = new THREE.Group();
    this.upperBodyGroup.position.y = 0.98;
    this.bodyRoot.add(this.upperBodyGroup);

    const torsoGeo = new THREE.CylinderGeometry(0.24, 0.182, 0.56, 16);
    const torso = new THREE.Mesh(torsoGeo, [this.jerseyMat, this.primaryMat, this.primaryMat]);
    torso.scale.set(1.18, 1, 0.66);
    torso.position.y = 0.28;
    torso.rotation.y = Math.PI;
    torso.castShadow = true;
    this.upperBodyGroup.add(torso);

    // === DİRSEKTEN BÜKÜLEBİLEN ORANTILI KOLLAR ===
    const buildArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.305, 0.5, 0);

      const shoulder = new THREE.Mesh(
        new THREE.SphereGeometry(0.084, 10, 8),
        side < 0 ? this.sleeveLeftMat : this.sleeveRightMat
      );
      shoulder.castShadow = true;
      pivot.add(shoulder);

      const sleeve = new THREE.Mesh(
        new THREE.CylinderGeometry(0.076, 0.066, 0.24, 10),
        side < 0 ? this.sleeveLeftMat : this.sleeveRightMat
      );
      sleeve.position.y = -0.12;
      sleeve.castShadow = true;
      pivot.add(sleeve);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.24, 0);
      pivot.add(elbow);

      const forearm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.05, 0.27, 10),
        skinMat
      );
      forearm.position.set(0, -0.135, 0.01);
      forearm.castShadow = true;
      elbow.add(forearm);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.054, 8, 8), skinMat);
      hand.scale.set(0.85, 1.1, 0.95);
      hand.position.set(0, -0.285, 0.02);
      elbow.add(hand);

      this.upperBodyGroup.add(pivot);
      return { shoulder: pivot, elbow };
    };

    const lArm = buildArm(-1);
    const rArm = buildArm(1);
    this.leftArmPivot = lArm.shoulder;
    this.rightArmPivot = rArm.shoulder;
    this.leftElbowPivot = lArm.elbow;
    this.rightElbowPivot = rArm.elbow;

    // === SAĞ ELDE DALGALANAN TARAFTAR BAYRAĞI (Store'dan açılır) ===
    this.handFlagGroup = new THREE.Group();
    this.handFlagGroup.position.set(0.02, -0.27, 0.06);
    this.handFlagGroup.rotation.x = 0.45;
    this.handFlagGroup.visible = false;

    const flagPole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.018, 0.92, 8),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.6, roughness: 0.3 })
    );
    flagPole.position.y = 0.34;
    this.handFlagGroup.add(flagPole);

    this.handFlagCloth = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.3, 4, 2),
      this.handFlagMat
    );
    this.handFlagCloth.position.set(0.24, 0.63, 0);
    this.handFlagGroup.add(this.handFlagCloth);

    this.rightElbowPivot.add(this.handFlagGroup);

    // === BOYUN & 2 RENKLİ DOKUMA TARAFTAR ATKISI ===
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.082, 0.12, 12), skinMat);
    neck.position.y = 0.6;
    this.upperBodyGroup.add(neck);

    this.scarfGroup = new THREE.Group();
    this.scarfGroup.position.set(0, 0.56, 0);
    this.upperBodyGroup.add(this.scarfGroup);

    const ringSegments = 10;
    const ringRadius = 0.16;
    for (let i = 0; i < ringSegments; i += 1) {
      const aMid = ((i + 0.5) / ringSegments) * Math.PI * 2;
      const mat = i % 2 === 0 ? this.scarfMatA : this.scarfMatB;
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.1, 0.095), mat);
      seg.position.set(Math.sin(aMid) * ringRadius, 0, Math.cos(aMid) * ringRadius * 0.9);
      seg.rotation.y = aMid;
      seg.castShadow = true;
      this.scarfGroup.add(seg);
    }

    // Ön atkı ucu
    this.frontScarfTail = new THREE.Group();
    this.frontScarfTail.position.set(0.11, -0.02, 0.16);
    this.scarfGroup.add(this.frontScarfTail);

    for (let i = 0; i < 5; i += 1) {
      const mat = i % 2 === 0 ? this.scarfMatB : this.scarfMatA;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.085, 0.04), mat);
      stripe.position.set(0, -0.045 - i * 0.085, 0);
      stripe.castShadow = true;
      this.frontScarfTail.add(stripe);
    }

    // Arka atkı ucu
    this.backScarfTail = new THREE.Group();
    this.backScarfTail.position.set(-0.1, -0.02, -0.15);
    this.scarfGroup.add(this.backScarfTail);

    for (let i = 0; i < 4; i += 1) {
      const mat = i % 2 === 0 ? this.scarfMatA : this.scarfMatB;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.085, 0.038), mat);
      stripe.position.set(0, -0.045 - i * 0.085, -i * 0.012);
      stripe.castShadow = true;
      this.backScarfTail.add(stripe);
    }

    // === ORANTILI MODERN BAŞ & SAÇ MODELİ ===
    const headGroup = new THREE.Group();
    headGroup.position.y = 0.77;
    this.upperBodyGroup.add(headGroup);

    const faceTex = createRealisticFaceTexture();
    const headMat = new THREE.MeshStandardMaterial({
      map: faceTex,
      roughness: 0.52,
      metalness: 0.02,
    });

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.155, 22, 18), headMat);
    headMesh.scale.set(0.92, 1.08, 0.98);
    // Küre UV ön merkezini +Z yönüne hizala
    headMesh.rotation.y = -Math.PI / 2;
    headMesh.castShadow = true;
    headGroup.add(headMesh);

    // Modern saç formu (üst ve arka saç kütlesi)
    const hairTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.162, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    hairTop.scale.set(0.95, 1.05, 1.02);
    hairTop.position.set(0, 0.025, -0.012);
    hairTop.castShadow = true;
    headGroup.add(hairTop);

    const hairBack = new THREE.Mesh(
      new THREE.SphereGeometry(0.152, 14, 12, Math.PI * 0.65, Math.PI * 0.7, Math.PI * 0.25, Math.PI * 0.52),
      hairMat
    );
    hairBack.position.set(0, 0.0, -0.015);
    headGroup.add(hairBack);

    // === TARAFTAR KEP ŞAPKASI (Store'dan seçilebilir) ===
    this.capGroup = new THREE.Group();
    this.capGroup.position.set(0, 0.055, 0);
    this.capGroup.visible = false;

    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.168, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      this.primaryMat
    );
    capDome.scale.set(0.98, 0.96, 1.04);
    capDome.castShadow = true;
    this.capGroup.add(capDome);

    const capBrim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.155, 0.165, 0.024, 16, 1, false, -Math.PI * 0.42, Math.PI * 0.84),
      this.secondaryMat
    );
    capBrim.position.set(0, 0.01, 0.115);
    capBrim.rotation.x = 0.14;
    this.capGroup.add(capBrim);

    const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), this.secondaryMat);
    capButton.position.y = 0.162;
    this.capGroup.add(capButton);
    headGroup.add(this.capGroup);

    // === TARAFTAR BERESİ (Store'dan seçilebilir) ===
    this.beanieGroup = new THREE.Group();
    this.beanieGroup.position.set(0, 0.05, -0.005);
    this.beanieGroup.visible = false;

    const beanieCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.172, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.56),
      this.primaryMat
    );
    beanieCrown.scale.set(0.98, 1.12, 1.02);
    this.beanieGroup.add(beanieCrown);

    const beanieCuff = new THREE.Mesh(
      new THREE.TorusGeometry(0.158, 0.032, 8, 22),
      this.secondaryMat
    );
    beanieCuff.rotation.x = Math.PI / 2;
    beanieCuff.position.y = 0.012;
    this.beanieGroup.add(beanieCuff);

    const beaniePom = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), this.secondaryMat);
    beaniePom.position.set(0, 0.205, -0.01);
    this.beanieGroup.add(beaniePom);
    headGroup.add(this.beanieGroup);
  }

  _applyOutfitVisuals() {
    const palette = TEAM_PALETTES[this.clubCode];
    const { kit, scarfStyle, hatStyle, hasFlag } = this.outfit;

    this.primaryMat.color.set(palette.primary);
    this.secondaryMat.color.set(palette.secondary);
    this.pantsMat.color.set(palette.pants);

    if (kit === 'away') {
      this.sleeveLeftMat.color.set('#f8fafc');
      this.sleeveRightMat.color.set('#f8fafc');
    } else if (kit === 'third') {
      this.sleeveLeftMat.color.set('#0f172a');
      this.sleeveRightMat.color.set('#0f172a');
    } else {
      this.sleeveLeftMat.color.set(palette.primary);
      this.sleeveRightMat.color.set(palette.secondary);
    }

    if (this.jerseyMat.map) {
      this.jerseyMat.map.dispose();
    }
    this.jerseyMat.map = createJerseyTexture(palette, kit);
    this.jerseyMat.needsUpdate = true;

    // Atkı stili
    this.scarfGroup.visible = scarfStyle !== 'none';
    if (scarfStyle === 'champion') {
      this.scarfMatA.color.set('#facc15');
      this.scarfMatB.color.set(palette.primary);
    } else {
      this.scarfMatA.color.set(palette.primary);
      this.scarfMatB.color.set(palette.secondary);
    }

    // Şapka / Bere
    this.capGroup.visible = hatStyle === 'cap';
    this.beanieGroup.visible = hatStyle === 'beanie';

    // El bayrağı
    this.handFlagGroup.visible = Boolean(hasFlag);
    if (this.handFlagMat.map) {
      this.handFlagMat.map.dispose();
    }
    this.handFlagMat.map = createHandFlagTexture(palette);
    this.handFlagMat.needsUpdate = true;
  }

  setTeam(clubCode) {
    const code = TEAM_PALETTES[clubCode] ? clubCode : 'gs';
    this.clubCode = code;
    this._applyOutfitVisuals();
  }

  setOutfit(patch = {}) {
    this.outfit = { ...this.outfit, ...patch };
    this._applyOutfitVisuals();
  }

  getOutfit() {
    return { ...this.outfit };
  }

  setVisible(visible) {
    this.group.visible = visible;
  }

  update(dt, speed, isSprinting = false) {
    if (speed > 0.15) {
      const freq = isSprinting ? 11.8 : 8.0;
      const amp = isSprinting ? 0.7 : 0.46;
      this.walkPhase += dt * freq;

      const sinP = Math.sin(this.walkPhase);
      const cosP = Math.cos(this.walkPhase);
      const swing = sinP * amp;

      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;

      // Gerçekçi diz bükülmesi
      this.leftKneePivot.rotation.x = Math.max(0, -cosP) * (isSprinting ? 0.78 : 0.45);
      this.rightKneePivot.rotation.x = Math.max(0, cosP) * (isSprinting ? 0.78 : 0.45);

      // Omuz ve dirsek bükülmesi
      this.leftArmPivot.rotation.x = -swing * 0.78;
      this.rightArmPivot.rotation.x = swing * 0.78;
      this.leftElbowPivot.rotation.x = -0.24 - Math.max(0, sinP) * (isSprinting ? 0.68 : 0.34);
      this.rightElbowPivot.rotation.x = -0.24 - Math.max(0, -sinP) * (isSprinting ? 0.68 : 0.34);

      // Hafif kalça/omuz salınımı ve doğal adım yükselmesi
      this.upperBodyGroup.rotation.y = sinP * (isSprinting ? 0.11 : 0.07);
      this.bodyRoot.rotation.z = sinP * 0.025;
      this.bodyRoot.position.y = Math.abs(sinP) * (isSprinting ? 0.068 : 0.034);

      this.frontScarfTail.rotation.x = -0.08 - Math.abs(sinP) * 0.12;
      this.backScarfTail.rotation.x =
        (isSprinting ? 0.36 : 0.18) + Math.sin(this.walkPhase * 1.3) * 0.1;
    } else {
      const decay = Math.min(1, dt * 10);
      const keep = 1 - decay;
      this.leftLegPivot.rotation.x *= keep;
      this.rightLegPivot.rotation.x *= keep;
      this.leftKneePivot.rotation.x *= keep;
      this.rightKneePivot.rotation.x *= keep;
      this.leftArmPivot.rotation.x *= keep;
      this.rightArmPivot.rotation.x *= keep;
      this.leftElbowPivot.rotation.x = THREE.MathUtils.lerp(this.leftElbowPivot.rotation.x, -0.1, decay);
      this.rightElbowPivot.rotation.x = THREE.MathUtils.lerp(this.rightElbowPivot.rotation.x, -0.1, decay);
      this.upperBodyGroup.rotation.y *= keep;
      this.bodyRoot.rotation.z *= keep;
      this.bodyRoot.position.y *= keep;
      this.frontScarfTail.rotation.x *= keep;
      this.backScarfTail.rotation.x *= keep;
    }
    this.flagPhase += dt * (speed > 0.15 ? 8.5 : 4.2);
    if (this.handFlagGroup && this.handFlagGroup.visible) {
      this.handFlagCloth.rotation.y = Math.sin(this.flagPhase) * 0.34;
      if (speed <= 0.15) {
        this.rightArmPivot.rotation.x = -0.35 + Math.sin(this.flagPhase * 0.5) * 0.08;
      }
    }
  }
}
