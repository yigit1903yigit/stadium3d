import * as THREE from 'three';
import gsap from 'gsap';

function shortestAngleDelta(from, to) {
  let diff = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

export class Controls {
  constructor({
    domElement,
    camera,
    character,
    world,
    onAutoWalkChange = () => {},
    onAutoReachGate = () => {},
    onAutoReachBlock = () => {},
    onPerspectiveChange = () => {},
  }) {
    this.domElement = domElement;
    this.camera = camera;
    this.character = character;
    this.world = world;
    this.onAutoWalkChange = onAutoWalkChange;
    this.onAutoReachGate = onAutoReachGate;
    this.onAutoReachBlock = onAutoReachBlock;
    this.onPerspectiveChange = onPerspectiveChange;

    this.keys = new Set();
    this.mode = 'exterior'; // 'exterior' | 'interior' | 'pov'
    this.viewPerspective = 'tps'; // 'tps' (GTA 3. Şahıs) | 'fps' (İnsan Gözü 1. Şahıs)
    this.suspended = false; // AerialApproach aktifken veya GSAP kamera uçuşunda true
    this.cameraTween = null;

    this.isDragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;

    // 3. Şahıs GTA kamera parametreleri + Çoklu Kamera Modu (CameraModes.js)
    this.cameraModeId = 'tps';
    this.camYaw = 0;
    this.camPitch = 0.28;
    this.fpsPitch = 0.0;
    this.camDistance = 8.4;
    this.camFocusHeight = 1.75;
    this.camShoulderX = 0;
    this.roomBounds = null;
    this.tipsyIntensity = 0;
    this.tipsyTime = 0;
    this.currentCamPos = new THREE.Vector3();
    this.currentLookAt = new THREE.Vector3();
    // 60 FPS sıfır GC: kare başına yeni Vector3 üretmemek için önceden ayrılmış scratch vektörler
    this._scratchPos = new THREE.Vector3();
    this._scratchLook = new THREE.Vector3();
    this._scratchDir = new THREE.Vector3();

    // 1. Şahıs koltuk görüş açıları
    this.povBaseYaw = 0;
    this.povYawOffset = 0;
    this.povPitch = -0.18;

    // Karakter durumu
    this.position = world.spawnPosition.clone();
    this.heading = Math.PI;
    this.speed = 0;
    this.speedMultiplier = 1.0;
    this.customPovPosition = null;

    // Otomatik yürüyüş
    this.autoWalkActive = false;
    this.autoWaypoints = [];
    this.autoTargetType = null;

    this.character.group.position.copy(this.position);
    this.character.group.rotation.y = this.heading;
    this._snapThirdPersonCamera();

    this._bindEvents();
  }

  setViewPerspective(next = 'tps') {
    const p = next === 'fps' ? 'fps' : 'tps';
    if (this.viewPerspective === p) return p;
    this.viewPerspective = p;

    if (this.mode !== 'pov') {
      this.character.setVisible(p !== 'fps');
      if (p === 'fps') {
        this.fpsPitch = 0.02;
        this._applyFpsCamera();
      } else {
        this._snapThirdPersonCamera();
      }
    }
    this.onPerspectiveChange(this.viewPerspective);
    return this.viewPerspective;
  }

  toggleViewPerspective() {
    return this.setViewPerspective(this.viewPerspective === 'fps' ? 'tps' : 'fps');
  }

  setCameraProfile(profile) {
    if (!profile) return;
    this.cameraModeId = profile.id || 'tps';
    this.setViewPerspective(profile.isFps ? 'fps' : 'tps');
  }

  syncRigParams(rig, isFps = false) {
    if (!rig) return;
    if (!isFps) {
      this.camDistance = rig.distance;
      if (!this.isDragging) {
        this.camPitch = rig.pitch;
      }
      this.camFocusHeight = rig.height;
      this.camShoulderX = rig.shoulderX || 0;
    }
  }

  enterRoomBounds(bounds, spawnPos, heading = Math.PI) {
    this._killCameraTween();
    this.stopAutoWalk();
    this.roomBounds = bounds;
    this.mode = 'room';
    this.position.copy(spawnPos);
    this.heading = heading;
    this.camYaw = 0;
    this.camPitch = 0.24;
    this.fpsPitch = 0.0;
    this.character.group.position.copy(this.position);
    this.character.group.rotation.y = this.heading;
    this.character.setVisible(this.viewPerspective !== 'fps');
    if (this.viewPerspective === 'fps') {
      this._applyFpsCamera();
    } else {
      this._snapThirdPersonCamera();
    }
  }

  exitRoomBounds(returnPos, returnHeading = 0) {
    this._killCameraTween();
    this.roomBounds = null;
    this.mode = 'exterior';
    this.position.copy(returnPos);
    this.heading = returnHeading;
    this.character.group.position.copy(this.position);
    this.character.group.rotation.y = this.heading;
    this.character.setVisible(this.viewPerspective !== 'fps');
    if (this.viewPerspective === 'fps') {
      this._applyFpsCamera();
    } else {
      this._snapThirdPersonCamera();
    }
  }

  faceToward(targetX, targetZ) {
    const dx = targetX - this.position.x;
    const dz = targetZ - this.position.z;
    if (Math.hypot(dx, dz) > 0.01) {
      this.heading = Math.atan2(dx, dz);
      this.character.group.rotation.y = this.heading;
    }
  }

  setTipsyIntensity(intensity = 0, elapsed = 0) {
    this.tipsyIntensity = Math.max(0, Math.min(1, Number(intensity) || 0));
    this.tipsyTime = elapsed;
  }

  /**
   * Leaflet haritadan "Buraya Işınlan" tıklandığında oyuncuyu güvenli dış zemin koordinatına ışınlar.
   */
  teleportToExterior(targetX, targetZ) {
    this._killCameraTween();
    this.stopAutoWalk();
    this.roomBounds = null;
    this.customPovPosition = null;
    this.mode = 'exterior';
    this.speed = 0;

    let x = Number(targetX) || 0;
    let z = Number(targetZ) || 108;

    // Stadyum dış sınır çemberi içine sıkıştır
    const maxR = (this.world.stadiumBounds?.worldRadius || 360) - 8;
    const dist = Math.hypot(x, z);
    if (dist > maxR && dist > 0.01) {
      x = (x / dist) * maxR;
      z = (z / dist) * maxR;
    }

    // Stadyum duvarının içine tıklanmışsa güvenle dış çeperin +6m dışına it
    const rx = (this.world.stadiumBounds?.outerRx || 66) + 6;
    const rz = (this.world.stadiumBounds?.outerRz || 78) + 6;
    const norm = (x * x) / (rx * rx) + (z * z) / (rz * rz);
    if (norm < 1) {
      if (norm < 0.0001) {
        x = 0;
        z = rz + 6;
      } else {
        const push = 1 / Math.sqrt(norm);
        x *= push;
        z *= push;
      }
    }

    this.position.set(x, 0, z);
    this._resolveCollisions();
    this.heading = Math.atan2(-this.position.x, -this.position.z);
    this.camYaw = Math.atan2(this.position.x, this.position.z);
    this.character.group.position.copy(this.position);
    this.character.group.rotation.y = this.heading;
    this.character.setVisible(this.viewPerspective !== 'fps');
    if (this.viewPerspective === 'fps') {
      this._applyFpsCamera();
    } else {
      this._snapThirdPersonCamera();
    }
  }

  setSpeedMultiplier(mult = 1.0) {
    this.speedMultiplier = Math.max(0.5, Number(mult) || 1.0);
  }

  setSuspended(flag) {
    this.suspended = flag;
    if (flag) {
      this.keys.clear();
      this.isDragging = false;
      this.stopAutoWalk();
    }
  }

  _killCameraTween() {
    if (this.cameraTween) {
      this.cameraTween.kill();
      this.cameraTween = null;
    }
  }

  _bindEvents() {
    this._onKeyDown = (e) => {
      if (this.suspended) return;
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
        code === 'ShiftRight'
      ) {
        this.keys.add(code);
        if (this.autoWalkActive && code !== 'ShiftLeft' && code !== 'ShiftRight') {
          this.stopAutoWalk();
        }
      }
    };

    this._onKeyUp = (e) => {
      this.keys.delete(e.code);
    };

    this._onMouseDown = (e) => {
      if (this.suspended) return;
      if (e.button !== 0 && e.button !== 2) return;
      this.isDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    };

    this._onMouseMove = (e) => {
      if (!this.isDragging || this.suspended) return;
      const dx = e.clientX - this.lastMouseX;
      const dy = e.clientY - this.lastMouseY;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;

      if (this.mode === 'pov') {
        this.povYawOffset = THREE.MathUtils.clamp(
          this.povYawOffset - dx * 0.0045,
          -1.42,
          1.42
        );
        this.povPitch = THREE.MathUtils.clamp(this.povPitch - dy * 0.0038, -0.68, 0.58);
      } else if (this.viewPerspective === 'fps') {
        this.camYaw -= dx * 0.0048;
        this.fpsPitch = THREE.MathUtils.clamp(this.fpsPitch - dy * 0.0038, -0.82, 0.78);
      } else {
        this.camYaw -= dx * 0.0055;
        this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.0042, 0.06, 0.85);
      }
    };

    this._onMouseUp = () => {
      this.isDragging = false;
    };

    this._onWheel = (e) => {
      if (this.mode === 'pov' || this.viewPerspective === 'fps' || this.suspended) return;
      this.camDistance = THREE.MathUtils.clamp(this.camDistance + e.deltaY * 0.006, 4.5, 18);
    };

    this._onContextMenu = (e) => e.preventDefault();

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    this.domElement.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mouseup', this._onMouseUp);
    this.domElement.addEventListener('wheel', this._onWheel, { passive: true });
    this.domElement.addEventListener('contextmenu', this._onContextMenu);
  }

  enterInterior() {
    this._killCameraTween();
    this.mode = 'interior';
    this.position.copy(this.world.interiorSpawnPosition);
    this.character.group.position.copy(this.position);
    this.character.setVisible(this.viewPerspective !== 'fps');

    // İç koridorda sahaya bakacak şekilde yönlen; TPS kamerası koridorun içinde kalacak biçimde hizalanır
    const toPitch = new THREE.Vector3(-this.position.x, 0, -this.position.z).normalize();
    this.heading = Math.atan2(toPitch.x, toPitch.z);
    this.character.group.rotation.y = this.heading;
    this.camYaw = Math.atan2(-toPitch.x, -toPitch.z);
    this.camPitch = 0.22;
    this.fpsPitch = -0.14;

    if (this.viewPerspective === 'fps') {
      this._applyFpsCamera();
    } else {
      this._snapThirdPersonCamera();
    }

    if (this.autoWalkActive) {
      this._buildInteriorAutoWaypoints();
    }
  }

  /**
   * GTA yürüyüşünden veya mevcut kamera pozisyonundan GSAP ile yumuşakça
   * 1. şahıs insan gözü koltuk konumuna geçiş yapar.
   */
  enterSeatPOV({ duration = 0.95, onComplete = null } = {}) {
    this.stopAutoWalk();
    this._killCameraTween();
    this.customPovPosition = null;
    this.mode = 'pov';
    this.character.setVisible(false);

    const pos = this.world.seatCameraPosition;
    const target = this.world.seatLookTarget;
    const dx = target.x - pos.x;
    const dy = target.y - pos.y;
    const dz = target.z - pos.z;
    const horiz = Math.hypot(dx, dz);

    this.povBaseYaw = Math.atan2(-dx, -dz);
    this.povYawOffset = 0;
    this.povPitch = Math.atan2(dy, horiz);

    if (duration <= 0) {
      this.camera.position.copy(pos);
      this._applyPovCamera();
      if (onComplete) onComplete();
      return;
    }

    const startCam = this.camera.position.clone();
    const startDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const startLook = startCam.clone().add(startDir.multiplyScalar(22));

    const rig = {
      cx: startCam.x,
      cy: startCam.y,
      cz: startCam.z,
      lx: startLook.x,
      ly: startLook.y,
      lz: startLook.z,
    };

    this.suspended = true;
    this.cameraTween = gsap.to(rig, {
      cx: pos.x,
      cy: pos.y,
      cz: pos.z,
      lx: target.x,
      ly: target.y,
      lz: target.z,
      duration,
      ease: 'power2.inOut',
      onUpdate: () => {
        this.camera.position.set(rig.cx, rig.cy, rig.cz);
        this.camera.lookAt(rig.lx, rig.ly, rig.lz);
      },
      onComplete: () => {
        this.cameraTween = null;
        this.suspended = false;
        this._applyPovCamera();
        if (onComplete) onComplete();
      },
    });
  }

  /**
   * "Diğer Blokları Kıyasla" aksiyonunda 1.2 saniyede yeni bloğun insan gözü
   * konumuna GSAP ile sinematik uçuş gerçekleştirir.
   */
  flyToSeatPOV({ duration = 1.2, onComplete = null } = {}) {
    this.enterSeatPOV({ duration, onComplete });
  }

  /**
   * 5/5 Kupa ödülü: Stadyumun en özel yüksek orta VIP Locasından sahaya geçiş.
   */
  enterVipLocaPOV({ duration = 1.15, onComplete = null } = {}) {
    this.stopAutoWalk();
    this._killCameraTween();
    this.mode = 'pov';
    this.character.setVisible(false);

    const pos = new THREE.Vector3(44.5, 22.8, 0);
    const target = new THREE.Vector3(0, 1.5, 0);
    this.customPovPosition = pos.clone();

    const dx = target.x - pos.x;
    const dy = target.y - pos.y;
    const dz = target.z - pos.z;
    const horiz = Math.hypot(dx, dz);

    this.povBaseYaw = Math.atan2(-dx, -dz);
    this.povYawOffset = 0;
    this.povPitch = Math.atan2(dy, horiz);

    const startCam = this.camera.position.clone();
    const startDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const startLook = startCam.clone().add(startDir.multiplyScalar(22));

    const rig = {
      cx: startCam.x,
      cy: startCam.y,
      cz: startCam.z,
      lx: startLook.x,
      ly: startLook.y,
      lz: startLook.z,
    };

    this.suspended = true;
    this.cameraTween = gsap.to(rig, {
      cx: pos.x,
      cy: pos.y,
      cz: pos.z,
      lx: target.x,
      ly: target.y,
      lz: target.z,
      duration,
      ease: 'power2.inOut',
      onUpdate: () => {
        this.camera.position.set(rig.cx, rig.cy, rig.cz);
        this.camera.lookAt(rig.lx, rig.ly, rig.lz);
      },
      onComplete: () => {
        this.cameraTween = null;
        this.suspended = false;
        this._applyPovCamera();
        if (onComplete) onComplete();
      },
    });
  }

  /**
   * Koltuk görüşünden GSAP ile yumuşakça 3. şahıs yürüyüş kamerasına döner.
   */
  exitSeatPOV({ duration = 0.75, toExterior = false } = {}) {
    this._killCameraTween();
    this.customPovPosition = null;
    this.mode = toExterior ? 'exterior' : 'interior';
    const isFps = this.viewPerspective === 'fps';
    this.character.setVisible(!isFps);

    if (toExterior) {
      this.position.copy(this.world.spawnPosition);
      this.heading = Math.PI;
      this.camYaw = 0;
      this.camPitch = 0.28;
      this.fpsPitch = 0.0;
    } else {
      this.position.copy(this.world.blockEntryPosition);
      const toPitch = new THREE.Vector3(-this.position.x, 0, -this.position.z).normalize();
      this.heading = Math.atan2(toPitch.x, toPitch.z);
      this.camYaw = Math.atan2(-toPitch.x, -toPitch.z);
      this.camPitch = 0.22;
      this.fpsPitch = -0.14;
    }

    this.character.group.position.copy(this.position);
    this.character.group.rotation.y = this.heading;

    const { desiredCamPos, targetLook } = isFps
      ? this._computeFpsRig()
      : this._computeThirdPersonRig();

    if (duration <= 0) {
      this.currentCamPos.copy(desiredCamPos);
      this.currentLookAt.copy(targetLook);
      this.camera.position.copy(desiredCamPos);
      this.camera.lookAt(targetLook);
      return;
    }

    const startCam = this.camera.position.clone();
    const startDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);
    const startLook = startCam.clone().add(startDir.multiplyScalar(20));

    const rig = {
      cx: startCam.x,
      cy: startCam.y,
      cz: startCam.z,
      lx: startLook.x,
      ly: startLook.y,
      lz: startLook.z,
    };

    this.suspended = true;
    this.cameraTween = gsap.to(rig, {
      cx: desiredCamPos.x,
      cy: desiredCamPos.y,
      cz: desiredCamPos.z,
      lx: targetLook.x,
      ly: targetLook.y,
      lz: targetLook.z,
      duration,
      ease: 'power2.inOut',
      onUpdate: () => {
        this.camera.position.set(rig.cx, rig.cy, rig.cz);
        this.camera.lookAt(rig.lx, rig.ly, rig.lz);
      },
      onComplete: () => {
        this.cameraTween = null;
        this.suspended = false;
        this.currentCamPos.copy(desiredCamPos);
        this.currentLookAt.copy(targetLook);
      },
    });
  }

  startAutoWalk() {
    if (this.mode === 'pov') {
      this.exitSeatPOV({ duration: 0.4 });
    }
    this.autoWalkActive = true;
    if (this.mode === 'room' && this.roomBounds) {
      this.position.y = this.roomBounds.y || 0;
      this.position.x = THREE.MathUtils.clamp(
        this.position.x,
        this.roomBounds.minX,
        this.roomBounds.maxX
      );
      this.position.z = THREE.MathUtils.clamp(
        this.position.z,
        this.roomBounds.minZ,
        this.roomBounds.maxZ
      );
      return;
    }

    if (this.mode === 'exterior') {
      this._buildExteriorAutoWaypoints();
    } else {
      this._buildInteriorAutoWaypoints();
    }
    this.onAutoWalkChange(true);
  }

  stopAutoWalk() {
    if (!this.autoWalkActive) return;
    this.autoWalkActive = false;
    this.autoWaypoints = [];
    this.autoTargetType = null;
    this.onAutoWalkChange(false);
  }

  toggleAutoWalk() {
    if (this.autoWalkActive) {
      this.stopAutoWalk();
    } else {
      this.startAutoWalk();
    }
  }

  _buildExteriorAutoWaypoints() {
    const startAngle = Math.atan2(this.position.x, -this.position.z);
    const targetPos = this.world.targetGate.triggerPos;
    const targetAngle = Math.atan2(targetPos.x, -targetPos.z);

    const delta = shortestAngleDelta(startAngle, targetAngle);
    const steps = Math.max(2, Math.ceil(Math.abs(delta) / 0.35));
    const orbitRx = this.world.stadiumBounds.outerRx + 11;
    const orbitRz = this.world.stadiumBounds.outerRz + 11;

    const points = [];
    for (let i = 1; i < steps; i += 1) {
      const a = startAngle + (delta * i) / steps;
      points.push(new THREE.Vector3(Math.sin(a) * orbitRx, 0, -Math.cos(a) * orbitRz));
    }
    points.push(targetPos.clone());

    this.autoWaypoints = points;
    this.autoTargetType = 'gate';
  }

  _buildInteriorAutoWaypoints() {
    const startAngle = Math.atan2(this.position.x, -this.position.z);
    const targetPos = this.world.blockEntryPosition;
    const targetAngle = Math.atan2(targetPos.x, -targetPos.z);
    const delta = shortestAngleDelta(startAngle, targetAngle);
    const steps = Math.max(1, Math.ceil(Math.abs(delta) / 0.25));
    const { rxCenter, rzCenter } = this.world.interiorBounds;
    const y = this.world.interiorY;

    const points = [];
    for (let i = 1; i < steps; i += 1) {
      const a = startAngle + (delta * i) / steps;
      points.push(new THREE.Vector3(Math.sin(a) * rxCenter, y, -Math.cos(a) * rzCenter));
    }
    points.push(targetPos.clone());

    this.autoWaypoints = points;
    this.autoTargetType = 'block';
  }

  _applyPovCamera() {
    const yaw = this.povBaseYaw + this.povYawOffset;
    const pitch = this.povPitch;
    this._scratchDir.set(
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch)
    );
    const activePovPos = this.customPovPosition || this.world.seatCameraPosition;
    this.camera.position.copy(activePovPos);
    this._scratchLook.copy(activePovPos).addScaledVector(this._scratchDir, 25);
    this.camera.lookAt(this._scratchLook);
  }

  _computeFpsRig() {
    const eyePos = this._scratchPos.set(this.position.x, this.position.y + 1.72, this.position.z);
    const yaw = this.camYaw;
    const pitch = this.fpsPitch;
    this._scratchDir.set(
      -Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch),
      -Math.cos(yaw) * Math.cos(pitch)
    );
    const targetLook = this._scratchLook.copy(eyePos).addScaledVector(this._scratchDir, 22);
    return { desiredCamPos: eyePos, targetLook };
  }

  _applyFpsCamera() {
    const { desiredCamPos, targetLook } = this._computeFpsRig();
    this.currentCamPos.copy(desiredCamPos);
    this.currentLookAt.copy(targetLook);
    this.camera.position.copy(desiredCamPos);
    this.camera.lookAt(targetLook);
  }

  _computeThirdPersonRig() {
    const isInterior = this.mode === 'interior';
    const isRoom = this.mode === 'room';
    const effDist = isRoom
      ? Math.min(this.camDistance, 4.1)
      : isInterior
      ? Math.min(this.camDistance, 4.2)
      : this.camDistance;
    const focusY = this.position.y + (isInterior ? 1.85 : this.camFocusHeight || 1.75);
    const camRightX = Math.cos(this.camYaw);
    const camRightZ = -Math.sin(this.camYaw);
    const lateral = isRoom ? 0 : this.camShoulderX || 0;

    const targetLook = this._scratchLook.set(
      this.position.x + camRightX * lateral,
      focusY,
      this.position.z + camRightZ * lateral
    );
    const horizDist = Math.cos(this.camPitch) * effDist;
    const desiredCamPos = this._scratchPos.set(
      targetLook.x + Math.sin(this.camYaw) * horizDist,
      Math.max(this.position.y + 1.35, targetLook.y + Math.sin(this.camPitch) * effDist + 0.65),
      targetLook.z + Math.cos(this.camYaw) * horizDist
    );

    // Bina iç mekânında kameranın duvarların dışına çıkmasını engelle
    if (isRoom && this.roomBounds) {
      desiredCamPos.x = THREE.MathUtils.clamp(
        desiredCamPos.x,
        this.roomBounds.minX + 0.5,
        this.roomBounds.maxX - 0.5
      );
      desiredCamPos.z = THREE.MathUtils.clamp(
        desiredCamPos.z,
        this.roomBounds.minZ + 0.5,
        this.roomBounds.maxZ - 0.5
      );
      desiredCamPos.y = Math.min(desiredCamPos.y, 4.3);
    }

    // Stadyum içi koridorda kameranın arkadaki beton tribün basamaklarına girmesini kesin engelle!
    if (isInterior && this.world.interiorBounds) {
      const rxLimit = this.world.interiorBounds.rxMax - 0.5;
      const rzLimit = this.world.interiorBounds.rzMax - 0.5;
      const norm =
        (desiredCamPos.x * desiredCamPos.x) / (rxLimit * rxLimit) +
        (desiredCamPos.z * desiredCamPos.z) / (rzLimit * rzLimit);
      if (norm > 1) {
        const pull = 1 / Math.sqrt(norm);
        desiredCamPos.x *= pull;
        desiredCamPos.z *= pull;
        desiredCamPos.y = Math.max(desiredCamPos.y, this.position.y + 2.45);
      }
    }

    return { desiredCamPos, targetLook };
  }

  _snapThirdPersonCamera() {
    const { desiredCamPos, targetLook } = this._computeThirdPersonRig();
    this.currentCamPos.copy(desiredCamPos);
    this.currentLookAt.copy(targetLook);
    this.camera.position.copy(desiredCamPos);
    this.camera.lookAt(targetLook);
  }

  _resolveCollisions() {
    if (this.mode === 'room' && this.roomBounds) {
      this.position.y = this.roomBounds.y || 0;
      this.position.x = THREE.MathUtils.clamp(
        this.position.x,
        this.roomBounds.minX,
        this.roomBounds.maxX
      );
      this.position.z = THREE.MathUtils.clamp(
        this.position.z,
        this.roomBounds.minZ,
        this.roomBounds.maxZ
      );
      return;
    }

    if (this.mode === 'exterior') {
      this.position.y = 0;

      const distFromOrigin = Math.hypot(this.position.x, this.position.z);
      const maxR = this.world.stadiumBounds.worldRadius;
      if (distFromOrigin > maxR) {
        const s = maxR / distFromOrigin;
        this.position.x *= s;
        this.position.z *= s;
      }

      const rx = this.world.stadiumBounds.outerRx;
      const rz = this.world.stadiumBounds.outerRz;
      const norm =
        (this.position.x * this.position.x) / (rx * rx) +
        (this.position.z * this.position.z) / (rz * rz);
      if (norm < 1 && norm > 0.0001) {
        const push = 1 / Math.sqrt(norm);
        this.position.x *= push;
        this.position.z *= push;
      }

      const playerR = 0.55;
      for (const c of this.world.colliders) {
        const dx = this.position.x - c.x;
        const dz = this.position.z - c.z;
        const minD = c.r + playerR;
        const dSq = dx * dx + dz * dz;
        if (dSq < minD * minD && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const overlap = minD - d;
          this.position.x += (dx / d) * overlap;
          this.position.z += (dz / d) * overlap;
        }
      }
    } else if (this.mode === 'interior') {
      this.position.y = this.world.interiorY;
      const { rxMin, rxMax, rzMin, rzMax } = this.world.interiorBounds;

      const innerNorm =
        (this.position.x * this.position.x) / (rxMin * rxMin) +
        (this.position.z * this.position.z) / (rzMin * rzMin);
      if (innerNorm < 1 && innerNorm > 0.0001) {
        const push = 1 / Math.sqrt(innerNorm);
        this.position.x *= push;
        this.position.z *= push;
      }

      const outerNorm =
        (this.position.x * this.position.x) / (rxMax * rxMax) +
        (this.position.z * this.position.z) / (rzMax * rzMax);
      if (outerNorm > 1) {
        const pull = 1 / Math.sqrt(outerNorm);
        this.position.x *= pull;
        this.position.z *= pull;
      }
    }
  }

  getCameraHeadingRad() {
    if (this.mode === 'pov') {
      return this.povBaseYaw + this.povYawOffset;
    }
    return this.camYaw;
  }

  update(dt) {
    if (this.suspended) return;

    if (this.mode === 'pov') {
      const lookSpeed = 1.35 * dt;
      if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) {
        this.povYawOffset = THREE.MathUtils.clamp(this.povYawOffset + lookSpeed, -1.42, 1.42);
      }
      if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) {
        this.povYawOffset = THREE.MathUtils.clamp(this.povYawOffset - lookSpeed, -1.42, 1.42);
      }
      if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) {
        this.povPitch = THREE.MathUtils.clamp(this.povPitch + lookSpeed * 0.7, -0.68, 0.58);
      }
      if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) {
        this.povPitch = THREE.MathUtils.clamp(this.povPitch - lookSpeed * 0.7, -0.68, 0.58);
      }
      this._applyPovCamera();
      return;
    }

    let moveX = 0;
    let moveZ = 0;
    let isSprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');

    if (this.autoWalkActive && this.autoWaypoints.length > 0) {
      const wp = this.autoWaypoints[0];
      const dx = wp.x - this.position.x;
      const dz = wp.z - this.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 1.8) {
        this.autoWaypoints.shift();
        if (this.autoWaypoints.length === 0) {
          const finishedType = this.autoTargetType;
          if (finishedType === 'gate') {
            this.onAutoReachGate();
          } else if (finishedType === 'block') {
            this.stopAutoWalk();
            this.onAutoReachBlock();
          }
        }
      } else {
        moveX = dx / dist;
        moveZ = dz / dist;
        isSprinting = this.mode === 'exterior' && dist > 12;

        if (!this.isDragging) {
          const desiredCamYaw = Math.atan2(-moveX, -moveZ);
          this.camYaw += shortestAngleDelta(this.camYaw, desiredCamYaw) * Math.min(1, dt * 2.4);
        }
      }
    } else {
      let forward = 0;
      let right = 0;
      if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
      if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
      if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) right += 1;
      if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) right -= 1;

      if (forward !== 0 || right !== 0) {
        const camForwardX = -Math.sin(this.camYaw);
        const camForwardZ = -Math.cos(this.camYaw);
        const camRightX = Math.cos(this.camYaw);
        const camRightZ = -Math.sin(this.camYaw);

        moveX = camForwardX * forward + camRightX * right;
        moveZ = camForwardZ * forward + camRightZ * right;
        const len = Math.hypot(moveX, moveZ);
        if (len > 0.001) {
          moveX /= len;
          moveZ /= len;
        }
      }
    }

    const baseSpeed = (this.mode === 'room' ? 6.8 : this.mode === 'interior' ? 9.5 : 13.5) * this.speedMultiplier;
    const sprintMult = this.mode === 'room' ? 1.35 : this.mode === 'interior' ? 1.55 : 1.8;
    const targetSpeed = moveX !== 0 || moveZ !== 0 ? baseSpeed * (isSprinting ? sprintMult : 1) : 0;

    this.speed = THREE.MathUtils.lerp(this.speed, targetSpeed, Math.min(1, dt * 11));

    if (targetSpeed > 0.1) {
      // Tribün Pub içeceği aktifse hafif sağa-sola yürüyüş salınımı ekle
      if (this.tipsyIntensity > 0.01) {
        const wobble = Math.sin(this.tipsyTime * 3.1) * 0.28 * this.tipsyIntensity;
        const perpX = -moveZ;
        const perpZ = moveX;
        moveX += perpX * wobble;
        moveZ += perpZ * wobble;
      }
      this.position.x += moveX * this.speed * dt;
      this.position.z += moveZ * this.speed * dt;
      const desiredHeading = Math.atan2(moveX, moveZ);
      this.heading += shortestAngleDelta(this.heading, desiredHeading) * Math.min(1, dt * 12);
    }

    this._resolveCollisions();

    this.character.group.position.copy(this.position);
    this.character.group.rotation.y = this.heading;
    this.character.update(dt, this.speed, isSprinting);

    if (this.viewPerspective === 'fps') {
      // İnsan Gözü (FPS): karakter göz hizasından akıcı yürüme + hafif adım salınımı
      const bob = this.speed > 0.3 ? Math.sin(this.character.walkPhase) * 0.045 : 0;
      const { desiredCamPos, targetLook } = this._computeFpsRig();
      desiredCamPos.y += bob;
      if (this.tipsyIntensity > 0.01) {
        desiredCamPos.x += Math.sin(this.tipsyTime * 2.5) * 0.16 * this.tipsyIntensity;
      }
      this.currentCamPos.copy(desiredCamPos);
      this.currentLookAt.copy(targetLook);
      this.camera.position.copy(desiredCamPos);
      this.camera.lookAt(targetLook);
    } else {
      const { desiredCamPos, targetLook } = this._computeThirdPersonRig();
      if (this.tipsyIntensity > 0.01) {
        desiredCamPos.x += Math.sin(this.tipsyTime * 2.4) * 0.36 * this.tipsyIntensity;
        desiredCamPos.y += Math.cos(this.tipsyTime * 1.9) * 0.14 * this.tipsyIntensity;
      }
      const smooth = Math.min(1, dt * 9.5);
      this.currentCamPos.lerp(desiredCamPos, smooth);
      this.currentLookAt.lerp(targetLook, smooth);
      this.camera.position.copy(this.currentCamPos);
      this.camera.lookAt(this.currentLookAt);
    }

    if (this.tipsyIntensity > 0.01) {
      this.camera.rotateZ(Math.sin(this.tipsyTime * 2.1) * 0.045 * this.tipsyIntensity);
    }
  }

  dispose() {
    this._killCameraTween();
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.domElement.removeEventListener('mousedown', this._onMouseDown);
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('mouseup', this._onMouseUp);
    this.domElement.removeEventListener('wheel', this._onWheel);
    this.domElement.removeEventListener('contextmenu', this._onContextMenu);
  }
}
