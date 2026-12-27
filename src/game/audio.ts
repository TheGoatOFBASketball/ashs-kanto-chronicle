import { MUTE_KEY } from './types';

export type TrackName = 'title' | 'town' | 'route' | 'city' | 'battle';

interface Track {
  bpm: number;
  lead: Array<number | null>;
  bass: number[];
  drums?: boolean;
}

/**
 * Original chiptune loops and sound effects generated with the Web Audio API.
 * No external audio files are used.
 */
const TRACKS: Record<TrackName, Track> = {
  title: {
    bpm: 96,
    lead: [
      72, null, 76, null, 79, null, 84, null,
      81, null, 79, null, 76, null, 72, null,
      74, null, 77, null, 81, null, 84, null,
      81, null, 79, null, 77, null, 74, null,
      72, null, 76, null, 79, null, 84, null,
      86, null, 84, null, 81, null, 79, null,
      77, null, 81, null, 84, null, 81, null,
      79, null, 77, null, 76, null, 72, null,
    ],
    bass: [41, 41, 48, 48, 45, 45, 41, 41, 38, 38, 45, 45, 41, 41, 43, 43, 41, 41, 48, 48, 45, 45, 43, 43, 38, 38, 45, 45, 41, 41, 41, 41],
  },
  town: {
    bpm: 108,
    lead: [
      76, null, 79, 84, 83, 79, 76, null,
      74, 76, 79, 81, 79, null, 76, 74,
      72, null, 76, 79, 84, 83, 79, 76,
      77, 79, 81, 79, 76, 74, 72, null,
    ],
    bass: [36, 36, 43, 43, 41, 41, 43, 43, 45, 45, 43, 43, 41, 41, 36, 36],
    drums: false,
  },
  route: {
    bpm: 128,
    lead: [
      74, 78, 81, 86, 85, 81, 78, 74,
      76, 78, 81, 83, 81, 78, 76, 73,
      74, 78, 81, 86, 88, 86, 85, 81,
      83, 81, 78, 76, 78, 81, 86, null,
    ],
    bass: [38, 38, 45, 45, 40, 40, 45, 45, 43, 43, 50, 50, 45, 45, 50, 50],
    drums: true,
  },
  city: {
    bpm: 112,
    lead: [
      79, 83, 86, 83, 84, 83, 79, 74,
      76, 79, 83, 86, 84, 83, 79, null,
      81, 83, 86, 88, 86, 84, 83, 79,
      78, 79, 81, 83, 86, 83, 79, null,
    ],
    bass: [43, 43, 50, 50, 45, 45, 50, 50, 41, 41, 48, 48, 43, 43, 47, 47],
    drums: false,
  },
  battle: {
    bpm: 152,
    lead: [
      69, 72, 76, 72, 69, 72, 76, 79,
      77, 76, 72, 69, 67, 69, 72, 74,
      69, 72, 76, 81, 79, 76, 74, 72,
      69, 67, 64, 67, 69, 72, 76, null,
    ],
    bass: [33, 33, 33, 33, 29, 29, 33, 33, 31, 31, 31, 31, 28, 28, 31, 31],
    drums: true,
  },
};

const midiToFreq = (m: number): number => 440 * 2 ** ((m - 69) / 12);

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private timer: number | null = null;
  private track: TrackName | null = null;
  private pendingTrack: TrackName | null = null;
  private stepIdx = 0;
  private nextTime = 0;
  muted = false;
  unlocked = false;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  private ensure(): void {
    if (this.ctx) return;
    const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    try {
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.55;
      this.master.connect(this.ctx.destination);
      const len = Math.floor(this.ctx.sampleRate * 0.5);
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    } catch {
      this.ctx = null;
      this.master = null;
    }
  }

  unlock(): void {
    this.ensure();
    this.unlocked = true;
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
    if (this.pendingTrack) {
      const t = this.pendingTrack;
      this.pendingTrack = null;
      this.playMusic(t);
    }
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // Sound still works when storage is blocked.
    }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.ctx.currentTime, 0.025);
    }
  }

  private tone(freq: number, endFreq: number, duration: number, type: OscillatorType, gain: number, delay = 0, startAt?: number): void {
    if (!this.ctx || !this.master || this.muted) return;
    const t0 = startAt ?? this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + Math.min(0.018, duration * 0.3));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(env);
    env.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.03);
  }

  private noise(duration: number, gain: number, filterFreq: number, delay = 0, q = 0.9, startAt?: number): void {
    if (!this.ctx || !this.master || !this.noiseBuf || this.muted) return;
    const t0 = startAt ?? this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, filterFreq * 0.4), t0 + duration);
    filter.Q.value = q;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), t0 + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter);
    filter.connect(env);
    env.connect(this.master);
    src.start(t0);
    src.stop(t0 + duration + 0.03);
  }

  /* ----------------------------- Music ----------------------------- */

  playMusic(name: TrackName): void {
    if (!this.ctx) {
      this.pendingTrack = name;
      return;
    }
    if (this.track === name && this.timer !== null) return;
    this.track = name;
    this.stepIdx = 0;
    this.nextTime = this.ctx.currentTime + 0.06;
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = window.setInterval(() => this.schedule(), 40);
  }

  stopMusic(): void {
    if (this.timer !== null) window.clearInterval(this.timer);
    this.timer = null;
    this.track = null;
  }

  private schedule(): void {
    if (!this.ctx || !this.track) return;
    const track = TRACKS[this.track];
    const stepDur = 60 / track.bpm / 2; // eighth notes
    while (this.nextTime < this.ctx.currentTime + 0.18) {
      const t = this.nextTime;
      const lead = track.lead[this.stepIdx % track.lead.length];
      if (lead !== null) {
        this.tone(midiToFreq(lead), midiToFreq(lead), stepDur * 0.82, 'square', 0.036, 0, t);
        this.tone(midiToFreq(lead - 12), midiToFreq(lead - 12), stepDur * 0.5, 'triangle', 0.028, 0, t);
      }
      const bass = track.bass[this.stepIdx % track.bass.length];
      this.tone(midiToFreq(bass), midiToFreq(bass), stepDur * 1.35, 'triangle', 0.075, 0, t);
      if (track.drums) {
        if (this.stepIdx % 2 === 1) this.noise(0.035, 0.022, 7200, 0, 1.4, t);
        if (this.stepIdx % 4 === 0) this.tone(120, 55, 0.09, 'sine', 0.085, 0, t);
        if (this.stepIdx % 8 === 5) this.noise(0.07, 0.035, 2200, 0, 0.8, t);
      }
      this.nextTime += stepDur;
      this.stepIdx += 1;
    }
  }

  /* ------------------------------ SFX ------------------------------ */

  private ready(): boolean {
    if (!this.ctx) this.ensure();
    return !!this.ctx;
  }

  ui(): void {
    if (!this.ready()) return;
    this.tone(520, 380, 0.06, 'triangle', 0.07);
  }

  confirm(): void {
    if (!this.ready()) return;
    this.tone(440, 440, 0.07, 'square', 0.05);
    this.tone(660, 660, 0.1, 'square', 0.05, 0.07);
  }

  cancel(): void {
    if (!this.ready()) return;
    this.tone(380, 240, 0.09, 'triangle', 0.07);
  }

  bump(): void {
    if (!this.ready()) return;
    this.tone(120, 80, 0.07, 'triangle', 0.08);
  }

  step(): void {
    if (!this.ready()) return;
    this.noise(0.025, 0.018, 900, 0, 1.2);
  }

  /** Short hop sound when the player jumps over a one-way ledge. */
  jump(): void {
    if (!this.ready()) return;
    this.tone(360, 720, 0.12, 'triangle', 0.06);
  }

  encounter(): void {
    if (!this.ready()) return;
    [440, 554, 659, 880].forEach((f, i) => this.tone(f, f * 1.02, 0.12, 'square', 0.06, i * 0.09));
    this.noise(0.35, 0.06, 1800, 0.32, 0.6);
  }

  orbThrow(): void {
    if (!this.ready()) return;
    this.tone(320, 880, 0.22, 'triangle', 0.07);
    this.noise(0.2, 0.03, 1400, 0, 1.1);
  }

  hit(strong = false): void {
    if (!this.ready()) return;
    this.noise(strong ? 0.2 : 0.11, strong ? 0.18 : 0.1, strong ? 520 : 900, 0, 0.8);
    this.tone(strong ? 160 : 220, strong ? 60 : 90, strong ? 0.18 : 0.1, 'sine', strong ? 0.17 : 0.11);
  }

  faint(): void {
    if (!this.ready()) return;
    [520, 420, 330, 240, 160].forEach((f, i) => this.tone(f, f * 0.82, 0.14, 'triangle', 0.07, i * 0.07));
  }

  /** Short creature cry for Nidorino and Nidoran in the opening. */
  cry(): void {
    if (!this.ready()) return;
    this.tone(640, 250, 0.4, 'sawtooth', 0.055);
    this.tone(320, 150, 0.44, 'square', 0.032, 0.02);
    this.noise(0.3, 0.03, 1200, 0.03, 1.3);
  }

  heal(): void {
    if (!this.ready()) return;
    [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.16, 'triangle', 0.075, i * 0.08));
  }

  item(): void {
    if (!this.ready()) return;
    this.tone(600, 900, 0.08, 'square', 0.05);
    this.tone(900, 1200, 0.09, 'square', 0.045, 0.08);
  }

  catchShake(): void {
    if (!this.ready()) return;
    this.tone(180, 140, 0.05, 'triangle', 0.07);
  }

  catchSuccess(): void {
    if (!this.ready()) return;
    [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, f, 0.2, 'square', 0.055, i * 0.095));
    this.catchShake();
  }

  catchBreak(): void {
    if (!this.ready()) return;
    this.noise(0.16, 0.12, 1600, 0, 1.0);
    this.tone(320, 150, 0.16, 'sawtooth', 0.05);
  }

  levelUp(): void {
    if (!this.ready()) return;
    [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, f, 0.13, 'square', 0.05, i * 0.075));
  }

  victory(): void {
    if (!this.ready()) return;
    const seq: Array<[number, number, number]> = [[72, 0, 0.14], [72, 0.14, 0.07], [76, 0.24, 0.12], [79, 0.38, 0.12], [84, 0.52, 0.3], [79, 0.84, 0.1], [84, 0.96, 0.42]];
    seq.forEach(([m, d, len]) => {
      this.tone(midiToFreq(m), midiToFreq(m), len, 'square', 0.06, d);
      this.tone(midiToFreq(m - 12), midiToFreq(m - 12), len, 'triangle', 0.06, d);
    });
    this.noise(0.2, 0.035, 5000, 0.38, 1.2);
  }

  defeat(): void {
    if (!this.ready()) return;
    [392, 349, 311, 262, 196].forEach((f, i) => this.tone(f, f * 0.95, 0.28, 'triangle', 0.07, i * 0.19));
  }

  save(): void {
    if (!this.ready()) return;
    this.tone(660, 880, 0.08, 'square', 0.045);
    this.tone(880, 1100, 0.12, 'square', 0.045, 0.09);
  }

  evolve(): void {
    if (!this.ready()) return;
    [392, 523, 659, 784, 1047, 1319, 1568].forEach((f, i) => this.tone(f, f * 1.01, 0.24, 'triangle', 0.065, i * 0.11));
  }
}
