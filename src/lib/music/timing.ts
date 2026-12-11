import { DrumNote, GridResolution, TimeSignature } from "../types/music";
import { GRID_RESOLUTIONS, PPQN } from "./constants";

/**
 * Exact ticks per beat based on denominator.
 * Quarter note = 960, eighth note = 480, sixteenth note = 240, half note = 1920.
 */
export function ticksPerBeat(ts: TimeSignature): number {
  return Math.round((4 / ts.denominator) * PPQN);
}

/**
 * Exact ticks per bar for any time signature (4/4=3840, 7/8=3360, 12/8=5760, 7/16=1680).
 */
export function ticksPerBar(ts: TimeSignature): number {
  return ts.numerator * ticksPerBeat(ts);
}

/**
 * Total ticks in a groove.
 */
export function totalGrooveTicks(ts: TimeSignature, bars: number): number {
  return ticksPerBar(ts) * Math.max(1, bars);
}

/**
 * Convert ticks to seconds at a given BPM (always quarter-note BPM).
 */
export function ticksToSeconds(ticks: number, bpm: number, ppqn = PPQN): number {
  const safeBpm = Math.max(20, Math.min(400, bpm));
  return (ticks / ppqn) * (60 / safeBpm);
}

/**
 * Convert seconds to ticks at a given BPM.
 */
export function secondsToTicks(seconds: number, bpm: number, ppqn = PPQN): number {
  const safeBpm = Math.max(20, Math.min(400, bpm));
  return Math.round(seconds * (safeBpm / 60) * ppqn);
}

/**
 * Convert absolute tick into 1-based bar number and 0-based tick-in-bar.
 */
export function tickToBarAndOffset(
  tick: number,
  ts: TimeSignature
): { bar: number; tickInBar: number } {
  const barTicks = ticksPerBar(ts);
  const clamped = Math.max(0, Math.round(tick));
  const bar = Math.floor(clamped / barTicks) + 1;
  const tickInBar = clamped % barTicks;
  return { bar, tickInBar };
}

/**
 * Convert 1-based bar number + tick within bar into absolute tick.
 */
export function barAndOffsetToTick(
  bar: number,
  tickInBar: number,
  ts: TimeSignature
): number {
  return Math.max(0, (Math.max(1, bar) - 1) * ticksPerBar(ts) + Math.round(tickInBar));
}

/**
 * Get step duration in ticks for a GridResolution.
 */
export function resolutionToTicks(resolution: GridResolution): number {
  const found = GRID_RESOLUTIONS.find((r) => r.id === resolution);
  return found ? found.ticks : 240;
}

/**
 * Effective playback/export tick including user offset and humanization offset.
 */
export function getEffectiveTick(note: DrumNote, maxTick?: number): number {
  const raw =
    note.startTick +
    (note.timingOffset ?? 0) +
    (note.humanizeOffsetTicks ?? 0);
  const nonNegative = Math.max(0, Math.round(raw));
  if (maxTick !== undefined) {
    return Math.min(nonNegative, Math.max(0, maxTick - 1));
  }
  return nonNegative;
}

/**
 * Quantize a set of notes to the nearest grid subdivision with optional strength (0..1).
 */
export function quantizeNotes(
  notes: DrumNote[],
  resolution: GridResolution,
  ts: TimeSignature,
  bars: number,
  strength = 1.0,
  clearMicroTiming = true
): DrumNote[] {
  const step = resolutionToTicks(resolution);
  const maxTick = totalGrooveTicks(ts, bars);
  const factor = Math.max(0, Math.min(1, strength));

  return notes.map((note) => {
    const current = note.startTick + (clearMicroTiming ? note.timingOffset ?? 0 : 0);
    const snapped = Math.round(current / step) * step;
    const blended = Math.round(current + (snapped - current) * factor);
    const bounded = Math.max(0, Math.min(maxTick - 1, blended));
    const { bar } = tickToBarAndOffset(bounded, ts);
    return {
      ...note,
      bar,
      startTick: bounded,
      timingOffset: clearMicroTiming ? 0 : note.timingOffset ?? 0,
    };
  });
}

/**
 * Compute swing offset in ticks for a given canonical tick.
 * swingPercent: 0 = straight, 50 = classic medium swing, 67 = triplet swing, 100 = hard dotted swing.
 * Applies to offbeat 16th notes (for 16th grid) or offbeat 8th notes (for 8th swing).
 */
export function computeSwingShift(
  tick: number,
  swingPercent: number,
  gridUnitTicks: 240 | 480 = 240
): number {
  if (swingPercent <= 0) return 0;
  const pairLength = gridUnitTicks * 2;
  const posInPair = tick % pairLength;
  const tolerance = 30;
  if (Math.abs(posInPair - gridUnitTicks) <= tolerance) {
    // At 100% swing, shift offbeat by up to 1/3 of the unit (triplet feel at ~66%, max hard swing at 100%)
    const maxShift = Math.round(gridUnitTicks * 0.42);
    return Math.round((swingPercent / 100) * maxShift);
  }
  return 0;
}

/**
 * Format time signature as string e.g. "7/8".
 */
export function formatTimeSignature(ts: TimeSignature): string {
  return `${ts.numerator}/${ts.denominator}`;
}

/**
 * Parse a time signature string like "7/8" safely.
 */
export function parseTimeSignature(value: string): TimeSignature {
  const [numStr, denStr] = value.split("/");
  const num = Math.max(2, Math.min(19, parseInt(numStr || "4", 10) || 4));
  const rawDen = parseInt(denStr || "4", 10);
  const den: 2 | 4 | 8 | 16 =
    rawDen === 2 || rawDen === 4 || rawDen === 8 || rawDen === 16 ? rawDen : 4;
  return { numerator: num, denominator: den };
}

/**
 * Classify what rhythmic subdivision a tick falls on.
 */
export function classifySubdivision(tickInBar: number): string {
  const inQuarter = ((tickInBar % PPQN) + PPQN) % PPQN;
  if (inQuarter === 0) return "Quarter";
  if (inQuarter === 480) return "8th";
  if (inQuarter === 240 || inQuarter === 720) return "16th";
  if (inQuarter % 120 === 0) return "32nd";
  if (inQuarter === 320 || inQuarter === 640) return "8th Triplet";
  if (inQuarter % 160 === 0) return "16th Triplet / Sextuplet";
  if (inQuarter % 192 === 0) return "Quintuplet";
  return "Micro-timed / Off-grid";
}
