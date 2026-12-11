import { Articulation, DrumNote, InstrumentId, TimeSignature } from "../types/music";
import { GeneratorConfig } from "../types/generator";
import { SeededRNG } from "./prng";
import { PPQN } from "../music/constants";
import {
  barAndOffsetToTick,
  computeSwingShift,
  tickToBarAndOffset,
  ticksPerBar,
  totalGrooveTicks,
} from "../music/timing";

function makeNote(
  idPrefix: string,
  idx: number,
  instrument: InstrumentId,
  startTick: number,
  velocity: number,
  ts: TimeSignature,
  articulation: Articulation = "hit",
  durationTicks = 180
): DrumNote {
  const { bar } = tickToBarAndOffset(startTick, ts);
  return {
    id: `${idPrefix}-${idx}-${startTick}-${instrument}`,
    instrument,
    bar,
    startTick,
    durationTicks,
    velocity: Math.max(1, Math.min(127, Math.round(velocity))),
    articulation,
  };
}

/**
 * Applies all 24 configurable advanced drum programming techniques as clean,
 * musical, composable transformations on top of the base genre groove.
 */
export function applyAdvancedTechniques(
  inputNotes: DrumNote[],
  config: GeneratorConfig,
  rng: SeededRNG
): DrumNote[] {
  const { techniques: tech, timeSignature: ts, bars } = config;
  const barTicks = ticksPerBar(ts);
  const maxTick = totalGrooveTicks(ts, bars);
  let notes = [...inputNotes];
  let uid = 0;

  const hasInstrumentNear = (inst: InstrumentId, tick: number, tol = 40) =>
    notes.some((n) => n.instrument === inst && Math.abs(n.startTick - tick) <= tol);

  // 1. Half-time groove transform
  if (tech.halfTime) {
    notes = notes.filter((n) => !(n.instrument === "snare" && n.articulation !== "ghost"));
    for (let bar = 1; bar <= bars; bar++) {
      const mid = barAndOffsetToTick(bar, Math.floor(barTicks / 2), ts);
      notes.push(makeNote("ht", uid++, "snare_rimshot", mid, 120, ts, "rimshot"));
    }
  }

  // 2. Double-time groove transform
  if (tech.doubleTime) {
    for (let bar = 1; bar <= bars; bar++) {
      for (let off = 480; off < barTicks; off += 960) {
        const tick = barAndOffsetToTick(bar, off, ts);
        if (!hasInstrumentNear("snare", tick)) {
          notes.push(makeNote("dt", uid++, "snare", tick, 112, ts, "accent"));
        }
      }
    }
  }

  // 3. Ghost notes (controlled by ghostNoteIntensity + toggle)
  if (tech.ghostNotes || config.ghostNoteIntensity > 15) {
    const intensity = Math.max(config.ghostNoteIntensity, tech.ghostNotes ? 55 : 0) / 100;
    const candidateOffsets = [240, 720, 1200, 1680, 2160, 2640, 3120, 3600];
    for (let bar = 1; bar <= bars; bar++) {
      for (const off of candidateOffsets) {
        if (off >= barTicks) continue;
        const tick = barAndOffsetToTick(bar, off, ts);
        if (
          !hasInstrumentNear("snare", tick, 80) &&
          !hasInstrumentNear("snare_rimshot", tick, 80) &&
          rng.chance(intensity * 0.55)
        ) {
          notes.push(makeNote("gh", uid++, "snare", tick, rng.int(24, 48), ts, "ghost", 140));
        }
      }
    }
  }

  // 4. Syncopation — anticipate downbeats/backbeats by a 16th note
  if (tech.syncopation) {
    notes = notes.map((n) => {
      if (n.instrument === "kick" && n.startTick > 0 && n.startTick % PPQN === 0 && rng.chance(0.45)) {
        const shifted = Math.max(0, n.startTick - 240);
        const { bar } = tickToBarAndOffset(shifted, ts);
        return { ...n, bar, startTick: shifted };
      }
      return n;
    });
  }

  // 5. Rhythmic displacement — shift melodic kick/ghost figure forward by 1 sixteenth on alternate bars
  if (tech.rhythmicDisplacement) {
    notes = notes.map((n) => {
      if (n.bar % 2 === 0 && (n.instrument === "kick" || n.articulation === "ghost")) {
        const shifted = Math.min(maxTick - 120, n.startTick + 240);
        const { bar } = tickToBarAndOffset(shifted, ts);
        return { ...n, bar, startTick: shifted };
      }
      return n;
    });
  }

  // 6. Polyrhythms (3:2 or 4:3 cross-rhythm layered on ride bell / high tom)
  if (tech.polyrhythms) {
    // 3-over-2 quarter-note triplet pulse (640 ticks = 2/3 of 960) across groove
    const polyStep = 640;
    for (let t = 0; t < maxTick; t += polyStep) {
      notes.push(makeNote("poly", uid++, "ride_bell", t, 96, ts, "bell", 200));
    }
  }

  // 7. Polymeter (5-sixteenth or 7-sixteenth repeating accent cycle across barlines)
  if (tech.polymeter) {
    const cycleTicks = 5 * 240; // 5/16 cycle against parent meter
    for (let t = 0; t < maxTick; t += cycleTicks) {
      if (!hasInstrumentNear("kick", t, 40)) {
        notes.push(makeNote("pmet", uid++, "kick", t, 114, ts, "accent", 180));
      }
      if (t + 480 < maxTick) {
        notes.push(makeNote("pmetc", uid++, "splash", t, 90, ts, "hit", 220));
      }
    }
  }

  // 8. Metric modulation (dotted-8th / 3-sixteenth pulse feel in final 2 bars)
  if (tech.metricModulation && bars >= 2) {
    const modStart = Math.floor(bars / 2) * barTicks;
    for (let t = modStart; t < maxTick; t += 720) {
      notes.push(makeNote("mmod", uid++, "ride_bell", t, 108, ts, "bell", 220));
      if (t + 360 < maxTick) {
        notes.push(makeNote("mmodk", uid++, "kick", t, 112, ts, "hit", 180));
      }
    }
  }

  // 9. Double-kick bursts (tight 16th/32nd kick clusters leading into beats)
  if (tech.doubleKickBursts) {
    const burstStep = config.bpm > 175 ? 240 : 120;
    for (let bar = 1; bar <= bars; bar++) {
      const anchor = barAndOffsetToTick(bar, Math.max(0, barTicks - burstStep * 4), ts);
      for (let i = 0; i < 4; i++) {
        const tick = anchor + i * burstStep;
        if (tick < maxTick && !hasInstrumentNear("kick", tick, 30)) {
          notes.push(makeNote("dk", uid++, "kick", tick, 112 - (i % 2) * 8, ts, "hit", 120));
        }
      }
    }
  }

  // 10. Blast beats (alternating or hammer 16th/8th snare + cymbal + kick)
  if (tech.blastBeats) {
    const step = config.bpm >= 180 ? 240 : 120;
    const blastStart = bars >= 2 ? barTicks : 0;
    const blastEnd = Math.min(maxTick, blastStart + barTicks);
    notes = notes.filter((n) => n.startTick < blastStart || n.startTick >= blastEnd);
    let toggle = 0;
    for (let t = blastStart; t < blastEnd; t += step) {
      notes.push(makeNote("blstk", uid++, "kick", t, 118, ts, "hit", 100));
      if (toggle % 2 === 0) {
        notes.push(makeNote("blstc", uid++, "ride_bell", t, 110, ts, "bell", 120));
      } else {
        notes.push(makeNote("blsts", uid++, "snare", t, 116, ts, "accent", 120));
      }
      toggle++;
    }
  }

  // 11. Triplets (8th-note triplet accents)
  if (tech.triplets) {
    for (let bar = 1; bar <= bars; bar++) {
      const start = barAndOffsetToTick(bar, Math.max(0, barTicks - PPQN), ts);
      for (let i = 0; i < 3; i++) {
        const tick = start + i * 320;
        if (tick < maxTick) {
          notes.push(makeNote("trip", uid++, i === 0 ? "snare" : "tom_high", tick, 102, ts, "hit", 160));
        }
      }
    }
  }

  // 12. Quintuplets (5-note beat phrasing = 192 ticks per hit, exact at 960 PPQN!)
  if (tech.quintuplets) {
    for (let bar = 1; bar <= bars; bar++) {
      const beatStart = barAndOffsetToTick(bar, Math.max(0, barTicks - PPQN), ts);
      const voices: InstrumentId[] = ["snare", "tom_high", "tom_mid", "tom_floor", "kick"];
      for (let i = 0; i < 5; i++) {
        const tick = beatStart + i * 192;
        if (tick < maxTick) {
          notes.push(makeNote("quint", uid++, voices[i], tick, 96 + (i === 0 ? 18 : 0), ts, i === 0 ? "accent" : "hit", 150));
        }
      }
    }
  }

  // 13. Sextuplets (6-note beat phrasing = 160 ticks per hit, exact at 960 PPQN!)
  if (tech.sextuplets) {
    for (let bar = 1; bar <= bars; bar++) {
      const beatStart = barAndOffsetToTick(bar, Math.max(0, barTicks - PPQN), ts);
      const voices: InstrumentId[] = ["snare", "snare", "tom_high", "tom_mid", "kick", "kick"];
      for (let i = 0; i < 6; i++) {
        const tick = beatStart + i * 160;
        if (tick < maxTick) {
          notes.push(makeNote("sext", uid++, voices[i], tick, i === 0 ? 114 : 92, ts, i === 0 ? "accent" : "hit", 130));
        }
      }
    }
  }

  // 14. Hi-hat openings (musical bark on offbeat 8th before snare or bar end)
  if (tech.hiHatOpenings) {
    for (let bar = 1; bar <= bars; bar++) {
      const openOffsets = [720, Math.max(0, barTicks - 480)];
      for (const off of openOffsets) {
        if (off >= barTicks) continue;
        const tick = barAndOffsetToTick(bar, off, ts);
        notes = notes.filter((n) => !(n.instrument === "hihat_closed" && Math.abs(n.startTick - tick) <= 40));
        notes.push(makeNote("hho", uid++, "hihat_open", tick, 102, ts, "open", 240));
        // Close crisp with hi-hat chick on next 8th if within groove
        if (tick + 240 < maxTick) {
          notes.push(makeNote("hhc", uid++, "hihat_closed", tick + 240, 86, ts, "closed", 160));
        }
      }
    }
  }

  // 15. Hi-hat pedal articulations (left-foot chick on beats 2 & 4 or offbeats when hands are on ride/toms)
  if (tech.hiHatPedalArticulations) {
    for (let bar = 1; bar <= bars; bar++) {
      for (let off = 960; off < barTicks; off += 1920) {
        const tick = barAndOffsetToTick(bar, off, ts);
        if (!hasInstrumentNear("hihat_pedal", tick, 40)) {
          notes.push(makeNote("hhp", uid++, "hihat_pedal", tick, 82, ts, "pedal", 150));
        }
      }
    }
  }

  // 16. Ride bell accents (syncopated bell punctuation on offbeats)
  if (tech.rideBellAccents) {
    for (let bar = 1; bar <= bars; bar++) {
      for (const off of [480, 1440, 2400, 3360]) {
        if (off >= barTicks) continue;
        const tick = barAndOffsetToTick(bar, off, ts);
        notes.push(makeNote("rbl", uid++, "ride_bell", tick, 110, ts, "bell", 220));
      }
    }
  }

  // 17. Cymbal choking (only emit choke articulation when supported or explicitly enabled)
  if (tech.cymbalChoking) {
    for (let bar = 1; bar <= bars; bar++) {
      if (bar % 2 === 0 || bars === 1) {
        const tick = barAndOffsetToTick(bar, 0, ts);
        notes.push(
          makeNote(
            "chk",
            uid++,
            "crash_1",
            tick,
            118,
            ts,
            config.chokeSupported !== false ? "choke" : "accent",
            180
          )
        );
      }
    }
  }

  // 18. Tom grooves (tribal/modern floor & rack tom groove weaving)
  if (tech.tomGrooves) {
    notes = notes.filter((n) => n.instrument !== "hihat_closed" && n.instrument !== "hihat_open");
    for (let bar = 1; bar <= bars; bar++) {
      for (let off = 0; off < barTicks; off += 240) {
        const tick = barAndOffsetToTick(bar, off, ts);
        const step = Math.round(off / 240);
        if (step % 4 === 0) {
          notes.push(makeNote("tomg", uid++, "tom_floor", tick, 108, ts, "accent", 240));
        } else if (step % 4 === 2) {
          notes.push(makeNote("tomg", uid++, "tom_mid", tick, 92, ts, "hit", 200));
        } else if (step % 8 === 7) {
          notes.push(makeNote("tomg", uid++, "tom_high", tick, 96, ts, "hit", 200));
        }
      }
    }
  }

  // 19. Paradiddles (R-L-R-R L-R-L-L orchestration between hi-hat/ride and snare ghosts!)
  if (tech.paradiddles) {
    // R=hihat_closed/ride, L=snare (accent on 1 and 5, ghosts on unaccented L)
    const sticking: Array<"R" | "L"> = ["R", "L", "R", "R", "L", "R", "L", "L"];
    notes = notes.filter(
      (n) => n.instrument !== "hihat_closed" && n.articulation !== "ghost"
    );
    for (let bar = 1; bar <= bars; bar++) {
      const steps = Math.floor(barTicks / 240);
      for (let s = 0; s < steps; s++) {
        const hand = sticking[s % 8];
        const tick = barAndOffsetToTick(bar, s * 240, ts);
        const isAccent = s % 4 === 0;
        if (hand === "R") {
          notes.push(makeNote("paraR", uid++, "hihat_closed", tick, isAccent ? 108 : 74, ts, "closed", 160));
        } else {
          notes.push(
            makeNote(
              "paraL",
              uid++,
              "snare",
              tick,
              isAccent ? 114 : 38,
              ts,
              isAccent ? "accent" : "ghost",
              160
            )
          );
        }
      }
    }
  }

  // 20. Flam rudiments (grace note 45 ticks before major snare accents)
  if (tech.flamRudiments) {
    const flams: DrumNote[] = [];
    for (const n of notes) {
      if ((n.instrument === "snare" || n.instrument === "snare_rimshot") && n.velocity >= 100 && n.startTick >= 60) {
        flams.push(
          makeNote("flam", uid++, "snare", n.startTick - 45, Math.max(32, Math.round(n.velocity * 0.48)), ts, "flam", 100)
        );
      }
    }
    notes.push(...flams);
  }

  // 21. Drag rudiments (double grace-note ruff 90 & 45 ticks before backbeat snare)
  if (tech.dragRudiments) {
    const drags: DrumNote[] = [];
    for (const n of notes) {
      if (n.instrument === "snare" && n.velocity >= 105 && n.startTick >= 100 && rng.chance(0.75)) {
        drags.push(makeNote("drg1", uid++, "snare", n.startTick - 90, 34, ts, "drag", 80));
        drags.push(makeNote("drg2", uid++, "snare", n.startTick - 45, 42, ts, "drag", 80));
      }
    }
    notes.push(...drags);
  }

  // 22. Linear drumming (strictly ONE limb/voice per subdivision — classic Gadd/Garibaldi/Prog style!)
  if (tech.linearDrumming) {
    const bySlot = new Map<number, DrumNote>();
    const sorted = [...notes].sort((a, b) => b.velocity - a.velocity);
    for (const n of sorted) {
      const slot = Math.round(n.startTick / 120) * 120;
      if (!bySlot.has(slot)) {
        bySlot.set(slot, n);
      }
    }
    notes = Array.from(bySlot.values());
  }

  // 23. Shuffles & Swing (applies triplet shuffle shift when shuffle toggle or swing > 0)
  const effectiveSwing = tech.shuffles ? Math.max(66, config.swing) : config.swing;
  if (effectiveSwing > 0) {
    const swingUnit: 240 | 480 =
      tech.shuffles || config.genre === "blues" || config.genre === "jazz_fusion" ? 480 : 240;
    notes = notes.map((n) => {
      const shift = computeSwingShift(n.startTick, effectiveSwing, swingUnit);
      if (shift === 0) return n;
      const shifted = Math.min(maxTick - 1, n.startTick + shift);
      const { bar } = tickToBarAndOffset(shifted, ts);
      return { ...n, bar, startTick: shifted };
    });
  }

  return notes.sort((a, b) => a.startTick - b.startTick);
}
