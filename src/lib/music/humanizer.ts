import { DrumNote, INSTRUMENT_IDS, InstrumentId, TimeSignature } from "../types/music";
import {
  HumanizationConfig,
  HumanizeFeelStyle,
  InstrumentHumanizeSettings,
} from "../types/humanize";
import { SeededRNG } from "../generator/prng";
import { PPQN } from "./constants";
import { ticksPerBar, ticksPerBeat } from "./timing";

export function createDefaultPerInstrumentHumanize(
  style: HumanizeFeelStyle = "natural"
): Record<InstrumentId, InstrumentHumanizeSettings> {
  const result = {} as Record<InstrumentId, InstrumentHumanizeSettings>;

  for (const id of INSTRUMENT_IDS) {
    let timingJitterTicks = 12;
    let timingBiasTicks = 0;
    let velocityVariation = 12;
    let accentStrength = 10;
    let alternatingDelta = 8;

    // Musical defaults per instrument
    if (id === "kick") {
      timingJitterTicks = 7;
      velocityVariation = 8;
      accentStrength = 8;
      alternatingDelta = 6;
    } else if (id === "snare" || id === "snare_rimshot") {
      timingJitterTicks = 10;
      timingBiasTicks = 4; // Slightly laid back backbeat
      velocityVariation = 10;
      accentStrength = 12;
      alternatingDelta = 7;
    } else if (id === "hihat_closed" || id === "hihat_open") {
      timingJitterTicks = 13;
      velocityVariation = 16;
      accentStrength = 16;
      alternatingDelta = 11;
    } else if (id === "ride" || id === "ride_bell") {
      timingJitterTicks = 11;
      velocityVariation = 14;
      accentStrength = 12;
      alternatingDelta = 9;
    } else if (id === "tom_high" || id === "tom_mid" || id === "tom_floor") {
      timingJitterTicks = 14;
      velocityVariation = 14;
      accentStrength = 10;
      alternatingDelta = 10;
    } else if (id === "crash_1" || id === "crash_2" || id === "china" || id === "splash") {
      timingJitterTicks = 9;
      timingBiasTicks = -3; // Crashes breathe slightly ahead on downbeats
      velocityVariation = 9;
      accentStrength = 8;
      alternatingDelta = 4;
    }

    // Apply global feel style profile
    switch (style) {
      case "ahead":
        timingBiasTicks -= id === "kick" ? 6 : 12;
        timingJitterTicks = Math.round(timingJitterTicks * 0.85);
        break;
      case "behind":
        timingBiasTicks += id === "snare" || id === "snare_rimshot" ? 18 : 10;
        timingJitterTicks = Math.round(timingJitterTicks * 1.1);
        break;
      case "tight_metal":
        timingJitterTicks = Math.max(3, Math.round(timingJitterTicks * 0.38));
        timingBiasTicks = id === "kick" ? -2 : 0;
        velocityVariation = Math.max(3, Math.round(velocityVariation * 0.45));
        alternatingDelta = Math.round(alternatingDelta * 0.5);
        break;
      case "loose_vintage":
        timingJitterTicks = Math.round(timingJitterTicks * 1.55);
        timingBiasTicks += id === "snare" ? 8 : 3;
        velocityVariation = Math.round(velocityVariation * 1.35);
        break;
      case "funk_pocket":
        timingJitterTicks = Math.round(timingJitterTicks * 0.9);
        timingBiasTicks = id === "snare" ? 9 : id === "kick" ? -3 : 4;
        accentStrength = Math.round(accentStrength * 1.35);
        alternatingDelta = Math.round(alternatingDelta * 1.3);
        break;
      case "jazz_flow":
        timingJitterTicks = Math.round(timingJitterTicks * 1.35);
        timingBiasTicks = id === "ride" ? 6 : id === "snare" ? 10 : 0;
        velocityVariation = Math.round(velocityVariation * 1.4);
        break;
      case "natural":
      default:
        break;
    }

    result[id] = {
      enabled: true,
      timingJitterTicks,
      timingBiasTicks,
      velocityVariation,
      accentStrength,
      alternatingDelta,
    };
  }

  return result;
}

export function createDefaultHumanizationConfig(
  style: HumanizeFeelStyle = "natural",
  amount = 45,
  seed = 4242
): HumanizationConfig {
  return {
    enabled: true,
    amount,
    style,
    seed,
    useDeterministicSeed: true,
    naturalHiHatDynamics: true,
    alternatingLimbDynamics: true,
    perInstrument: createDefaultPerInstrumentHumanize(style),
  };
}

/**
 * Strip previously applied humanization cleanly so the groove returns to its
 * exact pre-humanized state (100% reversible).
 */
export function revertHumanization(notes: DrumNote[]): DrumNote[] {
  return notes.map((note) => {
    const prevDelta = note.humanizeVelocityDelta ?? 0;
    const restoredVelocity = Math.max(1, Math.min(127, Math.round(note.velocity - prevDelta)));
    return {
      ...note,
      velocity: restoredVelocity,
      humanizeOffsetTicks: 0,
      humanizeVelocityDelta: 0,
    };
  });
}

/**
 * Apply musical, non-destructive, reversible humanization.
 * Uses bell-curve micro-timing, intentional pocket offsets (ahead/behind),
 * natural hi-hat accent contours (downbeat > upbeat > 16th offbeat),
 * and alternating hand/foot dynamics on rapid consecutive hits.
 */
export function applyHumanization(
  inputNotes: DrumNote[],
  config: HumanizationConfig,
  ts: TimeSignature
): DrumNote[] {
  // Always revert prior humanization pass first so repeated applications don't compound drift!
  const clean = revertHumanization(inputNotes);

  if (!config.enabled || config.amount <= 0) {
    return clean;
  }

  const scale = Math.max(0, Math.min(1, config.amount / 100));
  const seed = config.useDeterministicSeed ? config.seed : Math.floor(Math.random() * 1000000);
  const rng = new SeededRNG(seed);

  const barTicks = ticksPerBar(ts);
  const beatTicks = ticksPerBeat(ts);

  // Track rapid consecutive strokes per instrument for alternating hand/foot dynamics
  const lastHitByInstrument = new Map<InstrumentId, { tick: number; strokeIndex: number }>();

  const sorted = [...clean].sort((a, b) =>
    a.startTick !== b.startTick
      ? a.startTick - b.startTick
      : a.instrument.localeCompare(b.instrument)
  );

  const humanized = sorted.map((note) => {
    const instCfg = config.perInstrument[note.instrument];
    if (!instCfg || !instCfg.enabled) {
      return {
        ...note,
        humanizeOffsetTicks: 0,
        humanizeVelocityDelta: 0,
      };
    }

    const tickInBar = note.startTick % barTicks;
    const tickInBeat = tickInBar % beatTicks;
    const isDownbeat = tickInBar < 20;
    const isQuarterBeat = tickInBeat < 20;
    const isEighthUpbeat = Math.abs(tickInBeat - PPQN / 2) < 25;
    const isSixteenthOffbeat =
      Math.abs(tickInBeat - PPQN / 4) < 25 || Math.abs(tickInBeat - (3 * PPQN) / 4) < 25;

    // 1. Intentional pocket bias + Gaussian micro-timing jitter
    const jitter = rng.gaussian() * instCfg.timingJitterTicks * scale;
    const bias = instCfg.timingBiasTicks * scale;
    // Keep bar-1 beat-1 downbeat kick/crash tight so loop boundaries stay punchy
    const downbeatStabilizer = note.startTick === 0 ? 0.25 : 1;
    let offsetTicks = Math.round((bias + jitter) * downbeatStabilizer);
    // Clamp so note never goes negative before tick 0
    if (note.startTick + (note.timingOffset ?? 0) + offsetTicks < 0) {
      offsetTicks = -(note.startTick + (note.timingOffset ?? 0));
    }

    // 2. Musical velocity contour
    let velDelta = rng.gaussian() * instCfg.velocityVariation * scale;

    // Accent patterns on strong beats
    if (isDownbeat) {
      velDelta += instCfg.accentStrength * scale;
    } else if (isQuarterBeat) {
      velDelta += instCfg.accentStrength * 0.45 * scale;
    }

    // Natural hi-hat shank/tip dynamics (strong quarter, medium 8th, soft 16th)
    if (
      config.naturalHiHatDynamics &&
      (note.instrument === "hihat_closed" || note.instrument === "hihat_open")
    ) {
      if (isQuarterBeat) {
        velDelta += 8 * scale;
      } else if (isEighthUpbeat) {
        velDelta -= 5 * scale;
      } else if (isSixteenthOffbeat) {
        velDelta -= 14 * scale;
      }
    }

    // Alternating hand / foot dynamics on rapid strokes (<= 260 ticks apart)
    const prev = lastHitByInstrument.get(note.instrument);
    let strokeIndex = 0;
    if (prev && note.startTick - prev.tick <= 260) {
      strokeIndex = prev.strokeIndex + 1;
      if (config.alternatingLimbDynamics && strokeIndex % 2 === 1) {
        velDelta -= instCfg.alternatingDelta * scale;
      }
    }
    lastHitByInstrument.set(note.instrument, { tick: note.startTick, strokeIndex });

    // Preserve soft ghost notes as genuine ghost notes (never accidentally push ghost > 65)
    let targetVel = Math.round(note.velocity + velDelta);
    if (note.articulation === "ghost") {
      targetVel = Math.max(12, Math.min(62, targetVel));
    } else {
      targetVel = Math.max(1, Math.min(127, targetVel));
    }

    const appliedVelDelta = targetVel - note.velocity;

    return {
      ...note,
      velocity: targetVel,
      humanizeOffsetTicks: offsetTicks,
      humanizeVelocityDelta: appliedVelDelta,
    };
  });

  return humanized;
}
