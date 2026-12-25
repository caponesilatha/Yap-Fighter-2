/**
 * Yap Fighter — Original Arcade Synth Engine (Section 9)
 * ------------------------------------------------------
 * 100% original compositions on arcade synths featuring a formant vocal-like lead
 * that resembles a voice without singing words. Zero melodies/chords copied from
 * any reference track; only BPM and mood character match Section 9.
 */

export type BgmTrack =
  | 'none'
  | 'intro'       // 128 BPM: Big and confident, dark plucked synth, heavy bass
  | 'select'      //  91 BPM: Bouncy and playful, claps, short funky notes
  | 'arena_fly'   // 102 BPM: Afrobeats party, warm bass, light percussion
  | 'arena_ss80'  //  72 BPM: Late night, slow and dreamy, fast hi-hats
  | 'versus'      //  87 BPM: Ten seconds of relaxed swagger
  | 'winner'      //  98 BPM: Sunny and tropical, short loop
  | 'credits';    //  80 BPM: Sweet and melodic

interface TrackPattern {
  bpm: number;
  bass: number[];
  lead: number[];
  pluck: number[];
  hats: number[];
  claps: number[];
  kicks: number[];
  leadWave: OscillatorType;
  formantFreq: number;
}

const TRACKS: Record<Exclude<BgmTrack, 'none'>, TrackPattern> = {
  intro: {
    bpm: 128,
    bass: [55, 0, 55, 0, 65.4, 0, 49, 0, 55, 0, 55, 73.4, 65.4, 0, 49, 0],
    lead: [440, 0, 0, 523.2, 0, 493.8, 0, 392, 440, 0, 587.3, 0, 523.2, 0, 392, 0],
    pluck: [220, 261.6, 329.6, 261.6, 196, 246.9, 293.6, 246.9, 220, 261.6, 329.6, 392, 329.6, 261.6, 246.9, 196],
    hats: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0],
    claps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    kicks: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 0],
    leadWave: 'sawtooth',
    formantFreq: 1150,
  },
  select: {
    bpm: 91,
    bass: [73.4, 0, 110, 0, 98, 0, 82.4, 98, 73.4, 0, 110, 0, 130.8, 0, 98, 0],
    lead: [587.3, 0, 659.2, 587.3, 0, 493.8, 523.2, 0, 587.3, 0, 784, 659.2, 0, 587.3, 523.2, 0],
    pluck: [293.6, 0, 349.2, 0, 329.6, 0, 293.6, 329.6, 293.6, 0, 440, 0, 392, 0, 329.6, 0],
    hats: [1, 1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 0],
    claps: [0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0],
    kicks: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0],
    leadWave: 'triangle',
    formantFreq: 1380,
  },
  arena_fly: {
    bpm: 102,
    // Afrobeats-style syncopated 3-3-2 groove, warm bass, light percussion
    bass: [82.4, 0, 0, 82.4, 0, 0, 98, 0, 73.4, 0, 0, 73.4, 0, 98, 110, 0],
    lead: [329.6, 0, 392, 0, 440, 0, 392, 329.6, 293.6, 0, 329.6, 392, 0, 440, 493.8, 0],
    pluck: [659.2, 0, 0, 587.3, 0, 0, 523.2, 0, 587.3, 0, 0, 523.2, 0, 0, 440, 0],
    hats: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1],
    claps: [0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0],
    kicks: [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    leadWave: 'sawtooth',
    formantFreq: 1020,
  },
  arena_ss80: {
    bpm: 72,
    // Late night, slow & dreamy, fast hi-hats
    bass: [65.4, 0, 0, 0, 0, 0, 73.4, 0, 58.3, 0, 0, 0, 0, 0, 49, 0],
    lead: [392, 0, 440, 0, 523.2, 0, 0, 493.8, 392, 0, 349.2, 0, 329.6, 0, 293.6, 0],
    pluck: [261.6, 329.6, 392, 493.8, 261.6, 329.6, 392, 493.8, 220, 261.6, 329.6, 392, 196, 246.9, 293.6, 392],
    hats: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    claps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    kicks: [1, 0, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0],
    leadWave: 'sine',
    formantFreq: 900,
  },
  versus: {
    bpm: 87,
    bass: [87.3, 0, 0, 87.3, 0, 98, 110, 0, 73.4, 0, 0, 73.4, 0, 82.4, 98, 0],
    lead: [523.2, 0, 587.3, 0, 659.2, 587.3, 523.2, 0, 440, 0, 523.2, 0, 587.3, 0, 523.2, 0],
    pluck: [349.2, 0, 440, 0, 392, 0, 349.2, 0, 293.6, 0, 349.2, 0, 329.6, 0, 293.6, 0],
    hats: [1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 0],
    claps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    kicks: [1, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    leadWave: 'triangle',
    formantFreq: 1220,
  },
  winner: {
    bpm: 98,
    bass: [98, 0, 0, 98, 130.8, 0, 110, 0, 98, 0, 0, 98, 146.8, 0, 130.8, 0],
    lead: [587.3, 659.2, 784, 0, 659.2, 587.3, 523.2, 0, 587.3, 659.2, 880, 0, 784, 659.2, 587.3, 0],
    pluck: [392, 493.8, 587.3, 493.8, 392, 493.8, 587.3, 493.8, 329.6, 440, 523.2, 440, 392, 493.8, 587.3, 493.8],
    hats: [1, 0, 1, 1, 1, 0, 1, 0, 1, 0, 1, 1, 1, 0, 1, 1],
    claps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    kicks: [1, 0, 0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0, 1, 0],
    leadWave: 'triangle',
    formantFreq: 1450,
  },
  credits: {
    bpm: 80,
    bass: [65.4, 0, 0, 0, 73.4, 0, 0, 0, 82.4, 0, 0, 0, 73.4, 0, 65.4, 0],
    lead: [523.2, 0, 587.3, 659.2, 0, 587.3, 523.2, 440, 493.8, 0, 523.2, 587.3, 0, 523.2, 440, 0],
    pluck: [261.6, 329.6, 392, 329.6, 293.6, 349.2, 440, 349.2, 329.6, 392, 493.8, 392, 293.6, 349.2, 440, 392],
    hats: [1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    claps: [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0],
    kicks: [1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0],
    leadWave: 'sine',
    formantFreq: 1050,
  },
};

export class SynthAudio {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  public muted = false;
  private currentTrack: BgmTrack = 'none';
  private timerId: number | null = null;
  private step = 0;

  public unlock(): AudioContext | null {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
  }

  public playBgm(track: BgmTrack): void {
    if (this.currentTrack === track && this.timerId !== null) return;
    this.currentTrack = track;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    if (track === 'none') return;
    const pat = TRACKS[track];
    this.step = 0;
    const stepMs = Math.round((60 / pat.bpm / 4) * 1000);
    this.timerId = window.setInterval(() => this.tickBgm(pat), stepMs);
  }

  private tickBgm(pat: TrackPattern): void {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const i = this.step % 16;
    this.step++;

    // Heavy bass
    if (pat.bass[i] > 0) {
      const o = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(pat.bass[i], t);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(340, t);
      g.gain.setValueAtTime(0.055, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.19);
      o.connect(flt); flt.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + 0.2);
    }

    // Plucked arpeggio / chord texture
    if (pat.pluck[i] > 0) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(pat.pluck[i], t);
      g.gain.setValueAtTime(0.022, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
      o.connect(g); g.connect(ctx.destination);
      o.start(t); o.stop(t + 0.13);
    }

    // Vocal-like formant arcade lead synth (Section 9 DECIDED: resembles a voice without singing!)
    if (pat.lead[i] > 0) {
      const o = ctx.createOscillator();
      const vibrato = ctx.createOscillator();
      const vibGain = ctx.createGain();
      const formant1 = ctx.createBiquadFilter();
      const formant2 = ctx.createBiquadFilter();
      const g = ctx.createGain();

      o.type = pat.leadWave;
      o.frequency.setValueAtTime(pat.lead[i], t);
      vibrato.frequency.setValueAtTime(5.5, t);
      vibGain.gain.setValueAtTime(4.5, t);
      vibrato.connect(vibGain);
      vibGain.connect(o.frequency);

      // Dual vowel-like formant bandpass filters ("oo/ah" synth vocal tone)
      formant1.type = 'bandpass';
      formant1.frequency.setValueAtTime(pat.formantFreq, t);
      formant1.Q.setValueAtTime(3.2, t);
      formant2.type = 'peaking';
      formant2.frequency.setValueAtTime(pat.formantFreq * 1.85, t);
      formant2.gain.setValueAtTime(6, t);

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.042, t + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);

      o.connect(formant1);
      formant1.connect(formant2);
      formant2.connect(g);
      g.connect(ctx.destination);
      o.start(t); vibrato.start(t);
      o.stop(t + 0.26); vibrato.stop(t + 0.26);
    }

    // Kick
    if (pat.kicks[i]) {
      const k = ctx.createOscillator();
      const g = ctx.createGain();
      k.type = 'sine';
      k.frequency.setValueAtTime(128, t);
      k.frequency.exponentialRampToValueAtTime(38, t + 0.09);
      g.gain.setValueAtTime(0.07, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
      k.connect(g); g.connect(ctx.destination);
      k.start(t); k.stop(t + 0.11);
    }

    // Clap
    if (pat.claps[i] && this.noiseBuf) {
      const s = ctx.createBufferSource();
      s.buffer = this.noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass'; f.frequency.setValueAtTime(1350, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.036, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
      s.connect(f); f.connect(g); g.connect(ctx.destination);
      s.start(t); s.stop(t + 0.09);
    }

    // Hi-hat
    if (pat.hats[i] && this.noiseBuf) {
      const s = ctx.createBufferSource();
      s.buffer = this.noiseBuf;
      const f = ctx.createBiquadFilter();
      f.type = 'highpass'; f.frequency.setValueAtTime(5200, t);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.016, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.035);
      s.connect(f); f.connect(g); g.connect(ctx.destination);
      s.start(t); s.stop(t + 0.04);
    }
  }

  private sfxTone(f1: number, f2: number, dur: number, type: OscillatorType, vol: number, delay = 0): void {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, t);
    if (f2 !== f1) o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(ctx.destination);
    o.start(t); o.stop(t + dur + 0.02);
  }

  private sfxNoise(dur: number, freq: number, vol: number, type: BiquadFilterType = 'bandpass'): void {
    if (this.muted) return;
    const ctx = this.unlock();
    if (!ctx || !this.noiseBuf) return;
    const t = ctx.currentTime;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type; f.frequency.setValueAtTime(freq, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(ctx.destination);
    s.start(t); s.stop(t + dur + 0.02);
  }

  public playHit(heavy: boolean): void {
    if (heavy) {
      this.sfxTone(170, 42, 0.16, 'sawtooth', 0.22);
      this.sfxTone(95, 32, 0.18, 'sine', 0.26);
      this.sfxNoise(0.14, 900, 0.22, 'lowpass');
    } else {
      this.sfxTone(240, 75, 0.09, 'triangle', 0.2);
      this.sfxNoise(0.07, 1500, 0.16, 'bandpass');
    }
  }

  public playBlock(wrongHeight = false): void {
    this.sfxTone(wrongHeight ? 320 : 540, 220, 0.09, 'square', 0.12);
    this.sfxNoise(0.06, 2200, 0.12, 'highpass');
  }

  public playGuardBreak(): void {
    this.sfxTone(620, 120, 0.3, 'sawtooth', 0.22);
    this.sfxNoise(0.24, 1800, 0.22, 'bandpass');
  }

  public playThrow(): void {
    this.sfxTone(220, 520, 0.14, 'triangle', 0.14);
    this.sfxNoise(0.1, 1400, 0.1, 'bandpass');
  }

  public playSuperPrep(): void {
    this.sfxTone(260, 880, 0.35, 'sawtooth', 0.18);
    this.sfxTone(520, 1320, 0.35, 'triangle', 0.14, 0.04);
  }

  public playKO(): void {
    this.sfxTone(150, 28, 0.55, 'sawtooth', 0.28);
    this.sfxTone(90, 24, 0.62, 'sine', 0.3);
    this.sfxNoise(0.45, 520, 0.26, 'lowpass');
  }

  public playUI(confirm = false): void {
    if (confirm) this.sfxTone(520, 780, 0.1, 'square', 0.09);
    else this.sfxTone(420, 470, 0.045, 'triangle', 0.07);
  }
}

export const AUDIO = new SynthAudio();
