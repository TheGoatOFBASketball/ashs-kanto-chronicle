import { MUTE_KEY } from './types';
import type { MapMusic } from './types';

export type TrackName = 'intro' | 'opening' | 'battleWild' | 'battleTrainer' | 'battleGym' | MapMusic;

type MusicKey = `music/${string}`;

type FanfareKey =
  | 'fanfare/heal'
  | 'fanfare/level-up'
  | 'fanfare/item'
  | 'fanfare/evolved'
  | 'fanfare/too-bad'
  | 'fanfare/victory-wild'
  | 'fanfare/victory-trainer'
  | 'fanfare/victory-gym'
  | 'fanfare/caught';

type SfxKey =
  | 'sfx/use-item'
  | 'sfx/select'
  | 'sfx/wall-hit'
  | 'sfx/ledge'
  | 'sfx/hit'
  | 'sfx/hit-strong'
  | 'sfx/ball-open'
  | 'sfx/faint'
  | 'sfx/ball'
  | 'sfx/failure'
  | 'sfx/save'
  | 'sfx/ball-throw'
  | 'sfx/battle-start'
  | 'sfx/cry'
  | 'sfx/ball-click'
  | 'sfx/shop'
  | 'sfx/stat-up'
  | 'sfx/stat-down';

interface MusicDef {
  /** File name under assets/audio. */
  key: MusicKey;
  /** Seconds of intro before the loop point (0 = the whole track loops). */
  loopStart: number;
  /** False for a one-shot cue that must not repeat (default true). */
  loop?: boolean;
}

const FILES = import.meta.glob('../assets/audio/**/*.ogg', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const urls: Record<string, string> = {};
for (const [path, url] of Object.entries(FILES)) {
  urls[path.replace('../assets/audio/', '').replace(/\.ogg$/, '')] = url;
}

/**
 * Looping background music. Every track was rendered from the Pokémon FireRed
 * (GBA) ROM with its own sound engine, so the melodies and instruments are the
 * real game's; loopStart is the end of the intro measured from the ROM render.
 * `intro` is the FireRed opening movie music (the Gengar vs. Nidorino fight): a
 * one-shot cue that the boot film starts at the film's current time so the
 * music stays in step with the picture. The one exception is `opening`, an
 * original instrumental written for this fan game; it plays only on the title screen.
 */
const MUSIC: Record<TrackName, MusicDef> = {
  intro: { key: 'music/intro', loopStart: 0, loop: false },
  opening: { key: 'music/opening', loopStart: 0 },
  pallet: { key: 'music/pallet', loopStart: 0 },
  route1: { key: 'music/route1', loopStart: 0.2847 },
  route24: { key: 'music/route24', loopStart: 0.5023 },
  route3: { key: 'music/route3', loopStart: 5.1065 },
  forest: { key: 'music/forest', loopStart: 0.2511 },
  pewter: { key: 'music/pewter', loopStart: 0.4855 },
  cerulean: { key: 'music/cerulean', loopStart: 2.0092 },
  vermilion: { key: 'music/vermilion', loopStart: 0 },
  celadon: { key: 'music/celadon', loopStart: 2.2101 },
  lavender: { key: 'music/lavender', loopStart: 7.5342 },
  cinnabar: { key: 'music/cinnabar', loopStart: 2.0092 },
  victoryRoad: { key: 'music/victory-road', loopStart: 4.0016 },
  battleWild: { key: 'music/battle-wild', loopStart: 13.2602 },
  battleTrainer: { key: 'music/battle-trainer', loopStart: 19.6225 },
  battleGym: { key: 'music/battle-gym', loopStart: 2.5952 },
};

/** One-shot fanfares and short sound effects, also straight from the FireRed ROM. */
const SHORT_KEYS = Object.keys(urls).filter((key) => key.startsWith('sfx/') || key.startsWith('fanfare/'));

const MASTER_VOLUME = 0.85;
const MUSIC_VOLUME = 0.5;
const SFX_VOLUME = 0.32;
const FANFARE_VOLUME = 0.85;
const DUCK_FACTOR = 0.22;
/** Fanfares longer than this give way with a short fade when new music starts. */
const LONG_FANFARE = 20;
/** Decoded music buffers kept in memory; older tracks are dropped and fetched again when needed. */
const MAX_MUSIC_BUFFERS = 4;

/**
 * Plays the music and sound effects of Pokémon FireRed. The audio files are
 * rendered from the ROM (music, battle themes, fanfares and menu/battle
 * effects) and bundled with the game, so nothing is synthesized at runtime.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private shortBufs = new Map<string, AudioBuffer>();
  private musicBufs = new Map<string, AudioBuffer>();
  private inflight = new Map<string, Promise<AudioBuffer | null>>();
  private musicSource: AudioBufferSourceNode | null = null;
  private musicOut: GainNode | null = null;
  private fanfares = new Map<AudioBufferSourceNode, GainNode>();
  private fanfareEnd = 0;
  private fanfareLong = false;
  private track: TrackName | null = null;
  private pendingTrack: TrackName | null = null;
  private pendingFrom = 0;
  private gestureHooked = false;
  private playToken = 0;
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
      const ctx = new Ctor();
      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : MASTER_VOLUME;
      master.connect(ctx.destination);
      const musicBus = ctx.createGain();
      musicBus.gain.value = MUSIC_VOLUME;
      musicBus.connect(master);
      const sfxBus = ctx.createGain();
      sfxBus.gain.value = SFX_VOLUME;
      sfxBus.connect(master);
      this.ctx = ctx;
      this.master = master;
      this.musicBus = musicBus;
      this.sfxBus = sfxBus;
      void this.preload();
    } catch {
      this.ctx = null;
      this.master = null;
      this.musicBus = null;
      this.sfxBus = null;
    }
  }

  unlock(): void {
    this.ensure();
    this.unlocked = true;
    if (this.ctx?.state === 'suspended') void this.ctx.resume();
    if (this.pendingTrack) {
      const t = this.pendingTrack;
      const from = this.pendingFrom;
      this.pendingTrack = null;
      this.pendingFrom = 0;
      this.playMusic(t, from);
    }
  }

  /** Unlock audio on the first click or key press: browsers block sound before one. */
  unlockOnFirstGesture(): void {
    if (this.gestureHooked || typeof window === 'undefined') return;
    this.gestureHooked = true;
    const unlock = (): void => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      this.unlock();
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    try {
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // Sound still works when storage is blocked.
    }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : MASTER_VOLUME, this.ctx.currentTime, 0.025);
    }
  }

  /* --------------------------- Loading --------------------------- */

  private fetchBuffer(key: string): Promise<AudioBuffer | null> {
    const job = this.inflight.get(key);
    if (job) return job;
    const ctx = this.ctx;
    const url = urls[key];
    if (!ctx || !url) return Promise.resolve(null);
    const started = fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.arrayBuffer();
      })
      .then((data) => ctx.decodeAudioData(data))
      .catch(() => null)
      .finally(() => {
        if (this.inflight.get(key) === started) this.inflight.delete(key);
      });
    this.inflight.set(key, started);
    return started;
  }

  private async shortBuffer(key: string): Promise<AudioBuffer | null> {
    const hit = this.shortBufs.get(key);
    if (hit) return hit;
    const buf = await this.fetchBuffer(key);
    if (buf) this.shortBufs.set(key, buf);
    return buf;
  }

  private async musicBuffer(key: string): Promise<AudioBuffer | null> {
    const hit = this.musicBufs.get(key);
    if (hit) {
      this.musicBufs.delete(key);
      this.musicBufs.set(key, hit);
      return hit;
    }
    const buf = await this.fetchBuffer(key);
    if (buf) {
      this.musicBufs.set(key, buf);
      while (this.musicBufs.size > MAX_MUSIC_BUFFERS) {
        const oldest = this.musicBufs.keys().next().value;
        if (oldest === undefined) break;
        this.musicBufs.delete(oldest);
      }
    }
    return buf;
  }

  /** Warm the short sounds so the first menu blip and battle hit have no fetch delay. */
  private preload(): void {
    for (const key of SHORT_KEYS) void this.shortBuffer(key);
  }

  /* ----------------------------- Music ----------------------------- */

  /**
   * Start a track. `from` is a start offset in seconds (used by the boot film cue to stay in sync).
   * Asking for the track that is already playing does nothing, so it keeps playing without a restart.
   */
  playMusic(name: TrackName, from = 0): void {
    if (!this.ctx) {
      // Keep a single pending request, so the theme never starts twice before the first tap unlocks audio.
      this.pendingTrack = name;
      this.pendingFrom = from;
      return;
    }
    // A live request replaces any pending one, so unlock() never replays an older track.
    this.pendingTrack = null;
    this.pendingFrom = 0;
    if (this.track === name) return;
    this.track = name;
    const def = MUSIC[name];
    if (!def) return;
    const token = ++this.playToken;
    const now = this.ctx.currentTime;
    if (this.fanfareEnd > now) {
      // A fanfare is still playing. Short ones play out over the new track; long ones step aside.
      if (this.fanfareLong) {
        this.stopFanfares(0.35);
        this.restoreMusic();
      }
    } else {
      this.restoreMusic();
    }
    // The current track keeps playing until the next one is decoded, so a track switch has no silent gap.
    const askedAt = from > 0 ? performance.now() : 0;
    void this.musicBuffer(def.key).then((buf) => {
      if (!buf || token !== this.playToken || this.track !== name) return;
      // Add the decode time to the offset, so a late-starting cue still lines up with the picture.
      const late = askedAt ? (performance.now() - askedAt) / 1000 : 0;
      this.swapMusicSource(buf, def.loopStart, from + late, def.loop !== false);
    });
  }

  stopMusic(): void {
    this.track = null;
    // Drop a track that is still waiting for the first gesture, so unlock() cannot start it later.
    this.pendingTrack = null;
    this.pendingFrom = 0;
    this.playToken += 1;
    this.stopMusicSource();
    this.stopFanfares(0.15);
    this.restoreMusic();
  }

  private startMusicSource(buf: AudioBuffer, loopStart: number, from = 0, loop = true): { src: AudioBufferSourceNode; out: GainNode } | null {
    const ctx = this.ctx;
    const bus = this.musicBus;
    if (!ctx || !bus) return null;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = loop;
    src.loopStart = Math.min(Math.max(0, loopStart), Math.max(0, buf.duration - 0.05));
    src.loopEnd = buf.duration;
    const out = ctx.createGain();
    out.gain.value = 1;
    src.connect(out);
    out.connect(bus);
    const offset = Math.max(0, Math.min(from, buf.duration - 0.05));
    if (offset > 0) src.start(0, offset);
    else src.start();
    return { src, out };
  }

  /** Start the new track and fade the old one out underneath it. */
  private swapMusicSource(buf: AudioBuffer, loopStart: number, from = 0, loop = true): void {
    const oldSrc = this.musicSource;
    const oldOut = this.musicOut;
    const started = this.startMusicSource(buf, loopStart, from, loop);
    if (!started) return;
    this.musicSource = started.src;
    this.musicOut = started.out;
    if (oldSrc && oldOut && this.ctx) {
      const now = this.ctx.currentTime;
      oldOut.gain.cancelScheduledValues(now);
      oldOut.gain.setTargetAtTime(0, now, 0.05);
      try {
        oldSrc.stop(now + 0.4);
      } catch {
        // The source already ended.
      }
    }
  }

  private stopMusicSource(): void {
    const src = this.musicSource;
    const out = this.musicOut;
    this.musicSource = null;
    this.musicOut = null;
    if (!src || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (out) {
      out.gain.setTargetAtTime(0, now, 0.015);
      try {
        src.stop(now + 0.1);
      } catch {
        // The source already ended.
      }
    } else {
      try {
        src.stop();
      } catch {
        // The source already ended.
      }
    }
  }

  /** Dip the background music under a fanfare, then bring it back when the fanfare ends. */
  private duckMusic(duration: number): void {
    const ctx = this.ctx;
    const bus = this.musicBus;
    if (!ctx || !bus) return;
    const now = ctx.currentTime;
    const end = Math.max(this.fanfareEnd, now + duration);
    bus.gain.cancelScheduledValues(now);
    bus.gain.setTargetAtTime(MUSIC_VOLUME * DUCK_FACTOR, now, 0.04);
    bus.gain.setTargetAtTime(MUSIC_VOLUME, end, 0.08);
  }

  private restoreMusic(): void {
    if (!this.ctx || !this.musicBus) return;
    const now = this.ctx.currentTime;
    this.musicBus.gain.cancelScheduledValues(now);
    this.musicBus.gain.setTargetAtTime(MUSIC_VOLUME, now, 0.06);
  }

  private stopFanfares(fade = 0): void {
    const ctx = this.ctx;
    const entries = [...this.fanfares];
    this.fanfares.clear();
    this.fanfareEnd = 0;
    this.fanfareLong = false;
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const [src, gain] of entries) {
      src.onended = null;
      if (fade > 0) {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0, now + fade);
        try {
          src.stop(now + fade + 0.02);
        } catch {
          // The fanfare already ended.
        }
      } else {
        try {
          src.stop();
        } catch {
          // The fanfare already ended.
        }
      }
    }
  }

  /* --------------------------- Short sounds --------------------------- */

  private startBuffer(buf: AudioBuffer, dest: AudioNode, gain: number): { src: AudioBufferSourceNode; gain: GainNode } | null {
    const ctx = this.ctx;
    // Before the first click or key press sound is blocked, so cues are dropped
    // instead of all bursting out together when the audio unlocks.
    if (!ctx || !this.unlocked) return null;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(g);
    g.connect(dest);
    src.start();
    return { src, gain: g };
  }

  /** FireRed sound effect (short, on the effect bus). */
  private se(key: SfxKey, gain = 1): void {
    this.ensure();
    if (!this.ctx || !this.sfxBus) return;
    void this.shortBuffer(key).then((buf) => {
      if (!buf || !this.sfxBus) return;
      this.startBuffer(buf, this.sfxBus, gain);
    });
  }

  /** FireRed fanfare: plays once over the music, which dips down while it runs. */
  private fanfare(key: FanfareKey): void {
    this.ensure();
    if (!this.ctx || !this.master) return;
    void this.shortBuffer(key).then((buf) => {
      if (!buf || !this.ctx || !this.master) return;
      const played = this.startBuffer(buf, this.master, FANFARE_VOLUME);
      if (!played) return;
      this.fanfares.set(played.src, played.gain);
      played.src.onended = () => this.fanfares.delete(played.src);
      this.fanfareEnd = Math.max(this.fanfareEnd, this.ctx.currentTime + buf.duration);
      this.fanfareLong = buf.duration > LONG_FANFARE;
      this.duckMusic(buf.duration);
    });
  }

  /* ------------------------------ SFX ------------------------------ */

  /** Menu cursor move. */
  ui(): void {
    this.se('sfx/select');
  }

  /** Confirm a menu choice. */
  confirm(): void {
    this.se('sfx/select');
  }

  /** Back out or an action that is not allowed. */
  cancel(): void {
    this.se('sfx/failure');
  }

  /** Walked into a wall or a solid object. */
  bump(): void {
    this.se('sfx/wall-hit');
  }

  /** Footsteps are silent in FireRed, so nothing plays on each tile. */
  step(): void {
    // Intentionally silent: FireRed has no overworld footstep sound.
  }

  /** Short hop sound when the player jumps over a one-way ledge. */
  jump(): void {
    this.se('sfx/ledge');
  }

  /** Battle start flash. */
  encounter(): void {
    this.se('sfx/battle-start', 0.9);
  }

  /** Poké Ball throw (also used for the orb in the opening). */
  orbThrow(): void {
    this.se('sfx/ball-throw');
  }

  /** Attack hit: normal damage sound, or the super-effective one for big hits. */
  hit(strong = false): void {
    this.se(strong ? 'sfx/hit-strong' : 'sfx/hit');
  }

  faint(): void {
    this.se('sfx/faint');
  }

  /** Short creature cry for Nidorino and Nidoran in the opening. */
  cry(): void {
    this.se('sfx/cry');
  }

  /** A stat rose in battle (FireRed stat-increase sound). */
  statUp(): void {
    this.se('sfx/stat-up');
  }

  /** A stat fell in battle (FireRed stat-decrease sound). */
  statDown(): void {
    this.se('sfx/stat-down');
  }

  /** Pokémon Center healing jingle. */
  heal(): void {
    this.fanfare('fanfare/heal');
  }

  /** Potion, Revive or a healing move: the FireRed item-use sound. */
  useItem(): void {
    this.se('sfx/use-item');
  }

  /** New item, gear or Pokémon received. */
  item(): void {
    this.fanfare('fanfare/item');
  }

  /** Purchase in a shop. */
  shop(): void {
    this.se('sfx/shop');
  }

  /** Poké Ball wobble while the catch is decided. */
  catchShake(): void {
    this.se('sfx/ball');
  }

  /** Poké Ball clicks shut, then the "caught" fanfare. */
  catchSuccess(): void {
    this.se('sfx/ball-click');
    this.fanfare('fanfare/caught');
  }

  /** The Pokémon breaks free and the ball opens. */
  catchBreak(): void {
    this.se('sfx/ball-open');
  }

  levelUp(): void {
    this.fanfare('fanfare/level-up');
  }

  victory(kind: 'wild' | 'trainer' | 'gym' = 'trainer'): void {
    this.fanfare(kind === 'wild' ? 'fanfare/victory-wild' : kind === 'gym' ? 'fanfare/victory-gym' : 'fanfare/victory-trainer');
  }

  defeat(): void {
    this.fanfare('fanfare/too-bad');
  }

  save(): void {
    this.se('sfx/save');
  }

  evolve(): void {
    this.fanfare('fanfare/evolved');
  }
}
