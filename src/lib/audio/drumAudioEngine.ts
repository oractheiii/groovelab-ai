"use client";

import {
  Articulation,
  DrumNote,
  Groove,
  INSTRUMENT_IDS,
  InstrumentId,
  InstrumentTrackState,
} from "../types/music";
import { PPQN } from "../music/constants";
import {
  getEffectiveTick,
  ticksPerBar,
  ticksPerBeat,
  ticksToSeconds,
  totalGrooveTicks,
} from "../music/timing";

export interface PlaybackStateSnapshot {
  isPlaying: boolean;
  isPaused: boolean;
  currentTick: number;
  currentBar: number;
  currentBeat: number;
}

/**
 * Self-contained Web Audio API Drum Preview Engine.
 *
 * Uses multi-layer procedural acoustic drum synthesis (pitch-enveloped bodies,
 * filtered snare wires, metallic FM cymbal partials, choke envelopes, and
 * hi-hat choke groups) so zero proprietary or copyrighted Superior Drummer 3
 * samples are ever distributed.
 */
class DrumAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private isPlaying = false;
  private isPaused = false;
  private loop = true;
  private metronomeEnabled = false;
  private masterVolume = 0.85;
  private bpm = 120;

  private groove: Groove | null = null;
  private trackStates: Record<InstrumentId, InstrumentTrackState> =
    DrumAudioEngine.createDefaultTrackStates();

  // Lookahead scheduler state
  private schedulerTimer: number | null = null;
  private rafId: number | null = null;
  private startAudioTime = 0;
  private pausedAtTick = 0;
  private lastScheduledTick = -1;
  private totalTicks = 3840;

  // Active hi-hat open gain node so closed/pedal hat chokes it realistically
  private activeOpenHatGain: GainNode | null = null;
  private activeCymbalGains: Partial<Record<InstrumentId, GainNode>> = {};

  private onTickCallbacks = new Set<(snap: PlaybackStateSnapshot) => void>();

  static createDefaultTrackStates(): Record<InstrumentId, InstrumentTrackState> {
    const states = {} as Record<InstrumentId, InstrumentTrackState>;
    for (const id of INSTRUMENT_IDS) {
      states[id] = { volume: 0.85, muted: false, solo: false };
    }
    return states;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;

      // Subtle bus limiter/compressor for punchy preview playback without clipping
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -8;
      comp.knee.value = 12;
      comp.ratio.value = 4;
      comp.attack.value = 0.003;
      comp.release.value = 0.12;

      this.masterGain.connect(comp);
      comp.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  subscribe(cb: (snap: PlaybackStateSnapshot) => void): () => void {
    this.onTickCallbacks.add(cb);
    return () => this.onTickCallbacks.delete(cb);
  }

  private emitState(currentTick: number) {
    const ts = this.groove?.timeSignature ?? { numerator: 4, denominator: 4 };
    const barTicks = ticksPerBar(ts);
    const beatTicks = ticksPerBeat(ts);
    const clamped = Math.max(0, currentTick % Math.max(1, this.totalTicks));
    const snap: PlaybackStateSnapshot = {
      isPlaying: this.isPlaying,
      isPaused: this.isPaused,
      currentTick: clamped,
      currentBar: Math.floor(clamped / barTicks) + 1,
      currentBeat: Math.floor((clamped % barTicks) / beatTicks) + 1,
    };
    this.onTickCallbacks.forEach((cb) => cb(snap));
  }

  setGroove(groove: Groove) {
    const wasPlaying = this.isPlaying;
    this.groove = groove;
    this.bpm = groove.bpm;
    this.totalTicks = totalGrooveTicks(groove.timeSignature, groove.bars);
    if (!wasPlaying) {
      this.emitState(this.pausedAtTick);
    }
  }

  setBpm(bpm: number) {
    const safeBpm = Math.max(40, Math.min(300, bpm));
    if (this.isPlaying && this.ctx) {
      // Smoothly preserve playhead position when tempo changes live
      const currentTick = this.getCurrentPlayheadTick();
      this.bpm = safeBpm;
      this.startAudioTime = this.ctx.currentTime - ticksToSeconds(currentTick, this.bpm);
    } else {
      this.bpm = safeBpm;
    }
  }

  setLoop(loop: boolean) {
    this.loop = loop;
  }

  setMetronome(enabled: boolean) {
    this.metronomeEnabled = enabled;
  }

  setMasterVolume(vol: number) {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.015);
    }
  }

  setTrackStates(states: Record<InstrumentId, InstrumentTrackState>) {
    this.trackStates = states;
  }

  private isTrackAudible(instrument: InstrumentId): boolean {
    const anySolo = Object.values(this.trackStates).some((s) => s.solo);
    const state = this.trackStates[instrument];
    if (!state) return true;
    if (anySolo) return state.solo;
    return !state.muted;
  }

  private getCurrentPlayheadTick(): number {
    if (!this.ctx || !this.isPlaying) return this.pausedAtTick;
    const elapsedSec = Math.max(0, this.ctx.currentTime - this.startAudioTime);
    const rawTicks = (elapsedSec * (this.bpm / 60)) * PPQN;
    if (this.loop) {
      return rawTicks % Math.max(1, this.totalTicks);
    }
    return Math.min(this.totalTicks, rawTicks);
  }

  play(groove?: Groove) {
    if (groove) this.setGroove(groove);
    if (!this.groove) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    this.totalTicks = totalGrooveTicks(this.groove.timeSignature, this.groove.bars);
    const resumeTick = this.isPaused ? this.pausedAtTick % this.totalTicks : 0;

    this.isPlaying = true;
    this.isPaused = false;
    this.startAudioTime = ctx.currentTime - ticksToSeconds(resumeTick, this.bpm);
    this.lastScheduledTick = resumeTick - 1;

    if (this.schedulerTimer !== null) window.clearInterval(this.schedulerTimer);
    this.schedulerTimer = window.setInterval(() => this.schedulerStep(), 22);

    const animate = () => {
      if (!this.isPlaying) return;
      const tick = this.getCurrentPlayheadTick();
      if (!this.loop && tick >= this.totalTicks - 5) {
        this.stop();
        return;
      }
      this.emitState(tick);
      this.rafId = window.requestAnimationFrame(animate);
    };
    if (this.rafId !== null) window.cancelAnimationFrame(this.rafId);
    this.rafId = window.requestAnimationFrame(animate);
  }

  pause() {
    if (!this.isPlaying) return;
    this.pausedAtTick = this.getCurrentPlayheadTick();
    this.isPlaying = false;
    this.isPaused = true;
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.emitState(this.pausedAtTick);
  }

  stop() {
    this.isPlaying = false;
    this.isPaused = false;
    this.pausedAtTick = 0;
    this.lastScheduledTick = -1;
    if (this.schedulerTimer !== null) {
      window.clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.emitState(0);
  }

  private schedulerStep() {
    if (!this.isPlaying || !this.ctx || !this.groove) return;

    const now = this.ctx.currentTime;
    const lookaheadSec = 0.09; // 90ms lookahead for rock-solid jitter-free timing
    const elapsedNow = Math.max(0, now - this.startAudioTime);
    const currentAbsTick = Math.floor(elapsedNow * (this.bpm / 60) * PPQN);
    const horizonAbsTick = Math.floor((elapsedNow + lookaheadSec) * (this.bpm / 60) * PPQN);

    const len = Math.max(1, this.totalTicks);
    const fromAbs = Math.max(currentAbsTick - 60, this.lastScheduledTick + 1);
    const toAbs = this.loop ? horizonAbsTick : Math.min(horizonAbsTick, len - 1);

    if (toAbs < fromAbs) return;

    const startCycle = Math.floor(fromAbs / len);
    const endCycle = Math.floor(toAbs / len);

    // Schedule drum notes
    for (let cycle = startCycle; cycle <= endCycle; cycle++) {
      if (!this.loop && cycle > 0) break;
      const cycleBase = cycle * len;

      for (const note of this.groove.notes) {
        const effTick = getEffectiveTick(note, len);
        const absTick = cycleBase + effTick;
        if (absTick >= fromAbs && absTick <= toAbs) {
          if (this.isTrackAudible(note.instrument)) {
            const audioTime = this.startAudioTime + ticksToSeconds(absTick, this.bpm);
            this.triggerDrumVoice(
              note.instrument,
              note.velocity,
              note.articulation,
              Math.max(now, audioTime)
            );
          }
        }
      }

      // Schedule metronome clicks if active
      if (this.metronomeEnabled) {
        const beatTicks = ticksPerBeat(this.groove.timeSignature);
        const barTicks = ticksPerBar(this.groove.timeSignature);
        for (let t = 0; t < len; t += beatTicks) {
          const absTick = cycleBase + t;
          if (absTick >= fromAbs && absTick <= toAbs) {
            const isDownbeat = t % barTicks === 0;
            const audioTime = this.startAudioTime + ticksToSeconds(absTick, this.bpm);
            this.triggerMetronomeClick(isDownbeat, Math.max(now, audioTime));
          }
        }
      }
    }

    this.lastScheduledTick = toAbs;
  }

  /**
   * Audition a single drum hit immediately (e.g. clicking instrument header or placing a note).
   */
  previewHit(instrument: InstrumentId, velocity = 105, articulation: Articulation = "hit") {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.triggerDrumVoice(instrument, velocity, articulation, ctx.currentTime);
  }

  private triggerMetronomeClick(accent: boolean, time: number) {
    if (!this.ctx || !this.masterGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(accent ? 1560 : 1040, time);
    gain.gain.setValueAtTime(accent ? 0.28 : 0.16, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + 0.05);
  }

  private triggerDrumVoice(
    instrument: InstrumentId,
    velocity: number,
    articulation: Articulation,
    time: number
  ) {
    if (!this.ctx || !this.masterGain) return;
    const ctx = this.ctx;
    const velNorm = Math.pow(Math.max(1, Math.min(127, velocity)) / 127, 1.35);
    const trackVol = this.trackStates[instrument]?.volume ?? 0.85;
    const level = velNorm * trackVol;
    if (level <= 0.002) return;

    // Hi-hat choke group: closed or pedal hat silences open hi-hat
    if (
      (instrument === "hihat_closed" || instrument === "hihat_pedal") &&
      this.activeOpenHatGain
    ) {
      try {
        this.activeOpenHatGain.gain.cancelScheduledValues(time);
        this.activeOpenHatGain.gain.setTargetAtTime(0.0001, time, 0.012);
      } catch {}
    }

    switch (instrument) {
      case "kick":
        this.synthKick(ctx, time, level);
        break;
      case "snare":
        this.synthSnare(ctx, time, level, articulation === "ghost" ? 0.6 : 1.0, false);
        break;
      case "snare_rimshot":
        this.synthSnare(ctx, time, level, 1.15, true);
        break;
      case "sidestick":
        this.synthSidestick(ctx, time, level);
        break;
      case "hihat_closed":
        this.synthHiHat(ctx, time, level, 0.065, false);
        break;
      case "hihat_open":
        this.synthHiHat(ctx, time, level, 0.36, true);
        break;
      case "hihat_pedal":
        this.synthHiHat(ctx, time, level * 0.78, 0.095, false, 4800);
        break;
      case "ride":
        this.synthCymbal(ctx, time, level * 0.72, 0.9, [312, 468, 725, 1180], 5200, "ride", false);
        break;
      case "ride_bell":
        this.synthRideBell(ctx, time, level * 0.85);
        break;
      case "crash_1":
        this.synthCymbal(ctx, time, level * 0.85, articulation === "choke" ? 0.14 : 1.35, [285, 420, 610, 920], 4200, "crash_1", articulation === "choke");
        break;
      case "crash_2":
        this.synthCymbal(ctx, time, level * 0.82, articulation === "choke" ? 0.14 : 1.25, [320, 470, 680, 1020], 4700, "crash_2", articulation === "choke");
        break;
      case "china":
        this.synthCymbal(ctx, time, level * 0.88, articulation === "choke" ? 0.13 : 0.95, [230, 390, 565, 845], 3400, "china", articulation === "choke");
        break;
      case "splash":
        this.synthCymbal(ctx, time, level * 0.78, articulation === "choke" ? 0.1 : 0.52, [440, 660, 990, 1480], 6200, "splash", articulation === "choke");
        break;
      case "tom_high":
        this.synthTom(ctx, time, level, 215, 128, 0.28);
        break;
      case "tom_mid":
        this.synthTom(ctx, time, level, 158, 92, 0.34);
        break;
      case "tom_floor":
        this.synthTom(ctx, time, level, 112, 62, 0.44);
        break;
    }
  }

  private synthKick(ctx: AudioContext, time: number, level: number) {
    // Sub body oscillator with tight beater pitch drop
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(145, time);
    osc.frequency.exponentialRampToValueAtTime(52, time + 0.055);
    osc.frequency.exponentialRampToValueAtTime(38, time + 0.24);

    gain.gain.setValueAtTime(level * 1.05, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.28);

    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(time);
    osc.stop(time + 0.3);

    // Beater click transient (crucial for metal & prog articulation!)
    if (this.noiseBuffer) {
      const click = ctx.createBufferSource();
      click.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(3600, time);
      bp.Q.value = 1.6;
      const cg = ctx.createGain();
      cg.gain.setValueAtTime(level * 0.42, time);
      cg.gain.exponentialRampToValueAtTime(0.001, time + 0.018);
      click.connect(bp);
      bp.connect(cg);
      cg.connect(this.masterGain!);
      click.start(time);
      click.stop(time + 0.025);
    }
  }

  private synthSnare(
    ctx: AudioContext,
    time: number,
    level: number,
    brightness: number,
    isRimshot: boolean
  ) {
    // Shell resonance
    const body = ctx.createOscillator();
    const bodyGain = ctx.createGain();
    body.type = "triangle";
    body.frequency.setValueAtTime(isRimshot ? 255 : 210, time);
    body.frequency.exponentialRampToValueAtTime(isRimshot ? 170 : 145, time + 0.08);
    bodyGain.gain.setValueAtTime(level * (isRimshot ? 0.65 : 0.55), time);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    body.connect(bodyGain);
    bodyGain.connect(this.masterGain!);
    body.start(time);
    body.stop(time + 0.16);

    // Metallic rimshot ring
    if (isRimshot) {
      const ring = ctx.createOscillator();
      const rg = ctx.createGain();
      ring.type = "sine";
      ring.frequency.setValueAtTime(840, time);
      rg.gain.setValueAtTime(level * 0.32, time);
      rg.gain.exponentialRampToValueAtTime(0.001, time + 0.09);
      ring.connect(rg);
      rg.connect(this.masterGain!);
      ring.start(time);
      ring.stop(time + 0.1);
    }

    // Snare wire noise
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(1400 * brightness, time);
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(level * 0.72, time);
      ng.gain.exponentialRampToValueAtTime(0.001, time + (isRimshot ? 0.22 : 0.17));
      noise.connect(hp);
      hp.connect(ng);
      ng.connect(this.masterGain!);
      noise.start(time);
      noise.stop(time + 0.24);
    }
  }

  private synthSidestick(ctx: AudioContext, time: number, level: number) {
    const osc = ctx.createOscillator();
    const bp = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1180, time);
    osc.frequency.exponentialRampToValueAtTime(760, time + 0.025);
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(1600, time);
    bp.Q.value = 3;
    gain.gain.setValueAtTime(level * 0.7, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.045);
    osc.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(time);
    osc.stop(time + 0.055);
  }

  private synthHiHat(
    ctx: AudioContext,
    time: number,
    level: number,
    decay: number,
    isOpen: boolean,
    hpFreq = 7200
  ) {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.setValueAtTime(hpFreq, time);

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(10200, time);
    bp.Q.value = 0.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level * 0.45, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + decay);

    src.connect(hp);
    hp.connect(bp);
    bp.connect(gain);
    gain.connect(this.masterGain!);

    if (isOpen) {
      this.activeOpenHatGain = gain;
    }

    src.start(time);
    src.stop(time + decay + 0.03);
  }

  private synthRideBell(ctx: AudioContext, time: number, level: number) {
    const freqs = [1180, 1790, 2685, 3420];
    const master = ctx.createGain();
    master.gain.setValueAtTime(level * 0.34, time);
    master.gain.exponentialRampToValueAtTime(0.001, time + 0.55);
    master.connect(this.masterGain!);

    for (const f of freqs) {
      const osc = ctx.createOscillator();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(f, time);
      const g = ctx.createGain();
      g.gain.value = 0.25;
      osc.connect(g);
      g.connect(master);
      osc.start(time);
      osc.stop(time + 0.58);
    }
  }

  private synthCymbal(
    ctx: AudioContext,
    time: number,
    level: number,
    decay: number,
    ratios: number[],
    hpFreq: number,
    instId: InstrumentId,
    isChoke: boolean
  ) {
    // Choke previous ringing cymbal of same voice
    const prev = this.activeCymbalGains[instId];
    if (prev && isChoke) {
      try {
        prev.gain.cancelScheduledValues(time);
        prev.gain.setTargetAtTime(0.0001, time, 0.018);
      } catch {}
    }

    const out = ctx.createGain();
    out.gain.setValueAtTime(level * 0.44, time);
    out.gain.exponentialRampToValueAtTime(0.001, time + decay);
    out.connect(this.masterGain!);
    this.activeCymbalGains[instId] = out;

    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.setValueAtTime(hpFreq, time);
      const ng = ctx.createGain();
      ng.gain.value = 0.72;
      n.connect(hp);
      hp.connect(ng);
      ng.connect(out);
      n.start(time);
      n.stop(time + decay + 0.05);
    }

    for (const f of ratios) {
      const osc = ctx.createOscillator();
      osc.type = "square";
      osc.frequency.setValueAtTime(f * 2.1, time);
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(hpFreq + f, time);
      const og = ctx.createGain();
      og.gain.value = 0.055;
      osc.connect(bp);
      bp.connect(og);
      og.connect(out);
      osc.start(time);
      osc.stop(time + decay + 0.04);
    }
  }

  private synthTom(
    ctx: AudioContext,
    time: number,
    level: number,
    startFreq: number,
    endFreq: number,
    decay: number
  ) {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(endFreq, time + decay * 0.65);

    gain.gain.setValueAtTime(level * 0.85, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + decay);

    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(time);
    osc.stop(time + decay + 0.04);

    // Subtle stick attack
    if (this.noiseBuffer) {
      const atk = ctx.createBufferSource();
      atk.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.frequency.setValueAtTime(2400, time);
      const ag = ctx.createGain();
      ag.gain.setValueAtTime(level * 0.25, time);
      ag.gain.exponentialRampToValueAtTime(0.001, time + 0.02);
      atk.connect(bp);
      bp.connect(ag);
      ag.connect(this.masterGain!);
      atk.start(time);
      atk.stop(time + 0.025);
    }
  }
}

export const drumAudioEngine = new DrumAudioEngine();
