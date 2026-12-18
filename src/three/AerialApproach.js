import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

export class AerialApproach {
  constructor({
    camera,
    world,
    stadium,
    targetBlock,
    seat,
    scrollContainerEl,
    scrollTrackEl,
    progressFillEl,
    stageDots,
    stageEyebrowEl,
    stageTitleEl,
    stageSubEl,
    autoplayBtnEl,
    onProgressChange = () => {},
    onStageChange = () => {},
    onAutoPlayChange = () => {},
  }) {
    this.camera = camera;
    this.world = world;
    this.stadium = stadium;
    this.targetBlock = targetBlock;
    this.seat = seat;

    this.scrollContainerEl = scrollContainerEl;
    this.scrollTrackEl = scrollTrackEl;
    this.progressFillEl = progressFillEl;
    this.stageDots = stageDots || [];
    this.stageEyebrowEl = stageEyebrowEl;
    this.stageTitleEl = stageTitleEl;
    this.stageSubEl = stageSubEl;
    this.autoplayBtnEl = autoplayBtnEl;

    this.onProgressChange = onProgressChange;
    this.onStageChange = onStageChange;
    this.onAutoPlayChange = onAutoPlayChange;

    this.active = false;
    this.progress = 0;
    this.currentStage = 0;
    this.timeline = null;
    this.scrollTrigger = null;
    this.autoPlayTween = null;
    this.isAutoPlaying = false;

    this.rig = {
      camX: 0,
      camY: 90,
      camZ: 120,
      lookX: 0,
      lookY: 4,
      lookZ: 0,
    };

    // Kullanıcı fare tekerleğine veya kaydırmaya dokunduğunda otomatik oynatmayı anında bırak
    this._onUserInteract = () => {
      if (this.isAutoPlaying) {
        this.pauseAutoPlay();
      }
    };
    this.scrollContainerEl.addEventListener('wheel', this._onUserInteract, { passive: true });
    this.scrollContainerEl.addEventListener('touchstart', this._onUserInteract, { passive: true });
    this.scrollContainerEl.addEventListener('pointerdown', this._onUserInteract);
  }

  _getStagesMeta() {
    const rowLabel = this.seat?.row_label || 'A';
    const seatNumber = this.seat?.seat_number || 5;
    return [
      {
        num: '01',
        eyebrow: '01 / Kuş Bakışı',
        title: `01 / Kuş Bakışı — ${this.stadium.name}`,
        sub: `${this.stadium.club_name} • Çatı, dış meydan ve tüm tribün mimarisi`,
      },
      {
        num: '02',
        eyebrow: '02 / Tribün & Kapı',
        title: `02 / ${this.targetBlock.tribune_name} Tribünü — ${this.targetBlock.gate_name}`,
        sub: 'Giriş kapısı ve tribün cephesine alçalış yaklaşımı',
      },
      {
        num: '03',
        eyebrow: '03 / Blok & Kat',
        title: `03 / Blok ${this.targetBlock.code} • ${this.targetBlock.tier} Kat`,
        sub: `${this.targetBlock.name} • Hedef koltuk ışık halkasıyla vurgulanıyor`,
      },
      {
        num: '04',
        eyebrow: '04 / Koltuğunuz',
        title: `04 / Koltuğunuz — Sıra ${rowLabel}, No ${seatNumber}`,
        sub: 'Maçı Bu Açıdan İzleyeceksiniz • İnsan gözü yüksekliği',
      },
    ];
  }

  _computeKeyframes() {
    const tc = this.world.targetCoords;
    const seatPos = this.world.seatCameraPosition;
    const seatBase = this.world.seatBasePosition;
    const seatLook = this.world.seatLookTarget;

    // Aşama 1: Yüksek açılı stadyum kuş bakışı (çatı, dış meydan ve tüm tribünler görünür)
    const stage1 = {
      camX: tc.dirX * 116 + tc.tanX * 58,
      camY: 94,
      camZ: tc.dirZ * 116 + tc.tanZ * 58,
      lookX: 0,
      lookY: 4,
      lookZ: 0,
    };

    // Aşama 2: Seçilen bloğun tribününe ve dış giriş kapısına süzülüş
    const stage2 = {
      camX: tc.dirX * 92 + tc.tanX * 24,
      camY: 32,
      camZ: tc.dirZ * 92 + tc.tanZ * 24,
      lookX: tc.dirX * 52,
      lookY: 11,
      lookZ: tc.dirZ * 52,
    };

    // Aşama 3: Çatı altından içeri süzülüp doğrudan hedef bloğun basamaklarına & sırasına odaklanma
    const inwardDist = Math.max(14, tc.seatRadial - 18);
    const stage3 = {
      camX: tc.dirX * inwardDist + tc.tanX * 11,
      camY: Math.min(26.5, seatPos.y + 7.2),
      camZ: tc.dirZ * inwardDist + tc.tanZ * 11,
      lookX: seatBase.x,
      lookY: seatBase.y + 0.8,
      lookZ: seatBase.z,
    };

    // Aşama 4: İnsan gözü koltuk konumu (elevation_m, distance_m, angle_deg)
    const stage4 = {
      camX: seatPos.x,
      camY: seatPos.y,
      camZ: seatPos.z,
      lookX: seatLook.x,
      lookY: seatLook.y,
      lookZ: seatLook.z,
    };

    return { stage1, stage2, stage3, stage4 };
  }

  _applyCameraFromRig() {
    this.camera.position.set(this.rig.camX, this.rig.camY, this.rig.camZ);
    this.camera.lookAt(this.rig.lookX, this.rig.lookY, this.rig.lookZ);
  }

  _updateStageUI(progress) {
    this.progress = progress;

    if (this.progressFillEl) {
      this.progressFillEl.style.height = `${Math.round(progress * 100)}%`;
    }

    const stageIndex = progress < 0.25 ? 0 : progress < 0.5 ? 1 : progress < 0.75 ? 2 : 3;

    // Hedef koltuk ışık halkasını Aşama 3'te (%42–%88) yumuşakça görünür kıl
    if (this.world.seatHighlightHalo) {
      this.world.seatHighlightHalo.visible = this.active && progress >= 0.38 && progress < 0.94;
    }

    if (stageIndex !== this.currentStage || !this._uiInitialized) {
      this._uiInitialized = true;
      this.currentStage = stageIndex;
      const meta = this._getStagesMeta()[stageIndex];

      if (this.stageEyebrowEl) this.stageEyebrowEl.textContent = meta.eyebrow;
      if (this.stageTitleEl) this.stageTitleEl.textContent = meta.title;
      if (this.stageSubEl) this.stageSubEl.textContent = meta.sub;

      this.stageDots.forEach((dot, idx) => {
        dot.classList.toggle('active', idx === stageIndex);
        dot.classList.toggle('passed', idx < stageIndex);
      });

      this.onStageChange(stageIndex, meta);
    }

    this.onProgressChange(progress);
  }

  updateTarget(newBlock, newSeat = null) {
    this.targetBlock = newBlock;
    if (newSeat) this.seat = newSeat;
    if (this.active) {
      const savedScroll = this.scrollContainerEl.scrollTop;
      this._buildScrollTimeline();
      this.scrollContainerEl.scrollTop = savedScroll;
      ScrollTrigger.refresh();
      this._uiInitialized = false;
      this._updateStageUI(this.progress);
    }
  }

  _buildScrollTimeline() {
    this._destroyTimeline();

    const { stage1, stage2, stage3, stage4 } = this._computeKeyframes();
    Object.assign(this.rig, stage1);

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: this.scrollTrackEl,
        scroller: this.scrollContainerEl,
        start: 'top top',
        end: 'bottom bottom',
        scrub: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          if (!this.active) return;
          this._updateStageUI(self.progress);
        },
      },
    });

    // 4 eşit aşamalı (%0-25, %25-50, %50-75, %75-100) sinematik kamera yolculuğu
    // %0 -> %25: Kuş bakışı panoramik süzülüş
    tl.to(this.rig, {
      camX: stage1.camX * 0.88 + stage2.camX * 0.12,
      camY: stage1.camY - 10,
      camZ: stage1.camZ * 0.88 + stage2.camZ * 0.12,
      lookX: stage1.lookX,
      lookY: stage1.lookY + 2,
      lookZ: stage1.lookZ,
      duration: 1,
      ease: 'sine.inOut',
      onUpdate: () => this.active && this._applyCameraFromRig(),
    });

    // %25 -> %50: Tribün ve giriş kapısına alçalış
    tl.to(this.rig, {
      ...stage2,
      duration: 1,
      ease: 'power1.inOut',
      onUpdate: () => this.active && this._applyCameraFromRig(),
    });

    // %50 -> %75: Çatı altından içeri süzülüp seçilen bloğa & sıraya odaklanma
    tl.to(this.rig, {
      ...stage3,
      duration: 1,
      ease: 'power2.inOut',
      onUpdate: () => this.active && this._applyCameraFromRig(),
    });

    // %75 -> %100: İnsan gözü koltuk pozisyonuna oturma ve sahaya bakış
    tl.to(this.rig, {
      ...stage4,
      duration: 1,
      ease: 'power2.out',
      onUpdate: () => this.active && this._applyCameraFromRig(),
    });

    this.timeline = tl;
    this.scrollTrigger = tl.scrollTrigger;
  }

  enter({ autoPlay = false } = {}) {
    this.active = true;
    this._uiInitialized = false;
    this.scrollContainerEl.scrollTop = 0;

    this._buildScrollTimeline();

    // Kısa gecikme ile ScrollTrigger ölçülerini DOM görünür olduktan sonra tazele
    requestAnimationFrame(() => {
      if (!this.active) return;
      ScrollTrigger.refresh();
      this._applyCameraFromRig();
      this._updateStageUI(0);

      if (autoPlay) {
        this.startAutoPlay();
      }
    });
  }

  exit() {
    this.pauseAutoPlay();
    this.active = false;
    if (this.world.seatHighlightHalo) {
      this.world.seatHighlightHalo.visible = false;
    }
    this._destroyTimeline();
  }

  jumpToStage(stageIdx) {
    this.pauseAutoPlay();
    const maxScroll = Math.max(
      1,
      this.scrollContainerEl.scrollHeight - this.scrollContainerEl.clientHeight
    );
    const ratios = [0.02, 0.36, 0.64, 1.0];
    const targetScroll = maxScroll * (ratios[stageIdx] ?? 0);

    gsap.to(this.scrollContainerEl, {
      scrollTop: targetScroll,
      duration: 1.05,
      ease: 'power2.inOut',
    });
  }

  startAutoPlay() {
    if (!this.active) return;
    const maxScroll = Math.max(
      1,
      this.scrollContainerEl.scrollHeight - this.scrollContainerEl.clientHeight
    );

    if (this.scrollContainerEl.scrollTop >= maxScroll * 0.97) {
      this.scrollContainerEl.scrollTop = 0;
    }

    const remainingRatio = Math.max(
      0.15,
      1 - this.scrollContainerEl.scrollTop / maxScroll
    );
    const duration = 6.0 * remainingRatio;

    if (this.autoPlayTween) {
      this.autoPlayTween.kill();
    }

    this.isAutoPlaying = true;
    this._syncAutoPlayBtn();
    this.onAutoPlayChange(true);

    this.autoPlayTween = gsap.to(this.scrollContainerEl, {
      scrollTop: maxScroll,
      duration,
      ease: 'power1.inOut',
      onComplete: () => {
        this.isAutoPlaying = false;
        this.autoPlayTween = null;
        this._syncAutoPlayBtn();
        this.onAutoPlayChange(false);
      },
    });
  }

  pauseAutoPlay() {
    if (this.autoPlayTween) {
      this.autoPlayTween.kill();
      this.autoPlayTween = null;
    }
    if (this.isAutoPlaying) {
      this.isAutoPlaying = false;
      this._syncAutoPlayBtn();
      this.onAutoPlayChange(false);
    }
  }

  toggleAutoPlay() {
    if (this.isAutoPlaying) {
      this.pauseAutoPlay();
    } else {
      this.startAutoPlay();
    }
  }

  _syncAutoPlayBtn() {
    if (!this.autoplayBtnEl) return;
    this.autoplayBtnEl.classList.toggle('active', this.isAutoPlaying);
    this.autoplayBtnEl.innerHTML = this.isAutoPlaying
      ? '<span>⏸ Duraklat</span>'
      : '<span>▶ Otomatik Oynat (6sn)</span>';
  }

  _destroyTimeline() {
    if (this.scrollTrigger) {
      this.scrollTrigger.kill();
      this.scrollTrigger = null;
    }
    if (this.timeline) {
      this.timeline.kill();
      this.timeline = null;
    }
  }

  dispose() {
    this.exit();
    this.scrollContainerEl.removeEventListener('wheel', this._onUserInteract);
    this.scrollContainerEl.removeEventListener('touchstart', this._onUserInteract);
    this.scrollContainerEl.removeEventListener('pointerdown', this._onUserInteract);
  }
}
