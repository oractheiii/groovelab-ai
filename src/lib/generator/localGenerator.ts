import { DrumNote, Groove } from "../types/music";
import {
  AdvancedTechniquesConfig,
  GeneratedVariation,
  GeneratorConfig,
} from "../types/generator";
import { HumanizeFeelStyle } from "../types/humanize";
import { GENRE_CATALOG, PPQN } from "../music/constants";
import { barAndOffsetToTick, ticksPerBar } from "../music/timing";
import { enforceLimbConstraints } from "../music/limbConstraints";
import { applyHumanization, createDefaultHumanizationConfig } from "../music/humanizer";
import { SeededRNG } from "./prng";
import { buildGenreBasePattern } from "./genreTemplates";
import { applyAdvancedTechniques } from "./techniques";
import { generateBarFill } from "./fills";

export function createDefaultTechniques(): AdvancedTechniquesConfig {
  return {
    ghostNotes: true,
    syncopation: false,
    linearDrumming: false,
    polyrhythms: false,
    polymeter: false,
    rhythmicDisplacement: false,
    oddTimeSignatures: false,
    metricModulation: false,
    halfTime: false,
    doubleTime: false,
    doubleKickBursts: false,
    blastBeats: false,
    shuffles: false,
    triplets: false,
    quintuplets: false,
    sextuplets: false,
    hiHatOpenings: true,
    hiHatPedalArticulations: false,
    rideBellAccents: false,
    cymbalChoking: false,
    tomGrooves: false,
    paradiddles: false,
    flamRudiments: false,
    dragRudiments: false,
  };
}

export function createDefaultGeneratorConfig(): GeneratorConfig {
  return {
    genre: "progressive_metal",
    bpm: 126,
    timeSignature: { numerator: 4, denominator: 4 },
    bars: 4,
    complexity: 6,
    humanization: 40,
    swing: 0,
    dynamicVariation: 45,
    rhythmicDensity: 6,
    grooveFeel: "tight_modern",
    ghostNoteIntensity: 45,
    kickComplexity: 6,
    hiHatComplexity: 6,
    fillFrequency: 50,
    fillComplexity: 6,
    primaryCymbal: "hihat_closed",
    naturalLanguagePrompt: "",
    variationCount: 3,
    engineMode: "local",
    enforceLimbConstraints: true,
    chokeSupported: true,
    techniques: createDefaultTechniques(),
  };
}

/**
 * Interprets natural-language prompt directives so even Local / Hybrid generation
 * responds meaningfully to drummer instructions (e.g. "half-time breakdown with china chokes and ghost notes").
 */
function applyPromptDirectives(config: GeneratorConfig): GeneratorConfig {
  const prompt = (config.naturalLanguagePrompt || "").toLowerCase();
  if (!prompt.trim()) return config;

  const tech = { ...config.techniques };
  let primaryCymbal = config.primaryCymbal;
  let ghostNoteIntensity = config.ghostNoteIntensity;
  let kickComplexity = config.kickComplexity;

  if (prompt.includes("ghost")) {
    tech.ghostNotes = true;
    ghostNoteIntensity = Math.max(ghostNoteIntensity, 70);
  }
  if (prompt.includes("half-time") || prompt.includes("half time") || prompt.includes("breakdown")) {
    tech.halfTime = true;
  }
  if (prompt.includes("double-time") || prompt.includes("double time")) {
    tech.doubleTime = true;
  }
  if (prompt.includes("blast")) tech.blastBeats = true;
  if (prompt.includes("double kick") || prompt.includes("double bass")) {
    tech.doubleKickBursts = true;
    kickComplexity = Math.max(kickComplexity, 8);
  }
  if (prompt.includes("linear")) tech.linearDrumming = true;
  if (prompt.includes("polyrhythm")) tech.polyrhythms = true;
  if (prompt.includes("polymeter") || prompt.includes("meshuggah") || prompt.includes("djent")) {
    tech.polymeter = true;
  }
  if (prompt.includes("shuffle")) tech.shuffles = true;
  if (prompt.includes("triplet")) tech.triplets = true;
  if (prompt.includes("quintuplet")) tech.quintuplets = true;
  if (prompt.includes("sextuplet")) tech.sextuplets = true;
  if (prompt.includes("paradiddle")) tech.paradiddles = true;
  if (prompt.includes("flam")) tech.flamRudiments = true;
  if (prompt.includes("drag")) tech.dragRudiments = true;
  if (prompt.includes("choke")) tech.cymbalChoking = true;
  if (prompt.includes("ride bell") || prompt.includes("bell")) {
    tech.rideBellAccents = true;
    primaryCymbal = "ride_bell";
  }
  if (prompt.includes("china")) primaryCymbal = "china";
  if (prompt.includes("tom groove") || prompt.includes("tribal")) tech.tomGrooves = true;
  if (prompt.includes("open hat") || prompt.includes("bark")) tech.hiHatOpenings = true;
  if (prompt.includes("syncopat")) tech.syncopation = true;

  return {
    ...config,
    primaryCymbal,
    ghostNoteIntensity,
    kickComplexity,
    techniques: tech,
  };
}

function mapGrooveFeelToHumanizeStyle(feel: GeneratorConfig["grooveFeel"]): HumanizeFeelStyle {
  switch (feel) {
    case "tight_modern":
      return "tight_metal";
    case "laid_back":
      return "behind";
    case "pushed":
      return "ahead";
    case "pocket_funk":
      return "funk_pocket";
    case "swung":
      return "jazz_flow";
    default:
      return "natural";
  }
}

const VARIATION_PROFILES = [
  {
    label: "Variation A — Pocket Anchor",
    desc: "Core genre foundation with tight bass-locking kick placement and controlled dynamics.",
    densityDelta: 0,
    complexityDelta: 0,
  },
  {
    label: "Variation B — Syncopated Lift",
    desc: "Expanded syncopation, richer ghost-note phrasing, and energetic cymbal accents.",
    densityDelta: 1,
    complexityDelta: 1,
  },
  {
    label: "Variation C — Expressive / Technical",
    desc: "Elevated technical detail, dynamic fills, and forward-driving rhythmic interplay.",
    densityDelta: 2,
    complexityDelta: 2,
  },
  {
    label: "Variation D — Stripped / Heavy Pocket",
    desc: "Pared-back, hard-hitting arrangement leaving maximum low-end breathing room for bass.",
    densityDelta: -1,
    complexityDelta: -1,
  },
  {
    label: "Variation E — Displaced Tension",
    desc: "Subtle rhythmic displacement and unexpected accent shifts for bridge or solo sections.",
    densityDelta: 1,
    complexityDelta: 2,
  },
  {
    label: "Variation F — High-Energy Climax",
    desc: "Peak intensity cymbal drive with dense bar-end phrasing for chorus or outro lifts.",
    densityDelta: 2,
    complexityDelta: 2,
  },
];

/**
 * Generates 3–6 original, genre-authentic, limb-validated drum groove variations
 * completely offline with deterministic seeding support.
 */
export function generateLocalGrooveVariations(
  rawConfig: GeneratorConfig
): GeneratedVariation[] {
  const config = applyPromptDirectives(rawConfig);
  const count = Math.max(3, Math.min(6, config.variationCount || 3));
  const baseSeed = config.seed ?? Math.floor(Date.now() % 1000000);
  const genreInfo = GENRE_CATALOG.find((g) => g.id === config.genre);
  const barTicks = ticksPerBar(config.timeSignature);
  const variations: GeneratedVariation[] = [];

  for (let v = 0; v < count; v++) {
    const profile = VARIATION_PROFILES[v % VARIATION_PROFILES.length];
    const seed = baseSeed + v * 9973;
    const rng = new SeededRNG(seed);

    const varConfig: GeneratorConfig = {
      ...config,
      complexity: Math.max(1, Math.min(10, config.complexity + profile.complexityDelta)),
      rhythmicDensity: Math.max(1, Math.min(10, config.rhythmicDensity + profile.densityDelta)),
    };

    // 1. Base genre rhythmic DNA
    const draft = buildGenreBasePattern(varConfig, v, rng);
    let notes: DrumNote[] = draft.map((d, idx) => ({
      id: `loc-v${v}-${idx}-${d.bar}-${d.tickInBar}-${d.instrument}`,
      instrument: d.instrument,
      bar: d.bar,
      startTick: barAndOffsetToTick(d.bar, d.tickInBar, varConfig.timeSignature),
      durationTicks: d.durationTicks ?? 200,
      velocity: d.velocity,
      articulation: d.articulation,
      timingOffset: 0,
      humanizeOffsetTicks: 0,
      humanizeVelocityDelta: 0,
    }));

    // 2. Apply all enabled advanced techniques
    notes = applyAdvancedTechniques(notes, varConfig, rng);

    // 3. Apply bar-end fills based on fillFrequency & fillComplexity
    if (varConfig.fillFrequency > 0) {
      for (let bar = 1; bar <= varConfig.bars; bar++) {
        const isFinalBar = bar === varConfig.bars;
        const shouldFill =
          (isFinalBar && varConfig.fillFrequency >= 25) ||
          (!isFinalBar && bar % 2 === 0 && rng.chance((varConfig.fillFrequency / 100) * 0.55));
        if (shouldFill) {
          const barStart = (bar - 1) * barTicks;
          const fillRatio = varConfig.fillComplexity >= 7 && isFinalBar ? 0.5 : 0.25;
          const fillStart = barStart + Math.round(barTicks * (1 - fillRatio));
          const barEnd = barStart + barTicks;
          // Clear competing hand notes in fill zone
          notes = notes.filter((n) => n.startTick < fillStart || n.startTick >= barEnd);
          const fillNotes = generateBarFill(
            fillStart,
            barEnd,
            varConfig.timeSignature,
            varConfig.fillComplexity,
            varConfig.genre,
            rng,
            `fill-v${v}-b${bar}`
          );
          notes.push(...fillNotes);
        }
      }
    }

    // 4. Dynamic variation scaling
    if (varConfig.dynamicVariation > 0) {
      const dynScale = varConfig.dynamicVariation / 100;
      notes = notes.map((n) => {
        if (n.articulation === "ghost") return n;
        const jitter = Math.round(rng.gaussian() * 14 * dynScale);
        return {
          ...n,
          velocity: Math.max(20, Math.min(127, n.velocity + jitter)),
        };
      });
    }

    // 5. Physical drummer limb constraints
    const warnings: string[] = [];
    if (varConfig.enforceLimbConstraints) {
      const limbRes = enforceLimbConstraints(notes, varConfig.timeSignature);
      notes = limbRes.notes;
      if (limbRes.removedCount > 0) {
        warnings.push(
          `Resolved ${limbRes.removedCount} overlapping hit(s) for 4-limb realism.`
        );
      }
    }

    // 6. Reversible seeded musical humanization
    if (varConfig.humanization > 0) {
      const humCfg = createDefaultHumanizationConfig(
        mapGrooveFeelToHumanizeStyle(varConfig.grooveFeel),
        varConfig.humanization,
        seed
      );
      notes = applyHumanization(notes, humCfg, varConfig.timeSignature);
    }

    const activeTechNames = Object.entries(varConfig.techniques)
      .filter(([, enabled]) => enabled)
      .map(([key]) => key);

    const now = new Date().toISOString();
    const groove: Groove = {
      id: `gen-${Date.now()}-${v}-${seed}`,
      name: `${genreInfo?.label ?? varConfig.genre} — ${profile.label.split("—")[1]?.trim() ?? `Var ${v + 1}`}`,
      genre: varConfig.genre,
      bpm: varConfig.bpm,
      timeSignature: { ...varConfig.timeSignature },
      bars: varConfig.bars,
      ppqn: PPQN,
      notes,
      tags: [
        varConfig.genre,
        `${Math.round(varConfig.bpm)}bpm`,
        `${varConfig.timeSignature.numerator}/${varConfig.timeSignature.denominator}`,
        ...activeTechNames.slice(0, 4),
      ],
      favorite: false,
      collectionId: null,
      createdAt: now,
      updatedAt: now,
      source: "local",
      description: profile.desc,
      musicalNotes: varConfig.naturalLanguagePrompt
        ? `Local algorithmic groove tailored to prompt: "${varConfig.naturalLanguagePrompt}".`
        : `${genreInfo?.description ?? ""} Complexity ${varConfig.complexity}/10.`,
      humanizationApplied: varConfig.humanization > 0,
      humanizationSeed: seed,
    };

    variations.push({
      id: groove.id,
      label: profile.label,
      summary: profile.desc,
      source: "local",
      groove,
      warnings,
    });
  }

  return variations;
}
