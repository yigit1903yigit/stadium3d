import * as THREE from 'three';
import { soundEngine } from '../utils/soundEngine.js';
import {
  animateRealisticHumanWalk,
  createRealisticHuman,
  resetRealisticHumanIdle,
} from './RealisticHumanBuilder.js';

const BUMP_LINES = [
  'Hey dikkat et!',
  'Pardon kardeşim!',
  'Önüne baksana dostum!',
  'Sakin ol şampiyon, maça yetişeceğiz!',
];

function buildPoliceOfficerMesh(idx = 0) {
  const rig = createRealisticHuman({
    seedIndex: 40 + idx,
    topHex: 0x1d4ed8,
    pantsHex: 0x0f172a,
    vestHex: 0x0f172a,
    capHex: 0x0f172a,
    castShadow: false,
    includeBlobShadow: true,
    heightScale: 1.03,
  });

  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.7, roughness: 0.3 });
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.075, 0.03), goldMat);
  badge.position.set(0.11, 0.34, 0.16);
  rig.torsoGroup.add(badge);

  // Omuz üstü yanıp sönen mini çakar
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0x3b82f6 });
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), beaconMat);
  beacon.position.set(-0.22, 0.52, 0.05);
  rig.torsoGroup.add(beacon);

  return { ...rig, beaconMat };
}

export class CrowdPhysicsAndPolice {
  constructor({ scene, overlayEl, controls, world, stadium }) {
    this.scene = scene;
    this.overlayEl = overlayEl;
    this.controls = controls;
    this.world = world;
    this.stadium = stadium;

    this.disposed = false;
    this.policeGroup = new THREE.Group();
    this.policeGroup.name = 'MatchdayPoliceOfficers';
    this.scene.add(this.policeGroup);

    // Çarpışma & İtişme Takibi
    this.lastBumpTime = 0;
    this.sameNpcBumpCount = 0;
    this.lastBumpedNpc = null;

    // 2 Aşamalı Olay / Polis Sistemi
    this.heatLevel = 0; // 0 = sakin, 1 = taraftarlar ayırıyor, 2 = POLİS ARANMA!
    this.heatTimer = 0;
    this.wantedTimer = 0;
    this.peacemakers = [];
    this.policeOfficers = [];
    this.policeActive = false;
    this.policeWarningShown = false;

    // Konuşma balonu & bildirim
    this.bubbleAnchor = null;
    this.bubbleLife = 0;
    this.bannerTimer = null;
    this._projVec = new THREE.Vector3();

    this._spawnPoliceOfficers();
    this._createDOM();
  }

  _spawnPoliceOfficers() {
    // 2 Üniformalı 3D Polis Memuru (başlangıçta meydan kenarında devriye / hazır bekler)
    const starts = [
      new THREE.Vector3(-24, 0, 126),
      new THREE.Vector3(24, 0, 126),
    ];
    starts.forEach((sp, idx) => {
      const m = buildPoliceOfficerMesh(idx);
      m.group.position.copy(sp);
      this.policeGroup.add(m.group);
      this.policeOfficers.push({
        ...m,
        homePos: sp.clone(),
        phase: idx * 1.4,
        isPolice: true,
      });
    });
  }

  _createDOM() {
    // GTA Tarzı Aranma Yıldızı (★ POLİS) — Sağ üst "Geri / Çık" butonunun hemen altında
    this.wantedEl = document.createElement('div');
    this.wantedEl.className = 'police-wanted-badge';
    this.wantedEl.innerHTML = `
      <span class="police-star">★</span>
      <span class="police-label">POLİS</span>
    `;
    this.overlayEl.appendChild(this.wantedEl);

    // Olay / Polis / Taraftar Ayırma Konuşma Balonu
    this.bubbleEl = document.createElement('div');
    this.bubbleEl.className = 'npc-chant-bubble physics-bubble';
    this.overlayEl.appendChild(this.bubbleEl);

    // Üst Orta Uyarı Bandı
    this.bannerEl = document.createElement('div');
    this.bannerEl.className = 'police-alert-banner';
    this.overlayEl.appendChild(this.bannerEl);
  }

  _showBubble(anchorGroup, text, duration = 3.2, variant = 'bump') {
    this.bubbleAnchor = anchorGroup;
    this.bubbleLife = duration;
    this.bubbleEl.textContent = text;
    this.bubbleEl.className = `npc-chant-bubble physics-bubble is-${variant} visible`;
  }

  _showBanner(text, variant = 'warn', durationMs = 3800) {
    this.bannerEl.textContent = text;
    this.bannerEl.className = `police-alert-banner visible is-${variant}`;
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      if (!this.disposed) this.bannerEl.classList.remove('visible');
    }, durationMs);
  }

  /**
   * [K] (İtiş / Tartış) tuşu veya aynı NPC'ye üst üste sert çarpma.
   */
  triggerAltercation(playerPos, npcLists = []) {
    const allNpcs = npcLists.flat().filter((n) => n?.group && !n.isPolice);
    let target = null;
    let bestDist = Infinity;
    for (const npc of allNpcs) {
      const d = Math.hypot(npc.group.position.x - playerPos.x, npc.group.position.z - playerPos.z);
      if (d <= 4.2 && d < bestDist) {
        target = npc;
        bestDist = d;
      }
    }

    if (!target) {
      this._showBanner('Yakında tartışılacak kimse yok — maça odaklan!', 'info', 2000);
      return;
    }

    // Hedef NPC'yi hafifçe geriye it
    const pushX = target.group.position.x - playerPos.x;
    const pushZ = target.group.position.z - playerPos.z;
    const len = Math.max(0.01, Math.hypot(pushX, pushZ));
    target.group.position.x += (pushX / len) * 0.65;
    target.group.position.z += (pushZ / len) * 0.65;
    target.group.rotation.y = Math.atan2(-pushX, -pushZ);

    // Eğer zaten POLİS gelmişse ve oyuncu polisin önünde tekrar taşkınlık yaparsa:
    if (this.heatLevel >= 2) {
      const nearPolice = this.policeOfficers.some(
        (pol) => Math.hypot(pol.group.position.x - playerPos.x, pol.group.position.z - playerPos.z) < 15
      );
      if (nearPolice) {
        this._resetToSpawnByPolice();
        return;
      }
    }

    // 1. AŞAMA: Taraftarlar hemen koşup ayırır!
    if (this.heatLevel === 0) {
      this.heatLevel = 1;
      this.heatTimer = 10.0;
      soundEngine.playTurnstileError();

      // En yakın 3 taraftar NPC'yi ayırıcı (peacemaker) olarak çağır
      const candidates = allNpcs
        .filter((n) => n !== target && !n.isScalper && !n.isSecurity && !n.isCortege)
        .map((n) => ({
          npc: n,
          d: Math.hypot(n.group.position.x - playerPos.x, n.group.position.z - playerPos.z),
        }))
        .sort((a, b) => a.d - b.d)
        .slice(0, 3);

      this.peacemakers = candidates.map((c, idx) => {
        const angle = (idx - 1) * 0.9;
        const midX = (playerPos.x + target.group.position.x) * 0.5 + Math.cos(angle) * 1.15;
        const midZ = (playerPos.z + target.group.position.z) * 0.5 + Math.sin(angle) * 1.15;
        c.npc.peacemakerTarget = new THREE.Vector3(midX, 0, midZ);
        c.npc.peacemakerUntil = performance.now() + 6200;
        return c.npc;
      });

      const speaker = this.peacemakers[0]?.group || target.group;
      this._showBubble(
        speaker,
        '🙌 Durun beyler! İkiniz de aynı takımlısınız, maça geldik sakin olun!',
        4.6,
        'peace'
      );
      this._showBanner(
        '🙌 Taraftarlar Araya Girdi: "İkiniz de aynı takımlısınız, sakin olun!" (10sn içinde tekrarlarsan Polis gelir)',
        'warn',
        4500
      );
      return;
    }

    // 2. AŞAMA: 10 saniye içinde olay uzarsa ★ POLİS GELİR!
    this.heatLevel = 2;
    this.wantedTimer = 8.0;
    this.policeActive = true;
    this.policeWarningShown = false;
    this.wantedEl.classList.add('visible');
    soundEngine.playPoliceSiren?.();

    // Polisleri oyuncuya makul koşu mesafesine yaklaştır (eğer çok uzaktaysalar)
    this.policeOfficers.forEach((pol, idx) => {
      const dist = Math.hypot(pol.group.position.x - playerPos.x, pol.group.position.z - playerPos.z);
      if (dist > 34) {
        const ang = idx === 0 ? 0.6 : -0.6;
        pol.group.position.set(
          playerPos.x + Math.sin(ang) * 24,
          0,
          playerPos.z + Math.cos(ang) * 24
        );
      }
    });

    this._showBanner(
      '🚨 ★ POLİS ÇAĞRILDI! Polis memurları olay yerine koşuyor — sakinleşip uzaklaş!',
      'police',
      4500
    );
  }

  _resetToSpawnByPolice() {
    soundEngine.playPoliceSiren?.();
    this._clearWantedState();
    this.controls.position.copy(this.world.spawnPosition);
    this.controls.character.group.position.copy(this.world.spawnPosition);
    this.controls.heading = Math.PI;
    this.controls.speed = 0;

    this._showBanner(
      '🚔 Polis Uyarısı — Başlangıç Meydanına Alındın! Lütfen maç günü kurallarına uy.',
      'police',
      4800
    );
  }

  _clearWantedState() {
    this.heatLevel = 0;
    this.heatTimer = 0;
    this.wantedTimer = 0;
    this.policeActive = false;
    this.policeWarningShown = false;
    this.wantedEl.classList.remove('visible');
  }

  /**
   * Her karede katı NPC çarpışması (içinden geçmeyi kesin engelle),
   * taraftar ayırıcı koşusu ve polis takibini günceller.
   */
  update(dt, elapsed, camera, npcLists = [], isExterior = true, isDriving = false) {
    if (this.disposed) return;

    if (!isExterior || isDriving) {
      this.bubbleEl.classList.remove('visible');
      return;
    }

    const playerPos = this.controls.position;
    const allNpcs = npcLists.flat().filter((n) => n?.group);
    const minPlayerDist = 1.08;
    const nowMs = performance.now();

    // 1. KATI KAPSÜL / DAİRESEL ÇARPIŞMA: Oyuncu hiçbir insanın içinden geçemez!
    for (const npc of allNpcs) {
      const nx = npc.group.position.x;
      const nz = npc.group.position.z;
      const dx = playerPos.x - nx;
      const dz = playerPos.z - nz;
      const dSq = dx * dx + dz * dz;

      if (dSq < minPlayerDist * minPlayerDist && dSq > 0.00001) {
        const d = Math.sqrt(dSq);
        const overlap = minPlayerDist - d;
        const ux = dx / d;
        const uz = dz / d;

        // Oyuncuyu tamamen dışarı it (katı gövde)
        playerPos.x += ux * overlap * 0.85;
        playerPos.z += uz * overlap * 0.85;
        // NPC'ye hafif omuz tepkisi (sabit güvenlik/karaborsa hariç)
        if (!npc.isSecurity && !npc.isScalper) {
          npc.group.position.x -= ux * overlap * 0.15;
          npc.group.position.z -= uz * overlap * 0.15;
        }

        // Hızlı çarpışmada tepki balonu & üst üste sert çarpma kontrolü
        if (this.controls.speed > 2.2 && nowMs - this.lastBumpTime > 950) {
          this.lastBumpTime = nowMs;
          const line = BUMP_LINES[Math.floor(Math.random() * BUMP_LINES.length)];
          this._showBubble(npc.group, `😠 ${line}`, 2.2, 'bump');

          if (this.lastBumpedNpc === npc) {
            this.sameNpcBumpCount += 1;
          } else {
            this.lastBumpedNpc = npc;
            this.sameNpcBumpCount = 1;
          }
          if (this.sameNpcBumpCount >= 3) {
            this.sameNpcBumpCount = 0;
            this.triggerAltercation(playerPos, npcLists);
          }
        }
      }
    }

    // Karakter mesh'ini itilmiş pozisyonla eşitle
    this.controls.character.group.position.copy(playerPos);

    // 2. Aşama 1 zamanlayıcısı (10sn içinde tekrarlanmazsa sakinleşir)
    if (this.heatLevel === 1) {
      this.heatTimer -= dt;
      if (this.heatTimer <= 0) {
        this.heatLevel = 0;
      }
    }

    // 3. Aşama 2: 2 Üniformalı 3D Polis Memuru koşusu ve 8sn sakinleşme sayacı
    if (this.heatLevel >= 2) {
      this.wantedTimer -= dt;
      if (this.wantedTimer <= 0) {
        this._clearWantedState();
        this._showBanner('✅ Sakinleştin — Polis takibi sona erdi.', 'info', 2800);
      }
    }

    for (let i = 0; i < this.policeOfficers.length; i += 1) {
      const pol = this.policeOfficers[i];
      // Çakar kırmızı-mavi yanıp sönme
      if (this.policeActive) {
        const flashRed = Math.floor(elapsed * 8 + i) % 2 === 0;
        pol.beaconMat.color.setHex(flashRed ? 0xef4444 : 0x3b82f6);
      } else {
        pol.beaconMat.color.setHex(0x1d4ed8);
      }

      const goalX = this.policeActive ? playerPos.x + (i === 0 ? -1.8 : 1.8) : pol.homePos.x;
      const goalZ = this.policeActive ? playerPos.z + 2.1 : pol.homePos.z;
      const dx = goalX - pol.group.position.x;
      const dz = goalZ - pol.group.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist > 1.1) {
        const speed = this.policeActive ? 7.4 : 2.6;
        pol.group.position.x += (dx / dist) * speed * dt;
        pol.group.position.z += (dz / dist) * speed * dt;
        pol.group.rotation.y = Math.atan2(dx, dz);

        animateRealisticHumanWalk(
          pol,
          elapsed * (this.policeActive ? 11 : 5.5) + pol.phase,
          1.0,
          this.policeActive
        );
      } else {
        resetRealisticHumanIdle(pol, dt);
        if (this.policeActive) {
          // Oyuncuya dön ve dur işareti yap
          pol.group.rotation.y = Math.atan2(
            playerPos.x - pol.group.position.x,
            playerPos.z - pol.group.position.z
          );
          pol.rightArm.rotation.x = -1.25;
          if (!this.policeWarningShown) {
            this.policeWarningShown = true;
            this._showBubble(
              pol.group,
              '👮 Taşkınlık çıkarma, sakin ol! Maç günü kurallarına uy.',
              4.6,
              'police'
            );
          }
        }
      }
    }

    // 4. Konuşma balonu projeksiyonu
    if (this.bubbleLife > 0 && this.bubbleAnchor && camera) {
      this.bubbleLife -= dt;
      this._projVec.copy(this.bubbleAnchor.position);
      this._projVec.y += 2.3;
      this._projVec.project(camera);
      const inFront = this._projVec.z > -1 && this._projVec.z < 1;
      const sx = (this._projVec.x * 0.5 + 0.5) * window.innerWidth;
      const sy = (-this._projVec.y * 0.5 + 0.5) * window.innerHeight;
      if (inFront && sx > 40 && sx < window.innerWidth - 40 && sy > 60 && sy < window.innerHeight - 90) {
        this.bubbleEl.style.left = `${sx.toFixed(1)}px`;
        this.bubbleEl.style.top = `${sy.toFixed(1)}px`;
        this.bubbleEl.classList.add('visible');
      } else {
        this.bubbleEl.classList.remove('visible');
      }
      if (this.bubbleLife <= 0) {
        this.bubbleEl.classList.remove('visible');
        this.bubbleAnchor = null;
      }
    }
  }

  dispose() {
    this.disposed = true;
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    if (this.policeGroup?.parent) this.policeGroup.parent.remove(this.policeGroup);
    this.wantedEl?.remove();
    this.bubbleEl?.remove();
    this.bannerEl?.remove();
  }
}
