/* =========================================================================
 * 1. AUDIO ENGINE (Playful Cartoon "Boop / Bap / Booba" Web Audio Synth)
 * ========================================================================= */
export class AudioEngine {
  constructor() {
    this.enabled = true;
    this.volume = 0.8;
    this.ctx = null;
  }

  init() {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume();
    } catch (e) {
      console.warn('Web Audio unavailable:', e);
    }
  }

  boop(startFreq, endFreq, dur = 0.12, vol = 0.16, delay = 0, wave = 'sine') {
    if (!this.enabled || !this.ctx || this.volume <= 0.01) return;
    try {
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = wave;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.max(startFreq, endFreq) * 2.4, now);
      filter.Q.setValueAtTime(3.2, now);

      const finalVol = vol * this.volume;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(finalVol, now + Math.min(0.018, dur * 0.25));
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now);
      osc.stop(now + dur + 0.025);
    } catch (e) {}
  }

  playHover() {
    this.boop(440, 560, 0.055, 0.07, 0, 'sine');
  }

  playClick() {
    this.boop(310, 560, 0.08, 0.14, 0, 'sine');
    this.boop(520, 740, 0.09, 0.12, 0.06, 'triangle');
  }

  playBell() {
    this.boop(130, 55, 0.45, 0.18, 0, 'triangle');
    for (let i = 0; i < 6; i++) {
      const d = 0.08 + i * 0.095;
      const f = i % 2 === 0 ? 880 : 1046.5;
      this.boop(f * 0.92, f, 0.15, 0.13, d, 'triangle');
      this.boop(f * 1.5, f * 1.48, 0.12, 0.06, d, 'sine');
    }
    this.boop(1046.5, 1174.6, 0.42, 0.14, 0.66, 'sine');
  }

  playFootstep() {
    const base = 150 + Math.random() * 35;
    this.boop(base, base * 0.65, 0.045, 0.055, 0, 'sine');
  }

  playStudentEscape() {
    this.boop(300, 680, 0.11, 0.13, 0, 'sine');
    this.boop(660, 440, 0.12, 0.11, 0.09, 'triangle');
  }

  playClassroomPlay() {
    const f = 460 + Math.random() * 140;
    this.boop(f, f * 1.45, 0.09, 0.065, 0, 'sine');
  }

  playCalmShhh() {
    this.boop(560, 390, 0.12, 0.11, 0, 'sine');
    this.boop(420, 290, 0.15, 0.1, 0.1, 'sine');
  }

  playTick() {
    this.boop(780, 620, 0.045, 0.075, 0, 'triangle');
  }

  playMagnetPop() {
    this.boop(270, 520, 0.09, 0.15, 0, 'sine');
    this.boop(460, 740, 0.1, 0.13, 0.065, 'sine');
  }

  playReturnChime() {
    this.boop(440, 523.25, 0.1, 0.14, 0, 'sine');
    this.boop(587.3, 659.25, 0.1, 0.14, 0.075, 'sine');
    this.boop(740, 880, 0.16, 0.15, 0.15, 'triangle');
  }

  playBoing() {
    this.boop(260, 145, 0.11, 0.16, 0, 'triangle');
    this.boop(150, 360, 0.15, 0.15, 0.09, 'sine');
    this.boop(320, 210, 0.13, 0.12, 0.21, 'sine');
  }

  playCoffeePowerup() {
    const pairs = [
      [380, 523],
      [480, 659],
      [600, 784],
      [760, 1046]
    ];
    pairs.forEach(([s, e], i) => this.boop(s, e, 0.11, 0.13, i * 0.065, 'sine'));
  }

  playPrincipalAlert() {
    this.boop(240, 195, 0.14, 0.16, 0, 'triangle');
    this.boop(195, 145, 0.24, 0.17, 0.15, 'triangle');
  }

  playWaveFanfare() {
    const notes = [
      [460, 523.25],
      [587.3, 659.25],
      [700, 783.99],
      [920, 1046.5],
      [1174, 1318.5]
    ];
    notes.forEach(([s, e], i) => this.boop(s, e, 0.18, 0.14, i * 0.085, 'triangle'));
  }

  playDoorCreak() {
    this.boop(240, 340, 0.065, 0.055, 0, 'sine');
  }

  playKitchenPop() {
    this.boop(280, 640, 0.09, 0.15, 0, 'sine');
    this.boop(500, 880, 0.13, 0.14, 0.08, 'triangle');
  }

  playAngryPrincipal() {
    this.boop(210, 125, 0.13, 0.18, 0, 'triangle');
    this.boop(170, 95, 0.22, 0.18, 0.12, 'triangle');
  }

  playAjyalCall() {
    this.boop(520, 740, 0.09, 0.15, 0, 'sine');
    this.boop(660, 880, 0.09, 0.15, 0.11, 'sine');
    this.boop(780, 1046, 0.14, 0.16, 0.22, 'triangle');
  }

  playAjyalType() {
    const f = 520 + Math.random() * 220;
    this.boop(f, f * 1.15, 0.045, 0.075, 0, 'sine');
  }

  playVictoryCelebration() {
    // لحن انتصار صاعد مليء بالطاقة + رنة ختامية ذهبية
    const melody = [
      [523.25, 523.25, 0.11, 0.0],
      [659.25, 659.25, 0.11, 0.09],
      [783.99, 783.99, 0.12, 0.18],
      [1046.5, 1080.0, 0.28, 0.28],
      [987.77, 1046.5, 0.14, 0.48],
      [1318.5, 1340.0, 0.42, 0.60]
    ];
    melody.forEach(([s, e, d, delay]) => {
      this.boop(s, e, d, 0.16, delay, 'triangle');
      this.boop(s * 0.5, e * 0.5, d, 0.09, delay, 'sine');
    });
  }

  playStarPop(idx = 0) {
    const freqs = [659.25, 880, 1174.66];
    const f = freqs[idx % freqs.length];
    this.boop(f * 0.85, f * 1.12, 0.16, 0.18, 0, 'sine');
    this.boop(f * 1.5, f * 1.65, 0.18, 0.11, 0.04, 'triangle');
  }

  playFireworkPop() {
    const f = 190 + Math.random() * 140;
    this.boop(f, 70, 0.12, 0.08, 0, 'triangle');
    this.boop(900 + Math.random() * 500, 1400, 0.09, 0.055, 0.03, 'sine');
  }

  playAnthemNote(step = 0) {
    // نغمة مارش وطني حماسية خفيفة أثناء رفع العلم
    const notes = [392, 440, 493.88, 523.25, 587.33, 523.25, 493.88, 440];
    const f = notes[step % notes.length];
    this.boop(f, f * 1.01, 0.28, 0.085, 0, 'triangle');
    this.boop(f * 0.5, f * 0.5, 0.25, 0.05, 0, 'sine');
  }

  playApplause() {
    for (let i = 0; i < 6; i++) {
      this.boop(420 + Math.random() * 480, 260 + Math.random() * 220, 0.07, 0.09, i * 0.055, 'triangle');
    }
    this.boop(659.25, 880, 0.16, 0.12, 0.12, 'sine');
  }

  playCarStart() {
    this.boop(95, 160, 0.18, 0.14, 0, 'sawtooth');
    this.boop(120, 240, 0.35, 0.13, 0.22, 'triangle');
    this.boop(180, 320, 0.45, 0.11, 0.58, 'triangle');
  }

  playDefeat() {
    const notes = [
      [392, 349],
      [349, 311],
      [311, 261],
      [246, 174]
    ];
    notes.forEach(([s, e], i) => this.boop(s, e, 0.24, 0.16, i * 0.14, 'triangle'));
  }

  playAjyalSuccess() {
    this.boop(523, 659, 0.1, 0.15, 0, 'sine');
    this.boop(659, 784, 0.1, 0.15, 0.08, 'sine');
    this.boop(784, 1046.5, 0.2, 0.16, 0.16, 'triangle');
  }
}
