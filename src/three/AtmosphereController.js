import * as THREE from 'three';
import gsap from 'gsap';
import { Sky } from 'three/examples/jsm/objects/Sky.js';

export const ATMOSPHERE_ORDER = ['sunny', 'sunset', 'night', 'rainy'];

const ATMOSPHERE_PRESETS = {
  sunny: {
    id: 'sunny',
    label: '☀️ Güneşli Maç Günü',
    fogColor: new THREE.Color('#c2ddf4'),
    fogDensity: 0.00054,
    sunColor: new THREE.Color('#fff9ed'),
    sunPos: [72, 112, 68],
    sunIntensity: 2.15,
    ambientIntensity: 0.78,
    hemiIntensity: 1.05,
    skyElev: 34,
    skyAzimuth: 138,
    turbidity: 3.2,
    rayleigh: 1.65,
    showSky: true,
    nightSkyOpacity: 0.0,
    starOpacity: 0.0,
    floodIntensity: 0,
    floodHeadEmissive: 0.06,
    pitchLightIntensity: 0.25,
    scoreboardEmissive: 0.35,
    facadeLedEmissive: 0.14,
    streetLampEmissive: 0.12,
    cityWindowEmissive: 0.06,
    asphaltRoughness: 0.9,
    asphaltMetalness: 0.04,
    exposure: 1.05,
    rainVisible: false,
  },
  sunset: {
    id: 'sunset',
    label: '🌅 Altın Saat (Gün Batımı)',
    fogColor: new THREE.Color('#d97a54'),
    fogDensity: 0.00072,
    sunColor: new THREE.Color('#ff944d'),
    sunPos: [-95, 22, 62],
    sunIntensity: 1.75,
    ambientIntensity: 0.52,
    hemiIntensity: 0.78,
    skyElev: 3.5,
    skyAzimuth: 215,
    turbidity: 9.5,
    rayleigh: 3.1,
    showSky: true,
    nightSkyOpacity: 0.24,
    starOpacity: 0.12,
    floodIntensity: 185,
    floodHeadEmissive: 1.15,
    pitchLightIntensity: 1.15,
    scoreboardEmissive: 0.9,
    facadeLedEmissive: 0.45,
    streetLampEmissive: 1.15,
    cityWindowEmissive: 0.55,
    asphaltRoughness: 0.84,
    asphaltMetalness: 0.06,
    exposure: 1.08,
    rainVisible: false,
  },
  night: {
    id: 'night',
    label: '🌙 Gece Derbisi (Projektörler Açık)',
    fogColor: new THREE.Color('#080c16'),
    fogDensity: 0.0011,
    sunColor: new THREE.Color('#80a4dc'),
    sunPos: [48, 42, 55],
    sunIntensity: 0.52,
    ambientIntensity: 0.26,
    hemiIntensity: 0.42,
    skyElev: -6,
    skyAzimuth: 138,
    turbidity: 1.0,
    rayleigh: 0.15,
    showSky: false,
    nightSkyOpacity: 1.0,
    starOpacity: 0.92,
    floodIntensity: 420,
    floodHeadEmissive: 2.4,
    pitchLightIntensity: 2.8,
    scoreboardEmissive: 1.25,
    facadeLedEmissive: 0.68,
    streetLampEmissive: 2.1,
    cityWindowEmissive: 0.95,
    asphaltRoughness: 0.86,
    asphaltMetalness: 0.06,
    exposure: 1.12,
    rainVisible: false,
  },
  rainy: {
    id: 'rainy',
    label: '🌧️ Yağmurlu Derbi (Islak Zemin)',
    fogColor: new THREE.Color('#273447'),
    fogDensity: 0.00145,
    sunColor: new THREE.Color('#94a3b8'),
    sunPos: [45, 58, 52],
    sunIntensity: 0.85,
    ambientIntensity: 0.44,
    hemiIntensity: 0.65,
    skyElev: 9,
    skyAzimuth: 165,
    turbidity: 14.0,
    rayleigh: 0.55,
    showSky: true,
    nightSkyOpacity: 0.58,
    starOpacity: 0.0,
    floodIntensity: 380,
    floodHeadEmissive: 2.1,
    pitchLightIntensity: 2.4,
    scoreboardEmissive: 1.18,
    facadeLedEmissive: 0.62,
    streetLampEmissive: 1.9,
    cityWindowEmissive: 0.88,
    asphaltRoughness: 0.2,
    asphaltMetalness: 0.34,
    exposure: 1.06,
    rainVisible: true,
  },
};

export class AtmosphereController {
  constructor({
    scene,
    overlayEl = null,
    renderer,
    ambientLight,
    hemiLight,
    sunLight,
    pitchLights,
    atmosphereTargets,
    animatedWaters = [],
    initialMode = 'sunny',
    onModeChange = () => {},
  }) {
    this.scene = scene;
    this.overlayEl = overlayEl;
    this.renderer = renderer;
    this.ambientLight = ambientLight;
    this.hemiLight = hemiLight;
    this.sunLight = sunLight;
    this.pitchLights = pitchLights || [];
    this.targets = atmosphereTargets || {};
    this.animatedWaters = animatedWaters || [];
    this.onModeChange = onModeChange;

    this.disposed = false;
    this.mode = initialMode === 'day' ? 'sunny' : ATMOSPHERE_PRESETS[initialMode] ? initialMode : 'sunny';
    this.activeTimeline = null;
    this.badgeTimer = null;

    this.fogColor = new THREE.Color();
    this.sunColor = new THREE.Color();
    this.skyState = { elevation: 34, azimuth: 138, turbidity: 3.2, rayleigh: 1.65 };

    // Three.js Fiziksel Atmosfer Gökyüzü Shader'ı
    this.sky = new Sky();
    this.sky.scale.setScalar(4200);
    const uniforms = this.sky.material.uniforms;
    uniforms['turbidity'].value = 3.2;
    uniforms['rayleigh'].value = 1.65;
    uniforms['mieCoefficient'].value = 0.005;
    uniforms['mieDirectionalG'].value = 0.82;
    this.scene.add(this.sky);
    this._sunVec = new THREE.Vector3();

    this._createRainSystem();
    this._createBadgeDOM();
    this.setMode(this.mode, { duration: 0, showBadge: false });
  }

  _createRainSystem() {
    // 60 FPS Ultra Hafif Yağmur Sistemi (1800 damla, tek THREE.Points draw-call)
    this.rainCount = 1800;
    this.rainSpan = 90;
    this.rainHeight = 46;
    const positions = new Float32Array(this.rainCount * 3);
    this.rainSpeeds = new Float32Array(this.rainCount);

    for (let i = 0; i < this.rainCount; i += 1) {
      positions[i * 3] = (Math.random() - 0.5) * this.rainSpan;
      positions[i * 3 + 1] = Math.random() * this.rainHeight;
      positions[i * 3 + 2] = (Math.random() - 0.5) * this.rainSpan;
      this.rainSpeeds[i] = 28 + Math.random() * 14;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xcbe4ff,
      size: 0.24,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });

    this.rainPoints = new THREE.Points(geo, mat);
    this.rainPoints.visible = false;
    this.rainPoints.frustumCulled = false;
    this.scene.add(this.rainPoints);
  }

  _createBadgeDOM() {
    if (!this.overlayEl) return;
    this.badgeEl = document.createElement('div');
    this.badgeEl.className = 'atmosphere-toast-badge';
    this.overlayEl.appendChild(this.badgeEl);
  }

  _showAtmosphereBadge(label) {
    if (!this.badgeEl) return;
    this.badgeEl.textContent = label;
    this.badgeEl.classList.add('visible');
    if (this.badgeTimer) clearTimeout(this.badgeTimer);
    this.badgeTimer = setTimeout(() => {
      if (!this.disposed) this.badgeEl.classList.remove('visible');
    }, 2200);
  }

  _updatePhysicalSky() {
    const uniforms = this.sky.material.uniforms;
    uniforms['turbidity'].value = this.skyState.turbidity;
    uniforms['rayleigh'].value = this.skyState.rayleigh;

    const phi = THREE.MathUtils.degToRad(90 - this.skyState.elevation);
    const theta = THREE.MathUtils.degToRad(this.skyState.azimuth);
    this._sunVec.setFromSphericalCoords(1, phi, theta);
    uniforms['sunPosition'].value.copy(this._sunVec);
  }

  isNightLike() {
    return this.mode === 'night' || this.mode === 'rainy';
  }

  toggle() {
    const idx = ATMOSPHERE_ORDER.indexOf(this.mode);
    const next = ATMOSPHERE_ORDER[(idx + 1) % ATMOSPHERE_ORDER.length];
    this.setMode(next, { duration: 1.4, showBadge: true });
  }

  setMode(nextMode, { duration = 1.4, showBadge = true } = {}) {
    const resolved = nextMode === 'day' ? 'sunny' : ATMOSPHERE_PRESETS[nextMode] ? nextMode : 'sunny';
    const p = ATMOSPHERE_PRESETS[resolved];
    this.mode = p.id;

    if (this.activeTimeline) {
      this.activeTimeline.kill();
      this.activeTimeline = null;
    }

    if (showBadge) {
      this._showAtmosphereBadge(p.label);
    }

    if (this.rainPoints) {
      this.rainPoints.visible = p.rainVisible;
    }

    const cityWins = this.targets.cityWindowMaterials || [];

    if (duration <= 0) {
      this.fogColor.copy(p.fogColor);
      this.sunColor.copy(p.sunColor);
      this.skyState.elevation = p.skyElev;
      this.skyState.azimuth = p.skyAzimuth;
      this.skyState.turbidity = p.turbidity;
      this.skyState.rayleigh = p.rayleigh;
      this._updatePhysicalSky();
      this.sky.visible = p.showSky;

      this.scene.fog.color.copy(this.fogColor);
      this.scene.fog.density = p.fogDensity;

      if (this.targets.nightSkyMat) this.targets.nightSkyMat.opacity = p.nightSkyOpacity;
      if (this.targets.starFieldMat) this.targets.starFieldMat.opacity = p.starOpacity;
      this.ambientLight.intensity = p.ambientIntensity;
      this.hemiLight.intensity = p.hemiIntensity;

      this.sunLight.intensity = p.sunIntensity;
      this.sunLight.color.copy(this.sunColor);
      this.sunLight.position.set(p.sunPos[0], p.sunPos[1], p.sunPos[2]);

      for (const spot of this.targets.floodlightSpots || []) spot.intensity = p.floodIntensity;
      for (const hm of this.targets.floodlightHeads || []) hm.emissiveIntensity = p.floodHeadEmissive;
      for (const pl of this.pitchLights) pl.intensity = p.pitchLightIntensity;
      for (const sb of this.targets.scoreboardMaterials || []) sb.emissiveIntensity = p.scoreboardEmissive;
      for (const led of this.targets.facadeLedMaterials || []) led.emissiveIntensity = p.facadeLedEmissive;
      for (const cw of cityWins) cw.emissiveIntensity = p.cityWindowEmissive;
      if (this.targets.streetLampBulbMat) {
        this.targets.streetLampBulbMat.emissiveIntensity = p.streetLampEmissive;
      }
      if (this.targets.asphaltMaterial) {
        this.targets.asphaltMaterial.roughness = p.asphaltRoughness;
        this.targets.asphaltMaterial.metalness = p.asphaltMetalness;
      }
      this.renderer.toneMappingExposure = p.exposure;
      this.onModeChange(this.mode, p.label);
      return;
    }

    this.sky.visible = true;
    const tl = gsap.timeline({
      defaults: { ease: 'power2.inOut' },
      onComplete: () => {
        this.sky.visible = p.showSky;
        this.activeTimeline = null;
      },
    });
    this.activeTimeline = tl;

    tl.to(
      this.skyState,
      {
        elevation: p.skyElev,
        azimuth: p.skyAzimuth,
        turbidity: p.turbidity,
        rayleigh: p.rayleigh,
        duration,
        onUpdate: () => this._updatePhysicalSky(),
      },
      0
    );

    tl.to(
      this.fogColor,
      {
        r: p.fogColor.r,
        g: p.fogColor.g,
        b: p.fogColor.b,
        duration,
        onUpdate: () => this.scene.fog.color.copy(this.fogColor),
      },
      0
    );

    tl.to(this.scene.fog, { density: p.fogDensity, duration }, 0);
    if (this.targets.nightSkyMat) {
      tl.to(this.targets.nightSkyMat, { opacity: p.nightSkyOpacity, duration }, 0);
    }
    if (this.targets.starFieldMat) {
      tl.to(this.targets.starFieldMat, { opacity: p.starOpacity, duration }, 0);
    }
    tl.to(this.renderer, { toneMappingExposure: p.exposure, duration }, 0);
    tl.to(this.ambientLight, { intensity: p.ambientIntensity, duration }, 0);
    tl.to(this.hemiLight, { intensity: p.hemiIntensity, duration }, 0);
    tl.to(this.sunLight, { intensity: p.sunIntensity, duration }, 0);
    tl.to(
      this.sunLight.position,
      { x: p.sunPos[0], y: p.sunPos[1], z: p.sunPos[2], duration },
      0
    );
    tl.to(
      this.sunColor,
      {
        r: p.sunColor.r,
        g: p.sunColor.g,
        b: p.sunColor.b,
        duration,
        onUpdate: () => this.sunLight.color.copy(this.sunColor),
      },
      0
    );

    (this.targets.floodlightSpots || []).forEach((spot, idx) => {
      tl.to(spot, { intensity: p.floodIntensity, duration: Math.max(0.5, duration - idx * 0.1) }, idx * 0.08);
    });
    (this.targets.floodlightHeads || []).forEach((hm, idx) => {
      tl.to(hm, { emissiveIntensity: p.floodHeadEmissive, duration: 0.9 }, idx * 0.08);
    });
    for (const pl of this.pitchLights) {
      tl.to(pl, { intensity: p.pitchLightIntensity, duration: 1.0 }, 0.15);
    }
    for (const sb of this.targets.scoreboardMaterials || []) {
      tl.to(sb, { emissiveIntensity: p.scoreboardEmissive, duration: 1.0 }, 0.1);
    }
    for (const led of this.targets.facadeLedMaterials || []) {
      tl.to(led, { emissiveIntensity: p.facadeLedEmissive, duration: 1.0 }, 0.1);
    }
    for (const cw of cityWins) {
      tl.to(cw, { emissiveIntensity: p.cityWindowEmissive, duration: 1.0 }, 0.15);
    }
    if (this.targets.streetLampBulbMat) {
      tl.to(this.targets.streetLampBulbMat, { emissiveIntensity: p.streetLampEmissive, duration: 1.0 }, 0.15);
    }
    if (this.targets.asphaltMaterial) {
      tl.to(
        this.targets.asphaltMaterial,
        { roughness: p.asphaltRoughness, metalness: p.asphaltMetalness, duration: 1.1 },
        0
      );
    }

    this.onModeChange(this.mode, p.label);
  }

  /**
   * Yağmurlu Derbi modunda hafif THREE.Points yağmur damlalarını oyuncu etrafında 60 FPS akıtır.
   */
  update(dt, focusPos) {
    if (this.disposed || !this.rainPoints || !this.rainPoints.visible) return;
    const posAttr = this.rainPoints.geometry.attributes.position;
    const arr = posAttr.array;
    const speeds = this.rainSpeeds;
    const cx = focusPos ? focusPos.x : 0;
    const cz = focusPos ? focusPos.z : 0;
    const half = this.rainSpan * 0.5;
    const h = this.rainHeight;

    for (let i = 0; i < this.rainCount; i += 1) {
      const i3 = i * 3;
      arr[i3 + 1] -= speeds[i] * dt;
      arr[i3] -= 2.4 * dt; // Hafif rüzgar eğimi
      if (arr[i3 + 1] < 0) {
        arr[i3 + 1] = h;
        arr[i3] = cx + (Math.random() - 0.5) * this.rainSpan;
        arr[i3 + 2] = cz + (Math.random() - 0.5) * this.rainSpan;
      } else {
        // Oyuncu uzaklaşırsa damlayı tekrar oyuncu penceresine sar
        if (arr[i3] - cx > half) arr[i3] -= this.rainSpan;
        else if (arr[i3] - cx < -half) arr[i3] += this.rainSpan;
        if (arr[i3 + 2] - cz > half) arr[i3 + 2] -= this.rainSpan;
        else if (arr[i3 + 2] - cz < -half) arr[i3 + 2] += this.rainSpan;
      }
    }
    posAttr.needsUpdate = true;
  }

  dispose() {
    this.disposed = true;
    if (this.badgeTimer) clearTimeout(this.badgeTimer);
    if (this.activeTimeline) {
      this.activeTimeline.kill();
      this.activeTimeline = null;
    }
    if (this.sky?.parent) this.sky.parent.remove(this.sky);
    if (this.rainPoints) {
      this.rainPoints.geometry?.dispose();
      this.rainPoints.material?.dispose();
      if (this.rainPoints.parent) this.rainPoints.parent.remove(this.rainPoints);
    }
    this.badgeEl?.remove();
  }
}
