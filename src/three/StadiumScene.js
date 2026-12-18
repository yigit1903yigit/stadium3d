import * as THREE from 'three';
import { escapeHtml, renderClubLogo } from '../state/store.js';
import { LegoCharacter, TEAM_PALETTES } from './LegoCharacter.js';
import { buildStadiumWorld, computeViewQuality } from './StadiumBuilder.js';
import { Controls } from './Controls.js';
import { MinimapHUD } from './MinimapHUD.js';
import { AtmosphereController } from './AtmosphereController.js';
import { AerialApproach } from './AerialApproach.js';
import { MissionManager } from './MissionManager.js';
import { VehicleController } from './VehicleController.js';
import { InteractiveBooths } from './InteractiveBooths.js';
import { Collectibles } from './Collectibles.js';
import { MatchShow } from './MatchShow.js';
import { CrowdNPCs } from './CrowdNPCs.js';
import { OSMWorldBuilder } from './OSMWorldBuilder.js';
import { CameraModes } from './CameraModes.js';
import { BuildingInteriors } from './BuildingInteriors.js';
import { NPCDialogue } from './NPCDialogue.js';
import { OutdoorActivities } from './OutdoorActivities.js';
import { CrowdPhysicsAndPolice } from './CrowdPhysicsAndPolice.js';
import { StadiumLeafletMap } from '../map/StadiumLeafletMap.js';
import { soundEngine } from '../utils/soundEngine.js';
import { chantPlayer } from '../utils/chantPlayer.js';

export class StadiumScene {
  constructor(context, { onExit }) {
    this.context = context;
    this.onExit = onExit;

    this.stadium = context.stadium;
    this.match = context.match;
    this.blocks = context.blocks || [];
    this.targetBlock = context.targetBlock || this.blocks[0];
    this.seat = context.seat || { row_label: 'A', seat_number: 5 };
    this.ticketCode = context.ticketCode || null;
    this.initialMode = context.initialMode || 'gta'; // 'gta' | 'aerial'

    this.disposed = false;
    this.rafId = null;
    this.clock = new THREE.Clock();
    this.elapsed = 0;

    this.activePromptAction = null;
    this.activeBoothSpot = null;
    this.activeBuildingDoor = null;
    this.activeInteriorAction = null;
    this.activeTalkNpc = null;
    this.enteringGate = false;
    this.isAerialMode = false;
    this.isVipLocaMode = false;
    this.vipReturnMode = 'exterior';
    this.leafletMap = null;
    this.shortcutsOpen = false;
    this.lastWrongGatePlayed = null;

    this._createOverlayDOM();
    this._initThree();
    this._bindHudEvents();

    // Başlangıç modu 'aerial' seçildiyse doğrudan GSAP Kuş Bakışı modunu aç
    if (this.initialMode === 'aerial') {
      this._enterAerialMode({ autoPlay: false });
    }

    this._animate();
  }

  _buildBlockCompareButtonsHtml() {
    return this.blocks
      .map((b) => {
        const isActive = b.id === this.targetBlock.id || b.code === this.targetBlock.code;
        return `
          <button
            type="button"
            class="block-compare-btn ${isActive ? 'active' : ''}"
            data-compare-block-id="${escapeHtml(b.id)}"
            title="${escapeHtml(b.name)} • ${b.elevation_m}m / ${b.distance_m}m"
          >
            <span>${escapeHtml(b.code)}</span>
            <span style="opacity:0.78; font-size:0.66rem;">${escapeHtml(b.tribune_name)} ${escapeHtml(
          b.tier
        )}</span>
          </button>
        `;
      })
      .join('');
  }

  _createOverlayDOM() {
    this.overlayEl = document.createElement('div');
    this.overlayEl.className = 'scene3d-overlay';
    this.overlayEl.innerHTML = `
      <div class="scene3d-canvas-host" data-role="canvas-host"></div>

      <!-- GSAP ScrollTrigger kaydırma alanı (Kuş Bakışı modunda aktif) -->
      <div class="aerial-scroller" data-role="aerial-scroller">
        <div class="aerial-scroll-track" data-role="aerial-scroll-track"></div>
      </div>

      <div class="scene3d-hud">
        <!-- Sadeleştirilmiş Üst Bar: Yalnızca sağ üstte tek bir temiz "← Geri / Çık" butonu -->
        <div class="hud-top-bar hud-top-bar--minimal">
          <button type="button" class="hud-btn hud-btn-exit-clean" data-hud-action="exit-3d">
            <span>← Geri / Çık</span>
          </button>
        </div>

        <div class="hud-center-prompts">
          <button type="button" class="hud-prompt-pill" data-role="action-prompt">
            <span class="hud-keycap" data-role="prompt-key">E</span>
            <span data-role="prompt-text">Passolig Okut &amp; Stadyuma Gir</span>
          </button>

          <div class="hud-prompt-pill warning" data-role="warning-prompt">
            <span data-role="warning-text"></span>
          </div>
        </div>

        <div class="hud-bottom-bar" data-role="gta-bottom-bar">
          <div class="minimap-container" aria-label="Stadyum Radarı">
            <canvas class="minimap-canvas" data-role="minimap-canvas"></canvas>
          </div>

          <div class="hud-controls-legend">
            <span><kbd>WASD</kbd> Yürü / Sür</span>
            <span><kbd>C</kbd>/<kbd>1-5</kbd> Kamera</span>
            <span><kbd>E</kbd> Gir / Etkileşim</span>
            <span><kbd>T</kbd> Konuş</span>
            <span><kbd>K</kbd> Tartış</span>
            <span><kbd>F</kbd> Araba / Koltuk</span>
            <span><kbd>B</kbd> Beste</span>
            <span><kbd>G</kbd> Gol</span>
            <span><kbd>M</kbd> Harita</span>
            <span><kbd>N</kbd> Gece</span>
          </div>

          <div class="hud-bottom-right-stack">
            <div class="hud-zone-badge">
              <div class="hud-zone-eyebrow">Canlı Konum</div>
              <div class="hud-zone-text" data-role="zone-text">${escapeHtml(this.stadium.name)} • Dış Meydan</div>
              <div class="hud-zone-target" data-role="target-dist">Hedef Kapı: ${escapeHtml(
                this.targetBlock.gate_name
              )}</div>
            </div>
          </div>
        </div>
      </div>

      <!-- GSAP Kuş Bakışı: Sol Alt Aşama Bilgi Kartı & Otomatik Oynat -->
      <div class="aerial-stage-card" data-role="aerial-stage-card">
        <div class="aerial-stage-eyebrow" data-role="aerial-stage-eyebrow">01 / Kuş Bakışı</div>
        <div class="aerial-stage-title" data-role="aerial-stage-title">01 / Kuş Bakışı — ${escapeHtml(
          this.stadium.name
        )}</div>
        <div class="aerial-stage-sub" data-role="aerial-stage-sub">Fare tekerleği ile kaydırarak koltuğunuza süzülün.</div>
        <div class="aerial-stage-actions">
          <button type="button" class="hud-btn" data-hud-action="aerial-autoplay" data-role="aerial-autoplay-btn">
            <span>▶ Otomatik Oynat (6sn)</span>
          </button>
          <span class="aerial-scroll-hint">↕ Kaydırarak ileri / geri sarın</span>
        </div>
      </div>

      <!-- GSAP Kuş Bakışı: Sağda 4 Aşamalı İnce Dikey İlerleme Çubuğu -->
      <aside class="aerial-rail" data-role="aerial-rail" aria-label="Kuş Bakışı Aşamaları">
        <div class="aerial-rail-inner">
          <div class="aerial-rail-track">
            <div class="aerial-rail-fill" data-role="aerial-progress-fill"></div>
          </div>
          <button type="button" class="aerial-stage-dot active" data-aerial-stage="0">
            <span class="aerial-stage-dot-label">Kuş Bakışı</span>
            <span class="aerial-stage-dot-circle">01</span>
          </button>
          <button type="button" class="aerial-stage-dot" data-aerial-stage="1">
            <span class="aerial-stage-dot-label">Tribün &amp; Kapı</span>
            <span class="aerial-stage-dot-circle">02</span>
          </button>
          <button type="button" class="aerial-stage-dot" data-aerial-stage="2">
            <span class="aerial-stage-dot-label">Blok &amp; Kat</span>
            <span class="aerial-stage-dot-circle">03</span>
          </button>
          <button type="button" class="aerial-stage-dot" data-aerial-stage="3">
            <span class="aerial-stage-dot-label">İnsan Gözü</span>
            <span class="aerial-stage-dot-circle">04</span>
          </button>
        </div>
      </aside>

      <!-- İnsan Gözü Koltuk Görüş Bilgi Kartı & Hızlı Blok Kıyaslama -->
      <aside class="seat-pov-card" data-role="seat-pov-card" aria-label="Koltuk Görüş Bilgisi">
        <div class="seat-pov-head">
          <div>
            <div class="seat-pov-eyebrow" data-role="pov-tribune-tier">Tribün • Kat</div>
            <div class="seat-pov-title" data-role="pov-block-seat">Blok • Sıra / No</div>
            <div class="seat-pov-gate" data-role="pov-gate-name">Kapı</div>
          </div>
        </div>

        <div class="seat-quality-badge">
          <span data-role="pov-quality-label">Panoramik Görüş</span>
          <span class="seat-quality-score" data-role="pov-quality-score">%95</span>
        </div>

        <div class="seat-pov-metrics">
          <div class="seat-pov-metric">
            <span>Sahaya Mesafe</span>
            <strong data-role="pov-distance">14.0 m</strong>
          </div>
          <div class="seat-pov-metric">
            <span>Yükseklik</span>
            <strong data-role="pov-elevation">6.5 m</strong>
          </div>
          <div class="seat-pov-metric">
            <span>Bakış Açısı</span>
            <strong data-role="pov-angle">270°</strong>
          </div>
        </div>

        <div class="block-compare-section">
          <div class="block-compare-label">
            <span>Diğer Blokları Kıyasla</span>
            <span style="font-family:var(--font-mono); opacity:0.8;">1.2sn GSAP</span>
          </div>
          <div class="block-compare-grid" data-role="block-compare-grid">
            ${this._buildBlockCompareButtonsHtml()}
          </div>
        </div>

        <div class="seat-pov-footer">
          <button type="button" class="hud-btn" data-hud-action="stand-up" style="flex:1; justify-content:center;">
            Ayağa Kalk (ESC)
          </button>
          <button type="button" class="hud-btn" data-hud-action="toggle-aerial" style="justify-content:center;">
            Kuş Bakışı (V)
          </button>
        </div>
      </aside>
    `;

    document.body.appendChild(this.overlayEl);

    // DOM Referansları
    this.canvasHost = this.overlayEl.querySelector('[data-role="canvas-host"]');
    this.hudSubtitleEl = this.overlayEl.querySelector('[data-role="hud-subtitle"]');
    this.actionPromptEl = this.overlayEl.querySelector('[data-role="action-prompt"]');
    this.promptKeyEl = this.overlayEl.querySelector('[data-role="prompt-key"]');
    this.promptTextEl = this.overlayEl.querySelector('[data-role="prompt-text"]');
    this.warningPromptEl = this.overlayEl.querySelector('[data-role="warning-prompt"]');
    this.warningTextEl = this.overlayEl.querySelector('[data-role="warning-text"]');
    this.autoWalkBtn = this.overlayEl.querySelector('[data-hud-action="toggle-autowalk"]');
    this.atmosphereBtn = this.overlayEl.querySelector('[data-hud-action="toggle-atmosphere"]');
    this.atmosphereLabelEl = this.overlayEl.querySelector('[data-role="atmosphere-label"]');
    this.soundLabelEl = this.overlayEl.querySelector('[data-role="sound-label"]');
    this.shortcutsBtn = this.overlayEl.querySelector('[data-hud-action="toggle-shortcuts"]');
    this.shortcutsPopoverEl = this.overlayEl.querySelector('[data-role="shortcuts-popover"]');
    this.aerialBtn = this.overlayEl.querySelector('[data-hud-action="toggle-aerial"]');
    this.aerialBtnLabelEl = this.overlayEl.querySelector('[data-role="aerial-btn-label"]');
    this.gtaBottomBarEl = this.overlayEl.querySelector('[data-role="gta-bottom-bar"]');
    this.zoneTextEl = this.overlayEl.querySelector('[data-role="zone-text"]');
    this.targetDistEl = this.overlayEl.querySelector('[data-role="target-dist"]');
    this.minimapCanvas = this.overlayEl.querySelector('[data-role="minimap-canvas"]');
    this.camToggleBtn = this.overlayEl.querySelector('[data-role="cam-toggle-btn"]');
    this.camModeLabelEl = this.overlayEl.querySelector('[data-role="cam-mode-label"]');

    // Aerial DOM
    this.aerialScrollerEl = this.overlayEl.querySelector('[data-role="aerial-scroller"]');
    this.aerialScrollTrackEl = this.overlayEl.querySelector('[data-role="aerial-scroll-track"]');
    this.aerialStageCardEl = this.overlayEl.querySelector('[data-role="aerial-stage-card"]');
    this.aerialRailEl = this.overlayEl.querySelector('[data-role="aerial-rail"]');
    this.aerialProgressFillEl = this.overlayEl.querySelector('[data-role="aerial-progress-fill"]');
    this.aerialStageDots = Array.from(this.overlayEl.querySelectorAll('[data-aerial-stage]'));
    this.aerialStageEyebrowEl = this.overlayEl.querySelector('[data-role="aerial-stage-eyebrow"]');
    this.aerialStageTitleEl = this.overlayEl.querySelector('[data-role="aerial-stage-title"]');
    this.aerialStageSubEl = this.overlayEl.querySelector('[data-role="aerial-stage-sub"]');
    this.aerialAutoplayBtnEl = this.overlayEl.querySelector('[data-role="aerial-autoplay-btn"]');

    // Seat POV Card DOM
    this.seatPovCardEl = this.overlayEl.querySelector('[data-role="seat-pov-card"]');
    this.povTribuneTierEl = this.overlayEl.querySelector('[data-role="pov-tribune-tier"]');
    this.povBlockSeatEl = this.overlayEl.querySelector('[data-role="pov-block-seat"]');
    this.povGateNameEl = this.overlayEl.querySelector('[data-role="pov-gate-name"]');
    this.povQualityLabelEl = this.overlayEl.querySelector('[data-role="pov-quality-label"]');
    this.povQualityScoreEl = this.overlayEl.querySelector('[data-role="pov-quality-score"]');
    this.povDistanceEl = this.overlayEl.querySelector('[data-role="pov-distance"]');
    this.povElevationEl = this.overlayEl.querySelector('[data-role="pov-elevation"]');
    this.povAngleEl = this.overlayEl.querySelector('[data-role="pov-angle"]');
    this.blockCompareGridEl = this.overlayEl.querySelector('[data-role="block-compare-grid"]');

    this._syncTargetMetadataUI();
  }

  _syncTargetMetadataUI() {
    const matchLabel = this.match
      ? `${this.match.home_team} vs ${this.match.away_team}`
      : `${this.stadium.club_name} Maç Günü`;
    const rowLabel = this.seat?.row_label || 'A';
    const seatNumber = this.seat?.seat_number || 5;

    if (this.hudSubtitleEl) {
      this.hudSubtitleEl.textContent = `${matchLabel} • Blok ${this.targetBlock.code} • Sıra ${rowLabel} / #${seatNumber}`;
    }

    const quality = computeViewQuality(this.targetBlock);

    if (this.povTribuneTierEl) {
      this.povTribuneTierEl.textContent = `${this.targetBlock.tribune_name} Tribünü • ${this.targetBlock.tier} Kat • ${this.targetBlock.category}`;
    }
    if (this.povBlockSeatEl) {
      this.povBlockSeatEl.textContent = `Blok ${this.targetBlock.code} • Sıra ${rowLabel}, Koltuk #${seatNumber}`;
    }
    if (this.povGateNameEl) {
      this.povGateNameEl.textContent = `Giriş Kapısı: ${this.targetBlock.gate_name}`;
    }
    if (this.povQualityLabelEl) {
      this.povQualityLabelEl.textContent = quality.label;
    }
    if (this.povQualityScoreEl) {
      this.povQualityScoreEl.textContent = `%${quality.score}`;
    }
    if (this.povDistanceEl) {
      this.povDistanceEl.textContent = `${this.targetBlock.distance_m} m`;
    }
    if (this.povElevationEl) {
      this.povElevationEl.textContent = `${this.targetBlock.elevation_m} m`;
    }
    if (this.povAngleEl) {
      this.povAngleEl.textContent = `${this.targetBlock.angle_deg}°`;
    }

    if (this.blockCompareGridEl) {
      this.blockCompareGridEl.querySelectorAll('[data-compare-block-id]').forEach((btn) => {
        const isMatch = String(btn.getAttribute('data-compare-block-id')) === String(this.targetBlock.id);
        btn.classList.toggle('active', isMatch);
      });
    }
  }

  _initThree() {
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xc2ddf4, 0.00058);

    const w = this.canvasHost.clientWidth || window.innerWidth;
    const h = this.canvasHost.clientHeight || window.innerHeight;

    this.camera = new THREE.PerspectiveCamera(60, w / h, 0.15, 2800);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.canvasHost.appendChild(this.renderer.domElement);

    // Gündüz / Altın Saat / Gece / Yağmurlu Derbi ışık hiyerarşisi (60 FPS optimize gölge: 1024x1024)
    this.ambientLight = new THREE.AmbientLight(0xdbeafe, 0.78);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x1e293b, 1.05);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff9ed, 2.15);
    this.sunLight.position.set(72, 112, 68);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 1024;
    this.sunLight.shadow.mapSize.height = 1024;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 280;
    const d = 128;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.scene.add(this.sunLight);

    const pitchLight1 = new THREE.PointLight(0xfffbeb, 0.25, 155, 0.55);
    pitchLight1.position.set(0, 36, -24);
    this.scene.add(pitchLight1);

    const pitchLight2 = new THREE.PointLight(0xfffbeb, 0.25, 155, 0.55);
    pitchLight2.position.set(0, 36, 24);
    this.scene.add(pitchLight2);

    // Parametrik Stadyum ve Çevre İnşası (InstancedMesh koltuklar + prosedürel çim + projektörler)
    this.world = buildStadiumWorld({
      stadium: this.stadium,
      match: this.match,
      blocks: this.blocks,
      targetBlock: this.targetBlock,
      seat: this.seat,
    });
    this.scene.add(this.world.group);

    // 4 Sinematik Atmosfer Kontrolcüsü (N: Güneşli → Altın Saat → Gece Derbisi → Yağmurlu Derbi)
    this.atmosphere = new AtmosphereController({
      scene: this.scene,
      overlayEl: this.overlayEl,
      renderer: this.renderer,
      ambientLight: this.ambientLight,
      hemiLight: this.hemiLight,
      sunLight: this.sunLight,
      pitchLights: [pitchLight1, pitchLight2],
      atmosphereTargets: this.world.atmosphereTargets,
      animatedWaters: this.world.animatedWaters,
      initialMode: 'sunny',
      onModeChange: (mode, label) => {
        const isNight = mode === 'night' || mode === 'rainy';
        if (this.atmosphereBtn) {
          this.atmosphereBtn.classList.toggle('night-active', isNight);
        }
        if (this.atmosphereLabelEl) {
          this.atmosphereLabelEl.textContent = label || (isNight ? '☾ Gece Derbi' : '☀ Gündüz');
        }
      },
    });

    // Lego Taraftar Karakteri
    this.character = new LegoCharacter(this.stadium.code);
    this.scene.add(this.character.group);

    // GTA Tarzı Kontroller & GSAP Kamera Geçişleri
    this.controls = new Controls({
      domElement: this.renderer.domElement,
      camera: this.camera,
      character: this.character,
      world: this.world,
      onAutoWalkChange: (active) => {
        if (!this.autoWalkBtn) return;
        this.autoWalkBtn.classList.toggle('active', active);
        this.autoWalkBtn.innerHTML = active
          ? '<span>■ Yürüyüşü Durdur</span>'
          : '<span>▶ Otomatik Yürü</span>';
      },
      onAutoReachGate: () => {
        this._triggerGateEntry();
      },
      onAutoReachBlock: () => {
        this._enterSeatView();
      },
      onPerspectiveChange: (persp) => {
        if (this.camToggleBtn) {
          this.camToggleBtn.classList.toggle('fps-active', persp === 'fps');
        }
        if (this.camModeLabelEl) {
          this.camModeLabelEl.textContent =
            persp === 'fps' ? 'Kamera: FPS İnsan Gözü (C)' : 'Kamera: TPS (C)';
        }
      },
    });

    // Dairesel GTA Minimap HUD
    this.minimap = new MinimapHUD({
      canvas: this.minimapCanvas,
      zoneTextEl: this.zoneTextEl,
      targetDistEl: this.targetDistEl,
      stadium: this.stadium,
      targetBlock: this.targetBlock,
      seat: this.seat,
      world: this.world,
    });

    // GSAP + ScrollTrigger Kuş Bakışı Yaklaşım Kontrolcüsü
    this.aerial = new AerialApproach({
      camera: this.camera,
      world: this.world,
      stadium: this.stadium,
      targetBlock: this.targetBlock,
      seat: this.seat,
      scrollContainerEl: this.aerialScrollerEl,
      scrollTrackEl: this.aerialScrollTrackEl,
      progressFillEl: this.aerialProgressFillEl,
      stageDots: this.aerialStageDots,
      stageEyebrowEl: this.aerialStageEyebrowEl,
      stageTitleEl: this.aerialStageTitleEl,
      stageSubEl: this.aerialStageSubEl,
      autoplayBtnEl: this.aerialAutoplayBtnEl,
      onProgressChange: (progress) => {
        if (!this.isAerialMode) return;
        const atSeat = progress >= 0.94;
        this.seatPovCardEl.classList.toggle('visible', atSeat);
        // 1366x768 ekranlarda dikey çubuk ile koltuk bilgi kartının çakışmasını önle
        this.aerialRailEl.classList.toggle('avoid-pov-card', atSeat);
        this.matchShow?.setShowControlsVisible(atSeat);
        if (atSeat) {
          soundEngine.startCrowdAmbience({ clubCode: this.stadium.code, level: 1.0 });
        } else {
          soundEngine.startCrowdAmbience({ clubCode: this.stadium.code, level: 0.25 });
        }
      },
    });

    // Dış meydan hafif tribün davul/uğultu ambiyansı başlat
    soundEngine.startCrowdAmbience({ clubCode: this.stadium.code, level: 0.24 });

    // === YENİ OYUNLAŞTIRILMIŞ MODÜLLER ===
    // 1. Süreli "Maça Yetiş!" Görev Sistemi
    this.mission = new MissionManager({
      overlayEl: this.overlayEl,
      stadium: this.stadium,
      targetBlock: this.targetBlock,
    });

    // 2. İnteraktif Kulüp Store Vitrini & Köfte-Ekmek / Kahve Turbo Buff
    this.booths = new InteractiveBooths({
      scene: this.scene,
      overlayEl: this.overlayEl,
      camera: this.camera,
      character: this.character,
      controls: this.controls,
      stadium: this.stadium,
      spots: this.world.interactiveSpots || [],
      onPrepComplete: () => {
        this.mission?.completePrep();
      },
      onStoreStateChange: (isOpen) => {
        this.mission?.setPaused(isOpen);
        if (isOpen) {
          this.actionPromptEl.classList.remove('visible');
          this.warningPromptEl.classList.remove('visible');
          this.activePromptAction = null;
        }
      },
    });

    // 3. Stadyum Etrafında Taraftar Arabası Sürme
    this.vehicle = new VehicleController({
      scene: this.scene,
      overlayEl: this.overlayEl,
      domElement: this.renderer.domElement,
      camera: this.camera,
      character: this.character,
      controls: this.controls,
      world: this.world,
      stadium: this.stadium,
      onDrivingChange: (driving) => {
        if (driving) {
          this.npcDialogue?.closeDialogue();
          this.actionPromptEl.classList.remove('visible');
          this.warningPromptEl.classList.remove('visible');
          this.activePromptAction = null;
        }
        this.cameraModes?.setVisible(!driving && !this.isAerialMode && this.controls.mode !== 'pov');
      },
    });

    // 4. Gizli 5 Altın Kupa Avı & VIP Loca Ödülü
    this.collectibles = new Collectibles({
      scene: this.scene,
      overlayEl: this.overlayEl,
      stadium: this.stadium,
      onEnterVipLoca: () => {
        this._enterVipLocaView();
      },
    });

    // 5. Canlı Saha Futbolcuları, InstancedMesh Dolu Tribünler, Bayraklar & [G] Gol Koreografi Şovu
    this.matchShow = new MatchShow({
      scene: this.scene,
      overlayEl: this.overlayEl,
      world: this.world,
      stadium: this.stadium,
      atmosphere: this.atmosphere,
    });

    // 6. 3x Genişletilmiş Açık Dünyada 28 Farklı Hareketli İnsan (NPC) & Beste Balonları
    this.crowdNpcs = new CrowdNPCs({
      scene: this.scene,
      overlayEl: this.overlayEl,
      stadium: this.stadium,
      world: this.world,
    });

    // 7. Gerçek OpenStreetMap / Coğrafi Bina Ayak İzlerinden Renkli 3D Şehir Dokusu (public/assets/osm/{code}.json)
    this.osmWorld = new OSMWorldBuilder({
      scene: this.scene,
      stadium: this.stadium,
      colliders: this.world.colliders,
      cityWindowMaterials: this.world.atmosphereTargets.cityWindowMaterials,
    });

    // === 5 BÜYÜK AÇIK DÜNYA YÜKSELTMESİ ===
    // 8. Çoklu Kamera Açıları Seçicisi (1-5 & C — GSAP yumuşak geçiş)
    this.cameraModes = new CameraModes({
      overlayEl: this.overlayEl,
      camera: this.camera,
      controls: this.controls,
    });

    // 9. Saha Dışı Maç Günü Etkinlikleri (Tribün Pub Dalgalanma, Mini Penaltı, Kortej, Karaborsa, Güvenlik)
    this.outdoorActivities = new OutdoorActivities({
      scene: this.scene,
      overlayEl: this.overlayEl,
      canvasHost: this.canvasHost,
      stadium: this.stadium,
      world: this.world,
    });

    // 10. Girilebilir 3D Bina İç Mekânları & Yaşayan Maç Günü Hayatı (Store, Pub, Köfteci, Apartman, Metro, Lokal)
    this.buildingInteriors = new BuildingInteriors({
      scene: this.scene,
      overlayEl: this.overlayEl,
      stadium: this.stadium,
      world: this.world,
      controls: this.controls,
      onOpenStoreShowcase: () => {
        this.character.setVisible(true);
        this.booths?.openStore();
      },
      onTriggerPubDrink: () => {
        this.outdoorActivities?.triggerPubDrink();
      },
      onTriggerFoodBuff: () => {
        this.booths?.activateFoodBuff({
          label: 'Köfteci & Büfe',
        });
        this.outdoorActivities?.clearTipsy(true);
      },
      onInsideStateChange: (inside) => {
        this.vehicle?.setSuspended(inside);
        if (inside) {
          this.npcDialogue?.closeDialogue();
          this.actionPromptEl.classList.remove('visible');
          this.warningPromptEl.classList.remove('visible');
        }
      },
    });

    // 11. Dışarıdaki İnsanlarla İnteraktif Sohbet Sistemi ([T] Konuş)
    this.npcDialogue = new NPCDialogue({
      overlayEl: this.overlayEl,
      stadium: this.stadium,
      world: this.world,
      controls: this.controls,
      targetBlock: this.targetBlock,
      getRemainingSeconds: () => this.mission?.timeLeft ?? 90,
      onHighlightRoute: () => {
        this.minimap?.highlightRoute(5.5);
      },
      onStateChange: (isOpen) => {
        this.mission?.setPaused(isOpen);
        this.vehicle?.setSuspended(isOpen);
        if (isOpen) {
          this.actionPromptEl.classList.remove('visible');
          this.warningPromptEl.classList.remove('visible');
        }
      },
    });

    // 12. Gerçekçi Katı NPC Çarpışması, Taraftar Ayırması & 2 Aşamalı GTA Polis Sistemi ([K])
    this.crowdPhysics = new CrowdPhysicsAndPolice({
      scene: this.scene,
      overlayEl: this.overlayEl,
      controls: this.controls,
      world: this.world,
      stadium: this.stadium,
    });
  }

  _enterAerialMode({ autoPlay = false } = {}) {
    if (this.isAerialMode) return;
    if (this.npcDialogue?.isOpen()) this.npcDialogue.closeDialogue();
    if (this.buildingInteriors?.isInside) this.buildingInteriors.exitBuilding();
    if (this.booths?.isStoreOpen()) this.booths.closeStore();
    if (this.vehicle?.isDriving) this.vehicle.exitVehicle();
    this.isVipLocaMode = false;
    this.isAerialMode = true;

    this.controls.setSuspended(true);
    this.vehicle?.setSuspended(true);
    this.cameraModes?.setVisible(false);
    this.mission?.setVisible(false);
    this.collectibles?.setVisible(false);
    this.matchShow?.setShowControlsVisible(false);
    this.character.setVisible(false);
    this.world.gateBeacon.visible = false;
    this.world.blockBeacon.visible = false;

    this.aerialScrollerEl.classList.add('active');
    this.aerialStageCardEl.classList.add('visible');
    this.aerialRailEl.classList.add('visible');
    this.gtaBottomBarEl.classList.add('hidden');
    this.seatPovCardEl.classList.remove('visible');
    this.actionPromptEl.classList.remove('visible');
    this.warningPromptEl.classList.remove('visible');
    this.activePromptAction = null;

    if (this.aerialBtn) this.aerialBtn.classList.add('active');
    if (this.aerialBtnLabelEl) this.aerialBtnLabelEl.textContent = 'GTA Modu';
    if (this.autoWalkBtn) this.autoWalkBtn.style.display = 'none';
    soundEngine.stopCrowdAmbience();

    this.aerial.enter({ autoPlay });
  }

  _exitAerialMode({ toSeatPOV = false } = {}) {
    if (!this.isAerialMode) return;
    this.isAerialMode = false;

    this.aerial.exit();
    this.aerialScrollerEl.classList.remove('active');
    this.aerialStageCardEl.classList.remove('visible');
    this.aerialRailEl.classList.remove('visible', 'avoid-pov-card');

    if (this.aerialBtn) this.aerialBtn.classList.remove('active');
    if (this.aerialBtnLabelEl) this.aerialBtnLabelEl.textContent = 'Kuş Bakışı';
    if (this.autoWalkBtn) this.autoWalkBtn.style.display = '';

    if (toSeatPOV) {
      this.gtaBottomBarEl.classList.add('hidden');
      this.seatPovCardEl.classList.add('visible');
      this.controls.setSuspended(false);
      this.controls.enterSeatPOV({ duration: 0 });
      this.mission?.setVisible(true);
      this.collectibles?.setVisible(true);
      this.matchShow?.setShowControlsVisible(true);
      this.matchShow?.setInsideStadium(true);
      soundEngine.startCrowdAmbience({ clubCode: this.stadium.code, level: 1.0 });
    } else {
      this.seatPovCardEl.classList.remove('visible');
      this.gtaBottomBarEl.classList.remove('hidden');
      this.controls.setSuspended(false);
      this.vehicle?.setSuspended(false);
      this.cameraModes?.setVisible(true);
      this.mission?.setVisible(true);
      this.collectibles?.setVisible(true);
      this.matchShow?.setShowControlsVisible(false);
      const isExt = this.controls.mode === 'exterior';
      this.matchShow?.setInsideStadium(!isExt);
      soundEngine.startCrowdAmbience({
        clubCode: this.stadium.code,
        level: isExt ? 0.24 : 0.9,
      });
      if (isExt) {
        this.world.gateBeacon.visible = true;
        this.world.blockBeacon.visible = false;
        this.controls.exitSeatPOV({ duration: 0.8, toExterior: true });
      } else {
        this.world.gateBeacon.visible = false;
        this.world.blockBeacon.visible = true;
        this.controls.exitSeatPOV({ duration: 0.8, toExterior: false });
      }
    }
  }

  _switchBlockComparison(blockId) {
    const nextBlock = this.blocks.find((b) => String(b.id) === String(blockId));
    if (!nextBlock || nextBlock.id === this.targetBlock.id) return;

    this.targetBlock = nextBlock;
    this.isVipLocaMode = false;
    this.world.setActiveTargetBlock(nextBlock, this.seat);
    this.minimap.setTarget(nextBlock, this.seat);
    this.mission?.updateTargetBlock(nextBlock);
    this.npcDialogue?.updateTargetBlock(nextBlock);
    this._syncTargetMetadataUI();

    // Kuş bakışı modunun %100'ündeyken blok kıyaslarsa pürüzsüzce interaktif 1. şahıs uçuşuna geç
    if (this.isAerialMode) {
      this.isAerialMode = false;
      this.aerial.exit();
      this.aerialScrollerEl.classList.remove('active');
      this.aerialStageCardEl.classList.remove('visible');
      this.aerialRailEl.classList.remove('visible', 'avoid-pov-card');
      if (this.aerialBtn) this.aerialBtn.classList.remove('active');
      if (this.aerialBtnLabelEl) this.aerialBtnLabelEl.textContent = 'Kuş Bakışı';
      if (this.autoWalkBtn) this.autoWalkBtn.style.display = '';
      this.gtaBottomBarEl.classList.add('hidden');
      this.seatPovCardEl.classList.add('visible');
    }

    this.aerial.updateTarget(nextBlock, this.seat);
    this.controls.setSuspended(false);
    this.mission?.setVisible(true);
    this.collectibles?.setVisible(true);
    this.matchShow?.setShowControlsVisible(true);
    this.controls.flyToSeatPOV({ duration: 1.2 });
  }

  _bindHudEvents() {
    this._onResize = () => {
      if (this.disposed) return;
      const w = this.canvasHost.clientWidth || window.innerWidth;
      const h = this.canvasHost.clientHeight || window.innerHeight;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    this._onHudClick = (e) => {
      const scarfBtn = e.target.closest('[data-hud-scarf]');
      if (scarfBtn) {
        const code = scarfBtn.getAttribute('data-hud-scarf');
        this.character.setTeam(code);
        this.overlayEl.querySelectorAll('[data-hud-scarf]').forEach((btn) => {
          btn.classList.toggle('active', btn.getAttribute('data-hud-scarf') === code);
        });
        return;
      }

      const stageDot = e.target.closest('[data-aerial-stage]');
      if (stageDot) {
        const idx = Number(stageDot.getAttribute('data-aerial-stage'));
        this.aerial.jumpToStage(idx);
        return;
      }

      const compareBtn = e.target.closest('[data-compare-block-id]');
      if (compareBtn) {
        const blockId = compareBtn.getAttribute('data-compare-block-id');
        this._switchBlockComparison(blockId);
        return;
      }

      const actionBtn = e.target.closest('[data-hud-action]');
      if (actionBtn) {
        const act = actionBtn.getAttribute('data-hud-action');
        if (act === 'exit-3d') {
          this.dispose();
          this.onExit();
        } else if (act === 'toggle-autowalk') {
          if (this.vehicle?.isDriving) this.vehicle.exitVehicle();
          if (this.booths?.isStoreOpen()) this.booths.closeStore();
          this.controls.toggleAutoWalk();
        } else if (act === 'toggle-atmosphere') {
          this.atmosphere.toggle();
        } else if (act === 'toggle-sound') {
          const enabled = soundEngine.toggle();
          if (this.soundLabelEl) {
            this.soundLabelEl.textContent = enabled ? '🔊 Ses Açık' : '🔇 Ses Kapalı';
          }
          if (enabled && (this.controls.mode === 'pov' || (this.isAerialMode && this.aerial.progress >= 0.94))) {
            soundEngine.startCrowdAmbience();
          }
        } else if (act === 'toggle-shortcuts') {
          this.shortcutsOpen = !this.shortcutsOpen;
          this.shortcutsPopoverEl?.classList.toggle('visible', this.shortcutsOpen);
          this.shortcutsBtn?.classList.toggle('active', this.shortcutsOpen);
        } else if (act === 'toggle-map') {
          this._toggleLiveMap();
        } else if (act === 'toggle-aerial') {
          if (this.isAerialMode) {
            this._exitAerialMode({ toSeatPOV: false });
          } else {
            this._enterAerialMode({ autoPlay: false });
          }
        } else if (act === 'aerial-autoplay') {
          this.aerial.toggleAutoPlay();
        } else if (act === 'toggle-perspective') {
          if (!this.isAerialMode && !this.vehicle?.isDriving && this.controls.mode !== 'pov') {
            this.controls.toggleViewPerspective();
          }
        } else if (act === 'stand-up') {
          if (this.isAerialMode) {
            this._exitAerialMode({ toSeatPOV: false });
          } else {
            this._exitSeatView();
          }
        }
        return;
      }

      if (e.target.closest('[data-role="action-prompt"]')) {
        this._executeActivePrompt();
      }
    };

    this._onKeyDown = (e) => {
      if (this.leafletMap) return;

      if (e.code === 'Escape') {
        if (this.npcDialogue?.isOpen()) {
          e.preventDefault();
          e.stopPropagation();
          this.npcDialogue.closeDialogue();
          return;
        }
        if (this.booths?.isStoreOpen()) {
          e.preventDefault();
          e.stopPropagation();
          this.booths.closeStore();
          return;
        }
        if (this.shortcutsOpen) {
          e.preventDefault();
          e.stopPropagation();
          this.shortcutsOpen = false;
          this.shortcutsPopoverEl?.classList.remove('visible');
          this.shortcutsBtn?.classList.remove('active');
          return;
        }
        if (this.isAerialMode) {
          e.preventDefault();
          e.stopPropagation();
          this._exitAerialMode({ toSeatPOV: false });
          return;
        }
        if (this.controls.mode === 'pov') {
          e.preventDefault();
          e.stopPropagation();
          this._exitSeatView();
          return;
        }
      }

      // Sohbet açıkken diğer oyun kısayollarını kilitle
      if (this.npcDialogue?.isOpen()) return;

      if (e.code === 'KeyM') {
        e.preventDefault();
        this._toggleLiveMap();
        return;
      }
      if (e.code === 'KeyN') {
        e.preventDefault();
        this.atmosphere.toggle();
        return;
      }
      if (e.code === 'KeyV') {
        e.preventDefault();
        if (this.isAerialMode) {
          this._exitAerialMode({ toSeatPOV: false });
        } else {
          this._enterAerialMode({ autoPlay: false });
        }
        return;
      }
      if (e.code === 'KeyC') {
        if (!this.isAerialMode && !this.vehicle?.isDriving && !this.booths?.isStoreOpen() && this.controls.mode !== 'pov') {
          e.preventDefault();
          this.cameraModes?.cycleMode();
        }
        return;
      }
      if (
        (e.code === 'Digit1' ||
          e.code === 'Digit2' ||
          e.code === 'Digit3' ||
          e.code === 'Digit4' ||
          e.code === 'Digit5') &&
        !this.isAerialMode &&
        !this.vehicle?.isDriving &&
        !this.booths?.isStoreOpen() &&
        this.controls.mode !== 'pov'
      ) {
        e.preventDefault();
        const idx = Number(e.code.replace('Digit', '')) - 1;
        this.cameraModes?.setModeByIndex(idx);
        return;
      }
      if (e.code === 'KeyB') {
        e.preventDefault();
        if (e.shiftKey) {
          chantPlayer.stop();
        } else {
          chantPlayer.playNextChant(this.stadium.code, this.overlayEl);
        }
        return;
      }
      if (e.code === 'KeyG') {
        const canCelebrate =
          this.controls.mode === 'pov' ||
          this.isVipLocaMode ||
          (this.isAerialMode && this.aerial.progress >= 0.94);
        if (canCelebrate) {
          e.preventDefault();
          this.matchShow?.triggerGoalCelebration();
        }
        return;
      }
      if (e.code === 'KeyW') {
        const canWave =
          this.controls.mode === 'pov' ||
          this.isVipLocaMode ||
          (this.isAerialMode && this.aerial.progress >= 0.94);
        if (canWave) {
          e.preventDefault();
          this.matchShow?.triggerMexicanWave();
          return;
        }
      }
      if (e.code === 'KeyT' && !this.isAerialMode && !this.vehicle?.isDriving && !this.booths?.isStoreOpen() && !this.buildingInteriors?.isInside && this.controls.mode === 'exterior') {
        const talkHit = this.npcDialogue?.getNearestTalkableNpc(this.controls.position, [
          this.crowdNpcs?.getNpcList() || [],
          this.outdoorActivities?.getExtraNpcs() || [],
        ]);
        if (talkHit) {
          e.preventDefault();
          this.npcDialogue.openDialogue(talkHit.npc);
        }
        return;
      }
      if (e.code === 'KeyK' && !this.isAerialMode && !this.vehicle?.isDriving && !this.booths?.isStoreOpen() && !this.buildingInteriors?.isInside && this.controls.mode === 'exterior') {
        e.preventDefault();
        this.crowdPhysics?.triggerAltercation(this.controls.position, [
          this.crowdNpcs?.getNpcList() || [],
          this.outdoorActivities?.getExtraNpcs() || [],
        ]);
        return;
      }
      if (e.code === 'KeyE' && !this.isAerialMode) {
        if (this.booths?.isStoreOpen()) {
          e.preventDefault();
          this.booths.closeStore();
        } else if (this.activePromptAction && this.activePromptAction !== 'enter-car' && this.activePromptAction !== 'sit-seat' && this.activePromptAction !== 'talk-npc') {
          e.preventDefault();
          this._executeActivePrompt();
        }
      } else if (e.code === 'KeyF' && !this.isAerialMode && !this.buildingInteriors?.isInside) {
        if (this.vehicle?.isDriving) {
          e.preventDefault();
          this.vehicle.exitVehicle();
        } else if (this.activePromptAction === 'enter-car') {
          e.preventDefault();
          this.vehicle?.enterVehicle();
        } else if (this.activePromptAction === 'sit-seat') {
          e.preventDefault();
          this._enterSeatView();
        }
      }
    };

    window.addEventListener('resize', this._onResize);
    this.overlayEl.addEventListener('click', this._onHudClick);
    window.addEventListener('keydown', this._onKeyDown);
  }

  _toggleLiveMap() {
    if (this.leafletMap) {
      this.leafletMap.close();
      return;
    }

    const wasSuspended = this.controls.suspended;
    this.controls.setSuspended(true);
    this.vehicle?.setSuspended(true);
    this.mission?.setPaused(true);

    const pos =
      this.controls.mode === 'pov'
        ? this.world.seatCameraPosition
        : this.controls.position;

    this.leafletMap = new StadiumLeafletMap({
      stadium: this.stadium,
      blocks: this.blocks,
      targetBlock: this.targetBlock,
      playerPosition: { x: pos.x, z: pos.z },
      playerHeadingRad: this.controls.heading,
      mode: this.isAerialMode ? 'exterior' : this.controls.mode,
      onTeleport: ({ x, z, label }) => {
        this._teleportToMapPoint(x, z, label);
      },
      onClose: () => {
        this.leafletMap = null;
        this.mission?.setPaused(Boolean(this.booths?.isStoreOpen()));
        this.vehicle?.setSuspended(false);
        if (!this.isAerialMode && !wasSuspended && !this.vehicle?.isDriving && !this.booths?.isStoreOpen()) {
          this.controls.setSuspended(false);
        }
      },
    });
  }

  _teleportToMapPoint(x, z, label = 'Seçilen Nokta') {
    if (this.npcDialogue?.isOpen()) this.npcDialogue.closeDialogue();
    if (this.booths?.isStoreOpen()) this.booths.closeStore();
    if (this.buildingInteriors?.isInside) this.buildingInteriors.exitBuilding();
    if (this.vehicle?.isDriving) this.vehicle.exitVehicle();
    if (this.isAerialMode) {
      this._exitAerialMode({ toSeatPOV: false });
    }
    if (this.controls.mode === 'pov') {
      this.isVipLocaMode = false;
      this.seatPovCardEl.classList.remove('visible');
      this.gtaBottomBarEl.classList.remove('hidden');
      this.cameraModes?.setVisible(true);
      this.matchShow?.setShowControlsVisible(false);
    }

    this.world.gateBeacon.visible = true;
    this.world.blockBeacon.visible = false;
    this.matchShow?.setInsideStadium(false);
    soundEngine.startCrowdAmbience({ clubCode: this.stadium.code, level: 0.24 });

    this.controls.setSuspended(false);
    this.controls.teleportToExterior(x, z);
    soundEngine.playTurnstileSuccess();
    this.outdoorActivities?.showToast(`📍 Işınlanıldı: ${label}`, 'blue', 3000);
  }

  _executeActivePrompt() {
    if (this.activePromptAction === 'interior-action' && this.activeInteriorAction) {
      this.buildingInteriors?.handleInteriorAction(this.activeInteriorAction);
    } else if (this.activePromptAction === 'enter-gate') {
      this._triggerGateEntry();
    } else if (this.activePromptAction === 'enter-building' && this.activeBuildingDoor) {
      this.buildingInteriors?.enterBuilding(this.activeBuildingDoor);
    } else if (this.activePromptAction === 'pub-terrace-drink') {
      this.outdoorActivities?.triggerPubDrink();
    } else if (this.activePromptAction === 'mini-penalty-shoot') {
      this.outdoorActivities?.shootPenalty();
    } else if (this.activePromptAction === 'interact-booth' && this.activeBoothSpot) {
      this.booths?.interact(this.activeBoothSpot);
      if (this.activeBoothSpot.type === 'food') {
        this.outdoorActivities?.clearTipsy(true);
      }
    } else if (this.activePromptAction === 'enter-car') {
      this.vehicle?.enterVehicle();
    } else if (this.activePromptAction === 'talk-npc' && this.activeTalkNpc) {
      this.npcDialogue?.openDialogue(this.activeTalkNpc);
    } else if (this.activePromptAction === 'sit-seat') {
      this._enterSeatView();
    }
  }

  _triggerGateEntry() {
    if (this.enteringGate || this.controls.mode !== 'exterior' || this.isAerialMode) return;
    this.enteringGate = true;

    const gate = this.world.targetGate;
    gate.opened = true;
    soundEngine.playTurnstileSuccess();
    this.outdoorActivities?.showSecurityCheckToast();
    this.mission?.completeGate();
    for (const mat of gate.ledMaterials) {
      mat.color.setHex(0x22c55e);
    }

    setTimeout(() => {
      if (this.disposed) return;
      this.world.gateBeacon.visible = false;
      this.world.blockBeacon.visible = true;
      this.controls.enterInterior();
      this.matchShow?.setInsideStadium(true);
      soundEngine.startCrowdAmbience({ clubCode: this.stadium.code, level: 0.92 });
      this.enteringGate = false;
    }, 680);
  }

  _enterSeatView() {
    this.isVipLocaMode = false;
    this._syncTargetMetadataUI();
    this.world.blockBeacon.visible = false;
    this.actionPromptEl.classList.remove('visible');
    this.warningPromptEl.classList.remove('visible');
    this.activePromptAction = null;

    this.gtaBottomBarEl.classList.add('hidden');
    this.cameraModes?.setVisible(false);
    this.seatPovCardEl.classList.add('visible');
    this.matchShow?.setShowControlsVisible(true);
    this.matchShow?.setInsideStadium(true);
    this.mission?.completeSeat();
    soundEngine.startCrowdAmbience({ clubCode: this.stadium.code, level: 1.0 });
    this.controls.enterSeatPOV({ duration: 0.95 });
  }

  _enterVipLocaView() {
    if (this.npcDialogue?.isOpen()) this.npcDialogue.closeDialogue();
    if (this.buildingInteriors?.isInside) this.buildingInteriors.exitBuilding();
    if (this.booths?.isStoreOpen()) this.booths.closeStore();
    if (this.vehicle?.isDriving) this.vehicle.exitVehicle();
    if (this.isAerialMode) {
      this._exitAerialMode({ toSeatPOV: false });
    }

    this.vipReturnMode = this.controls.mode === 'interior' ? 'interior' : 'exterior';
    this.isVipLocaMode = true;
    this.cameraModes?.setVisible(false);

    this.world.gateBeacon.visible = false;
    this.world.blockBeacon.visible = false;
    this.actionPromptEl.classList.remove('visible');
    this.warningPromptEl.classList.remove('visible');
    this.activePromptAction = null;

    if (this.povTribuneTierEl) {
      this.povTribuneTierEl.textContent = `★ 5/5 KUPA ÖDÜLÜ • ${this.stadium.name.toUpperCase()}`;
    }
    if (this.povBlockSeatEl) {
      this.povBlockSeatEl.textContent = 'Özel Yüksek Orta VIP Loca';
    }
    if (this.povGateNameEl) {
      this.povGateNameEl.textContent = 'Özel Skybox • Panoramik Orta Saha Açısı';
    }
    if (this.povQualityLabelEl) this.povQualityLabelEl.textContent = 'VIP Skybox Görüşü';
    if (this.povQualityScoreEl) this.povQualityScoreEl.textContent = '%100';
    if (this.povDistanceEl) this.povDistanceEl.textContent = '18.5 m';
    if (this.povElevationEl) this.povElevationEl.textContent = '22.8 m';
    if (this.povAngleEl) this.povAngleEl.textContent = '90°';

    this.gtaBottomBarEl.classList.add('hidden');
    this.cameraModes?.setVisible(false);
    this.seatPovCardEl.classList.add('visible');
    this.matchShow?.setShowControlsVisible(true);
    this.matchShow?.setInsideStadium(true);
    soundEngine.startCrowdAmbience({ clubCode: this.stadium.code, level: 1.0 });
    this.controls.enterVipLocaPOV({ duration: 1.15 });
  }

  _exitSeatView() {
    const returnExterior = this.isVipLocaMode && this.vipReturnMode === 'exterior';
    this.isVipLocaMode = false;
    this._syncTargetMetadataUI();

    this.seatPovCardEl.classList.remove('visible');
    this.gtaBottomBarEl.classList.remove('hidden');
    this.cameraModes?.setVisible(true);
    this.matchShow?.setShowControlsVisible(false);
    this.matchShow?.setInsideStadium(!returnExterior);
    soundEngine.startCrowdAmbience({
      clubCode: this.stadium.code,
      level: returnExterior ? 0.24 : 0.9,
    });
    this.world.gateBeacon.visible = returnExterior;
    this.world.blockBeacon.visible = !returnExterior;
    this.controls.exitSeatPOV({ duration: 0.75, toExterior: returnExterior });
  }

  _updateInteractions(dt) {
    // Turnike kolu animasyonu
    for (const gate of this.world.gates) {
      if (gate.opened && gate.openProgress < 1) {
        gate.openProgress = Math.min(1, gate.openProgress + dt * 3.4);
        for (const arm of gate.turnstileArms) {
          arm.rotation.y = gate.openProgress * (Math.PI * 0.48);
        }
      }
    }

    // Işık huzmesi, hedef koltuk vurgu halkası & bayrak animasyonları
    const pulseScale = 1 + Math.sin(this.elapsed * 3.8) * 0.14;
    for (const beacon of [this.world.gateBeacon, this.world.blockBeacon]) {
      if (!beacon.visible) continue;
      beacon.userData.ring.scale.set(pulseScale, pulseScale, 1);
      beacon.userData.beam.rotation.y += dt * 0.6;
    }

    if (this.world.seatHighlightHalo && this.world.seatHighlightHalo.visible) {
      const haloPulse = 1 + Math.sin(this.elapsed * 4.2) * 0.16;
      this.world.seatHighlightHalo.userData.outerRing.scale.set(haloPulse, haloPulse, 1);
      this.world.seatHighlightHalo.userData.softAura.rotation.y += dt * 0.9;
    }

    for (let i = 0; i < this.world.animatedFlags.length; i += 1) {
      const f = this.world.animatedFlags[i];
      f.rotation.y = Math.sin(this.elapsed * 2.6 + i * 0.9) * 0.24;
    }

    // Boğaz / Karadeniz / Kurbağalıdere 60 FPS Ultra Akıcı Normal-Map Dalga Animasyonu
    if (this.world.animatedWaters?.length) {
      for (const w of this.world.animatedWaters) {
        if (w.isFastWater && w.normalMap) {
          w.normalMap.offset.x = (w.normalMap.offset.x + dt * 0.032) % 1;
          w.normalMap.offset.y = (w.normalMap.offset.y + dt * 0.018) % 1;
        } else if (w.isWaterShader && w.material?.uniforms?.time) {
          w.material.uniforms.time.value += dt * 0.55;
        } else if (w.material && 'emissiveIntensity' in w.material) {
          w.material.emissiveIntensity = 0.22 + Math.sin(this.elapsed * 1.4) * 0.08;
        }
      }
    }

    // TEM Otoyolu & Kadıköy Caddesi akan 3D araç trafiği
    if (this.world.animatedVehicles?.length) {
      for (const v of this.world.animatedVehicles) {
        v.mesh.position[v.axis] += v.dir * v.speed * dt;
        if (v.dir > 0 && v.mesh.position[v.axis] > v.max) {
          v.mesh.position[v.axis] = v.min;
        } else if (v.dir < 0 && v.mesh.position[v.axis] < v.min) {
          v.mesh.position[v.axis] = v.max;
        }
      }
    }

    // Beşiktaş Boğaz Vapurları & Trabzonspor Karadeniz Balıkçı Tekneleri (çift yönlü)
    if (this.world.animatedBoats?.length) {
      for (const b of this.world.animatedBoats) {
        b.mesh.position.x += b.speed * dt;
        b.mesh.position.y = -0.1 + Math.sin(this.elapsed * 1.4 + b.mesh.position.z * 0.05) * 0.14;
        if (b.speed > 0 && b.mesh.position.x > b.maxX) {
          b.mesh.position.x = b.minX;
        } else if (b.speed < 0 && b.mesh.position.x < b.minX) {
          b.mesh.position.x = b.maxX;
        }
      }
    }

    if (
      this.isAerialMode ||
      this.controls.mode === 'pov' ||
      this.booths?.isStoreOpen() ||
      this.npcDialogue?.isOpen() ||
      this.vehicle?.isDriving
    ) {
      this.actionPromptEl.classList.remove('visible');
      this.warningPromptEl.classList.remove('visible');
      this.activePromptAction = null;
      this.activeBoothSpot = null;
      this.activeBuildingDoor = null;
      this.activeInteriorAction = null;
      this.activeTalkNpc = null;
      return;
    }

    const pos = this.controls.position;

    // 1. Bina İç Mekânı Etkileşimleri (Çıkış kapısı veya kasa/bar tezgâhı)
    if (this.buildingInteriors?.isInside) {
      this.warningPromptEl.classList.remove('visible');
      const intPrompt = this.buildingInteriors.getInteriorPrompt(pos);
      if (intPrompt) {
        this.activePromptAction = 'interior-action';
        this.activeInteriorAction = intPrompt.action;
        this.promptKeyEl.textContent = intPrompt.key;
        this.promptTextEl.textContent = intPrompt.text;
        this.actionPromptEl.classList.add('visible');
      } else {
        this.activePromptAction = null;
        this.activeInteriorAction = null;
        this.actionPromptEl.classList.remove('visible');
      }
      return;
    }

    if (this.controls.mode === 'exterior') {
      let nearestGate = null;
      let nearestDist = Infinity;
      for (const g of this.world.gates) {
        const d = Math.hypot(pos.x - g.triggerPos.x, pos.z - g.triggerPos.z);
        if (d < nearestDist) {
          nearestDist = d;
          nearestGate = g;
        }
      }

      if (nearestGate && nearestDist < 8.5) {
        this.activeBoothSpot = null;
        this.activeBuildingDoor = null;
        this.activeTalkNpc = null;
        if (nearestGate.isTarget) {
          this.activePromptAction = 'enter-gate';
          this.promptKeyEl.textContent = 'E';
          this.promptTextEl.textContent = this.enteringGate
            ? 'Passolig Onaylandı — Stadyuma Giriliyor...'
            : 'Passolig Okut & Stadyuma Gir';
          this.actionPromptEl.classList.add('visible');
          this.warningPromptEl.classList.remove('visible');
        } else {
          this.activePromptAction = null;
          this.actionPromptEl.classList.remove('visible');
          this.warningTextEl.textContent = `Yanlış Kapı! Biletiniz ${this.world.targetGate.gateName} içindir.`;
          this.warningPromptEl.classList.add('visible');
          if (this.lastWrongGatePlayed !== nearestGate.gateName) {
            this.lastWrongGatePlayed = nearestGate.gateName;
            soundEngine.playTurnstileError();
          }
        }
        return;
      }

      this.lastWrongGatePlayed = null;
      this.warningPromptEl.classList.remove('visible');

      // Girilebilir Binalar (Kulüp Store, Tribün Pub, Köfteci, Taraftar Apartmanı, Metro, Lokal)
      const nearDoor = this.buildingInteriors?.getNearestExteriorDoor(pos);
      if (nearDoor) {
        this.activePromptAction = 'enter-building';
        this.activeBuildingDoor = nearDoor.building;
        this.activeBoothSpot = null;
        this.activeTalkNpc = null;
        this.promptKeyEl.textContent = 'E';
        this.promptTextEl.textContent = `İçeri Gir — ${nearDoor.building.name}`;
        this.actionPromptEl.classList.add('visible');
        return;
      }
      this.activeBuildingDoor = null;

      // Dış Etkinlikler (Tribün Pub Terası İçecek veya Yeşil Park Mini Penaltı Köşesi)
      const nearAct = this.outdoorActivities?.getNearestActivityPrompt(pos);
      if (nearAct) {
        this.activePromptAction = nearAct.action;
        this.activeBoothSpot = null;
        this.activeTalkNpc = null;
        this.promptKeyEl.textContent = nearAct.key;
        this.promptTextEl.textContent = nearAct.text;
        this.actionPromptEl.classList.add('visible');
        return;
      }

      // Kahve / Su Büfesi hızlı etkileşimi (Turbo koşu + Pub dalgalanmasını anında geçirir)
      const nearBooth = this.booths?.getNearestSpot(pos);
      if (nearBooth && nearBooth.spot.type === 'food' && nearBooth.spot.pos.x > 0) {
        this.activePromptAction = 'interact-booth';
        this.activeBoothSpot = nearBooth.spot;
        this.activeTalkNpc = null;
        this.promptKeyEl.textContent = 'E';
        this.promptTextEl.textContent = 'Kahve / Su İç (+%45 Hız & Ayıl)';
        this.actionPromptEl.classList.add('visible');
        return;
      }

      this.activeBoothSpot = null;

      // Park halindeki Taraftar Arabası etkileşimi
      if (this.vehicle?.isNearCar(pos)) {
        this.activePromptAction = 'enter-car';
        this.activeTalkNpc = null;
        this.promptKeyEl.textContent = 'F';
        this.promptTextEl.textContent = 'Arabaya Bin';
        this.actionPromptEl.classList.add('visible');
        return;
      }

      // Yakındaki İnsan (NPC) ile Konuş ([T]) / Tartış ([K])
      const talkHit = this.npcDialogue?.getNearestTalkableNpc(pos, [
        this.crowdNpcs?.getNpcList() || [],
        this.outdoorActivities?.getExtraNpcs() || [],
      ]);
      if (talkHit) {
        this.activePromptAction = 'talk-npc';
        this.activeTalkNpc = talkHit.npc;
        this.promptKeyEl.textContent = 'T';
        this.promptTextEl.textContent = `Konuş • [K] İtiş / Tartış`;
        this.actionPromptEl.classList.add('visible');
        return;
      }

      this.activeTalkNpc = null;
      this.activePromptAction = null;
      this.actionPromptEl.classList.remove('visible');
      return;
    }

    const distToBlock = Math.hypot(
      pos.x - this.world.blockEntryPosition.x,
      pos.z - this.world.blockEntryPosition.z
    );

    this.warningPromptEl.classList.remove('visible');
    if (distToBlock < 8.5) {
      this.activePromptAction = 'sit-seat';
      this.promptKeyEl.textContent = 'F';
      this.promptTextEl.textContent = 'Koltuğa Otur & Sahayı Gör';
      this.actionPromptEl.classList.add('visible');
    } else {
      this.activePromptAction = null;
      this.actionPromptEl.classList.remove('visible');
    }
  }

  _animate() {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(() => this._animate());

    const dt = Math.min(this.clock.getDelta(), 0.05);
    this.elapsed += dt;

    if (this.booths) {
      this.controls.setSpeedMultiplier(this.booths.getSpeedMultiplier());
      this.booths.update(dt, this.elapsed);
    }

    if (this.outdoorActivities) {
      this.controls.setTipsyIntensity(this.outdoorActivities.getTipsyIntensity(), this.elapsed);
    }

    if (!this.isAerialMode) {
      if (this.vehicle?.isDriving) {
        this.vehicle.update(dt, this.elapsed);
      } else {
        this.controls.update(dt);
        this.vehicle?.update(dt, this.elapsed);
      }
    }

    const isExteriorWalk =
      !this.isAerialMode &&
      !this.buildingInteriors?.isInside &&
      this.controls.mode === 'exterior';

    // Gerçekçi katı NPC çarpışma fiziği, taraftar ayırması ve polis takibi
    this.crowdPhysics?.update(
      dt,
      this.elapsed,
      this.camera,
      [this.crowdNpcs?.getNpcList() || [], this.outdoorActivities?.getExtraNpcs() || []],
      isExteriorWalk,
      Boolean(this.vehicle?.isDriving)
    );

    this._updateInteractions(dt);

    const activePos = this.vehicle?.isDriving ? this.vehicle.getActivePosition() : this.controls.position;
    this.atmosphere?.update(dt, activePos);
    this.world.fanzoneLedController?.update(dt, this.mission?.timeLeft ?? 90);
    this.buildingInteriors?.update(dt, this.elapsed, this.camera);
    this.outdoorActivities?.update(dt, this.elapsed, this.camera, activePos, isExteriorWalk);
    this.collectibles?.update(dt, this.elapsed, activePos, isExteriorWalk);
    this.mission?.update(dt);
    this.matchShow?.update(dt, this.elapsed);
    this.crowdNpcs?.update(dt, this.elapsed, this.camera, isExteriorWalk);

    if (!this.isAerialMode && this.controls.mode !== 'pov' && !this.buildingInteriors?.isInside) {
      this.minimap.update({
        playerPos: activePos,
        headingRad: this.vehicle?.isDriving
          ? this.vehicle.getCameraHeadingRad()
          : this.controls.getCameraHeadingRad(),
        mode: this.controls.mode,
        time: this.elapsed,
        trophies: this.collectibles?.getUncollectedPositions() || [],
        vehiclePos: this.vehicle?.position || null,
        isDriving: Boolean(this.vehicle?.isDriving),
      });
    }

    this.renderer.render(this.scene, this.camera);
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;

    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }

    soundEngine.stopCrowdAmbience({ fadeOutSec: 0.2 });
    chantPlayer.dispose();

    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);

    this.mission?.dispose();
    this.booths?.dispose();
    this.vehicle?.dispose();
    this.collectibles?.dispose();
    this.matchShow?.dispose();
    this.crowdNpcs?.dispose();
    this.osmWorld?.dispose();
    this.cameraModes?.dispose();
    this.buildingInteriors?.dispose();
    this.npcDialogue?.dispose();
    this.outdoorActivities?.dispose();
    this.crowdPhysics?.dispose();
    this.leafletMap?.dispose();
    this.aerial?.dispose();
    this.atmosphere?.dispose();
    this.controls?.dispose();

    if (this.overlayEl) {
      this.overlayEl.removeEventListener('click', this._onHudClick);
      this.overlayEl.remove();
    }

    // GPU geometri & materyal bellek temizliği
    if (this.scene) {
      this.scene.traverse((obj) => {
        if (obj.geometry) {
          obj.geometry.dispose();
        }
        if (obj.material) {
          const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
          for (const m of mats) {
            if (m.map && m.map.isCanvasTexture) m.map.dispose();
            if (m.emissiveMap && m.emissiveMap.isCanvasTexture) m.emissiveMap.dispose();
            m.dispose();
          }
        }
      });
    }

    this.renderer?.dispose();
  }
}
