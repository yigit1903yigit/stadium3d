import * as THREE from 'three';
import { soundEngine } from '../utils/soundEngine.js';

const CLUB_PLATES = {
  gs: '34 GS 1905',
  fb: '34 FB 1907',
  bjk: '34 BJK 1903',
  ts: '61 TS 1967',
};

const CLUB_SPAWN_CFG = {
  gs: { x: -12, z: 118, heading: -Math.PI / 2 },
  fb: { x: 12, z: 119, heading: Math.PI / 2 },
  bjk: { x: -12, z: 119, heading: Math.PI / 2 },
  ts: { x: 12, z: 118, heading: -Math.PI / 2 },
};

function createPlateTexture(plateText, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(0, 0, 34, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 18px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TR', 17, 42);

  ctx.strokeStyle = accentHex || '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);

  ctx.fillStyle = '#0f172a';
  ctx.font = '900 28px JetBrains Mono, monospace';
  ctx.fillText(plateText, 144, 34);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class VehicleController {
  constructor({
    scene,
    overlayEl,
    domElement,
    camera,
    character,
    controls,
    world,
    stadium,
    onDrivingChange = () => {},
  }) {
    this.scene = scene;
    this.overlayEl = overlayEl;
    this.domElement = domElement;
    this.camera = camera;
    this.character = character;
    this.controls = controls;
    this.world = world;
    this.stadium = stadium;
    this.onDrivingChange = onDrivingChange;

    this.disposed = false;
    this.isDriving = false;
    this.suspended = false;

    const cfg = CLUB_SPAWN_CFG[stadium.code] || CLUB_SPAWN_CFG.gs;
    this.position = new THREE.Vector3(cfg.x, 0, cfg.z);
    this.heading = cfg.heading;
    this.speed = 0; // m/s (ileri pozitif, geri negatif)
    this.steerAngle = 0;
    this.wheelSpin = 0;

    // Kamera orbit ofseti (sürüş esnasında fareyle etrafa bakılabilsin)
    this.camYawOffset = 0;
    this.camPitch = 0.25;
    this.isDragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;
    this.currentCamPos = new THREE.Vector3();
    this.currentLookAt = new THREE.Vector3();

    this.keys = new Set();

    this.frontWheelPivots = [];
    this.wheelMeshes = [];
    this.brakeLightMat = null;
    this.parkRing = null;

    this._buildCarMesh();
    this._createDOM();
    this._bindEvents();
  }

  _buildCarMesh() {
    const primary = this.stadium.primary_color || '#a90432';
    const secondary = this.stadium.secondary_color || '#fdb912';

    this.group = new THREE.Group();
    this.group.name = 'FanClubCar';
    this.group.position.copy(this.position);
    this.group.rotation.y = this.heading;

    this.chassisGroup = new THREE.Group();
    this.group.add(this.chassisGroup);

    const bodyMat = new THREE.MeshStandardMaterial({
      color: primary,
      roughness: 0.28,
      metalness: 0.52,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: secondary,
      roughness: 0.34,
      metalness: 0.38,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      roughness: 0.65,
      metalness: 0.3,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.12,
      metalness: 0.72,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.25,
      metalness: 0.8,
    });
    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x141820,
      roughness: 0.88,
    });
    const headLightMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfef08a,
      emissiveIntensity: 1.4,
    });
    this.brakeLightMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xdc2626,
      emissiveIntensity: 0.75,
    });

    // Alt şasi & ana gövde (+Z ön)
    const lowerBody = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.72, 4.95), bodyMat);
    lowerBody.position.set(0, 0.68, 0);
    lowerBody.castShadow = true;
    lowerBody.receiveShadow = true;
    this.chassisGroup.add(lowerBody);

    // Ön sportif burun eğimi
    const hood = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.26, 1.55), bodyMat);
    hood.position.set(0, 1.04, 1.55);
    hood.rotation.x = 0.08;
    hood.castShadow = true;
    this.chassisGroup.add(hood);

    // Yan sportif kulüp şeritleri & marşpiyel
    for (const sx of [-1.14, 1.14]) {
      const sideStripe = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 4.2), trimMat);
      sideStripe.position.set(sx, 0.66, 0);
      this.chassisGroup.add(sideStripe);

      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 3.3), darkMat);
      skirt.position.set(sx * 0.96, 0.34, 0);
      this.chassisGroup.add(skirt);
    }

    // Orta yarış şeridi (kaput + tavan)
    const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 1.56), trimMat);
    hoodStripe.position.set(0, 1.18, 1.55);
    hoodStripe.rotation.x = 0.08;
    this.chassisGroup.add(hoodStripe);

    // Camlı kabin
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.72, 2.42), glassMat);
    cabin.position.set(0, 1.38, -0.2);
    cabin.castShadow = true;
    this.chassisGroup.add(cabin);

    // Tavan kapağı + yarış şeridi
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.12, 2.05), bodyMat);
    roof.position.set(0, 1.75, -0.22);
    this.chassisGroup.add(roof);

    const roofStripe = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 2.07), trimMat);
    roofStripe.position.set(0, 1.82, -0.22);
    this.chassisGroup.add(roofStripe);

    // Arka sportif spoiler
    const spoilerWing = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.1, 0.36), trimMat);
    spoilerWing.position.set(0, 1.32, -2.26);
    this.chassisGroup.add(spoilerWing);
    for (const sx of [-0.72, 0.72]) {
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.3, 0.16), darkMat);
      strut.position.set(sx, 1.14, -2.22);
      this.chassisGroup.add(strut);
    }

    // Ön ızgara & tamponlar
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.32, 0.36), darkMat);
    frontBumper.position.set(0, 0.44, 2.48);
    this.chassisGroup.add(frontBumper);

    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.34, 0.34), darkMat);
    rearBumper.position.set(0, 0.44, -2.48);
    this.chassisGroup.add(rearBumper);

    // Farlar (+Z) & Stop lambaları (-Z)
    for (const lx of [-0.78, 0.78]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.22, 0.12), headLightMat);
      hl.position.set(lx, 0.76, 2.48);
      this.chassisGroup.add(hl);

      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.22, 0.12), this.brakeLightMat);
      tl.position.set(lx, 0.78, -2.48);
      this.chassisGroup.add(tl);
    }

    // Kulüp Plakaları (ön & arka)
    const plateText = CLUB_PLATES[this.stadium.code] || '34 PAS 3D';
    const plateTex = createPlateTexture(plateText, secondary);
    const plateMat = new THREE.MeshBasicMaterial({ map: plateTex });

    const frontPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.2), plateMat);
    frontPlate.position.set(0, 0.46, 2.67);
    this.chassisGroup.add(frontPlate);

    const rearPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.2), plateMat);
    rearPlate.position.set(0, 0.48, -2.67);
    rearPlate.rotation.y = Math.PI;
    this.chassisGroup.add(rearPlate);

    // 4 Tekerlek (Önler direksiyon pivotlu)
    const wheelCoords = [
      { x: -1.14, z: 1.48, front: true },
      { x: 1.14, z: 1.48, front: true },
      { x: -1.14, z: -1.48, front: false },
      { x: 1.14, z: -1.48, front: false },
    ];
    const tireGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.32, 16);
    const rimGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.34, 10);

    for (const wc of wheelCoords) {
      const steerPivot = new THREE.Group();
      steerPivot.position.set(wc.x, 0.42, wc.z);

      const wheelGroup = new THREE.Group();
      const tire = new THREE.Mesh(tireGeo, tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      wheelGroup.add(tire);

      const rim = new THREE.Mesh(rimGeo, rimMat);
      rim.rotation.z = Math.PI / 2;
      wheelGroup.add(rim);

      steerPivot.add(wheelGroup);
      this.group.add(steerPivot);

      if (wc.front) this.frontWheelPivots.push(steerPivot);
      this.wheelMeshes.push(wheelGroup);
    }

    // Park halinde hafif parlayan etkileşim halkası
    this.parkRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 3.0, 36),
      new THREE.MeshBasicMaterial({
        color: secondary,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false,
      })
    );
    this.parkRing.rotation.x = -Math.PI / 2;
    this.parkRing.position.y = 0.09;
    this.group.add(this.parkRing);

    this.scene.add(this.group);
  }

  _createDOM() {
    this.hudEl = document.createElement('div');
    this.hudEl.className = 'vehicle-hud';
    this.hudEl.innerHTML = `
      <div class="vehicle-speedo-card">
        <div class="vehicle-speedo-top">
          <span class="vehicle-gear" data-role="veh-gear">D</span>
          <div class="vehicle-speed-readout">
            <strong data-role="veh-speed">0</strong>
            <span>km/sa</span>
          </div>
        </div>
        <div class="vehicle-rpm-track">
          <div class="vehicle-rpm-fill" data-role="veh-rpm"></div>
        </div>
        <div class="vehicle-controls-row">
          <span><kbd>W/S</kbd> Gaz/Fren</span>
          <span><kbd>A/D</kbd> Direksiyon</span>
          <span><kbd>Shift</kbd> Spor</span>
        </div>
      </div>

      <button type="button" class="vehicle-exit-btn" data-veh-action="exit">
        <span class="hud-keycap">F</span>
        <span>Arabadan İn</span>
      </button>
    `;

    this.overlayEl.appendChild(this.hudEl);

    this.speedEl = this.hudEl.querySelector('[data-role="veh-speed"]');
    this.gearEl = this.hudEl.querySelector('[data-role="veh-gear"]');
    this.rpmEl = this.hudEl.querySelector('[data-role="veh-rpm"]');

    this._onHudClick = (e) => {
      if (e.target.closest('[data-veh-action="exit"]')) {
        this.exitVehicle();
      }
    };
    this.hudEl.addEventListener('click', this._onHudClick);
  }

  _bindEvents() {
    this._onKeyDown = (e) => {
      if (!this.isDriving || this.suspended) return;
      const code = e.code;
      if (
        code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight' ||
        code === 'ShiftLeft' ||
        code === 'ShiftRight' ||
        code === 'Space'
      ) {
        this.keys.add(code);
      }
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onMouseDown = (e) => {
      if (!this.isDriving || this.suspended) return;
      if (e.button !== 0 && e.button !== 2) return;
      this.isDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    };

    this._onMouseMove = (e) => {
      if (!this.isDriving || !this.isDragging || this.suspended) return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
      this.camYawOffset = THREE.MathUtils.clamp(this.camYawOffset - dx * 0.005, -2.2, 2.2);
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0038, 0.1, 0.72);
    };

    this._onMouseUp = () => {
      this.isDragging = false;
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    this.domElement.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mouseup', this._onMouseUp);
  }

  setSuspended(flag) {
    this.suspended = Boolean(flag);
    if (flag) {
      this.keys.clear();
      this.isDragging = false;
    }
  }

  setVisible(visible) {
    this.group.visible = Boolean(visible);
  }

  isNearCar(playerPos, threshold = 6.8) {
    if (this.isDriving) return false;
    return Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z) <= threshold;
  }

  enterVehicle() {
    if (this.isDriving || this.controls.mode !== 'exterior') return;
    this.isDriving = true;
    this.keys.clear();
    this.camYawOffset = 0;
    this.camPitch = 0.24;

    this.controls.stopAutoWalk();
    this.controls.setSuspended(true);
    this.character.setVisible(false);
    if (this.parkRing) this.parkRing.visible = false;

    this.currentCamPos.copy(this.camera.position);
    this.currentLookAt.set(this.position.x, 1.5, this.position.z);

    this.hudEl.classList.add('visible');
    soundEngine.playCarStart();
    this.onDrivingChange(true);
  }

  exitVehicle() {
    if (!this.isDriving) return;
    this.isDriving = false;
    this.keys.clear();
    this.speed = 0;
    this.steerAngle = 0;

    // Karakteri sürücü kapısının soluna güvenli biçimde indir
    const sideX = Math.cos(this.heading);
    const sideZ = -Math.sin(this.heading);
    const exitPos = new THREE.Vector3(
      this.position.x + sideX * 2.9,
      0,
      this.position.z + sideZ * 2.9
    );

    // Stadyum dış duvarı içinde kalmamasını garantile
    const rx = this.world.stadiumBounds.outerRx + 1.2;
    const rz = this.world.stadiumBounds.outerRz + 1.2;
    const norm = (exitPos.x * exitPos.x) / (rx * rx) + (exitPos.z * exitPos.z) / (rz * rz);
    if (norm < 1 && norm > 0.0001) {
      const push = 1 / Math.sqrt(norm);
      exitPos.x *= push;
      exitPos.z *= push;
    }

    this.controls.position.copy(exitPos);
    this.controls.heading = this.heading;
    this.controls.camYaw = this.heading + Math.PI;
    this.character.group.position.copy(exitPos);
    this.character.group.rotation.y = this.heading;
    this.character.setVisible(true);

    if (this.parkRing) this.parkRing.visible = true;
    this.hudEl.classList.remove('visible');

    this.controls.setSuspended(false);
    this.onDrivingChange(false);
  }

  getActivePosition() {
    return this.position;
  }

  getCameraHeadingRad() {
    return this.heading + Math.PI + this.camYawOffset;
  }

  _resolveCarCollisions() {
    // 1. Stadyum dış elips duvarı (araç yarıçapı ~2.2m)
    const rx = this.world.stadiumBounds.outerRx + 2.1;
    const rz = this.world.stadiumBounds.outerRz + 2.1;
    const norm =
      (this.position.x * this.position.x) / (rx * rx) +
      (this.position.z * this.position.z) / (rz * rz);
    if (norm < 1 && norm > 0.0001) {
      const push = 1 / Math.sqrt(norm);
      this.position.x *= push;
      this.position.z *= push;
      this.speed *= 0.65;
    }

    // 2. Dış çevre sınırı (sahil / cadde kenarında gezilebilsin ama suya/harita dışına taşmasın)
    const maxR = this.world.stadiumBounds.worldRadius + 4;
    const dist = Math.hypot(this.position.x, this.position.z);
    if (dist > maxR) {
      const s = maxR / dist;
      this.position.x *= s;
      this.position.z *= s;
      this.speed *= 0.7;
    }

    // Kulüp özel kıyı/bariyer koruması (3x genişletilmiş açık dünya sınırları)
    if (this.stadium.code === 'bjk' && this.position.z > 142) {
      this.position.z = 142;
      this.speed *= 0.6;
    } else if (this.stadium.code === 'ts' && this.position.z < -132) {
      this.position.z = -132;
      this.speed *= 0.6;
    } else if (this.stadium.code === 'gs' && this.position.x < -112) {
      this.position.x = -112;
      this.speed *= 0.6;
    }

    // 3. Bina/ağaç/direk çarpışmaları
    const carR = 1.9;
    for (const c of this.world.colliders) {
      const dx = this.position.x - c.x;
      const dz = this.position.z - c.z;
      const minD = c.r + carR;
      const dSq = dx * dx + dz * dz;
      if (dSq < minD * minD && dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const overlap = minD - d;
        this.position.x += (dx / d) * overlap;
        this.position.z += (dz / d) * overlap;
        this.speed *= 0.72;
      }
    }
  }

  update(dt, elapsed) {
    if (this.disposed) return;

    if (!this.isDriving) {
      if (this.parkRing && this.parkRing.visible) {
        const pulse = 1 + Math.sin(elapsed * 3.1) * 0.05;
        this.parkRing.scale.set(pulse, pulse, 1);
      }
      return;
    }

    if (this.suspended) return;

    const throttle = this.keys.has('KeyW') || this.keys.has('ArrowUp');
    const brakeRev = this.keys.has('KeyS') || this.keys.has('ArrowDown');
    const handbrake = this.keys.has('Space');
    const sport = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    let steerInput = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steerInput += 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steerInput -= 1;

    const maxFwd = sport ? 30.0 : 23.0; // ~95 / ~74 km/sa
    const maxRev = -10.5;

    if (handbrake) {
      this.speed = THREE.MathUtils.lerp(this.speed, 0, Math.min(1, dt * 6.5));
    } else if (throttle) {
      const accel = sport ? 18.5 : 13.5;
      this.speed = Math.min(maxFwd, this.speed + accel * dt);
    } else if (brakeRev) {
      if (this.speed > 0.6) {
        this.speed = Math.max(0, this.speed - 25.0 * dt);
      } else {
        this.speed = Math.max(maxRev, this.speed - 10.5 * dt);
      }
    } else {
      // Doğal sürtünme & rölanti yavaşlaması
      this.speed *= Math.max(0, 1 - dt * 1.95);
      if (Math.abs(this.speed) < 0.08) this.speed = 0;
    }

    // Gerçekçi direksiyon dönüşü
    const targetSteer = steerInput * 0.52;
    this.steerAngle = THREE.MathUtils.lerp(this.steerAngle, targetSteer, Math.min(1, dt * 9));

    if (Math.abs(this.speed) > 0.25) {
      const speedFactor = Math.min(1, Math.abs(this.speed) / 7.5);
      const dirSign = this.speed >= 0 ? 1 : -1;
      const turnRate = 2.05 * speedFactor * dirSign;
      this.heading += this.steerAngle * turnRate * dt;
    }

    // İlerleme (+Z aracın önü)
    const forwardX = Math.sin(this.heading);
    const forwardZ = Math.cos(this.heading);
    this.position.x += forwardX * this.speed * dt;
    this.position.z += forwardZ * this.speed * dt;

    this._resolveCarCollisions();

    // Karakter konumunu da araçla senkron tut (Minimap & Collectibles otomatik çalışsın!)
    this.controls.position.copy(this.position);
    this.controls.heading = this.heading;

    // 3D araç görseli, tekerlek dönüşü ve hafif gövde yatışı
    this.group.position.copy(this.position);
    this.group.rotation.y = this.heading;

    const targetRoll = -this.steerAngle * Math.min(1, Math.abs(this.speed) / 14) * 0.085;
    this.chassisGroup.rotation.z = THREE.MathUtils.lerp(
      this.chassisGroup.rotation.z,
      targetRoll,
      Math.min(1, dt * 8)
    );

    for (const pivot of this.frontWheelPivots) {
      pivot.rotation.y = this.steerAngle;
    }
    this.wheelSpin += (this.speed / 0.42) * dt;
    for (const w of this.wheelMeshes) {
      w.rotation.x = this.wheelSpin;
    }

    if (this.brakeLightMat) {
      this.brakeLightMat.emissiveIntensity = brakeRev || handbrake ? 2.6 : 0.75;
    }

    // Fare bırakılınca kamera yavaşça aracın arkasına hizalanır
    if (!this.isDragging) {
      this.camYawOffset = THREE.MathUtils.lerp(this.camYawOffset, 0, Math.min(1, dt * 2.5));
    }

    // Geniş takip kamerası
    const camAngle = this.heading + Math.PI + this.camYawOffset;
    const camDist = 11.4 + Math.min(3.0, Math.abs(this.speed) * 0.11);
    const horiz = Math.cos(this.camPitch) * camDist;
    const desiredCamPos = new THREE.Vector3(
      this.position.x + Math.sin(camAngle) * horiz,
      2.3 + Math.sin(this.camPitch) * camDist,
      this.position.z + Math.cos(camAngle) * horiz
    );
    const lookTarget = new THREE.Vector3(
      this.position.x + forwardX * 3.2,
      1.55,
      this.position.z + forwardZ * 3.2
    );

    const smooth = Math.min(1, dt * 7.5);
    this.currentCamPos.lerp(desiredCamPos, smooth);
    this.currentLookAt.lerp(lookTarget, smooth);
    this.camera.position.copy(this.currentCamPos);
    this.camera.lookAt(this.currentLookAt);

    // Canlı hız göstergesi HUD güncellemesi
    const kmh = Math.round(Math.abs(this.speed) * 3.2);
    if (this.speedEl) this.speedEl.textContent = String(kmh);
    if (this.gearEl) {
      this.gearEl.textContent = this.speed < -0.3 ? 'R' : Math.abs(this.speed) < 0.3 ? 'P' : sport ? 'S' : 'D';
    }
    if (this.rpmEl) {
      const pct = Math.min(100, (kmh / 96) * 100);
      this.rpmEl.style.width = `${pct.toFixed(1)}%`;
    }
  }

  dispose() {
    this.disposed = true;
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.domElement.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('mouseup', this._onMouseUp);
    if (this.hudEl) {
      this.hudEl.removeEventListener('click', this._onHudClick);
      this.hudEl.remove();
    }
    if (this.group && this.group.parent) {
      this.group.parent.remove(this.group);
    }
  }
}
