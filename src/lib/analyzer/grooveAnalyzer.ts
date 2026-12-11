import { Groove, InstrumentId } from "../types/music";
import {
  GrooveAIAnalysisResult,
  GrooveAnalysisMetrics,
  VelocityHistogramBucket,
} from "../types/analyzer";
import { PPQN } from "../music/constants";
import {
  classifySubdivision,
  getEffectiveTick,
  ticksPerBar,
  ticksPerBeat,
} from "../music/timing";
import { detectLimbConflicts } from "../music/limbConstraints";

/**
 * Deterministic groove analysis engine that computes musical, rhythmic, dynamic,
 * pocket, and ergonomic metrics for any Groove or imported MIDI drum file.
 */
export function analyzeGrooveMetrics(groove: Groove): GrooveAnalysisMetrics {
  const { notes, bpm, timeSignature: ts, bars } = groove;
  const barTicks = ticksPerBar(ts);
  const beatTicks = ticksPerBeat(ts);
  const totalNotes = notes.length;
  const notesPerBar = bars > 0 ? Math.round((totalNotes / bars) * 10) / 10 : 0;

  // Instrument distribution
  const instrumentCounts: Partial<Record<InstrumentId, number>> = {};
  const subdivisionBreakdown: Record<string, number> = {};

  let ghostNoteCount = 0;
  let syncopatedHits = 0;
  let backbeatHits = 0;
  let backbeatVelSum = 0;

  const velocities: number[] = [];
  const offsets: number[] = [];
  const kickTicks: number[] = [];
  const snareTicks: number[] = [];

  for (const n of notes) {
    instrumentCounts[n.instrument] = (instrumentCounts[n.instrument] ?? 0) + 1;
    velocities.push(n.velocity);

    const tickInBar = ((n.startTick % barTicks) + barTicks) % barTicks;
    const sub = classifySubdivision(tickInBar);
    subdivisionBreakdown[sub] = (subdivisionBreakdown[sub] ?? 0) + 1;

    // Ghost note detection: explicitly marked ghost OR soft snare <= 54 velocity
    const isSnareVoice = n.instrument === "snare" || n.instrument === "snare_rimshot";
    if (n.articulation === "ghost" || (isSnareVoice && n.velocity <= 54)) {
      ghostNoteCount++;
    }

    if (n.instrument === "kick") kickTicks.push(n.startTick);
    if (isSnareVoice || n.instrument === "sidestick") snareTicks.push(n.startTick);

    // Syncopation: accent or kick/snare falling off the main beat pulse
    const modBeat = tickInBar % beatTicks;
    const isOffBeat = modBeat > 35 && Math.abs(modBeat - beatTicks) > 35;
    if (isOffBeat && (n.instrument === "kick" || (isSnareVoice && n.velocity >= 75))) {
      syncopatedHits++;
    }

    // Backbeat check (beats 2 & 4 in 4/4, or bar midpoint in odd/half-time meters)
    const isBackbeatSpot =
      (ts.numerator === 4 &&
        ts.denominator === 4 &&
        (Math.abs(tickInBar - 960) <= 60 || Math.abs(tickInBar - 2880) <= 60)) ||
      Math.abs(tickInBar - Math.floor(barTicks / 2)) <= 60;
    if (isBackbeatSpot && (isSnareVoice || n.instrument === "sidestick") && n.velocity >= 75) {
      backbeatHits++;
      backbeatVelSum += n.velocity;
    }

    const totalOffset = (n.timingOffset ?? 0) + (n.humanizeOffsetTicks ?? 0);
    offsets.push(totalOffset);
  }

  // Kick/snare overlap count (within 40 ticks)
  let kickSnareOverlapCount = 0;
  for (const kt of kickTicks) {
    if (snareTicks.some((st) => Math.abs(st - kt) <= 40)) {
      kickSnareOverlapCount++;
    }
  }

  const kickCount = kickTicks.length;
  const snareCount = snareTicks.length;
  let kickSnareBalance = "Balanced pocket";
  if (kickCount === 0 && snareCount === 0) {
    kickSnareBalance = "Percussion / Cymbal focused";
  } else if (kickCount > snareCount * 1.8) {
    kickSnareBalance = "Kick-heavy / Driving low-end";
  } else if (snareCount > kickCount * 1.8) {
    kickSnareBalance = "Snare-forward / Ghost-rich chatter";
  } else if (kickSnareOverlapCount >= Math.max(2, Math.min(kickCount, snareCount) * 0.5)) {
    kickSnareBalance = "Unison / Linear-adjacent impact (high kick+snare overlap)";
  }

  // Velocity statistics
  const velocityMin = velocities.length ? Math.min(...velocities) : 0;
  const velocityMax = velocities.length ? Math.max(...velocities) : 0;
  const velocityMean = velocities.length
    ? Math.round((velocities.reduce((a, b) => a + b, 0) / velocities.length) * 10) / 10
    : 0;
  const velocityStdDev = velocities.length
    ? Math.round(
        Math.sqrt(
          velocities.reduce((sum, v) => sum + (v - velocityMean) ** 2, 0) / velocities.length
        ) * 10
      ) / 10
    : 0;

  const buckets: VelocityHistogramBucket[] = [
    { range: "1–32 (pp)", min: 1, max: 32, count: 0 },
    { range: "33–56 (p/ghost)", min: 33, max: 56, count: 0 },
    { range: "57–80 (mp/mf)", min: 57, max: 80, count: 0 },
    { range: "81–104 (f)", min: 81, max: 104, count: 0 },
    { range: "105–127 (ff)", min: 105, max: 127, count: 0 },
  ];
  for (const v of velocities) {
    const b = buckets.find((x) => v >= x.min && v <= x.max);
    if (b) b.count++;
  }

  // Timing variation statistics
  const timingMeanOffsetTicks = offsets.length
    ? Math.round((offsets.reduce((a, b) => a + b, 0) / offsets.length) * 10) / 10
    : 0;
  const timingSpreadTicks = offsets.length
    ? Math.round(
        Math.sqrt(
          offsets.reduce((s, o) => s + (o - timingMeanOffsetTicks) ** 2, 0) / offsets.length
        ) * 10
      ) / 10
    : 0;

  let pocketFeelEstimate = "Grid-tight / Machine quantized";
  if (timingSpreadTicks >= 2) {
    if (timingMeanOffsetTicks <= -6) pocketFeelEstimate = "Ahead of the beat (urgent, driving)";
    else if (timingMeanOffsetTicks >= 6) pocketFeelEstimate = "Behind the beat (laid-back pocket)";
    else if (timingSpreadTicks <= 7) pocketFeelEstimate = "Tight modern studio feel";
    else pocketFeelEstimate = "Natural live human feel";
  }

  // Dominant subdivision
  let dominantSubdivision = "16th";
  let maxSubCount = -1;
  for (const [k, v] of Object.entries(subdivisionBreakdown)) {
    if (v > maxSubCount) {
      maxSubCount = v;
      dominantSubdivision = k;
    }
  }

  const rhythmicDensityScore = Math.min(100, Math.round((notesPerBar / 36) * 100));
  const kickSnareTotal = Math.max(1, kickCount + snareCount);
  const syncopationScore = Math.min(100, Math.round((syncopatedHits / kickSnareTotal) * 140));
  const backbeatStrength =
    backbeatHits > 0
      ? Math.min(100, Math.round((backbeatVelSum / backbeatHits / 127) * 100))
      : 0;

  // Accent pattern summary
  const highAccents = notes.filter((n) => n.velocity >= 105);
  const accentBeatSlots = new Set(
    highAccents.map((n) => {
      const tickInBar = ((getEffectiveTick(n) % barTicks) + barTicks) % barTicks;
      return Math.floor(tickInBar / PPQN) + 1;
    })
  );
  const accentPatternSummary =
    highAccents.length === 0
      ? "Flat dynamic contour (no strong accents >= 105)"
      : `Primary accents emphasize beat(s) ${Array.from(accentBeatSlots).sort((a, b) => a - b).join(", ")} with ${Math.round(velocityStdDev)} velocity spread.`;

  const limbConflicts = detectLimbConflicts(notes, ts);

  return {
    bpm,
    timeSignature: ts,
    bars,
    totalNotes,
    notesPerBar,
    rhythmicDensityScore,
    syncopationScore,
    dominantSubdivision,
    subdivisionBreakdown,
    ghostNoteCount,
    ghostNoteRatio: snareCount > 0 ? Math.round((ghostNoteCount / snareCount) * 100) / 100 : 0,
    kickCount,
    snareCount,
    kickSnareOverlapCount,
    kickSnareBalance,
    backbeatStrength,
    velocityMin,
    velocityMax,
    velocityMean,
    velocityStdDev,
    velocityHistogram: buckets,
    timingSpreadTicks,
    timingMeanOffsetTicks,
    pocketFeelEstimate,
    accentPatternSummary,
    instrumentCounts,
    limbConflicts,
    physicallyRealistic: limbConflicts.length === 0,
  };
}

/**
 * Generates deep, music-theory-grounded explanation & actionable enhancement suggestions
 * offline (used as local analyzer or fallback when Gemini API key is not configured).
 */
export function buildLocalMusicalAnalysis(
  groove: Groove,
  metrics: GrooveAnalysisMetrics
): GrooveAIAnalysisResult {
  const tsStr = `${metrics.timeSignature.numerator}/${metrics.timeSignature.denominator}`;
  const strengths: string[] = [];

  if (metrics.backbeatStrength >= 75) {
    strengths.push(
      `Strong, authoritative backbeat anchor (${metrics.backbeatStrength}% intensity) keeps listeners grounded.`
    );
  }
  if (metrics.ghostNoteCount >= 2) {
    strengths.push(
      `Expressive ghost-note inner dynamics (${metrics.ghostNoteCount} ghost hits) add forward motion between main beats.`
    );
  }
  if (metrics.velocityStdDev >= 16) {
    strengths.push(
      `Healthy dynamic range (velocity ${metrics.velocityMin}–${metrics.velocityMax}, σ=${metrics.velocityStdDev}) triggers multiple velocity layers in Superior Drummer 3.`
    );
  } else {
    strengths.push(
      `Consistent high-impact hits give modern punch, though widening velocity layers will unlock richer SD3 round-robins.`
    );
  }
  if (metrics.physicallyRealistic) {
    strengths.push("Zero physical 4-limb conflicts detected — completely playable by a live drummer.");
  }

  const musicalExplanation =
    `This ${metrics.bars}-bar groove in ${tsStr} at ${Math.round(metrics.bpm)} BPM operates primarily on ${metrics.dominantSubdivision} subdivisions with a rhythmic density of ${metrics.notesPerBar} hits/bar (${metrics.rhythmicDensityScore}/100). ` +
    `Its kick-to-snare relationship is ${metrics.kickSnareBalance.toLowerCase()} (${metrics.kickCount} kicks vs. ${metrics.snareCount} snare hits), with a syncopation score of ${metrics.syncopationScore}/100 and a "${metrics.pocketFeelEstimate.toLowerCase()}" timing profile.`;

  const bassInteractionInsight =
    metrics.kickCount >= metrics.bars * 4
      ? `With ${metrics.kickCount} kick hits across ${metrics.bars} bars, lock your bass root attacks directly to the accented downbeat and syncopated kicks while letting sustained bass notes breathe over the ghost-note snare chatter.`
      : `The spacious kick pattern (${metrics.kickCount} hits) leaves generous low-end pocket for melodic or counter-rhythmic bass lines between beats 1 and 3.`;

  return {
    musicalExplanation,
    grooveStrengths: strengths.slice(0, 4),
    bassInteractionInsight,
    suggestions: [
      {
        category: "more_interesting",
        title: "Add Displaced Ride Bell & Ghost Accents",
        explanation:
          "Layering offbeat ride bell pings or subtle 16th-note snare ghosts around beat 2& creates harmonic rhythm without cluttering the kick/bass pocket.",
        actionableTip:
          "Insert 2–3 snare ghost notes (velocity 30–46) on the 'e' and 'a' subdivisions immediately preceding your backbeat.",
      },
      {
        category: "heavier",
        title: "Convert Backbeat to Half-Time Rimshot + China",
        explanation:
          "Dropping the snare to beat 3 with velocity 118–124 rimshots and moving the cymbal ostinato to Quarter-note China adds massive perceived weight.",
        actionableTip:
          "Swap beats 2 & 4 snares for a single beat-3 Snare Rimshot (vel 122) and reinforce bar-1 downbeat with a Kick + China unison.",
      },
      {
        category: "simpler",
        title: "Carve Low-End Space for Bass Pocket",
        explanation:
          "Removing non-essential offbeat kicks and keeping hi-hats on crisp 8th notes makes tight bass grooves hit twice as hard.",
        actionableTip:
          "Trim kick density by ~25% on weak 16th slots and let the downbeat + beat 3 anchor the riff.",
      },
      {
        category: "funkier",
        title: "Open Hi-Hat Bark + Laid-Back Snare Micro-Timing",
        explanation:
          "Adding a short open hi-hat bark right before beat 2 or beat 4 and nudging snare hits +6 to +10 ticks behind the beat creates instant pocket bounce.",
        actionableTip:
          "Open the hi-hat on the '&' of beat 2, close sharply on beat 3, and apply the 'Funk Pocket' Humanizer preset.",
      },
      {
        category: "more_realistic",
        title: "Enable Alternating Limb Dynamics & SD3 Layer Variety",
        explanation:
          metrics.velocityStdDev < 12
            ? "Current velocities are tightly clustered, which can sound machine-gunned in Superior Drummer 3."
            : "Applying slight timing spread (6–12 ticks) and alternating left/right velocity drop on rapid 16th runs elevates acoustic realism.",
        actionableTip:
          "Apply 35–50% Humanization with Natural Hi-Hat Dynamics and Alternating Hand/Foot Dynamics enabled.",
      },
    ],
    source: "local",
  };
}
