import { GoogleGenAI, Type } from "@google/genai";
import { DrumNote, Groove, INSTRUMENT_IDS, ARTICULATIONS } from "../types/music";
import { GeneratedVariation, GeneratorConfig } from "../types/generator";
import { GrooveAIAnalysisResult, GrooveAnalysisMetrics } from "../types/analyzer";
import {
  AIAnalyzeResponseSchema,
  AIGenerateResponseSchema,
} from "../schemas/drumSchemas";
import { PPQN } from "../music/constants";
import {
  barAndOffsetToTick,
  ticksPerBar,
  totalGrooveTicks,
} from "../music/timing";
import { enforceLimbConstraints } from "../music/limbConstraints";
import { applyHumanization, createDefaultHumanizationConfig } from "../music/humanizer";
import { generateLocalGrooveVariations } from "../generator/localGenerator";
import { buildLocalMusicalAnalysis } from "../analyzer/grooveAnalyzer";

/**
 * Server-only helper — checks whether GEMINI_API_KEY is configured in environment variables.
 * Never returns the actual API key to the client.
 */
export function isGeminiConfigured(): boolean {
  const key = process.env.GEMINI_API_KEY?.trim();
  return Boolean(key && key.length > 10);
}

export function getGeminiModelName(): string {
  return process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
}

/**
 * Generates original, structured JSON drum events using Google Gemini API,
 * validates every event strictly with Zod + tick bounds + limb constraints,
 * and gracefully falls back to the local algorithmic engine on any API/config error.
 */
export async function generateGroovesWithGemini(
  config: GeneratorConfig
): Promise<{
  variations: GeneratedVariation[];
  usedFallback: boolean;
  fallbackReason?: string;
  model?: string;
}> {
  const ai = createGeminiClient();
  if (!ai) {
    const local = generateLocalGrooveVariations({ ...config, engineMode: "local" });
    return {
      variations: local.map((v) => ({
        ...v,
        fallbackUsed: true,
        fallbackReason:
          "GEMINI_API_KEY is not configured on the server. Used GrooveLab Local Algorithmic Engine.",
      })),
      usedFallback: true,
      fallbackReason:
        "GEMINI_API_KEY is not configured on the server. Add it to .env.local to enable live Gemini AI composition.",
    };
  }

  const barTicks = ticksPerBar(config.timeSignature);
  const maxTick = totalGrooveTicks(config.timeSignature, config.bars);
  const activeTechniques = Object.entries(config.techniques)
    .filter(([, on]) => on)
    .map(([k]) => k);

  const systemPrompt = `You are a world-class session drummer, music theorist, and Superior Drummer 3 MIDI programmer.
Compose ORIGINAL, deeply musical, physically playable drum performances. NEVER copy existing copyrighted songs.

STRICT TECHNICAL RULES:
- Internal resolution: 960 PPQN (quarter note = 960 ticks, 8th = 480, 16th = 240, 32nd = 120, 8th triplet = 320, 16th triplet/sextuplet = 160, quintuplet = 192).
- Time signature: ${config.timeSignature.numerator}/${config.timeSignature.denominator} (${barTicks} ticks per bar). Total bars: ${config.bars} (total ticks: 0..${maxTick - 1}).
- Each event's "bar" is 1..${config.bars}, and "startTick" MUST be the tick WITHIN THAT BAR (0..${barTicks - 1}).
- Allowed instruments: ${INSTRUMENT_IDS.join(", ")}.
- Allowed articulations: ${ARTICULATIONS.join(", ")}.
- Velocity MUST be an integer from 1 to 127. Use rich acoustic dynamics: ghost notes 22-48, hi-hat unaccented 62-84, accented backbeats/rimshots 108-124.
- Enforce realistic 4-limb drummer constraints (max 2 hand instruments simultaneously; never open + closed hi-hat at the same tick).
- Return exactly ${Math.max(3, Math.min(6, config.variationCount))} distinct musical variations.`;

  const userPrompt = `Compose ${config.variationCount} original drum groove variations with these parameters:
- Genre: ${config.genre}
- Tempo: ${config.bpm} BPM
- Time Signature: ${config.timeSignature.numerator}/${config.timeSignature.denominator}
- Bars: ${config.bars}
- Complexity: ${config.complexity}/10
- Rhythmic Density: ${config.rhythmicDensity}/10
- Dynamic Variation: ${config.dynamicVariation}%
- Swing: ${config.swing}%
- Groove Feel: ${config.grooveFeel}
- Ghost Note Intensity: ${config.ghostNoteIntensity}%
- Kick Complexity: ${config.kickComplexity}/10
- Hi-Hat Complexity: ${config.hiHatComplexity}/10
- Fill Frequency: ${config.fillFrequency}% | Fill Complexity: ${config.fillComplexity}/10
- Primary Cymbal: ${config.primaryCymbal}
- Active Advanced Techniques: ${activeTechniques.length ? activeTechniques.join(", ") : "Standard expressive groove"}
${config.naturalLanguagePrompt ? `- User Direction: "${config.naturalLanguagePrompt}"` : ""}
${config.engineMode === "hybrid" ? "- Mode: Hybrid (prioritize inventive syncopation, ghost orchestration, and fills that complement a tight rhythmic core)." : ""}`;

  const model = getGeminiModelName();

  try {
    const response = await ai.models.generateContent({
      model,
      contents: `${systemPrompt}\n\n${userPrompt}`,
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: {
          type: Type.OBJECT,
          properties: {
            variations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  label: { type: Type.STRING },
                  summary: { type: Type.STRING },
                  musicalNotes: { type: Type.STRING },
                  events: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        instrument: {
                          type: Type.STRING,
                          enum: [...INSTRUMENT_IDS],
                        },
                        bar: { type: Type.INTEGER },
                        startTick: { type: Type.INTEGER },
                        durationTicks: { type: Type.INTEGER },
                        velocity: { type: Type.INTEGER },
                        articulation: {
                          type: Type.STRING,
                          enum: [...ARTICULATIONS],
                        },
                      },
                      required: [
                        "instrument",
                        "bar",
                        "startTick",
                        "durationTicks",
                        "velocity",
                        "articulation",
                      ],
                    },
                  },
                },
                required: ["label", "summary", "musicalNotes", "events"],
              },
            },
          },
          required: ["variations"],
        },
      },
    });

    const rawText = response.text;
    if (!rawText) {
      throw new Error("Gemini API returned an empty response.");
    }

    const parsedJson = JSON.parse(rawText);
    const validated = AIGenerateResponseSchema.parse(parsedJson);

    const results: GeneratedVariation[] = validated.variations.map((v, vIdx) => {
      const warnings: string[] = [];
      let rejectedEvents = 0;

      const canonicalNotes: DrumNote[] = [];
      v.events.forEach((ev, eIdx) => {
        if (ev.bar < 1 || ev.bar > config.bars) {
          rejectedEvents++;
          return;
        }
        // Accept either bar-relative tick (0..barTicks-1) or absolute tick gracefully while rejecting out-of-range garbage
        let absTick: number;
        if (ev.startTick >= 0 && ev.startTick < barTicks) {
          absTick = barAndOffsetToTick(ev.bar, ev.startTick, config.timeSignature);
        } else if (ev.startTick >= 0 && ev.startTick < maxTick) {
          absTick = ev.startTick;
        } else {
          rejectedEvents++;
          return;
        }

        const safeArticulation =
          ev.articulation === "choke" && config.chokeSupported === false
            ? "accent"
            : ev.articulation;

        canonicalNotes.push({
          id: `ai-v${vIdx}-${eIdx}-${absTick}-${ev.instrument}`,
          instrument: ev.instrument,
          bar: ev.bar,
          startTick: absTick,
          durationTicks: Math.max(60, Math.min(1920, ev.durationTicks)),
          velocity: Math.max(1, Math.min(127, ev.velocity)),
          articulation: safeArticulation,
          timingOffset: 0,
          humanizeOffsetTicks: 0,
          humanizeVelocityDelta: 0,
        });
      });

      if (rejectedEvents > 0) {
        warnings.push(`Rejected ${rejectedEvents} out-of-bounds AI event(s) during validation.`);
      }

      let processedNotes = canonicalNotes;

      // In Hybrid mode, blend AI groove with local algorithmic fill/pocket structure if sparse
      if (config.engineMode === "hybrid" && processedNotes.length < config.bars * 8) {
        const localSeed = generateLocalGrooveVariations({
          ...config,
          variationCount: 3,
          engineMode: "local",
        })[vIdx % 3];
        if (localSeed) {
          const localKicksAndHats = localSeed.groove.notes.filter(
            (n) => n.instrument === "kick" || n.instrument === "hihat_closed"
          );
          processedNotes = [...processedNotes, ...localKicksAndHats];
          warnings.push("Hybrid engine reinforced sparse AI rhythmic anchor with local pocket layer.");
        }
      }

      if (config.enforceLimbConstraints) {
        const limbRes = enforceLimbConstraints(processedNotes, config.timeSignature);
        processedNotes = limbRes.notes;
        if (limbRes.removedCount > 0) {
          warnings.push(`Resolved ${limbRes.removedCount} limb conflict(s) for drummer realism.`);
        }
      }

      const seed = (config.seed ?? Date.now() % 100000) + vIdx * 101;
      if (config.humanization > 0) {
        const humCfg = createDefaultHumanizationConfig("natural", config.humanization, seed);
        processedNotes = applyHumanization(processedNotes, humCfg, config.timeSignature);
      }

      const now = new Date().toISOString();
      const groove: Groove = {
        id: `ai-${Date.now()}-${vIdx}`,
        name: v.label,
        genre: config.genre,
        bpm: config.bpm,
        timeSignature: { ...config.timeSignature },
        bars: config.bars,
        ppqn: PPQN,
        notes: processedNotes,
        tags: [config.genre, `${Math.round(config.bpm)}bpm`, config.engineMode === "hybrid" ? "hybrid-ai" : "gemini-ai"],
        favorite: false,
        collectionId: null,
        createdAt: now,
        updatedAt: now,
        source: config.engineMode === "hybrid" ? "hybrid" : "ai",
        description: v.summary,
        musicalNotes: v.musicalNotes,
        humanizationApplied: config.humanization > 0,
        humanizationSeed: seed,
      };

      return {
        id: groove.id,
        label: v.label,
        summary: v.summary,
        source: groove.source === "hybrid" ? "hybrid" : "ai",
        groove,
        warnings,
      };
    });

    // Ensure at least 3 variations even if Gemini returned fewer
    if (results.length < 3) {
      const supplement = generateLocalGrooveVariations({ ...config, engineMode: "local" });
      while (results.length < 3) {
        results.push(supplement[results.length]);
      }
    }

    return { variations: results, usedFallback: false, model };
  } catch (err) {
    const reason =
      err instanceof Error ? err.message : "Unexpected Gemini API error.";
    const local = generateLocalGrooveVariations({ ...config, engineMode: "local" });
    return {
      variations: local.map((v) => ({
        ...v,
        fallbackUsed: true,
        fallbackReason: `Gemini API fallback: ${reason}`,
      })),
      usedFallback: true,
      fallbackReason: `Gemini API unavailable (${reason}). Gracefully fell back to GrooveLab Local Engine.`,
    };
  }
}

/**
 * Generates deep musical explanation & 5 targeted improvement suggestions for an analyzed groove
 * using Gemini API, falling back gracefully to the deterministic music-theory analyzer.
 */
export async function analyzeGrooveWithGemini(
  groove: Groove,
  metrics: GrooveAnalysisMetrics
): Promise<GrooveAIAnalysisResult> {
  const ai = createGeminiClient();
  if (!ai) {
    return buildLocalMusicalAnalysis(groove, metrics);
  }

  const prompt = `You are a master drummer, bass player, and Superior Drummer 3 producer analyzing a MIDI drum groove.
Groove Summary:
- Name: ${groove.name}
- Tempo: ${metrics.bpm} BPM | Meter: ${metrics.timeSignature.numerator}/${metrics.timeSignature.denominator} | Bars: ${metrics.bars}
- Total Notes: ${metrics.totalNotes} (${metrics.notesPerBar}/bar) | Density Score: ${metrics.rhythmicDensityScore}/100
- Syncopation Score: ${metrics.syncopationScore}/100 | Dominant Subdivision: ${metrics.dominantSubdivision}
- Ghost Notes: ${metrics.ghostNoteCount} (ratio ${metrics.ghostNoteRatio}) | Backbeat Strength: ${metrics.backbeatStrength}/100
- Kick/Snare Balance: ${metrics.kickSnareBalance} (${metrics.kickCount} kicks, ${metrics.snareCount} snares, ${metrics.kickSnareOverlapCount} overlaps)
- Velocity Range: ${metrics.velocityMin}–${metrics.velocityMax} (mean ${metrics.velocityMean}, stdDev ${metrics.velocityStdDev})
- Timing Feel: ${metrics.pocketFeelEstimate} (mean offset ${metrics.timingMeanOffsetTicks} ticks, spread ${metrics.timingSpreadTicks} ticks)
- Limb Conflicts: ${metrics.limbConflicts.length}

Explain WHY this groove works musically, give specific bass-guitar interaction advice, and provide 5 concrete suggestions covering: more_interesting, heavier, simpler, funkier, and more_realistic.`;

  try {
    const response = await ai.models.generateContent({
      model: getGeminiModelName(),
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseJsonSchema: {
          type: Type.OBJECT,
          properties: {
            musicalExplanation: { type: Type.STRING },
            grooveStrengths: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            bassInteractionInsight: { type: Type.STRING },
            suggestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  category: {
                    type: Type.STRING,
                    enum: [
                      "more_interesting",
                      "heavier",
                      "simpler",
                      "funkier",
                      "more_realistic",
                    ],
                  },
                  title: { type: Type.STRING },
                  explanation: { type: Type.STRING },
                  actionableTip: { type: Type.STRING },
                },
                required: ["category", "title", "explanation", "actionableTip"],
              },
            },
          },
          required: [
            "musicalExplanation",
            "grooveStrengths",
            "bassInteractionInsight",
            "suggestions",
          ],
        },
      },
    });

    const parsed = AIAnalyzeResponseSchema.parse(JSON.parse(response.text || "{}"));
    return {
      ...parsed,
      source: "gemini",
    };
  } catch {
    return buildLocalMusicalAnalysis(groove, metrics);
  }
}
