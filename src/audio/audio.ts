/**
 * Procedural audio — no sound files. Everything is synthesized with the Web
 * Audio API: a gentle generative pentatonic loop for music and short
 * envelopes for effects. The AudioContext is created on the first user
 * gesture (browsers block autoplay before that).
 */
import type { TierNumber } from '../data/types';

export type Sfx =
  | 'click'
  | 'accept'
  | 'first'
  | 'duplicate'
  | 'unknown'
  | 'wrong'
  | 'question'
  | 'tick'
  | 'timeup'
  | 'fanfare';

export type Mood = 'menu' | 'round';

// C major pentatonic, MIDI note numbers.
const PENTA = [0, 2, 4, 7, 9];
const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** I – vi – IV – V in C, as [root midi, chord tones]. */
const PROGRESSION: [number, number[]][] = [
  [48, [60, 64, 67]],
  [45, [57, 60, 64]],
  [41, [57, 60, 65]],
  [43, [59, 62, 67]],
];

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private musicBus!: GainNode;
  private sfxBus!: GainNode;
  private noise!: AudioBuffer;
  private enabled: boolean;
  private mood: Mood | null = null;
  private schedulerId: number | null = null;
  private nextNoteTime = 0;
  private step = 0;

  constructor(enabled: boolean) {
    this.enabled = enabled;
  }

  get isEnabled(): boolean {
    return this.enabled;
  }

  /** Call from any user gesture; safe to call repeatedly. */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return;
    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? 0.9 : 0;
    this.master.connect(this.ctx.destination);
    this.musicBus = this.ctx.createGain();
    this.musicBus.gain.value = 0.16;
    this.musicBus.connect(this.master);
    this.sfxBus = this.ctx.createGain();
    this.sfxBus.gain.value = 0.5;
    this.sfxBus.connect(this.master);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.5, this.ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    if (this.mood) this.startScheduler();
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    if (this.ctx) this.master.gain.setTargetAtTime(on ? 0.9 : 0, this.ctx.currentTime, 0.05);
  }

  // ------------------------------------------------------------- music

  setMood(mood: Mood | null): void {
    if (mood === this.mood) return;
    this.mood = mood;
    if (!mood) this.stopScheduler();
    else if (this.ctx && this.schedulerId === null) this.startScheduler();
  }

  private startScheduler(): void {
    if (!this.ctx) return;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    this.step = 0;
    this.schedulerId = window.setInterval(() => this.schedule(), 30);
  }

  private stopScheduler(): void {
    if (this.schedulerId !== null) window.clearInterval(this.schedulerId);
    this.schedulerId = null;
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || !this.mood) return;
    const tempo = this.mood === 'round' ? 112 : 88;
    const eighth = 60 / tempo / 2;
    while (this.nextNoteTime < ctx.currentTime + 0.15) {
      this.playStep(this.step, this.nextNoteTime, eighth);
      this.nextNoteTime += eighth;
      this.step = (this.step + 1) % 64; // 8 bars of eighths; the hash varies the melody
    }
  }

  private playStep(step: number, t: number, eighth: number): void {
    if (!this.enabled) return; // keep time but stay silent
    const bar = Math.floor(step / 8) % 4;
    const beat = step % 8;
    const [root, chord] = PROGRESSION[bar];
    const round = this.mood === 'round';

    // Bass on beats 1 and 3 (and a pickup in round mood).
    if (beat === 0 || beat === 4 || (round && beat === 7)) {
      this.tone(mtof(root + (beat === 7 ? 7 : 0)), t, eighth * 1.8, 'triangle', 0.32, this.musicBus);
    }
    // Soft pad: chord at the start of each bar.
    if (beat === 0) {
      for (const n of chord) this.tone(mtof(n), t, eighth * 7.5, 'sine', 0.05, this.musicBus, 0.25);
    }
    // Marimba-ish melody: deterministic-but-varied pentatonic picks.
    const hash = (step * 7919 + bar * 104729) % 97;
    const plays = round ? hash % 3 !== 0 : hash % 2 === 0 && beat % 2 === 0;
    if (plays) {
      const octave = 72 + (hash % 5 === 0 ? 12 : 0);
      const note = octave + PENTA[hash % PENTA.length];
      this.pluck(mtof(note), t, round ? 0.16 : 0.12, this.musicBus);
    }
    // Light shaker on off-beats during rounds.
    if (round && beat % 2 === 1) this.noiseHit(t, 0.04, 0.035, 7000, this.musicBus);
  }

  // ------------------------------------------------------------- effects

  play(name: Sfx, tier: TierNumber = 1): void {
    const ctx = this.ctx;
    if (!ctx || !this.enabled) return;
    const t = ctx.currentTime + 0.01;
    const bus = this.sfxBus;
    switch (name) {
      case 'click':
        this.tone(1400, t, 0.04, 'sine', 0.12, bus);
        break;
      case 'accept': {
        // Longer, higher arpeggio for rarer tiers.
        const notes = 1 + Math.ceil(tier / 2);
        for (let i = 0; i < notes; i++) {
          const n = 72 + tier + PENTA[i % 5] + 12 * Math.floor(i / 5);
          this.pluck(mtof(n), t + i * 0.06, 0.32);
        }
        if (tier >= 5) this.shimmer(t + notes * 0.06, tier);
        break;
      }
      case 'first':
        this.pluck(mtof(96), t, 0.22);
        this.pluck(mtof(100), t + 0.08, 0.22);
        break;
      case 'duplicate':
        this.tone(mtof(67), t, 0.1, 'sine', 0.25, bus);
        this.tone(mtof(64), t + 0.11, 0.14, 'sine', 0.25, bus);
        break;
      case 'unknown':
        this.tone(150, t, 0.18, 'sine', 0.4, bus);
        this.noiseHit(t, 0.06, 0.08, 900);
        break;
      case 'wrong':
        this.tone(mtof(62), t, 0.12, 'triangle', 0.22, bus);
        this.tone(mtof(61), t + 0.12, 0.16, 'triangle', 0.22, bus);
        break;
      case 'question':
        this.pluck(mtof(76), t, 0.25);
        this.pluck(mtof(81), t + 0.12, 0.25);
        break;
      case 'tick':
        this.noiseHit(t, 0.03, 0.18, 3200);
        this.tone(1900, t, 0.03, 'square', 0.04, bus);
        break;
      case 'timeup':
        [79, 74, 67, 60].forEach((n, i) => this.pluck(mtof(n), t + i * 0.11, 0.3));
        break;
      case 'fanfare':
        [60, 64, 67, 72, 76, 79, 84].forEach((n, i) => this.pluck(mtof(n), t + i * 0.08, 0.3));
        this.shimmer(t + 0.6, 7);
        break;
    }
  }

  // ------------------------------------------------------------- synth voices

  private tone(freq: number, t: number, dur: number, type: OscillatorType, gain: number, bus: GainNode, attack = 0.005): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(bus);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  /** Marimba-like pluck: sine + quiet overtone with a fast decay. */
  private pluck(freq: number, t: number, gain: number, bus: GainNode = this.sfxBus): void {
    this.tone(freq, t, 0.45, 'sine', gain, bus);
    this.tone(freq * 4, t, 0.08, 'sine', gain * 0.18, bus);
  }

  private noiseHit(t: number, dur: number, gain: number, cutoff: number, bus: GainNode = this.sfxBus): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = cutoff;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(bus);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  private shimmer(t: number, tier: number): void {
    for (let i = 0; i < tier; i++) {
      this.tone(mtof(96 + PENTA[i % 5]), t + i * 0.035, 0.25, 'sine', 0.06, this.sfxBus);
    }
  }
}
