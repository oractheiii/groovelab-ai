import { Articulation, DrumNote, InstrumentId, TimeSignature } from "../types/music";
import { TransitionStyle } from "../types/arranger";
import { SeededRNG } from "./prng";
import { tickToBarAndOffset } from "../music/timing";

function makeNote(
  prefix: string,
  idx: number,
  instrument: InstrumentId,
  tick: number,
  velocity: number,
  ts: TimeSignature,
  articulation: Articulation = "hit",
  durationTicks = 180
): DrumNote {
  const { bar } = tickToBarAndOffset(tick, ts);
  return {
    id: `${prefix}-${idx}-${tick}-${instrument}`,
    instrument,
    bar,
    startTick: tick,
    durationTicks,
    velocity: Math.max(1, Math.min(127, Math.round(velocity))),
    articulation,
  };
}

/**
 * Generates a musical drum fill between startTick and endTick.
 * Adapts subdivision, orchestration (snare -> high tom -> mid tom -> floor tom -> kick),
 * and phrasing to complexity (1..10) and genre feel.
 */
export function generateBarFill(
  startTick: number,
  endTick: number,
  ts: TimeSignature,
  complexity: number,
  genre: string,
  rng: SeededRNG,
  prefix = "fill"
): DrumNote[] {
  const span = Math.max(240, endTick - startTick);
  const notes: DrumNote[] = [];
  let idx = 0;

  const isMetal =
    genre === "progressive_metal" ||
    genre === "djent" ||
    genre === "metalcore" ||
    genre === "thrash_metal" ||
    genre === "death_metal";

  const isTripletGenre = genre === "blues" || genre === "jazz_fusion" || genre === "reggae";

  // Select fill subdivision
  let stepTicks = 240; // 16th default
  if (isTripletGenre || (complexity >= 7 && rng.chance(0.35))) {
    stepTicks = complexity >= 8 ? 160 : 320; // sextuplet or 8th triplet
  } else if (isMetal && complexity >= 8 && rng.chance(0.4)) {
    stepTicks = 120; // 32nd burst
  } else if (complexity <= 3) {
    stepTicks = 480; // 8th-note rock fill
  }

  const steps = Math.max(2, Math.floor(span / stepTicks));
  const kitOrder: InstrumentId[] = ["snare", "snare", "tom_high", "tom_mid", "tom_floor"];

  // Pick a musical fill archetype
  const archetype = rng.int(0, 3);

  if (archetype === 0) {
    // Classic descending tom-snare cascade with kick punctuation
    for (let i = 0; i < steps; i++) {
      const tick = startTick + i * stepTicks;
      const progress = i / Math.max(1, steps - 1);
      const crescendo = 82 + Math.round(progress * 38);
      if (isMetal && complexity >= 6 && i % 4 === 3) {
        notes.push(makeNote(prefix, idx++, "kick", tick, crescendo + 5, ts, "accent"));
      } else {
        const inst = kitOrder[Math.min(kitOrder.length - 1, Math.floor(progress * kitOrder.length))];
        const art: Articulation = i === steps - 1 ? "accent" : "hit";
        notes.push(makeNote(prefix, idx++, inst, tick, crescendo, ts, art));
      }
    }
  } else if (archetype === 1) {
    // Linear 6-stroke / R-L-K-K grouping (huge in prog metal, funk, fusion)
    const pattern: Array<{ inst: InstrumentId; vel: number; art: Articulation }> = [
      { inst: "snare", vel: 112, art: "accent" },
      { inst: "tom_high", vel: 96, art: "hit" },
      { inst: "kick", vel: 110, art: "hit" },
      { inst: "kick", vel: 104, art: "hit" },
      { inst: "tom_mid", vel: 102, art: "hit" },
      { inst: "tom_floor", vel: 116, art: "accent" },
    ];
    for (let i = 0; i < steps; i++) {
      const tick = startTick + i * stepTicks;
      const p = pattern[i % pattern.length];
      notes.push(makeNote(prefix, idx++, p.inst, tick, p.vel, ts, p.art));
    }
  } else if (archetype === 2) {
    // Snare + floor tom flam/accent build
    for (let i = 0; i < steps; i++) {
      const tick = startTick + i * stepTicks;
      const progress = i / Math.max(1, steps - 1);
      const vel = 76 + Math.round(progress * 44);
      if (i % 2 === 0) {
        notes.push(makeNote(prefix, idx++, "snare", tick, vel, ts, i === steps - 1 ? "accent" : "hit"));
        if (i === steps - 2 || i === steps - 1) {
          notes.push(makeNote(prefix, idx++, "tom_floor", tick, vel - 6, ts, "hit"));
        }
      } else if (complexity >= 5) {
        notes.push(makeNote(prefix, idx++, "snare", tick, Math.max(40, vel - 30), ts, "ghost"));
      }
    }
  } else {
    // Syncopated snare-rimshot + open hi-hat bark pickup
    for (let i = 0; i < steps; i++) {
      const tick = startTick + i * stepTicks;
      if (i === 0 || i === Math.floor(steps / 2)) {
        notes.push(makeNote(prefix, idx++, "snare_rimshot", tick, 114, ts, "rimshot"));
      } else if (i === steps - 2) {
        notes.push(makeNote(prefix, idx++, "hihat_open", tick, 102, ts, "open", 240));
        notes.push(makeNote(prefix, idx++, "kick", tick, 108, ts, "hit"));
      } else if (i === steps - 1) {
        notes.push(makeNote(prefix, idx++, "snare", tick, 118, ts, "accent"));
      } else if (i % 2 === 1 && complexity >= 5) {
        notes.push(makeNote(prefix, idx++, "tom_mid", tick, 92, ts, "hit"));
      }
    }
  }

  return notes;
}

/**
 * Generates section transition fills for the Song Arranger.
 */
export function generateTransitionFill(
  style: TransitionStyle,
  startTick: number,
  endTick: number,
  ts: TimeSignature,
  complexity: number,
  seed: number
): DrumNote[] {
  const rng = new SeededRNG(seed);
  const span = Math.max(240, endTick - startTick);
  const notes: DrumNote[] = [];
  let idx = 0;

  if (style === "none") return [];

  if (style === "short_fill" || style === "full_bar_fill") {
    return generateBarFill(startTick, endTick, ts, complexity, "progressive_metal", rng, "trans");
  }

  if (style === "double_kick_pickup") {
    const step = complexity >= 7 ? 120 : 160;
    const steps = Math.max(4, Math.floor(span / step));
    for (let i = 0; i < steps; i++) {
      const tick = startTick + i * step;
      notes.push(makeNote("dkp", idx++, "kick", tick, 104 + Math.round((i / steps) * 18), ts, "hit"));
      if (i === steps - 2) {
        notes.push(makeNote("dkp", idx++, "snare_rimshot", tick, 118, ts, "rimshot"));
      } else if (i === steps - 1) {
        notes.push(makeNote("dkp", idx++, "tom_floor", tick, 116, ts, "accent"));
      }
    }
    return notes;
  }

  if (style === "crash_swell") {
    const step = 240;
    const steps = Math.max(4, Math.floor(span / step));
    for (let i = 0; i < steps; i++) {
      const tick = startTick + i * step;
      const vel = 42 + Math.round((i / Math.max(1, steps - 1)) * 78);
      notes.push(makeNote("swl", idx++, "crash_2", tick, vel, ts, "hit", 260));
      if (i >= steps - 4) {
        notes.push(makeNote("swl", idx++, "kick", tick, vel + 4, ts, "hit"));
      }
    }
    return notes;
  }

  if (style === "stop_hit") {
    // Dramatic unison stop-hit with silence before next section drop
    notes.push(makeNote("stp", idx++, "kick", startTick, 122, ts, "accent"));
    notes.push(makeNote("stp", idx++, "crash_1", startTick, 118, ts, "choke", 200));
    notes.push(makeNote("stp", idx++, "snare_rimshot", startTick, 120, ts, "rimshot"));
    return notes;
  }

  return notes;
}
