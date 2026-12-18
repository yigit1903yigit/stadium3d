class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = true;
    this.crowdNodes = null;
    this.lastErrorAt = 0;
  }

  isEnabled() {
    return this.enabled;
  }

  setEnabled(flag) {
    this.enabled = Boolean(flag);
    if (!this.enabled) {
      this.stopCrowdAmbience({ fadeOutSec: 0.25 });
    }
    return this.enabled;
  }

  toggle() {
    return this.setEnabled(!this.enabled);
  }

  _ensureContext() {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Doğru turnikede [E] ile Passolig okutulduğunda temiz elektronik onay bip sesi.
   */
  playTurnstileSuccess() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [
      { freq: 880, start: 0, dur: 0.09 },
      { freq: 1318.5, start: 0.095, dur: 0.14 },
    ];

    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.freq, now + n.start);

      gain.gain.setValueAtTime(0.001, now + n.start);
      gain.gain.linearRampToValueAtTime(0.14, now + n.start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + n.start + n.dur);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.start);
      osc.stop(now + n.start + n.dur + 0.02);
    }
  }

  /**
   * Yanlış kapıya yaklaşıldığında kısa hata tonu (spam önleyici soğuma süreli).
   */
  playTurnstileError() {
    const nowMs = Date.now();
    if (nowMs - this.lastErrorAt < 2400) return;
    this.lastErrorAt = nowMs;

    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.linearRampToValueAtTime(155, now + 0.22);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.1, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.25);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.27);
  }

  /**
   * Bilet satın alındığında zarif 3 notalı ticari onay sesi.
   */
  playTicketConfirmed() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const chord = [523.25, 659.25, 783.99];
    chord.forEach((freq, idx) => {
      const start = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.34);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.36);
    });
  }

  /**
   * Stadyum tribün uğultusu ve kulüp temposuna uygun tribün davulu/alkış ritmini başlatır.
   * level: 0.22 (dış meydan hafif) .. 1.0 (stadyum içi güçlü atmosfer)
   */
  startCrowdAmbience({ clubCode = 'gs', level = 0.85 } = {}) {
    if (!this.enabled) return;
    if (this.crowdNodes) {
      this.setCrowdAmbienceLevel(level);
      return;
    }
    const ctx = this._ensureContext();
    if (!ctx) return;

    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 3;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.015) * 0.45;
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;

    const bandpass = ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(420, ctx.currentTime);
    bandpass.Q.setValueAtTime(0.85, ctx.currentTime);

    const lowpass = ctx.createBiquadFilter();
    lowpass.type = 'lowpass';
    lowpass.frequency.setValueAtTime(1180, ctx.currentTime);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.setValueAtTime(0.24, ctx.currentTime);
    lfoGain.gain.setValueAtTime(0.012, ctx.currentTime);

    const masterGain = ctx.createGain();
    const clampedLevel = Math.max(0.05, Math.min(1, Number(level) || 0.85));
    const targetGain = 0.068 * clampedLevel;
    masterGain.gain.setValueAtTime(0.0005, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(targetGain, ctx.currentTime + 1.0);

    lfo.connect(lfoGain);
    lfoGain.connect(masterGain.gain);

    source.connect(bandpass);
    bandpass.connect(lowpass);
    lowpass.connect(masterGain);
    masterGain.connect(ctx.destination);

    source.start();
    lfo.start();

    // Kulüp temposuna uygun hafif tribün davul + alkış ritmi (dışarıda kısık, içeride güçlü)
    const bpmMap = { bjk: 116, gs: 124, fb: 120, ts: 128 };
    const bpm = bpmMap[clubCode] || 120;
    const beatMs = Math.round((60 / bpm) * 1000);
    let beatStep = 0;

    const drumInterval = window.setInterval(() => {
      if (!this.enabled || !this.crowdNodes || !this.ctx || this.ctx.state !== 'running') return;
      const lvl = this.crowdNodes.currentLevel;
      if (lvl < 0.08) return;

      const step = beatStep % 8;
      beatStep += 1;

      const now = this.ctx.currentTime;
      // 1-2-3 davul vuruşu + 4. vuruşta alkış ritmi
      if (step === 0 || step === 1 || step === 3 || step === 4) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(step === 0 ? 96 : 82, now);
        osc.frequency.exponentialRampToValueAtTime(42, now + 0.14);

        const vol = 0.055 * lvl;
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(vol, now + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);

        osc.connect(g);
        g.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.18);
      } else if (step === 2 || step === 6) {
        // Kısa yumuşak alkış darbesi
        const clpBuf = this.ctx.createBuffer(1, Math.floor(this.ctx.sampleRate * 0.09), this.ctx.sampleRate);
        const ch = clpBuf.getChannelData(0);
        for (let k = 0; k < ch.length; k += 1) {
          ch[k] = (Math.random() * 2 - 1) * (1 - k / ch.length);
        }
        const clp = this.ctx.createBufferSource();
        clp.buffer = clpBuf;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1150, now);
        bp.Q.setValueAtTime(1.1, now);
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.032 * lvl, now);
        g.gain.exponentialRampToValueAtTime(0.0008, now + 0.09);

        clp.connect(bp);
        bp.connect(g);
        g.connect(this.ctx.destination);
        clp.start(now);
        clp.stop(now + 0.095);
      }
    }, beatMs);

    this.crowdNodes = {
      source,
      lfo,
      masterGain,
      drumInterval,
      currentLevel: clampedLevel,
    };
  }

  /**
   * Dış meydan <-> Stadyum içi geçişinde ses derinliğini yumuşakça ayarlar.
   */
  setCrowdAmbienceLevel(level = 0.85) {
    if (!this.crowdNodes || !this.ctx) return;
    const clamped = Math.max(0.05, Math.min(1, Number(level) || 0.25));
    this.crowdNodes.currentLevel = clamped;
    try {
      const now = this.ctx.currentTime;
      this.crowdNodes.masterGain.gain.cancelScheduledValues(now);
      this.crowdNodes.masterGain.gain.setTargetAtTime(0.068 * clamped, now, 0.35);
    } catch {
      // Ses bağlamı kapalıysa yoksay
    }
  }

  /**
   * Koltuktan kalkınca veya 3D'den çıkınca tribün ambiyansını yumuşakça sönümler.
   */
  stopCrowdAmbience({ fadeOutSec = 0.65 } = {}) {
    if (!this.crowdNodes || !this.ctx) return;
    const { source, lfo, masterGain, drumInterval } = this.crowdNodes;
    this.crowdNodes = null;
    if (drumInterval) clearInterval(drumInterval);

    try {
      const now = this.ctx.currentTime;
      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(Math.max(0.001, masterGain.gain.value), now);
      masterGain.gain.exponentialRampToValueAtTime(0.0004, now + fadeOutSec);

      setTimeout(() => {
        try {
          source.stop();
          lfo.stop();
          source.disconnect();
          lfo.disconnect();
          masterGain.disconnect();
        } catch {
          // Zaten durdurulmuş
        }
      }, Math.ceil(fadeOutSec * 1000) + 60);
    } catch {
      // Ses bağlamı kapalıysa yoksay
    }
  }

  /**
   * "Maça Yetiş!" görevi tamamlandığında coşkulu zafer fanfarı.
   */
  playMissionComplete() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const notes = [
      { freq: 523.25, t: 0.0, dur: 0.14 },
      { freq: 659.25, t: 0.11, dur: 0.14 },
      { freq: 783.99, t: 0.22, dur: 0.16 },
      { freq: 1046.5, t: 0.35, dur: 0.45 },
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.freq, now + n.t);
      gain.gain.setValueAtTime(0.001, now + n.t);
      gain.gain.linearRampToValueAtTime(0.14, now + n.t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + n.t + n.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.dur + 0.03);
    }
  }

  /**
   * 3D Altın Kupa toplandığında yükselen ışıltılı zil sesi (5/5'te VIP ödül fanfarı).
   */
  playTrophyCollect(count = 1) {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const base = 587.33 * Math.pow(1.06, Math.max(0, count - 1));
    const freqs = count >= 5 ? [base, base * 1.25, base * 1.5, base * 2] : [base, base * 1.33];
    freqs.forEach((f, idx) => {
      const start = now + idx * 0.075;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.13, start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, start + 0.28);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.3);
    });
  }

  /**
   * Köfte-Ekmek / Kahve Büfesinden enerji buff'ı alındığında turbo yükseliş sesi.
   */
  playEnergyBoost() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(1020, now + 0.26);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.3);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.32);
  }

  /**
   * Arabaya binildiğinde kısa motor çalışması / marş efekti.
   */
  playCarStart() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(68, now);
    osc.frequency.exponentialRampToValueAtTime(145, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.38);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(360, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.45);
  }

  /**
   * [G] Gol Sevinci & Koreografi: tribün gol tezahüratı, alkış dalgası ve stadyum kornası.
   */
  playGoalRoar() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const sampleRate = ctx.sampleRate;
    const dur = 3.2;
    const buffer = ctx.createBuffer(1, Math.floor(sampleRate * dur), sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < data.length; i += 1) {
      const white = Math.random() * 2 - 1;
      b0 = 0.96 * b0 + white * 0.08;
      b1 = 0.85 * b1 + white * 0.12;
      // Alkış dokusu + kalabalık uğultusu birleşimi
      data[i] = (b0 + b1 + white * 0.07) * 0.7;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(720, now);
    bp.frequency.linearRampToValueAtTime(1150, now + 0.7);
    bp.frequency.linearRampToValueAtTime(620, now + 3.0);
    bp.Q.setValueAtTime(0.7, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(0.24, now + 0.25);
    nGain.gain.setValueAtTime(0.22, now + 1.5);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + dur + 0.05);

    // Stadyum gol kornası / trompet akoru
    const hornFreqs = [392.0, 493.88, 587.33];
    for (const f of hornFreqs) {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, now);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.045, now + 0.06);
      gain.gain.setValueAtTime(0.04, now + 0.75);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.35);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.4);
    }
  }

  /**
   * 2. Aşama Polis Müdahalesi: kısa, net çift tonlu polis sireni.
   */
  playPoliceSiren() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.linearRampToValueAtTime(920, now + 0.32);
    osc.frequency.linearRampToValueAtTime(640, now + 0.68);
    osc.frequency.linearRampToValueAtTime(940, now + 1.05);
    osc.frequency.linearRampToValueAtTime(640, now + 1.42);
    osc.frequency.linearRampToValueAtTime(900, now + 1.75);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1650, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.075, now + 0.08);
    gain.gain.setValueAtTime(0.07, now + 1.45);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.85);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 1.9);
  }

  /**
   * Mini Penaltı köşesinde topa vuruş sesi.
   */
  playKickBall() {
    const ctx = this._ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.14);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);
  }
}

export const soundEngine = new SoundEngine();
