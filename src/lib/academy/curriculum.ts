import { Articulation, DrumNote, Groove, InstrumentId, TimeSignature } from "../types/music";
import { PPQN } from "../music/constants";
import { barAndOffsetToTick } from "../music/timing";

export interface AcademyLesson {
  id: string;
  title: string;
  category:
    | "Foundations"
    | "Feel & Pocket"
    | "Advanced Rhythm"
    | "Composition & Bass";
  difficulty: "Intermediate" | "Advanced" | "Master";
  summary: string;
  theoryBreakdown: string[];
  bassistTip: string;
  sd3Tip: string;
  practiceExercises: Array<{
    title: string;
    bpmTarget: string;
    instructions: string;
  }>;
  /** Basic / robotic MIDI groove for Simple vs. Expressive comparison */
  simpleGroove: Groove;
  /** Advanced expressive MIDI groove demonstrating mastery */
  expressiveGroove: Groove;
  comparisonNotes: string[];
}

function buildLessonGroove(
  id: string,
  name: string,
  bpm: number,
  ts: TimeSignature,
  bars: number,
  raw: Array<[number, InstrumentId, number, number, Articulation?, number?]>,
  description: string
): Groove {
  const now = "2026-01-01T00:00:00.000Z";
  const notes: DrumNote[] = raw.map(([bar, instrument, tickInBar, velocity, articulation, offset], idx) => ({
    id: `${id}-n-${idx}`,
    instrument,
    bar,
    startTick: barAndOffsetToTick(bar, tickInBar, ts),
    durationTicks: 200,
    velocity,
    articulation: articulation ?? "hit",
    timingOffset: offset ?? 0,
  }));

  return {
    id,
    name,
    genre: "academy",
    bpm,
    timeSignature: ts,
    bars,
    ppqn: PPQN,
    notes,
    tags: ["academy", `${bpm}bpm`, `${ts.numerator}/${ts.denominator}`],
    favorite: false,
    collectionId: null,
    createdAt: now,
    updatedAt: now,
    source: "academy",
    description,
  };
}

const TS_4_4: TimeSignature = { numerator: 4, denominator: 4 };
const TS_7_8: TimeSignature = { numerator: 7, denominator: 8 };
const TS_5_4: TimeSignature = { numerator: 5, denominator: 4 };
const TS_12_8: TimeSignature = { numerator: 12, denominator: 8 };

export const ACADEMY_LESSONS: AcademyLesson[] = [
  {
    id: "rhythm-theory",
    title: "Rhythm Theory & Subdivision Hierarchy",
    category: "Foundations",
    difficulty: "Intermediate",
    summary:
      "Master the 960 PPQN grid: how quarters, 8ths, 16ths, triplets, quintuplets, and sextuplets nest and create rhythmic tension.",
    theoryBreakdown: [
      "A 960 PPQN clock divides cleanly into straight 16ths (240 ticks), 8th triplets (320 ticks), quintuplets (192 ticks), and sextuplets (160 ticks) with zero rounding error.",
      "Strong beats (1 & 3) establish pulse; backbeats (2 & 4) establish groove; offbeat 'e' and 'a' 16ths create forward propulsion.",
      "Controlling dynamic hierarchy (Accent > Downbeat > Upbeat > Ghost) turns flat grid notes into phrasing.",
    ],
    bassistTip:
      "Think of 16th-note subdivisions as a continuous grid under your fretting hand — muting dead notes on the 'e' and 'a' mirrors snare ghost notes.",
    sd3Tip:
      "Superior Drummer 3 uses 6–12 distinct velocity layers per drum. Programming everything at velocity 127 triggers only the loudest layer and sounds robotic.",
    practiceExercises: [
      {
        title: "Subdivision Pyramid",
        bpmTarget: "85–110 BPM",
        instructions:
          "Load the Expressive example and solo the hi-hat + snare. Loop bar 1–2 and notice how accented downbeats contrast with softer 16th offbeats.",
      },
      {
        title: "Velocity Tier Sculpting",
        bpmTarget: "100 BPM",
        instructions:
          "In Drum Studio, pull all offbeat hi-hat velocities down by 25–30 points and compare the perceived groove lift immediately.",
      },
    ],
    simpleGroove: buildLessonGroove(
      "acad-rhythm-simple",
      "Rhythm Theory — Flat Quantized Grid",
      105,
      TS_4_4,
      2,
      [
        [1, "kick", 0, 120], [1, "kick", 1920, 120],
        [1, "snare", 960, 120], [1, "snare", 2880, 120],
        [1, "hihat_closed", 0, 110, "closed"], [1, "hihat_closed", 480, 110, "closed"],
        [1, "hihat_closed", 960, 110, "closed"], [1, "hihat_closed", 1440, 110, "closed"],
        [1, "hihat_closed", 1920, 110, "closed"], [1, "hihat_closed", 2400, 110, "closed"],
        [1, "hihat_closed", 2880, 110, "closed"], [1, "hihat_closed", 3360, 110, "closed"],
        [2, "kick", 0, 120], [2, "kick", 1920, 120],
        [2, "snare", 960, 120], [2, "snare", 2880, 120],
        [2, "hihat_closed", 0, 110, "closed"], [2, "hihat_closed", 480, 110, "closed"],
        [2, "hihat_closed", 960, 110, "closed"], [2, "hihat_closed", 1440, 110, "closed"],
        [2, "hihat_closed", 1920, 110, "closed"], [2, "hihat_closed", 2400, 110, "closed"],
        [2, "hihat_closed", 2880, 110, "closed"], [2, "hihat_closed", 3360, 110, "closed"],
      ],
      "Static velocities with zero dynamic contour or ghost phrasing."
    ),
    expressiveGroove: buildLessonGroove(
      "acad-rhythm-exp",
      "Rhythm Theory — Sculpted Dynamic Hierarchy",
      105,
      TS_4_4,
      2,
      [
        [1, "kick", 0, 118, "accent", -2], [1, "kick", 1680, 96, "hit", 4], [1, "kick", 2400, 108, "hit", 0],
        [1, "snare", 960, 116, "accent", 7], [1, "snare", 1680, 34, "ghost", 6], [1, "snare", 2160, 38, "ghost", 5],
        [1, "snare", 2880, 118, "accent", 8], [1, "snare", 3600, 36, "ghost", 4],
        [1, "hihat_closed", 0, 104, "closed"], [1, "hihat_closed", 480, 72, "closed"],
        [1, "hihat_closed", 960, 96, "closed"], [1, "hihat_open", 1440, 94, "open"],
        [1, "hihat_closed", 1920, 102, "closed"], [1, "hihat_closed", 2400, 70, "closed"],
        [1, "hihat_closed", 2880, 96, "closed"], [1, "hihat_closed", 3360, 74, "closed"],
        [2, "kick", 0, 118, "accent", -2], [2, "kick", 720, 94, "hit", 3], [2, "kick", 2400, 110, "hit", 0],
        [2, "snare", 960, 116, "accent", 7], [2, "snare", 1680, 36, "ghost", 6],
        [2, "snare_rimshot", 2880, 121, "rimshot", 8], [2, "snare", 3360, 42, "ghost", 4],
        [2, "hihat_closed", 0, 104, "closed"], [2, "hihat_closed", 480, 72, "closed"],
        [2, "hihat_closed", 960, 96, "closed"], [2, "hihat_closed", 1440, 70, "closed"],
        [2, "hihat_closed", 1920, 102, "closed"], [2, "hihat_closed", 2400, 72, "closed"],
        [2, "hihat_closed", 2880, 94, "closed"], [2, "hihat_open", 3360, 96, "open"],
      ],
      "Dynamic hi-hat push-pull, velocity 34–42 ghost notes, open-hat bark, and laid-back snare pocket."
    ),
    comparisonNotes: [
      "Simple version hits every hi-hat at velocity 110; Expressive version alternates 104 downbeats vs. 70 upbeats.",
      "Snare backbeats sit +7–8 ticks behind the grid while downbeat kicks sit -2 ticks ahead for instant studio pocket.",
      "Soft ghost notes (vel 34–42) connect the syncopated kicks without competing with the main snare crack.",
    ],
  },
  {
    id: "drum-rudiments",
    title: "Drum Rudiments Orchestrated on the Kit",
    category: "Foundations",
    difficulty: "Intermediate",
    summary:
      "Transform Paradiddles (RLRR LRLL), Flams, and Drags from snare-pad exercises into killer funk, fusion, and prog-metal grooves.",
    theoryBreakdown: [
      "Single Paradiddle (R-L-R-R L-R-L-L) placed with Right Hand on Hi-Hat/Ride Bell and Left Hand on Snare creates instant linear-like flow.",
      "Flams place a quiet grace note ~35–55 ticks before the primary accent, thickening backbeats and tom punches.",
      "Drags (double grace notes) add vintage soul, blues, and fusion bounce leading into beat 2 or 4.",
    ],
    bassistTip:
      "Paradiddle grooves leave a predictable accent on 1 and 3 while swirling 16ths fill the middle — anchor your bass to the kick accents!",
    sd3Tip:
      "In Superior Drummer 3 Core/Metal profiles, map `flam` (MIDI 68) and `drag` (MIDI 66) or use tight grace notes at velocity 35–48.",
    practiceExercises: [
      {
        title: "Groove Paradiddle Orchestration",
        bpmTarget: "92–115 BPM",
        instructions:
          "Load the Expressive paradiddle groove and inspect how Right Hand stays on Hi-Hat while Left Hand whispers ghosts and cracks beat 2 & 4.",
      },
    ],
    simpleGroove: buildLessonGroove(
      "acad-rud-simple",
      "Rudiments — Straight Unaccented 16ths",
      98,
      TS_4_4,
      1,
      Array.from({ length: 16 }, (_, i) => [
        1,
        i % 2 === 0 ? "hihat_closed" : "snare",
        i * 240,
        96,
        i % 2 === 0 ? "closed" : "hit",
      ]) as Array<[number, InstrumentId, number, number, Articulation?]>,
      "Alternating R-L-R-L without paradiddle sticking or dynamic separation."
    ),
    expressiveGroove: buildLessonGroove(
      "acad-rud-exp",
      "Rudiments — Groove Paradiddle (RLRR LRLL) + Flam",
      98,
      TS_4_4,
      1,
      [
        [1, "kick", 0, 118], [1, "kick", 1440, 104], [1, "kick", 2400, 110],
        // R L R R  L R L L  R L R R  L R L L
        [1, "hihat_closed", 0, 108, "closed"],
        [1, "snare", 240, 36, "ghost"],
        [1, "hihat_closed", 480, 82, "closed"],
        [1, "hihat_closed", 720, 66, "closed"],
        [1, "snare", 915, 42, "flam"],
        [1, "snare", 960, 118, "accent"],
        [1, "hihat_closed", 1200, 74, "closed"],
        [1, "snare", 1440, 34, "ghost"],
        [1, "snare", 1680, 40, "ghost"],
        [1, "hihat_closed", 1920, 104, "closed"],
        [1, "snare", 2160, 36, "ghost"],
        [1, "hihat_closed", 2400, 84, "closed"],
        [1, "hihat_open", 2640, 92, "open"],
        [1, "snare", 2880, 120, "accent"],
        [1, "hihat_closed", 3120, 74, "closed"],
        [1, "snare", 3360, 36, "ghost"],
        [1, "snare", 3600, 46, "ghost"],
      ],
      "Classic David Garibaldi / Steve Gadd style RLRR LRLL groove with ghosted left-hand doubles and flam accent."
    ),
    comparisonNotes: [
      "Double strokes (RR and LL) naturally decay in velocity (82→66 on hats, 34→40 crescendo on ghosts).",
      "A 45-tick grace flam before beat 2 adds live acoustic weight.",
    ],
  },
  {
    id: "pocket",
    title: "Pocket: Ahead vs. Behind the Beat",
    category: "Feel & Pocket",
    difficulty: "Intermediate",
    summary:
      "Learn why moving the snare by just 8–16 milliseconds changes an entire song from frantic rock to deep neo-soul pocket.",
    theoryBreakdown: [
      "At 100 BPM and 960 PPQN, 1 tick equals 0.625 ms. A +14 tick snare delay is ~9ms — felt deeply in the chest rather than heard as 'late'.",
      "Kick slightly on/ahead of the beat (-2 to 0 ticks) paired with a laid-back snare (+10 to +18 ticks) creates wide, head-nodding pocket.",
      "Metal and djent narrow that gap to ±3 ticks so fast double-kick and tight palm-muted bass riffs stay razor crisp.",
    ],
    bassistTip:
      "As a bassist, match your pluck transient to the kick's pocket while letting your note release kiss the snare's backbeat.",
    sd3Tip:
      "Use the Velocity & Timing Offset Editor underneath GrooveLab's sequencer to nudge individual snare hits +10 to +16 ticks before exporting to REAPER.",
    practiceExercises: [
      {
        title: "Micro-Timing Pocket A/B",
        bpmTarget: "88 BPM",
        instructions:
          "Compare Simple (0 tick offset) vs. Expressive (+14 tick laid-back snare, +8 tick hats) at 88 BPM.",
      },
    ],
    simpleGroove: buildLessonGroove(
      "acad-pocket-simple",
      "Pocket — Rigid 0ms Quantized R&B",
      88,
      TS_4_4,
      1,
      [
        [1, "kick", 0, 114], [1, "kick", 1680, 110], [1, "kick", 2400, 112],
        [1, "snare", 960, 114], [1, "snare", 2880, 114],
        [1, "hihat_closed", 0, 88, "closed"], [1, "hihat_closed", 480, 88, "closed"],
        [1, "hihat_closed", 960, 88, "closed"], [1, "hihat_closed", 1440, 88, "closed"],
        [1, "hihat_closed", 1920, 88, "closed"], [1, "hihat_closed", 2400, 88, "closed"],
        [1, "hihat_closed", 2880, 88, "closed"], [1, "hihat_closed", 3360, 88, "closed"],
      ],
      "Rigid 0-tick quantized R&B beat."
    ),
    expressiveGroove: buildLessonGroove(
      "acad-pocket-exp",
      "Pocket — Deep Neo-Soul Micro-Timing",
      88,
      TS_4_4,
      1,
      [
        [1, "kick", 0, 116, "accent", -2], [1, "kick", 1680, 102, "hit", 6], [1, "kick", 2400, 110, "hit", 2],
        [1, "snare", 960, 112, "accent", 16], [1, "snare", 1440, 32, "ghost", 10],
        [1, "snare", 2880, 115, "accent", 18], [1, "snare", 3600, 36, "ghost", 12],
        [1, "hihat_closed", 0, 92, "closed", 4], [1, "hihat_closed", 480, 64, "closed", 12],
        [1, "hihat_closed", 960, 86, "closed", 8], [1, "hihat_open", 1440, 82, "open", 14],
        [1, "hihat_closed", 1920, 90, "closed", 5], [1, "hihat_closed", 2400, 62, "closed", 14],
        [1, "hihat_closed", 2880, 86, "closed", 10], [1, "hihat_closed", 3360, 66, "closed", 12],
      ],
      "Snare laid back +16–18 ticks, swung offbeat hi-hats, soft ghost pickups."
    ),
    comparisonNotes: [
      "Zero change to the core kick/snare beats — the massive groove transformation comes purely from micro-timing (+16 ticks on snare) and hi-hat dynamics.",
    ],
  },
  {
    id: "swing",
    title: "Swing, Shuffle & Triplet Elasticity",
    category: "Feel & Pocket",
    difficulty: "Intermediate",
    summary:
      "Understand the spectrum from 54% funk bounce to 66.7% triplet blues shuffle and 72% hard jazz swing.",
    theoryBreakdown: [
      "Straight 8ths split a beat 50/50 (480 + 480 ticks). True triplet shuffle splits it 66.7/33.3 (640 + 320 ticks).",
      "16th-note swing (54–62%) is the secret sauce of Funk Rock, Hip-Hop, and R&B without sounding like a literal shuffle.",
      "Feathering the kick softly on all four beats in jazz/blues keeps harmonic weight grounded under a dancing ride cymbal.",
    ],
    bassistTip:
      "Walking basslines and blues shuffles rely on matching the drummer's exact skip-note placement — listen to the ride cymbal's 'a' stroke!",
    sd3Tip:
      "Ride cymbal bow-to-edge velocity changes in SD3 shine on swung patterns when the quarter-note pulse sits 20 velocity points above the skip note.",
    practiceExercises: [
      {
        title: "Shuffle Groove Feel",
        bpmTarget: "92 BPM",
        instructions:
          "Load the 12/8 Blues Shuffle example and try adjusting BPM from 80 to 125 to hear how swing elasticity tightens at higher tempos.",
      },
    ],
    simpleGroove: buildLessonGroove(
      "acad-swing-simple",
      "Swing — Straight 8ths (No Swing)",
      96,
      TS_4_4,
      1,
      [
        [1, "kick", 0, 110], [1, "kick", 1920, 110],
        [1, "snare", 960, 110], [1, "snare", 2880, 110],
        [1, "ride", 0, 96], [1, "ride", 480, 96], [1, "ride", 960, 96], [1, "ride", 1440, 96],
        [1, "ride", 1920, 96], [1, "ride", 2400, 96], [1, "ride", 2880, 96], [1, "ride", 3360, 96],
      ],
      "Straight 50/50 ride pulse."
    ),
    expressiveGroove: buildLessonGroove(
      "acad-swing-exp",
      "Swing — Expressive 12/8 Blues & Jazz Shuffle",
      96,
      TS_12_8,
      1,
      [
        [1, "kick", 0, 108], [1, "kick", 2880, 104], [1, "kick", 5280, 90],
        [1, "snare", 1440, 110, "accent"], [1, "snare", 2400, 38, "ghost"],
        [1, "snare", 4320, 112, "accent"], [1, "snare", 5280, 42, "ghost"],
        [1, "hihat_pedal", 1440, 82, "pedal"], [1, "hihat_pedal", 4320, 82, "pedal"],
        [1, "ride", 0, 102], [1, "ride", 960, 74],
        [1, "ride", 1440, 98], [1, "ride", 2400, 72],
        [1, "ride", 2880, 102], [1, "ride", 3840, 76],
        [1, "ride", 4320, 98], [1, "ride", 5280, 72],
      ],
      "Authentic 12/8 triplet shuffle with left-foot hi-hat pedal on beats 2 & 4 and triplet snare ghosts."
    ),
    comparisonNotes: [
      "Moving into a 12/8 triplet grid with 2-and-4 pedal hi-hat transforms a flat pattern into a breathing shuffle.",
    ],
  },
  {
    id: "syncopation",
    title: "Syncopation & Anticipation",
    category: "Feel & Pocket",
    difficulty: "Intermediate",
    summary:
      "Create irresistible forward pull by anticipating downbeats and placing kick/snare accents on weak 8th and 16th subdivisions.",
    theoryBreakdown: [
      "Anticipation shifts a strong chord/kick hit one 8th or 16th early (e.g., landing on the 'a' of beat 4 before bar 2).",
      "Keep at least one voice (hi-hat or backbeat) steady so the listener perceives syncopation as tension rather than getting lost.",
    ],
    bassistTip:
      "Funk and Latin rock bass riffs thrive on beat 2& and 4& anticipations — lock your slap pop or root accent to those exact ticks.",
    sd3Tip:
      "Accented syncopated kicks benefit from slightly lower velocity (95–108) on the pickup note leading into a full-power (120) anchor hit.",
    practiceExercises: [
      {
        title: "16th-Note Kick Anticipation",
        bpmTarget: "106 BPM",
        instructions:
          "Load the Expressive Funk Syncopation groove and notice how kicks land on 'a' of 1 and 'a' of 2 while snare locks 2 & 4.",
      },
    ],
    simpleGroove: buildLessonGroove(
      "acad-sync-simple",
      "Syncopation — On-Beat Four-Square Rock",
      106,
      TS_4_4,
      1,
      [
        [1, "kick", 0, 114], [1, "kick", 1920, 114],
        [1, "snare", 960, 114], [1, "snare", 2880, 114],
        [1, "hihat_closed", 0, 94, "closed"], [1, "hihat_closed", 480, 78, "closed"],
        [1, "hihat_closed", 960, 94, "closed"], [1, "hihat_closed", 1440, 78, "closed"],
        [1, "hihat_closed", 1920, 94, "closed"], [1, "hihat_closed", 2400, 78, "closed"],
        [1, "hihat_closed", 2880, 94, "closed"], [1, "hihat_closed", 3360, 78, "closed"],
      ],
      "Predictable on-beat kick placement."
    ),
    expressiveGroove: buildLessonGroove(
      "acad-sync-exp",
      "Syncopation — Anticipated Funk-Rock Pocket",
      106,
      TS_4_4,
      1,
      [
        [1, "kick", 0, 118], [1, "kick", 720, 104], [1, "kick", 1680, 110], [1, "kick", 2640, 108], [1, "kick", 3600, 102],
        [1, "snare", 960, 118, "accent"], [1, "snare", 2160, 38, "ghost"], [1, "snare_rimshot", 2880, 120, "rimshot"],
        [1, "hihat_closed", 0, 100, "closed"], [1, "hihat_closed", 480, 76, "closed"],
        [1, "hihat_closed", 960, 96, "closed"], [1, "hihat_open", 1440, 96, "open"],
        [1, "hihat_closed", 1920, 100, "closed"], [1, "hihat_closed", 2400, 74, "closed"],
        [1, "hihat_closed", 2880, 96, "closed"], [1, "hihat_open", 3360, 92, "open"],
      ],
      "Anticipated 16th-note kicks pushing into beats 2, 3, 4, and bar 1."
    ),
    comparisonNotes: [
      "Moving beat-3 kick earlier to the 'a' of 2 (tick 1680) creates immediate kinetic momentum.",
    ],
  },
  {
    id: "polyrhythms",
    title: "Polyrhythms (3:2, 4:3 & 5:4)",
    category: "Advanced Rhythm",
    difficulty: "Advanced",
    summary:
      "Stack two contrasting pulse divisions inside the same barline — essential for Progressive Metal, Tool, Animals As Leaders, and Jazz Fusion.",
    theoryBreakdown: [
      "A 3:2 polyrhythm fits 3 evenly spaced hits (every 640 ticks) inside the span of 2 quarter notes (1920 ticks).",
      "A 5:4 quintuplet groove fits 5 evenly spaced hits (192 ticks each) per beat against a steady quarter-note foot pulse.",
      "Always anchor one limb cleanly on the parent pulse so the cross-rhythm creates hypnotic friction instead of chaos.",
    ],
    bassistTip:
      "Play a 3-note bass ostinato over a 4/4 half-time drum backbeat to feel how the tension resolves cleanly at the cycle boundary.",
    sd3Tip:
      "Give the polyrhythmic voice a distinct timbre (like Ride Bell MIDI 53 or Splash MIDI 55) so it cuts clearly through dense guitars.",
    practiceExercises: [
      {
        title: "3-Over-2 Ride Bell Layering",
        bpmTarget: "110 BPM",
        instructions:
          "Load the Expressive 3:2 polyrhythm and mute everything except Kick and Ride Bell to hear the 'pass the goddamn butter' 3:2 cadence.",
      },
    ],
    simpleGroove: buildLessonGroove(
      "acad-poly-simple",
      "Polyrhythm — Straight 4/4 Reference",
      112,
      TS_4_4,
      1,
      [
        [1, "kick", 0, 116], [1, "kick", 1920, 114],
        [1, "snare", 960, 116], [1, "snare", 2880, 116],
        [1, "ride_bell", 0, 102, "bell"], [1, "ride_bell", 960, 96, "bell"],
        [1, "ride_bell", 1920, 102, "bell"], [1, "ride_bell", 2880, 96, "bell"],
      ],
      "Straight 4:4 quarter-note reference."
    ),
    expressiveGroove: buildLessonGroove(
      "acad-poly-exp",
      "Polyrhythm — 3:2 Ride Bell Over Half-Time Prog Groove",
      112,
      TS_4_4,
      1,
      [
        [1, "kick", 0, 120], [1, "kick", 1280, 110], [1, "kick", 2560, 112],
        [1, "snare_rimshot", 1920, 122, "rimshot"],
        [1, "snare", 960, 38, "ghost"], [1, "snare", 3360, 42, "ghost"],
        // 3:2 quarter-note triplet pulse across 4/4 (every 640 ticks!)
        [1, "ride_bell", 0, 110, "bell"],
        [1, "ride_bell", 640, 98, "bell"],
        [1, "ride_bell", 1280, 104, "bell"],
        [1, "ride_bell", 1920, 110, "bell"],
        [1, "ride_bell", 2560, 98, "bell"],
        [1, "ride_bell", 3200, 104, "bell"],
        [1, "hihat_pedal", 960, 78, "pedal"],
        [1, "hihat_pedal", 2880, 78, "pedal"],
      ],
      "True 3-over-2 quarter-note triplet Ride Bell pulse (640-tick spacing) layered over a steady 4/4 half-time snare & pedal hat."
    ),
    comparisonNotes: [
      "Ride Bell strikes every 640 ticks (6 evenly spaced hits across 3840 ticks) while Snare + Pedal Hat hold strict 4/4.",
    ],
  },
  {
    id: "polymeter",
    title: "Polymeter & Djent Barline Phrasing",
    category: "Advanced Rhythm",
    difficulty: "Master",
    summary:
      "Build hypnotic Meshuggah/Periphery-style polymeters: a 5/16 or 7/16 kick riff cycling continuously underneath a rock-solid 4/4 backbeat.",
    theoryBreakdown: [
      "Unlike polyrhythm (different speeds in the same bar), polymeter uses the SAME subdivision speed (16ths) grouped in different cycle lengths (e.g., 5/16 inside 4/4).",
      "The right hand (China/Hi-Hat) and snare on beat 3 keep listeners headbanging in 4/4 while the kick & bass rifle through shifting 5-step cycles.",
      "Across 4 bars of 4/4 (64 sixteenths), a 5-step riff cycles 12 times with a 4-step turnaround truncation at the end of bar 4.",
    ],
    bassistTip:
      "This is peak bassist-drummer synergy: lock your low-B / drop-tuned djent chugs 100% identically to the polymetric kick hits.",
    sd3Tip:
      "Use the SD3 Metal/Prog profile with China (MIDI 52), tight kick dynamics (vel 114–122), and minimal timing jitter (3–5 ticks).",
    practiceExercises: [
      {
        title: "5/16 Kick Cycle Over 4/4 China",
        bpmTarget: "130 BPM",
        instructions:
          "Load the 2-bar Polymeter example and watch the green Kick notes shift relative to beat 1 on bar 2 while the China stays locked on quarter notes.",
      },
    ],
    simpleGroove: buildLessonGroove(
      "acad-pmet-simple",
      "Polymeter — Straight 4/4 Breakdown",
      130,
      TS_4_4,
      2,
      [
        [1, "kick", 0, 120], [1, "kick", 480, 114], [1, "kick", 960, 116], [1, "kick", 2880, 118],
        [1, "snare_rimshot", 1920, 122, "rimshot"],
        [1, "china", 0, 112], [1, "china", 960, 108], [1, "china", 1920, 112], [1, "china", 2880, 108],
        [2, "kick", 0, 120], [2, "kick", 480, 114], [2, "kick", 960, 116], [2, "kick", 2880, 118],
        [2, "snare_rimshot", 1920, 122, "rimshot"],
        [2, "china", 0, 112], [2, "china", 960, 108], [2, "china", 1920, 112], [2, "china", 2880, 108],
      ],
      "Symmetrical 4/4 breakdown repeating identically on bar 2."
    ),
    expressiveGroove: buildLessonGroove(
      "acad-pmet-exp",
      "Polymeter — 5/16 Djent Kick Cycle Over 4/4 China",
      130,
      TS_4_4,
      2,
      [
        // Steady 4/4 China + Half-time snare on beat 3 both bars
        [1, "china", 0, 112], [1, "china", 960, 106], [1, "china", 1920, 112], [1, "china", 2880, 106],
        [1, "snare_rimshot", 1920, 124, "rimshot"],
        [2, "china", 0, 112], [2, "china", 960, 106], [2, "china", 1920, 112], [2, "china", 2880, 106],
        [2, "snare_rimshot", 1920, 124, "rimshot"],
        // Continuous 5-sixteenth cycle (steps 0, 2 of every 5 sixteenths = ticks 0, 480, 1200, 1680, 2400, 2880, 3600 | bar2: 240, 960, 1440, 2160, 2640, 3360)
        [1, "kick", 0, 122], [1, "kick", 480, 112],
        [1, "kick", 1200, 120], [1, "kick", 1680, 110],
        [1, "kick", 2400, 120], [1, "kick", 2880, 112],
        [1, "kick", 3600, 122],
        [2, "kick", 240, 112], [2, "kick", 960, 120],
        [2, "kick", 1440, 112], [2, "kick", 2160, 120],
        [2, "kick", 2640, 112], [2, "kick", 3360, 122],
        [2, "snare", 720, 36, "ghost"], [2, "snare", 3120, 40, "ghost"],
      ],
      "5/16 polymetric kick pattern crossing the barline against rock-solid 4/4 China and beat-3 snare."
    ),
    comparisonNotes: [
      "Notice how bar 2 doesn't restart the kick on beat 1 — the 5/16 motif crosses the barline on the last 16th of bar 1 (tick 3600)!",
    ],
  },
  {
    id: "odd-meters",
    title: "Odd Meters (5/4, 7/8, 9/8, 11/8)",
    category: "Advanced Rhythm",
    difficulty: "Advanced",
    summary:
      "Make odd time signatures feel natural and head-nodding by grouping them into intuitive 2s and 3s (e.g., 7/8 = 2+2+3 or 3+2+2).",
    theoryBreakdown: [
      "Never count 1-2-3-4-5-6-7 robotically; feel 7/8 as 'SHORT-SHORT-LONG' (2+2+3) or 'LONG-SHORT-SHORT' (3+2+2).",
      "Place snare backbeats at natural subdivision anchor points (e.g., 8th-notes 3 and 6 in 7/8) so the groove dances.",
      "Pairing two bars of 7/8 creates a 14/8 phrase where bar 2 resolves the tension of bar 1.",
    ],
    bassistTip:
      "Outline each 2- or 3-eighth grouping with a root/fifth accent on the bass — the odd barline becomes effortless to feel.",
    sd3Tip:
      "GrooveLab exports exact MIDI Time Signature meta-events (e.g., 7/8) so REAPER's project timeline grid snaps cleanly on drag-and-drop.",
    practiceExercises: [
      {
        title: "7/8 Prog Groove (2+2+3 Feel)",
        bpmTarget: "126 BPM",
        instructions:
          "Load the 7/8 Expressive Groove and count '1-2, 1-2, 1-2-3' along with the ride bell accents.",
      },
    ],
    simpleGroove: buildLessonGroove(
      "acad-odd-simple",
      "Odd Meter — Basic 7/8 Count",
      124,
      TS_7_8,
      2,
      [
        [1, "kick", 0, 114], [1, "snare", 960, 112], [1, "kick", 1920, 112], [1, "snare", 2400, 112],
        [1, "hihat_closed", 0, 96, "closed"], [1, "hihat_closed", 480, 82, "closed"],
        [1, "hihat_closed", 960, 94, "closed"], [1, "hihat_closed", 1440, 82, "closed"],
        [1, "hihat_closed", 1920, 96, "closed"], [1, "hihat_closed", 2400, 82, "closed"], [1, "hihat_closed", 2880, 82, "closed"],
        [2, "kick", 0, 114], [2, "snare", 960, 112], [2, "kick", 1920, 112], [2, "snare", 2400, 112],
        [2, "hihat_closed", 0, 96, "closed"], [2, "hihat_closed", 480, 82, "closed"],
        [2, "hihat_closed", 960, 94, "closed"], [2, "hihat_closed", 1440, 82, "closed"],
        [2, "hihat_closed", 1920, 96, "closed"], [2, "hihat_closed", 2400, 82, "closed"], [2, "hihat_closed", 2880, 82, "closed"],
      ],
      "Plain 7/8 skeleton."
    ),
    expressiveGroove: buildLessonGroove(
      "acad-odd-exp",
      "Odd Meter — Flowing 7/8 (2+2+3) Prog Phrase",
      124,
      TS_7_8,
      2,
      [
        [1, "crash_1", 0, 114, "accent"], [1, "kick", 0, 120], [1, "kick", 1440, 108], [1, "kick", 1920, 114], [1, "kick", 2880, 104],
        [1, "snare", 960, 116, "accent"], [1, "snare", 1680, 36, "ghost"], [1, "snare_rimshot", 2400, 118, "rimshot"],
        [1, "ride_bell", 0, 108, "bell"], [1, "ride", 480, 78], [1, "ride_bell", 960, 104, "bell"],
        [1, "ride", 1440, 76], [1, "ride_bell", 1920, 108, "bell"], [1, "ride", 2400, 78], [1, "ride", 2880, 84],
        [2, "kick", 0, 118], [2, "kick", 720, 104], [2, "kick", 1920, 116],
        [2, "snare", 960, 116, "accent"], [2, "snare", 2400, 118, "accent"],
        [2, "tom_high", 2880, 104], [2, "tom_floor", 3120, 112],
        [2, "ride_bell", 0, 108, "bell"], [2, "ride", 480, 78], [2, "ride_bell", 960, 104, "bell"],
        [2, "ride", 1440, 76], [2, "ride_bell", 1920, 108, "bell"], [2, "ride", 2400, 78],
      ],
      "Expressive 7/8 grouped 2+2+3 with ride bell phrasing, ghost snare, and turnaround tom pickup."
    ),
    comparisonNotes: [
      "Ride bell accents highlight the 2+2+3 grouping (ticks 0, 960, 1920) while bar 2 ends with a 16th-note high-to-floor tom turnaround.",
    ],
  },
  {
    id: "metric-modulation",
    title: "Metric Modulation & Dotted-8th Illusions",
    category: "Advanced Rhythm",
    difficulty: "Master",
    summary:
      "Create dramatic tempo illusions without changing BPM by pivoting the primary cymbal pulse from straight quarters to dotted-8ths (3/16).",
    theoryBreakdown: [
      "Every 3 sixteenths (720 ticks) equals 4/3 of the original tempo — shifting the ride bell to dotted-8ths feels like accelerating 33%!",
      "Returning cleanly to beat 1 after 3 beats (4 dotted-8ths = 12 sixteenths) or after 3 full bars creates jaw-dropping prog transitions.",
    ],
    bassistTip:
      "Lock a 3-sixteenth bass ostinato to the modulated cymbal bell while trusting your internal quarter-note click for the drop back into bar 3.",
    sd3Tip:
      "Keep the modulated cymbal articulation bright (Ride Bell or China) so the illusion registers immediately in the mix.",
    practiceExercises: [
      {
        title: "Bar 1 Straight → Bar 2 Dotted-8th Pivot",
        bpmTarget: "118 BPM",
        instructions:
          "Loop the 2-bar Metric Modulation groove and turn on the Metronome so you hear the steady quarter pulse underneath the dotted-8th illusion.",
      },
    ],
    simpleGroove: buildLessonGroove(
      "acad-mmod-simple",
      "Metric Modulation — Unmodulated 4/4",
      118,
      TS_4_4,
      2,
      [
        [1, "kick", 0, 116], [1, "kick", 1920, 116], [1, "snare", 960, 116], [1, "snare", 2880, 116],
        [1, "ride_bell", 0, 102, "bell"], [1, "ride_bell", 960, 98, "bell"], [1, "ride_bell", 1920, 102, "bell"], [1, "ride_bell", 2880, 98, "bell"],
        [2, "kick", 0, 116], [2, "kick", 1920, 116], [2, "snare", 960, 116], [2, "snare", 2880, 116],
        [2, "ride_bell", 0, 102, "bell"], [2, "ride_bell", 960, 98, "bell"], [2, "ride_bell", 1920, 102, "bell"], [2, "ride_bell", 2880, 98, "bell"],
      ],
      "Straight quarter-note pulse across both bars."
    ),
    expressiveGroove: buildLessonGroove(
      "acad-mmod-exp",
      "Metric Modulation — Dotted-8th (3:4) Tempo Illusion",
      118,
      TS_4_4,
      2,
      [
        // Bar 1: solid 4/4 anchor
        [1, "kick", 0, 118], [1, "kick", 1920, 114], [1, "snare", 960, 116, "accent"], [1, "snare", 2880, 118, "accent"],
        [1, "ride_bell", 0, 106, "bell"], [1, "ride_bell", 960, 100, "bell"], [1, "ride_bell", 1920, 106, "bell"], [1, "ride_bell", 2880, 100, "bell"],
        // Bar 2: dotted-8th (every 720 ticks) pivot!
        [2, "ride_bell", 0, 112, "bell"], [2, "kick", 0, 118],
        [2, "ride_bell", 720, 108, "bell"], [2, "snare_rimshot", 720, 116, "rimshot"],
        [2, "ride_bell", 1440, 112, "bell"], [2, "kick", 1440, 118],
        [2, "ride_bell", 2160, 108, "bell"], [2, "snare_rimshot", 2160, 116, "rimshot"],
        [2, "ride_bell", 2880, 112, "bell"], [2, "kick", 2880, 116],
        [2, "tom_high", 3360, 106], [2, "tom_floor", 3600, 114],
      ],
      "Bar 2 pivots to a 720-tick (dotted-8th) kick/snare pulse creating a 157 BPM tempo illusion inside 118 BPM."
    ),
    comparisonNotes: [
      "Bar 2 places Kick-Snare-Kick-Snare every 720 ticks (dotted 8ths) before resolving back to bar 1 with a crisp tom turnaround.",
    ],
  },
  {
    id: "drum-fills",
    title: "Musical Drum Fills & Linear Phrasing",
    category: "Composition & Bass",
    difficulty: "Intermediate",
    summary:
      "Move beyond predictable snare-to-floor-tom scales with linear R-L-K-K sextuplet fills, dynamic crescendos, and purposeful space.",
    theoryBreakdown: [
      "Great fills serve the transition — they tell the band and listener exactly where the next section's downbeat lands.",
      "Linear fills (never striking hand and foot simultaneously, e.g. Snare–HighTom–Kick–Kick–MidTom–FloorTom) sound clean, modern, and huge in Superior Drummer 3.",
      "Leaving a 16th-note breath right before the crash on bar 1 makes the entry hit significantly harder.",
    ],
    bassistTip:
      "During a busy drum fill, either hold a ringing pedal note or double the drummer's final 2–3 unison accents into the chorus.",
    sd3Tip:
      "Shape fill velocity as a smooth crescendo (78 → 120) so the room mics bloom naturally into the next bar's crash.",
    practiceExercises: [
      {
        title: "Linear 6-Stroke Tom/Kick Fill",
        bpmTarget: "112 BPM",
        instructions:
          "Compare the Simple straight tom roll against the Expressive linear R-L-K-K fill in bar 2.",
      },
    ],
    simpleGroove: buildLessonGroove(
      "acad-fill-simple",
      "Fills — Mechanical 16th Tom Scale",
      112,
      TS_4_4,
      2,
      [
        [1, "kick", 0, 114], [1, "kick", 1920, 114], [1, "snare", 960, 114], [1, "snare", 2880, 114],
        [1, "hihat_closed", 0, 90, "closed"], [1, "hihat_closed", 480, 80, "closed"], [1, "hihat_closed", 960, 90, "closed"], [1, "hihat_closed", 1440, 80, "closed"],
        [1, "hihat_closed", 1920, 90, "closed"], [1, "hihat_closed", 2400, 80, "closed"], [1, "hihat_closed", 2880, 90, "closed"], [1, "hihat_closed", 3360, 80, "closed"],
        [2, "kick", 0, 114], [2, "snare", 960, 114],
        [2, "hihat_closed", 0, 90, "closed"], [2, "hihat_closed", 480, 80, "closed"], [2, "hihat_closed", 960, 90, "closed"], [2, "hihat_closed", 1440, 80, "closed"],
        [2, "snare", 1920, 110], [2, "snare", 2160, 110], [2, "tom_high", 2400, 110], [2, "tom_high", 2640, 110],
        [2, "tom_mid", 2880, 110], [2, "tom_mid", 3120, 110], [2, "tom_floor", 3360, 110], [2, "tom_floor", 3600, 110],
      ],
      "Flat-velocity 16th-note descending tom roll."
    ),
    expressiveGroove: buildLessonGroove(
      "acad-fill-exp",
      "Fills — Linear R-L-K-K Crescendo Fill",
      112,
      TS_4_4,
      2,
      [
        [1, "crash_1", 0, 116, "accent"], [1, "kick", 0, 118], [1, "kick", 1680, 102], [1, "kick", 2400, 112],
        [1, "snare", 960, 116, "accent"], [1, "snare", 2880, 118, "accent"],
        [1, "hihat_closed", 480, 74, "closed"], [1, "hihat_closed", 960, 94, "closed"], [1, "hihat_closed", 1440, 72, "closed"],
        [1, "hihat_closed", 1920, 98, "closed"], [1, "hihat_closed", 2400, 72, "closed"], [1, "hihat_closed", 2880, 94, "closed"], [1, "hihat_open", 3360, 94, "open"],
        [2, "kick", 0, 116], [2, "snare", 960, 116, "accent"],
        [2, "hihat_closed", 0, 98, "closed"], [2, "hihat_closed", 480, 72, "closed"], [2, "hihat_closed", 960, 94, "closed"], [2, "hihat_closed", 1440, 74, "closed"],
        // Linear sextuplet/16th burst: Snare(1920) -> HighTom(2160) -> K(2400) -> K(2560) -> MidTom(2720) -> Snare(2880) -> K(3120) -> FloorTom+Snare accent(3360) -> breath!
        [2, "snare_rimshot", 1920, 112, "rimshot"],
        [2, "tom_high", 2160, 92],
        [2, "kick", 2400, 104],
        [2, "kick", 2640, 108],
        [2, "tom_mid", 2880, 102],
        [2, "snare", 3120, 114, "accent"],
        [2, "tom_floor", 3360, 120, "accent"],
        [2, "kick", 3600, 116, "accent"],
      ],
      "Linear hand-foot interplay with dynamic crescendo into the bar-1 crash."
    ),
    comparisonNotes: [
      "Weaving Kick doubles between Rack and Floor toms creates modern studio clarity and avoids muddy cymbal bleed.",
    ],
  },
  {
    id: "groove-construction",
    title: "Groove Construction: 4-Layer Architecture",
    category: "Composition & Bass",
    difficulty: "Intermediate",
    summary:
      "Compose unforgettable grooves systematically using four independent musical layers: Pulse (Cymbal), Anchor (Snare), Engine (Kick), and Texture (Ghosts/Barks).",
    theoryBreakdown: [
      "Layer 1 — Pulse: Choose hi-hat, ride, china, or floor tom to define energy and subdivision density.",
      "Layer 2 — Anchor: Place backbeats (standard, half-time, double-time, or one-drop) to establish song section feel.",
      "Layer 3 — Engine: Write kick patterns that converse with the bass riff and push momentum forward.",
      "Layer 4 — Texture: Add ghost notes, hi-hat openings, ride bell pings, and cymbal chokes sparingly for personality.",
    ],
    bassistTip:
      "Mute Layer 4 while composing your bassline to ensure the core Kick + Bass + Snare triangle grooves on its own before adding ear candy.",
    sd3Tip:
      "GrooveLab's Solo/Mute buttons let you audition each of the 4 layers independently before exporting to Superior Drummer 3.",
    practiceExercises: [
      {
        title: "Solo-Layer Deconstruction",
        bpmTarget: "114 BPM",
        instructions:
          "Load the Expressive 4-Layer Groove in Drum Studio and solo Kick + Snare first, then unmute Hi-Hats and Rim/Bell textures.",
      },
    ],
    simpleGroove: buildLessonGroove(
      "acad-const-simple",
      "Groove Construction — 2-Layer Skeleton",
      114,
      TS_4_4,
      2,
      [
        [1, "kick", 0, 114], [1, "kick", 1920, 114], [1, "snare", 960, 114], [1, "snare", 2880, 114],
        [1, "hihat_closed", 0, 92, "closed"], [1, "hihat_closed", 480, 92, "closed"], [1, "hihat_closed", 960, 92, "closed"], [1, "hihat_closed", 1440, 92, "closed"],
        [1, "hihat_closed", 1920, 92, "closed"], [1, "hihat_closed", 2400, 92, "closed"], [1, "hihat_closed", 2880, 92, "closed"], [1, "hihat_closed", 3360, 92, "closed"],
        [2, "kick", 0, 114], [2, "kick", 1920, 114], [2, "snare", 960, 114], [2, "snare", 2880, 114],
        [2, "hihat_closed", 0, 92, "closed"], [2, "hihat_closed", 480, 92, "closed"], [2, "hihat_closed", 960, 92, "closed"], [2, "hihat_closed", 1440, 92, "closed"],
        [2, "hihat_closed", 1920, 92, "closed"], [2, "hihat_closed", 2400, 92, "closed"], [2, "hihat_closed", 2880, 92, "closed"], [2, "hihat_closed", 3360, 92, "closed"],
      ],
      "Basic pulse and backbeat without Layer 3 kick motion or Layer 4 texture."
    ),
    expressiveGroove: buildLessonGroove(
      "acad-const-exp",
      "Groove Construction — Full 4-Layer Studio Arrangement",
      114,
      TS_4_4,
      2,
      [
        [1, "crash_1", 0, 114, "accent"], [1, "kick", 0, 120], [1, "kick", 720, 102], [1, "kick", 2400, 112],
        [1, "snare", 960, 116, "accent", 6], [1, "snare", 1680, 34, "ghost", 5], [1, "snare", 2880, 118, "accent", 7], [1, "snare", 3600, 38, "ghost"],
        [1, "hihat_closed", 480, 74, "closed"], [1, "hihat_closed", 960, 96, "closed"], [1, "hihat_open", 1440, 92, "open"],
        [1, "hihat_closed", 1920, 100, "closed"], [1, "hihat_closed", 2400, 72, "closed"], [1, "hihat_closed", 2880, 96, "closed"], [1, "hihat_closed", 3360, 76, "closed"],
        [2, "kick", 0, 118], [2, "kick", 720, 100], [2, "kick", 1680, 108], [2, "kick", 2400, 112],
        [2, "snare", 960, 116, "accent", 6], [2, "snare", 2160, 36, "ghost"], [2, "snare_rimshot", 2880, 122, "rimshot", 8],
        [2, "hihat_closed", 0, 102, "closed"], [2, "hihat_closed", 480, 74, "closed"], [2, "hihat_closed", 960, 96, "closed"], [2, "hihat_closed", 1440, 72, "closed"],
        [2, "hihat_closed", 1920, 100, "closed"], [2, "hihat_closed", 2400, 76, "closed"], [2, "hihat_open", 3360, 98, "open"],
        [2, "splash", 1920, 92, "hit"],
      ],
      "Complete 4-layer studio groove with contrasting bar-2 lift and subtle splash punctuation."
    ),
    comparisonNotes: [
      "Bar 2 introduces an anticipated kick on tick 1680, a splash accent on beat 3, and a rimshot crack on beat 4 for subtle 2-bar phrasing.",
    ],
  },
  {
    id: "kick-bass-interaction",
    title: "Kick & Bass Interaction (Lock vs. Counterpoint)",
    category: "Composition & Bass",
    difficulty: "Advanced",
    summary:
      "Designed specifically for bass players: learn when to lock 100% unison with the kick vs. when to weave bass counterpoint in the pocket's negative space.",
    theoryBreakdown: [
      "Unison Lock (Metal, Djent, Funk): Bass attack and Kick beater strike at the exact same tick for massive fused low-end punch.",
      "Call-and-Response (Reggae, R&B, Fusion): Kick owns beat 1 and beat 3 while bass weaves syncopated octaves and dead-notes on the 'e' and '&' subdivisions.",
      "Leave 16th-note air after heavy kick doubles so low-frequency sub-bass waves don't mask each other in your REAPER mix.",
    ],
    bassistTip:
      "Export this groove into REAPER alongside your bass track, enable high-pass on overheads, and line your bass transients up visually against the green kick MIDI notes!",
    sd3Tip:
      "When locking fast bass riffs with double-kick bursts, tighten kick humanization to 3–5 ticks and keep velocity consistent (112–120) so every low-end transient punches evenly.",
    practiceExercises: [
      {
        title: "5/4 Bass-Lock Fusion Groove",
        bpmTarget: "108 BPM",
        instructions:
          "Load the Expressive 5/4 groove designed with clear kick pockets (beats 1, 2&, 4) so you can jam a bassline right over the loop.",
      },
    ],
    simpleGroove: buildLessonGroove(
      "acad-bass-simple",
      "Kick & Bass — Cluttered Over-Busy Kick",
      108,
      TS_5_4,
      1,
      [
        [1, "kick", 0, 114], [1, "kick", 480, 114], [1, "kick", 960, 114], [1, "kick", 1440, 114],
        [1, "kick", 1920, 114], [1, "kick", 2400, 114], [1, "kick", 2880, 114], [1, "kick", 3840, 114],
        [1, "snare", 960, 114], [1, "snare", 2880, 114],
        [1, "hihat_closed", 0, 92, "closed"], [1, "hihat_closed", 480, 84, "closed"], [1, "hihat_closed", 960, 92, "closed"],
        [1, "hihat_closed", 1440, 84, "closed"], [1, "hihat_closed", 1920, 92, "closed"], [1, "hihat_closed", 2400, 84, "closed"],
        [1, "hihat_closed", 2880, 92, "closed"], [1, "hihat_closed", 3360, 84, "closed"], [1, "hihat_closed", 3840, 92, "closed"], [1, "hihat_closed", 4320, 84, "closed"],
      ],
      "Over-busy kick pattern leaves zero breathing room for a melodic bassline."
    ),
    expressiveGroove: buildLessonGroove(
      "acad-bass-exp",
      "Kick & Bass — Sculpted 5/4 Pocket With Bass Space",
      108,
      TS_5_4,
      1,
      [
        [1, "kick", 0, 120, "accent", -2], [1, "kick", 1440, 110, "hit", 0], [1, "kick", 2880, 116, "hit", -1], [1, "kick", 4320, 102, "hit", 2],
        [1, "snare", 960, 116, "accent", 7], [1, "snare", 1680, 34, "ghost", 6],
        [1, "snare", 2400, 38, "ghost", 5], [1, "snare_rimshot", 3840, 120, "rimshot", 8],
        [1, "hihat_closed", 0, 102, "closed"], [1, "hihat_closed", 480, 72, "closed"],
        [1, "hihat_closed", 960, 96, "closed"], [1, "hihat_open", 1440, 94, "open"],
        [1, "hihat_closed", 1920, 100, "closed"], [1, "hihat_closed", 2400, 74, "closed"],
        [1, "hihat_closed", 2880, 98, "closed"], [1, "hihat_closed", 3360, 72, "closed"],
        [1, "hihat_closed", 3840, 96, "closed"], [1, "hihat_open", 4320, 94, "open"],
      ],
      "Clean, purposeful kick hits (beats 1, 2&, 4, 5&) with open space for bass slides and octave pops."
    ),
    comparisonNotes: [
      "Cutting redundant kicks opens up huge low-end headroom while the ghosted snare keeps momentum flowing across the 5/4 bar.",
    ],
  },
];
