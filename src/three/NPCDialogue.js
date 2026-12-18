import { escapeHtml } from '../state/store.js';
import { soundEngine } from '../utils/soundEngine.js';

const FAN_NAMES = [
  'Emre (Tribün Lideri)',
  'Mert (Kombine Sahibi)',
  'Selin (Maç Günü Taraftarı)',
  'Burak (Deplasman Yolcusu)',
  'Zeynep (Kale Arkası)',
  'Kerem (Eski Açık)',
  'Caner (Maraton Müdavimi)',
  'Ece (Taraftar Grubu)',
  'Hakan (Stad Komşusu)',
  'Derya (Passolig Üyesi)',
];

const CLUB_MATCH_PREDICTIONS = {
  gs: [
    'Bugün RAMS Park cehennemi var! İlk yarıdan 2-0 alırız, maç 3-1 biter diyorum!',
    'Cimbom kendi evinde affetmez kardeş. 2-1 Galatasaray kazanır, son gol 88. dakikada gelir!',
    'Atmosfer şimdiden efsane. Bence 3-0 net galibiyet, Aslanlı Yol bugün bayram yeri!',
  ],
  fb: [
    'Kadıköy’de bu akşam başka bir hava var! 3-1 Fenerbahçe alır, tribünler yıkılır!',
    'Sarı Lacivert fırtına kopacak bugün. 2-0 alırız, Yoğurtçu Parkı’ndan beri hissediyorum!',
    'İlk gol erken gelirse farka gideriz kardeş, benim tahminim 4-1 Fener!',
  ],
  bjk: [
    'Dolmabahçe’de desibel rekoru kırılır bugün! 2-0 Beşiktaş kazanır, Boğaz inler!',
    'Kartal bu statta bambaşka oynuyor. 3-1 alırız, Çarşı şimdiden sesi ısıttı!',
    'Maç zorlu ama Kara Kartal bırakmaz: 2-1 Beşiktaş, galibiyet şarkıları sahilde söylenir!',
  ],
  ts: [
    'Bize her yer Trabzon uşağum! Papara Park’ta bugün 3-0 Bordo Mavi fırtına eser!',
    'Karadeniz rüzgârı arkamızda, 2-1 Trabzonspor alır! Gol sonrası horon hazır!',
    'Bu taraftarın önünde kimse duramaz. 3-1 bizimdir, kolbastı maç sonu sahilde!',
  ],
};

const CLUB_ACTIVITIES_TIPS = {
  gs: 'Hemen yandaki GS Store’dan forma-atkı bakabilir, Köfteci’den enerji toplayabilir, Tribün Pub’da maç havasına girebilir ya da parktaki Mini Penaltı köşesinde şut deneyebilirsin!',
  fb: 'Fenerium’a uğrayıp formanı yenileyebilir, Tribün Pub’da bir içecek alabilir, Köfteci’de maç öncesi enerji depolayabilir veya yeşil parkta Mini Penaltı atabilirsin!',
  bjk: 'Beşiktaş Store’da atkı seçebilir, Dolmabahçe sahilinde vapuru izleyip Tribün Pub’a uğrayabilir, Köfteci’den enerji alıp parktaki Mini Penaltı köşesinde şut çekebilirsin!',
  ts: 'Trabzonspor Store’dan Bordo-Mavi forma alabilir, Akyazı sahilindeki Tribün Pub ve Köfteci’ye uğrayabilir, yeşil parktaki Mini Penaltı köşesinde gol şovu yapabilirsin!',
};

function getTurkishCompassDirection(dx, dz) {
  // Three.js sahnemizde: -Z Kuzey, +Z Güney, +X Doğu, -X Batı
  const angle = Math.atan2(dx, -dz); // 0 = Kuzey, +PI/2 = Doğu, +-PI = Güney, -PI/2 = Batı
  const deg = ((angle * 180) / Math.PI + 360) % 360;
  if (deg >= 337.5 || deg < 22.5) return 'Kuzeye';
  if (deg < 67.5) return 'Kuzeydoğuya';
  if (deg < 112.5) return 'Doğuya';
  if (deg < 157.5) return 'Güneydoğuya';
  if (deg < 202.5) return 'Güneye';
  if (deg < 247.5) return 'Güneybatıya';
  if (deg < 292.5) return 'Batıya';
  return 'Kuzeybatıya';
}

export class NPCDialogue {
  constructor({
    overlayEl,
    stadium,
    world,
    controls,
    targetBlock,
    getRemainingSeconds = () => 90,
    onHighlightRoute = () => {},
    onStateChange = () => {},
  }) {
    this.overlayEl = overlayEl;
    this.stadium = stadium;
    this.world = world;
    this.controls = controls;
    this.targetBlock = targetBlock;
    this.getRemainingSeconds = getRemainingSeconds;
    this.onHighlightRoute = onHighlightRoute;
    this.onStateChange = onStateChange;

    this.disposed = false;
    this.activeNpc = null;
    this.open = false;

    this._createDOM();
  }

  updateTargetBlock(block) {
    if (block) this.targetBlock = block;
  }

  _createDOM() {
    this.panelEl = document.createElement('div');
    this.panelEl.className = 'npc-dialogue-panel';
    this.panelEl.setAttribute('role', 'dialog');
    this.panelEl.setAttribute('aria-label', 'Taraftar Sohbet Paneli');
    this.panelEl.innerHTML = `
      <div class="npc-dlg-head">
        <div class="npc-dlg-speaker-wrap">
          <span class="npc-dlg-badge" data-role="dlg-badge">TARAFTAR</span>
          <h3 class="npc-dlg-name" data-role="dlg-name">Taraftar</h3>
        </div>
        <button type="button" class="npc-dlg-close" data-dlg-action="close">Görüşürüz (ESC)</button>
      </div>
      <div class="npc-dlg-bubble" data-role="dlg-reply">
        Selam! Maç günü heyecanı harika, sana nasıl yardımcı olabilirim?
      </div>
      <div class="npc-dlg-options" data-role="dlg-options"></div>
    `;

    this.overlayEl.appendChild(this.panelEl);
    this.badgeEl = this.panelEl.querySelector('[data-role="dlg-badge"]');
    this.nameEl = this.panelEl.querySelector('[data-role="dlg-name"]');
    this.replyEl = this.panelEl.querySelector('[data-role="dlg-reply"]');
    this.optionsEl = this.panelEl.querySelector('[data-role="dlg-options"]');

    this._onClick = (e) => {
      const closeBtn = e.target.closest('[data-dlg-action="close"]');
      if (closeBtn) {
        this.closeDialogue();
        return;
      }
      const qBtn = e.target.closest('[data-dlg-question]');
      if (qBtn) {
        const qId = qBtn.getAttribute('data-dlg-question');
        this._handleQuestion(qId);
      }
    };
    this.panelEl.addEventListener('click', this._onClick);
  }

  isOpen() {
    return this.open;
  }

  getNearestTalkableNpc(playerPos, npcLists = []) {
    let best = null;
    let bestDist = Infinity;
    for (const list of npcLists) {
      if (!Array.isArray(list)) continue;
      for (const npc of list) {
        if (!npc?.group) continue;
        const dx = npc.group.position.x - playerPos.x;
        const dz = npc.group.position.z - playerPos.z;
        const d = Math.hypot(dx, dz);
        if (d <= 4.8 && d < bestDist) {
          best = npc;
          bestDist = d;
        }
      }
    }
    return best ? { npc: best, dist: bestDist } : null;
  }

  openDialogue(npc) {
    if (!npc || this.disposed) return;
    this.activeNpc = npc;
    this.open = true;

    // NPC'yi durdur ve oyuncuya döndür
    npc.dialoguePaused = true;
    const dxToPlayer = this.controls.position.x - npc.group.position.x;
    const dzToPlayer = this.controls.position.z - npc.group.position.z;
    npc.group.rotation.y = Math.atan2(dxToPlayer, dzToPlayer);

    // Oyuncuyu NPC'ye döndür ve yürüyüşü geçici duraklat
    this.controls.faceToward?.(npc.group.position.x, npc.group.position.z);
    this.controls.setSuspended(true);

    const npcIndex = Math.abs(Math.round((npc.phase || 0) * 7)) % FAN_NAMES.length;
    const speakerName = npc.displayName || FAN_NAMES[npcIndex];
    const badgeLabel = npc.isScalper
      ? 'KARABORSACI'
      : npc.isSecurity
      ? 'GÜVENLİK'
      : npc.isCortege
      ? 'KORTEJ'
      : `${this.stadium.club_name.toUpperCase()} TARAFTARI`;

    this.badgeEl.textContent = badgeLabel;
    this.badgeEl.classList.toggle('is-scalper', Boolean(npc.isScalper));
    this.nameEl.textContent = speakerName;

    if (npc.isScalper) {
      this.replyEl.textContent = '“Kardeş kale arkası var, lazım mı? Elimde son iki bilet kaldı, hemen vereyim!”';
    } else if (npc.isSecurity) {
      this.replyEl.textContent =
        '“Hoş geldiniz! Passolig kartınız hazırsa turnikeden güvenle geçebilirsiniz. Bozuk para ve çakmak yasaktır.”';
    } else {
      this.replyEl.textContent = `“Selam renktaş! ${this.stadium.name} bugün tıklım tıklım, maça hazır mısın? Sor bakalım!”`;
    }

    this._renderOptions(npc);
    this.panelEl.classList.add('visible');
    this.onStateChange(true);
  }

  _renderOptions(npc) {
    const blockCode = this.targetBlock?.code || 'B101';
    const gateName = this.targetBlock?.gate_name || this.world?.targetGate?.gateName || 'Ana Kapı';

    const items = [];
    if (npc.isScalper) {
      items.push({
        id: 'scalper-refuse',
        label: '🎫 "Bende resmi Passolig var, karaborsaya hayır!"',
        highlight: true,
      });
    }

    items.push(
      { id: 'kickoff-time', label: '⏱️ Maça kaç dakika kaldı?' },
      { id: 'current-clock', label: '🕒 Saat kaç?' },
      {
        id: 'directions',
        label: `🧭 Benim biletim ${blockCode} / ${gateName}, buradan nasıl giderim?`,
      },
      { id: 'score-prediction', label: '⚽ Sence bugün maç ne olur?' },
      { id: 'prematch-activities', label: '🎉 Buralarda maç öncesi ne yapılır?' }
    );

    this.optionsEl.innerHTML = items
      .map(
        (q) => `
        <button
          type="button"
          class="npc-dlg-opt-btn ${q.highlight ? 'is-accent' : ''}"
          data-dlg-question="${escapeHtml(q.id)}"
        >
          ${escapeHtml(q.label)}
        </button>
      `
      )
      .join('');
  }

  _handleQuestion(qId) {
    soundEngine.playTurnstileSuccess();

    if (qId === 'scalper-refuse') {
      this.replyEl.textContent =
        '“Eyvallah abi, kızma hemen! Resmi Passolig varken bana iş düşmez tabii, iyi seyirler dilerim!”';
      return;
    }

    if (qId === 'kickoff-time') {
      const rem = Math.max(0, Math.round(Number(this.getRemainingSeconds()) || 0));
      if (rem <= 0) {
        this.replyEl.textContent =
          '“Santra düdüğü çalmak üzere! Hemen turnikeden geçip bloğuna koş, başlama vuruşunu kaçırma!”';
      } else {
        const mins = Math.floor(rem / 60);
        const secs = rem % 60;
        const parts = [];
        if (mins > 0) parts.push(`${mins} dakika`);
        if (secs > 0 || mins === 0) parts.push(`${secs} saniye`);
        this.replyEl.textContent = `“Santraya tam ${parts.join(' ')} var, hızlı ol! Tribünler şimdiden ısınıyor.”`;
      }
      return;
    }

    if (qId === 'current-clock') {
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      this.replyEl.textContent = `“Saat şu an tam ${hh}:${mm}. Maç günü zaman su gibi akıyor, stada geç kalmayalım!”`;
      return;
    }

    if (qId === 'directions') {
      const targetPos = this.world?.targetGate?.triggerPos;
      const pPos = this.controls.position;
      if (targetPos) {
        const dx = targetPos.x - pPos.x;
        const dz = targetPos.z - pPos.z;
        const dist = Math.max(1, Math.round(Math.hypot(dx, dz)));
        const dir = getTurkishCompassDirection(dx, dz);
        const gateName = this.world.targetGate.gateName || this.targetBlock?.gate_name || 'hedef kapı';
        this.replyEl.textContent = `“${gateName} için buradan ${dir} doğru yaklaşık ${dist} metre yürü, sarı ışık huzmesini ve turnikeyi hemen göreceksin! Haritanda rotayı parlattım.”`;
        this.onHighlightRoute();
      } else {
        this.replyEl.textContent = '“Stadyumun dış halkasını takip et, sarı ışık huzmesi doğrudan senin kapını gösteriyor!”';
      }
      return;
    }

    if (qId === 'score-prediction') {
      const code = String(this.stadium.code || 'gs').toLowerCase();
      const list = CLUB_MATCH_PREDICTIONS[code] || CLUB_MATCH_PREDICTIONS.gs;
      const pick = list[Math.floor(Math.random() * list.length)];
      this.replyEl.textContent = `“${pick}”`;
      return;
    }

    if (qId === 'prematch-activities') {
      const code = String(this.stadium.code || 'gs').toLowerCase();
      const tip = CLUB_ACTIVITIES_TIPS[code] || CLUB_ACTIVITIES_TIPS.gs;
      this.replyEl.textContent = `“${tip}”`;
    }
  }

  closeDialogue() {
    if (!this.open) return;
    if (this.activeNpc) {
      this.activeNpc.dialoguePaused = false;
      this.activeNpc = null;
    }
    this.open = false;
    this.panelEl.classList.remove('visible');
    this.controls.setSuspended(false);
    this.onStateChange(false);
  }

  dispose() {
    this.disposed = true;
    if (this.activeNpc) {
      this.activeNpc.dialoguePaused = false;
      this.activeNpc = null;
    }
    if (this.panelEl) {
      this.panelEl.removeEventListener('click', this._onClick);
      this.panelEl.remove();
    }
  }
}
