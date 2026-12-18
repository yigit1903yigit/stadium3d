const CLUB_VOICE_CHANTS = {
  bjk: {
    name: 'BEŞİKTAŞ TRİBÜNÜ',
    accent: '#FFE600',
    chants: [
      'Oley oley oley, Şampiyon Beşiktaş!',
      'Siyah! Beyaz! En büyük Beşiktaş!',
    ],
  },
  gs: {
    name: 'GALATASARAY TRİBÜNÜ',
    accent: '#FDB912',
    chants: [
      'Oley oley oley, Şampiyon Galatasaray!',
      'Re re re, ra ra ra, Galatasaray Cimbombom!',
    ],
  },
  fb: {
    name: 'FENERBAHÇE TRİBÜNÜ',
    accent: '#FFE600',
    chants: [
      'Oley oley oley, Şampiyon Fenerbahçe!',
      'Sarı Lacivert, en büyük Fener!',
    ],
  },
  ts: {
    name: 'TRABZONSPOR TRİBÜNÜ',
    accent: '#7DD3FC',
    chants: [
      'Oley oley oley, Şampiyon Trabzonspor!',
      'Bize her yer Trabzon, Bordo Mavi fırtına!',
    ],
  },
};

class ChantPlayer {
  constructor() {
    this.ctx = null;
    this.activeClub = null;
    this.chantIndex = -1;
    this.drumInterval = null;
    this.speechTimeout = null;
    this.autoStopTimeout = null;
    this.crowdBed = null;
    this.subtitleEl = null;
    this.playing = false;
  }

  _ensureAudioContext() {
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

  _playBassDrumHit(ctx, strong = false) {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(strong ? 128 : 102, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.19);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(strong ? 0.34 : 0.24, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  _playStadiumClap(ctx) {
    const now = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * 0.12);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.5);
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;

    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1250, now);
    bp.Q.setValueAtTime(0.9, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    src.connect(bp);
    bp.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + 0.13);
  }

  _startCrowdBed(ctx) {
    this._stopCrowdBed();
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const ch = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < len; i += 1) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99 * b0 + w * 0.04;
      b1 = 0.92 * b1 + w * 0.08;
      ch[i] = (b0 + b1) * 0.5;
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(640, ctx.currentTime);
    filter.Q.setValueAtTime(0.7, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.1, ctx.currentTime + 0.35);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.crowdBed = { src, gain };
  }

  _stopCrowdBed() {
    if (!this.crowdBed) return;
    try {
      this.crowdBed.src.stop();
      this.crowdBed.src.disconnect();
      this.crowdBed.gain.disconnect();
    } catch {
      // Zaten durdurulmuş
    }
    this.crowdBed = null;
  }

  _pickTurkishVoice() {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    return (
      voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('tr')) ||
      voices.find((v) => v.name && v.name.toLowerCase().includes('turk')) ||
      null
    );
  }

  _showSubtitle(overlayHost, clubName, text, accent) {
    const host = overlayHost || document.body;
    if (!this.subtitleEl || !host.contains(this.subtitleEl)) {
      if (this.subtitleEl) this.subtitleEl.remove();
      this.subtitleEl = document.createElement('div');
      this.subtitleEl.className = 'chant-subtitle-bar';
      host.appendChild(this.subtitleEl);
    }

    this.subtitleEl.style.setProperty('--chant-accent', accent || '#FFE600');
    this.subtitleEl.innerHTML = `
      <span class="chant-sub-club">🥁 ${clubName}</span>
      <span class="chant-sub-lyrics">“${text}”</span>
      <span class="chant-sub-hint"><kbd>B</kbd> Sonraki • <kbd>Shift+B</kbd> Sustur</span>
    `;
    this.subtitleEl.classList.add('visible');
  }

  _hideSubtitle() {
    if (this.subtitleEl) {
      this.subtitleEl.classList.remove('visible');
    }
  }

  /**
   * Seçili takımın sıradaki bestesini davul + alkış + tr-TR sesli sentez ile başlatır.
   */
  playNextChant(clubCode = 'gs', overlayHost = null) {
    const code = CLUB_VOICE_CHANTS[clubCode] ? clubCode : 'gs';
    const club = CLUB_VOICE_CHANTS[code];

    if (this.activeClub !== code) {
      this.activeClub = code;
      this.chantIndex = 0;
    } else {
      this.chantIndex = (this.chantIndex + 1) % club.chants.length;
    }

    const lyrics = club.chants[this.chantIndex];

    // Önceki çalan davul/sesi temizle
    this._clearTimersAndSpeech();
    this.playing = true;

    const ctx = this._ensureAudioContext();
    if (ctx) {
      this._startCrowdBed(ctx);
      // Güm - Güm - Güm + Alkış stadyum ritmi
      let step = 0;
      const pattern = ['STRONG', 'HIT', 'HIT', 'CLAP', 'STRONG', 'CLAP', 'HIT', 'CLAP'];
      this._playBassDrumHit(ctx, true);
      step = 1;

      this.drumInterval = window.setInterval(() => {
        if (!this.playing || !this.ctx) return;
        const beat = pattern[step % pattern.length];
        step += 1;
        if (beat === 'STRONG') this._playBassDrumHit(this.ctx, true);
        else if (beat === 'HIT') this._playBassDrumHit(this.ctx, false);
        else this._playStadiumClap(this.ctx);
      }, 280);
    }

    this._showSubtitle(overlayHost, club.name, lyrics, club.accent);

    // 650ms davul girişinden sonra Türkçe sesli beste söyle
    this.speechTimeout = window.setTimeout(() => {
      if (!this.playing) return;
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(lyrics);
          utter.lang = 'tr-TR';
          utter.rate = 1.06;
          utter.pitch = 1.08;
          utter.volume = 1.0;
          const trVoice = this._pickTurkishVoice();
          if (trVoice) utter.voice = trVoice;

          utter.onend = () => {
            if (!this.playing) return;
            // Beste bitince 1.6sn alkış/davul devam edip dursun
            this.autoStopTimeout = window.setTimeout(() => {
              this.stop();
            }, 1600);
          };
          utter.onerror = () => {
            this.autoStopTimeout = window.setTimeout(() => {
              this.stop();
            }, 4200);
          };

          window.speechSynthesis.speak(utter);
        } catch {
          this.autoStopTimeout = window.setTimeout(() => this.stop(), 5000);
        }
      } else {
        this.autoStopTimeout = window.setTimeout(() => this.stop(), 5000);
      }
    }, 650);

    // Güvenlik üst süresi (speechSynthesis onend tetiklenmezse)
    this.autoStopTimeout = window.setTimeout(() => {
      this.stop();
    }, 8500);
  }

  _clearTimersAndSpeech() {
    if (this.drumInterval) {
      clearInterval(this.drumInterval);
      this.drumInterval = null;
    }
    if (this.speechTimeout) {
      clearTimeout(this.speechTimeout);
      this.speechTimeout = null;
    }
    if (this.autoStopTimeout) {
      clearTimeout(this.autoStopTimeout);
      this.autoStopTimeout = null;
    }
    this._stopCrowdBed();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Yoksay
      }
    }
  }

  stop() {
    this.playing = false;
    this._clearTimersAndSpeech();
    this._hideSubtitle();
  }

  dispose() {
    this.stop();
    if (this.subtitleEl) {
      this.subtitleEl.remove();
      this.subtitleEl = null;
    }
  }
}

export const chantPlayer = new ChantPlayer();
