import { z } from "zod";
import { ARTICULATIONS, INSTRUMENT_IDS } from "../types/music";
import { GENRES } from "../types/generator";

export const InstrumentIdSchema = z.enum(INSTRUMENT_IDS);
export const ArticulationSchema = z.enum(ARTICULATIONS);
export const GenreIdSchema = z.enum(GENRES);

export const TimeSignatureSchema = z.object({
  numerator: z.number().int().min(2).max(19),
  denominator: z.union([z.literal(2), z.literal(4), z.literal(8), z.literal(16)]),
});

/**
 * Strict schema for AI-generated drum events.
 * Rejects invalid instruments, articulations, out-of-range velocities,
 * negative ticks, or zero/negative durations.
 */
export const AIDrumEventSchema = z.object({
  instrument: InstrumentIdSchema,
  bar: z.number().int().min(1).max(32),
  startTick: z.number().int().min(0).max(122880),
  durationTicks: z.number().int().min(30).max(3840),
  velocity: z.number().int().min(1).max(127),
  articulation: ArticulationSchema,
});

export const AIGrooveVariationSchema = z.object({
  label: z.string().min(1).max(80),
  summary: z.string().min(1).max(400),
  musicalNotes: z.string().min(1).max(600),
  events: z.array(AIDrumEventSchema).min(1).max(2048),
});

export const AIGenerateResponseSchema = z.object({
  variations: z.array(AIGrooveVariationSchema).min(1).max(6),
});

export const AIAnalyzeSuggestionSchema = z.object({
  category: z.enum([
    "more_interesting",
    "heavier",
    "simpler",
    "funkier",
    "more_realistic",
  ]),
  title: z.string().min(1).max(100),
  explanation: z.string().min(1).max(500),
  actionableTip: z.string().min(1).max(350),
});

export const AIAnalyzeResponseSchema = z.object({
  musicalExplanation: z.string().min(1).max(1500),
  grooveStrengths: z.array(z.string().min(1).max(240)).min(1).max(6),
  bassInteractionInsight: z.string().min(1).max(700),
  suggestions: z.array(AIAnalyzeSuggestionSchema).min(3).max(6),
});

export const MidiMapProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  description: z.string().max(300),
  isBuiltIn: z.boolean(),
  vendor: z.enum(["General MIDI", "Superior Drummer 3", "Custom"]),
  supportsCymbalChoke: z.boolean(),
  channel: z.number().int().min(0).max(15),
  instrumentNotes: z.record(
    InstrumentIdSchema,
    z.number().int().min(0).max(127)
  ),
  articulationOverrides: z
    .partialRecord(
      InstrumentIdSchema,
      z.partialRecord(ArticulationSchema, z.number().int().min(0).max(127))
    )
    .optional(),
  createdAt: z.string(),
});

export const GenerateRequestSchema = z.object({
  genre: GenreIdSchema,
  bpm: z.number().min(40).max(300),
  timeSignature: TimeSignatureSchema,
  bars: z.number().int().min(1).max(16),
  complexity: z.number().min(1).max(10),
  humanization: z.number().min(0).max(100),
  swing: z.number().min(0).max(100),
  dynamicVariation: z.number().min(0).max(100),
  rhythmicDensity: z.number().min(1).max(10),
  grooveFeel: z.enum([
    "straight",
    "swung",
    "laid_back",
    "pushed",
    "tight_modern",
    "half_time",
    "double_time",
    "pocket_funk",
    "latin_clave",
  ]),
  ghostNoteIntensity: z.number().min(0).max(100),
  kickComplexity: z.number().min(1).max(10),
  hiHatComplexity: z.number().min(1).max(10),
  fillFrequency: z.number().min(0).max(100),
  fillComplexity: z.number().min(1).max(10),
  primaryCymbal: z.enum([
    "hihat_closed",
    "hihat_open",
    "ride",
    "ride_bell",
    "crash_1",
    "china",
    "tom_floor",
  ]),
  naturalLanguagePrompt: z.string().max(600).default(""),
  variationCount: z.number().int().min(3).max(6).default(3),
  engineMode: z.enum(["local", "gemini", "hybrid"]).default("local"),
  enforceLimbConstraints: z.boolean().default(true),
  seed: z.number().int().optional(),
  chokeSupported: z.boolean().optional(),
  techniques: z.object({
    ghostNotes: z.boolean(),
    syncopation: z.boolean(),
    linearDrumming: z.boolean(),
    polyrhythms: z.boolean(),
    polymeter: z.boolean(),
    rhythmicDisplacement: z.boolean(),
    oddTimeSignatures: z.boolean(),
    metricModulation: z.boolean(),
    halfTime: z.boolean(),
    doubleTime: z.boolean(),
    doubleKickBursts: z.boolean(),
    blastBeats: z.boolean(),
    shuffles: z.boolean(),
    triplets: z.boolean(),
    quintuplets: z.boolean(),
    sextuplets: z.boolean(),
    hiHatOpenings: z.boolean(),
    hiHatPedalArticulations: z.boolean(),
    rideBellAccents: z.boolean(),
    cymbalChoking: z.boolean(),
    tomGrooves: z.boolean(),
    paradiddles: z.boolean(),
    flamRudiments: z.boolean(),
    dragRudiments: z.boolean(),
  }),
});
