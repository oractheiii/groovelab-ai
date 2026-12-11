import { Articulation, DrumNote, InstrumentId, TimeSignature } from "../types/music";
import { GenreId, GeneratorConfig } from "../types/generator";
import { SeededRNG } from "./prng";
import { PPQN } from "../music/constants";
import { ticksPerBar, ticksPerBeat } from "../music/timing";

export interface PatternDraftNote {
  instrument: InstrumentId;
  bar: number;
  tickInBar: number;
  velocity: number;
  articulation: Articulation;
  durationTicks?: number;
}

/**
 * Generates authentic base bar DNA for every one of the 18 supported musical genres.
 * Adapts dynamically to ANY time signature (4/4, 7/8, 5/4, 12/8, 7/16, etc.),
 * primary cymbal choice, kick/hi-hat complexity, rhythmic density, and variation index.
 */
export function buildGenreBasePattern(
  config: GeneratorConfig,
  variationIndex: number,
  rng: SeededRNG
): PatternDraftNote[] {
  const { genre, timeSignature: ts, bars, primaryCymbal, kickComplexity, hiHatComplexity, rhythmicDensity } = config;
  const barTicks = ticksPerBar(ts);
  const beatTicks = ticksPerBeat(ts);
  const sixteenth = 240;
  const eighth = 480;
  const steps16 = Math.max(4, Math.floor(barTicks / sixteenth));
  const steps8 = Math.max(2, Math.floor(barTicks / eighth));
  const notes: PatternDraftNote[] = [];

  const push = (
    bar: number,
    instrument: InstrumentId,
    tickInBar: number,
    velocity: number,
    articulation: Articulation = "hit",
    durationTicks = 200
  ) => {
    if (tickInBar < 0 || tickInBar >= barTicks) return;
    notes.push({
      bar,
      instrument,
      tickInBar: Math.round(tickInBar),
      velocity: Math.max(1, Math.min(127, Math.round(velocity))),
      articulation,
      durationTicks,
    });
  };

  // Helper: determine musical backbeat snare ticks for any meter
  const getBackbeatTicks = (halfTimeMode: boolean): number[] => {
    if (halfTimeMode) {
      return [Math.floor(barTicks / 2)];
    }
    if (ts.numerator === 4 && ts.denominator === 4) return [960, 2880]; // Beats 2 & 4
    if (ts.numerator === 3 && ts.denominator === 4) return [1920]; // Beat 3
    if (ts.numerator === 5 && ts.denominator === 4) return [960, 2880, 3840];
    if (ts.numerator === 7 && ts.denominator === 8) return [960, 2400]; // 2+2+3 or 3+2+2 backbeat feel
    if (ts.numerator === 5 && ts.denominator === 8) return [960];
    if (ts.numerator === 6 && ts.denominator === 8) return [1440]; // Beat 4 (middle of 6/8)
    if (ts.numerator === 12 && ts.denominator === 8) return [1440, 4320]; // Beats 4 & 10 (2 & 4 in 4/4 triplet feel)
    if (ts.numerator === 9 && ts.denominator === 8) return [1440, 2880];
    if (ts.numerator === 11 && ts.denominator === 8) return [1440, 3360];
    // Generic odd meter fallback: accent halfway & three-quarters
    return [Math.round(barTicks * 0.5)];
  };

  const cymArt = (inst: InstrumentId): Articulation => {
    if (inst === "ride_bell") return "bell";
    if (inst === "hihat_open") return "open";
    if (inst === "hihat_closed") return "closed";
    return "hit";
  };

  for (let bar = 1; bar <= bars; bar++) {
    // Bar 1 downbeat crash on heavy/rock/prog/pop genres
    if (
      bar === 1 &&
      !["reggae", "hip_hop", "rnb", "salsa", "cumbia", "merengue"].includes(genre)
    ) {
      push(bar, "crash_1", 0, 112 + variationIndex * 3, "accent", 480);
    }

    switch (genre as GenreId) {
      case "djent": {
        // Polymetric kick grouping (e.g. 3+3+2 or 5+5+6 in 16ths) under steady quarter/8th china or hi-hat pulse + half-time snare on beat 3!
        const cymStep = hiHatComplexity >= 6 ? eighth : PPQN;
        for (let t = 0; t < barTicks; t += cymStep) {
          push(bar, primaryCymbal, t, t % PPQN === 0 ? 108 : 92, cymArt(primaryCymbal), 320);
        }
        // Half-time thunder snare on beat 3 (or bar midpoint)
        const snarePos = Math.floor(barTicks / 2);
        push(bar, "snare_rimshot", snarePos, 122, "rimshot");

        // Polymetric kick cycle across bars (grouping of 5 or 7 sixteenths!)
        const groupLen = variationIndex === 0 ? 5 : variationIndex === 1 ? 7 : 3;
        const barStepOffset = (bar - 1) * steps16;
        for (let s = 0; s < steps16; s++) {
          const absStep = barStepOffset + s;
          const mod = absStep % groupLen;
          if (mod === 0 || (kickComplexity >= 6 && mod === 2 && groupLen >= 5)) {
            push(bar, "kick", s * sixteenth, mod === 0 ? 120 : 108, "hit");
          } else if (kickComplexity >= 8 && mod === 1 && rng.chance(0.45)) {
            push(bar, "kick", s * sixteenth, 102, "hit");
          }
        }
        break;
      }

      case "progressive_metal": {
        // Expressive odd-meter/syncopated ride bell or hats, displaced kicks, crisp snare + ghosts
        const cymStep = hiHatComplexity >= 7 ? sixteenth : eighth;
        for (let t = 0; t < barTicks; t += cymStep) {
          const isAccent = t % beatTicks === 0;
          if (cymStep === sixteenth && !isAccent && rng.chance(0.35)) continue;
          const inst: InstrumentId =
            isAccent && primaryCymbal === "ride" ? "ride_bell" : primaryCymbal;
          push(bar, inst, t, isAccent ? 106 : 82, cymArt(inst), 240);
        }
        const snares = getBackbeatTicks(config.techniques.halfTime);
        for (const st of snares) {
          push(bar, "snare", st, 118, "accent");
        }
        // Syncopated prog kick phrasing
        push(bar, "kick", 0, 118, "hit");
        for (let s = 1; s < steps16; s++) {
          const t = s * sixteenth;
          if (snares.some((st) => Math.abs(st - t) < 60)) continue;
          const prob =
            (s % 3 === 0 ? 0.45 : 0.16) * (kickComplexity / 6) +
            (variationIndex === 2 && s % 5 === 0 ? 0.35 : 0);
          if (rng.chance(Math.min(0.8, prob))) {
            push(bar, "kick", t, 108 + rng.int(-6, 10), "hit");
          }
        }
        break;
      }

      case "metalcore": {
        const isBreakdown = variationIndex === 1 || config.techniques.halfTime;
        const cymStep = isBreakdown ? PPQN : eighth;
        const cym = isBreakdown ? "china" : primaryCymbal;
        for (let t = 0; t < barTicks; t += cymStep) {
          push(bar, cym, t, 112, cymArt(cym), 360);
        }
        const snares = getBackbeatTicks(isBreakdown);
        for (const st of snares) {
          push(bar, "snare_rimshot", st, 122, "rimshot");
        }
        // Punchy syncopated double-kick clusters
        const clusters = isBreakdown ? [0, 1, 2, 6, 7, 10, 11, 12] : [0, 1, 4, 6, 7, 10, 14, 15];
        for (const s of clusters) {
          if (s < steps16 && (kickComplexity >= 5 || s % 2 === 0)) {
            push(bar, "kick", s * sixteenth, s % 4 === 0 ? 122 : 110, "hit");
          }
        }
        break;
      }

      case "thrash_metal": {
        // Fast driving skank beat or galloping 16th kicks
        for (let s = 0; s < steps8; s++) {
          const t = s * eighth;
          push(bar, primaryCymbal, t, s % 2 === 0 ? 112 : 98, cymArt(primaryCymbal), 240);
          if (s % 2 === 0) {
            push(bar, "kick", t, 120, "hit");
          } else {
            push(bar, "snare", t, 118, "accent");
          }
          // Gallop pickup on every other beat for variation 1+
          if ((variationIndex >= 1 || kickComplexity >= 6) && s % 2 === 0 && t + sixteenth < barTicks) {
            push(bar, "kick", t + sixteenth, 110, "hit");
          }
        }
        break;
      }

      case "death_metal": {
        // Relentless double-kick + blast/skank hybrid depending on variation
        const blastMode = variationIndex === 0 || config.techniques.blastBeats;
        const step = rhythmicDensity >= 7 ? sixteenth : eighth;
        for (let t = 0; t < barTicks; t += step) {
          const idx = Math.round(t / step);
          push(bar, "kick", t, idx % 2 === 0 ? 120 : 112, "hit");
          if (blastMode) {
            if (idx % 2 === 0) {
              push(bar, primaryCymbal, t, 110, cymArt(primaryCymbal), 200);
            } else {
              push(bar, "snare", t, 116, "accent");
            }
          } else {
            if (idx % 2 === 0) push(bar, primaryCymbal, t, 108, cymArt(primaryCymbal), 200);
            if (idx % 4 === 2) push(bar, "snare_rimshot", t, 122, "rimshot");
          }
        }
        break;
      }

      case "funk_rock": {
        // Tight 16th hi-hat groove, syncopated kick locking with slap/finger bass, heavy 2&4 + ghost notes
        for (let s = 0; s < steps16; s++) {
          const t = s * sixteenth;
          const vel = s % 4 === 0 ? 104 : s % 2 === 0 ? 84 : 62;
          const openSpot = s === 6 || (s === 14 && variationIndex > 0);
          if (openSpot && hiHatComplexity >= 5) {
            push(bar, "hihat_open", t, 98, "open", 240);
          } else if (hiHatComplexity >= 4 || s % 2 === 0) {
            push(bar, primaryCymbal, t, vel, cymArt(primaryCymbal), 160);
          }
        }
        for (const st of getBackbeatTicks(false)) {
          push(bar, "snare", st, 116, "accent");
        }
        const funkKicks =
          variationIndex === 0
            ? [0, 3, 7, 10]
            : variationIndex === 1
            ? [0, 2, 7, 10, 14]
            : [0, 3, 6, 11, 14];
        for (const s of funkKicks) {
          if (s < steps16) push(bar, "kick", s * sixteenth, s === 0 ? 116 : 104, "hit");
        }
        // Signature funk ghost notes on the 'a' of 2 and 'e' of 3
        for (const g of [7, 9, 15]) {
          if (g < steps16) push(bar, "snare", g * sixteenth, 38 + rng.int(-5, 8), "ghost");
        }
        break;
      }

      case "jazz_fusion": {
        // Expressive ride pattern, feather/syncopated kick, left-foot hi-hat chick on 2 & 4, snare comping
        const rideSteps = [0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15];
        for (const s of rideSteps) {
          if (s < steps16) {
            const isBeat = s % 4 === 0;
            const inst: InstrumentId =
              isBeat && variationIndex === 2 ? "ride_bell" : primaryCymbal === "hihat_closed" ? "ride" : primaryCymbal;
            push(bar, inst, s * sixteenth, isBeat ? 98 : 74, cymArt(inst), 240);
          }
        }
        for (const st of getBackbeatTicks(false)) {
          push(bar, "hihat_pedal", st, 78, "pedal", 150);
          if (variationIndex !== 1) {
            push(bar, "snare", st, 102, "hit");
          }
        }
        // Syncopated fusion comping snare & kick dialogue
        const compSnares = variationIndex === 1 ? [3, 6, 11, 14] : [7, 11, 15];
        for (const s of compSnares) {
          if (s < steps16) push(bar, "snare", s * sixteenth, s === 11 ? 92 : 44, s === 11 ? "hit" : "ghost");
        }
        const fusionKicks = [0, 6, 10, 14];
        for (const s of fusionKicks) {
          if (s < steps16 && (s === 0 || rng.chance(0.7))) {
            push(bar, "kick", s * sixteenth, s === 0 ? 102 : 88, "hit");
          }
        }
        break;
      }

      case "latin_rock": {
        // Cascara/bell drive + rock backbeat + syncopated tumbao kick + floor tom accents
        const bellPattern = [0, 2, 4, 6, 8, 10, 12, 14];
        for (const s of bellPattern) {
          if (s < steps16) {
            push(bar, primaryCymbal, s * sixteenth, s % 4 === 0 ? 106 : 86, cymArt(primaryCymbal), 240);
          }
        }
        for (const st of getBackbeatTicks(false)) {
          push(bar, "snare_rimshot", st, 114, "rimshot");
        }
        // Syncopated Latin-rock kicks + tom punctuation
        for (const s of [0, 6, 8, 14]) {
          if (s < steps16) push(bar, "kick", s * sixteenth, 112, "hit");
        }
        if (steps16 >= 12) {
          push(bar, "tom_high", 11 * sixteenth, 96, "hit");
          push(bar, "tom_floor", 15 * sixteenth, 104, "hit");
        }
        break;
      }

      case "salsa": {
        // Authentic 2-3 / 3-2 cascara rhythm on ride bell/hi-hat + sidestick clave + tumbao kick on 'and of 2' (6) and '4' (12)
        const cascara = bar % 2 === 1 ? [0, 2, 4, 7, 8, 10, 12, 14] : [0, 2, 3, 6, 8, 10, 12, 15];
        for (const s of cascara) {
          if (s < steps16) push(bar, "ride_bell", s * sixteenth, s % 4 === 0 ? 104 : 84, "bell", 200);
        }
        // Son clave sidestick (3-2 across 2 bars)
        const clave = bar % 2 === 1 ? [0, 6, 12] : [4, 8];
        for (const s of clave) {
          if (s < steps16) push(bar, "sidestick", s * sixteenth, 102, "sidestick");
        }
        // Tumbao kick anticipation (and of 2 = 6, beat 4 = 12) + low tom slap on beat 4
        for (const s of [6, 12, 14]) {
          if (s < steps16 && (s !== 14 || variationIndex > 0)) {
            push(bar, "kick", s * sixteenth, 108, "hit");
          }
        }
        if (steps16 >= 16) {
          push(bar, "tom_floor", 12 * sixteenth, 94, "hit");
          push(bar, "hihat_pedal", 4 * sixteenth, 76, "pedal");
          push(bar, "hihat_pedal", 12 * sixteenth, 76, "pedal");
        }
        break;
      }

      case "cumbia": {
        // Signature cumbia guira/hi-hat 1 - & - a (0, 2, 3, 4, 6, 7, 8, 10, 11, 12, 14, 15)
        for (let beat = 0; beat < ts.numerator; beat++) {
          const bt = beat * beatTicks;
          push(bar, "hihat_closed", bt, 96, "closed", 160);
          if (bt + Math.round(beatTicks * 0.5) < barTicks) {
            push(bar, "hihat_open", bt + Math.round(beatTicks * 0.5), 88, "open", 180);
          }
          if (bt + Math.round(beatTicks * 0.75) < barTicks) {
            push(bar, "hihat_closed", bt + Math.round(beatTicks * 0.75), 74, "closed", 140);
          }
        }
        // Cumbia bass anticipation (beat 1, a-of-1/and-of-2, beat 3) + sidestick offbeats
        for (const s of [0, 6, 8, 14]) {
          if (s < steps16) push(bar, "kick", s * sixteenth, 110, "hit");
        }
        for (const s of [4, 12]) {
          if (s < steps16) push(bar, "sidestick", s * sixteenth, 98, "sidestick");
        }
        if (steps16 >= 12) {
          push(bar, "tom_high", 10 * sixteenth, 88, "hit");
          push(bar, "tom_floor", 12 * sixteenth, 92, "hit");
        }
        break;
      }

      case "merengue": {
        // High-energy tambora-inspired kick pulse (1, 2, 3, 4) + crisp 8th/16th guira hats + offbeat snare/tom slaps
        for (let s = 0; s < steps16; s++) {
          const t = s * sixteenth;
          push(bar, "hihat_closed", t, s % 2 === 0 ? 94 : 74, "closed", 140);
        }
        for (let b = 0; b < ts.numerator; b++) {
          push(bar, "kick", b * beatTicks, 112, "hit");
        }
        for (const s of [3, 6, 10, 14]) {
          if (s < steps16) push(bar, "snare_rimshot", s * sixteenth, s === 6 || s === 14 ? 108 : 88, "rimshot");
        }
        if (steps16 >= 16) {
          push(bar, "tom_floor", 12 * sixteenth, 102, "hit");
        }
        break;
      }

      case "classic_rock": {
        for (let s = 0; s < steps8; s++) {
          push(bar, primaryCymbal, s * eighth, s % 2 === 0 ? 104 : 84, cymArt(primaryCymbal), 240);
        }
        for (const st of getBackbeatTicks(false)) {
          push(bar, "snare", st, 116, "accent");
        }
        const rockKicks =
          variationIndex === 0 ? [0, 8, 10] : variationIndex === 1 ? [0, 6, 8, 10] : [0, 3, 8, 10, 14];
        for (const s of rockKicks) {
          if (s < steps16) push(bar, "kick", s * sixteenth, 114, "hit");
        }
        break;
      }

      case "hard_rock": {
        for (let s = 0; s < steps8; s++) {
          const inst: InstrumentId = primaryCymbal === "hihat_closed" ? "hihat_open" : primaryCymbal;
          push(bar, inst, s * eighth, s % 2 === 0 ? 112 : 94, cymArt(inst), 300);
        }
        for (const st of getBackbeatTicks(false)) {
          push(bar, "snare_rimshot", st, 122, "rimshot");
        }
        const hrKicks = variationIndex === 0 ? [0, 2, 8, 10, 14] : [0, 6, 8, 11, 14];
        for (const s of hrKicks) {
          if (s < steps16) push(bar, "kick", s * sixteenth, 118, "hit");
        }
        break;
      }

      case "reggae": {
        // Classic One-Drop: Kick + Sidestick/Rimshot together on beat 3! Swung hi-hat pulse, empty beat 1.
        for (let s = 0; s < steps8; s++) {
          const t = s * eighth;
          push(bar, "hihat_closed", t, s % 2 === 1 ? 94 : 70, "closed", 180);
          if (s % 2 === 1 && t + sixteenth < barTicks && hiHatComplexity >= 5) {
            push(bar, "hihat_closed", t + 320 - eighth + eighth, 60, "closed", 140);
          }
        }
        const dropTick = Math.floor(barTicks / 2); // Beat 3 in 4/4
        push(bar, "kick", dropTick, 112, "hit");
        push(bar, variationIndex === 1 ? "snare_rimshot" : "sidestick", dropTick, 108, variationIndex === 1 ? "rimshot" : "sidestick");
        if (variationIndex === 2) {
          // Steppers variation: steady four-on-the-floor kick
          for (let b = 0; b < ts.numerator; b++) {
            push(bar, "kick", b * beatTicks, b === 2 ? 114 : 96, "hit");
          }
        }
        break;
      }

      case "blues": {
        // Triplet shuffle (12/8 or tripletized 4/4): skip middle triplet on ride/hi-hat!
        const tripletStep = ts.denominator === 8 ? eighth : 320;
        const totalTrips = Math.floor(barTicks / tripletStep);
        for (let i = 0; i < totalTrips; i++) {
          const mod3 = i % 3;
          if (mod3 === 0 || mod3 === 2) {
            push(bar, primaryCymbal, i * tripletStep, mod3 === 0 ? 100 : 76, cymArt(primaryCymbal), 240);
          }
        }
        for (const st of getBackbeatTicks(false)) {
          push(bar, "snare", st, 108, "accent");
        }
        push(bar, "kick", 0, 108, "hit");
        if (totalTrips >= 6) {
          push(bar, "kick", Math.floor(totalTrips / 2) * tripletStep, 104, "hit");
          if (variationIndex >= 1) {
            push(bar, "kick", (totalTrips - 1) * tripletStep, 92, "hit");
          }
        }
        break;
      }

      case "pop": {
        for (let s = 0; s < steps8; s++) {
          const isOpen = s === steps8 - 1 && hiHatComplexity >= 5;
          push(
            bar,
            isOpen ? "hihat_open" : primaryCymbal,
            s * eighth,
            s % 2 === 0 ? 96 : 76,
            isOpen ? "open" : cymArt(primaryCymbal),
            220
          );
        }
        for (const st of getBackbeatTicks(false)) {
          push(bar, "snare", st, 114, "accent");
        }
        const popKicks =
          variationIndex === 0 ? [0, 8, 10] : variationIndex === 1 ? [0, 4, 8, 12] : [0, 6, 8, 14];
        for (const s of popKicks) {
          if (s < steps16) push(bar, "kick", s * sixteenth, 112, "hit");
        }
        break;
      }

      case "rnb": {
        // Smooth pocket with sparse/syncopated kick, crisp laid-back snare, delicate 16th hat & ghost chatter
        for (let s = 0; s < steps16; s += 2) {
          push(bar, primaryCymbal, s * sixteenth, s % 4 === 0 ? 86 : 64, cymArt(primaryCymbal), 180);
          if (hiHatComplexity >= 6 && s === 10) {
            push(bar, "hihat_open", s * sixteenth, 84, "open", 240);
          }
        }
        for (const st of getBackbeatTicks(false)) {
          push(bar, variationIndex === 2 ? "sidestick" : "snare", st, 106, variationIndex === 2 ? "sidestick" : "hit");
        }
        const rnbKicks = variationIndex === 0 ? [0, 7, 10] : variationIndex === 1 ? [0, 3, 10, 15] : [0, 6, 11];
        for (const s of rnbKicks) {
          if (s < steps16) push(bar, "kick", s * sixteenth, 108, "hit");
        }
        if (steps16 >= 16) {
          push(bar, "snare", 7 * sixteenth, 36, "ghost");
          push(bar, "snare", 15 * sixteenth, 34, "ghost");
        }
        break;
      }

      case "hip_hop": {
        // Boom-bap / pocket beat with heavy kick anticipation and tight swung hats
        const hhStep = hiHatComplexity >= 7 ? sixteenth : eighth;
        for (let t = 0; t < barTicks; t += hhStep) {
          const isQuarter = t % PPQN === 0;
          push(bar, primaryCymbal, t, isQuarter ? 94 : 68, cymArt(primaryCymbal), 160);
        }
        for (const st of getBackbeatTicks(false)) {
          push(bar, "snare", st, 116, "accent");
        }
        const hhKicks =
          variationIndex === 0 ? [0, 7, 10] : variationIndex === 1 ? [0, 3, 8, 11] : [0, 6, 7, 10, 14];
        for (const s of hhKicks) {
          if (s < steps16) push(bar, "kick", s * sixteenth, 118, "hit");
        }
        break;
      }
    }
  }

  return notes;
}
