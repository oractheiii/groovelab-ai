import { InstrumentId, TimeSignature } from "./music";

export const GENRES = [
  "progressive_metal",
  "djent",
  "metalcore",
  "thrash_metal",
  "death_metal",
  "funk_rock",
  "jazz_fusion",
  "latin_rock",
  "salsa",
  "cumbia",
  "merengue",
  "classic_rock",
  "hard_rock",
  "reggae",
  "blues",
  "pop",
  "rnb",
  "hip_hop",
] as const;

export type GenreId = (typeof GENRES)[number];

export interface GenreInfo {
  id: GenreId;
  label: string;
  category: "Metal & Prog" | "Rock & Funk" | "Latin" | "Groove, Jazz & Urban";
  defaultBpm: number;
  bpmRange: [number, number];
  defaultTimeSignature: TimeSignature;
  defaultPrimaryCymbal: PrimaryCymbal;
  defaultSwing: number;
  description: string;
}

export type GrooveFeel =
  | "straight"
  | "swung"
  | "laid_back"
  | "pushed"
  | "tight_modern"
  | "half_time"
  | "double_time"
  | "pocket_funk"
  | "latin_clave";

export type PrimaryCymbal =
  | "hihat_closed"
  | "hihat_open"
  | "ride"
  | "ride_bell"
  | "crash_1"
  | "china"
  | "tom_floor";

export interface AdvancedTechniquesConfig {
  ghostNotes: boolean;
  syncopation: boolean;
  linearDrumming: boolean;
  polyrhythms: boolean;
  polymeter: boolean;
  rhythmicDisplacement: boolean;
  oddTimeSignatures: boolean;
  metricModulation: boolean;
  halfTime: boolean;
  doubleTime: boolean;
  doubleKickBursts: boolean;
  blastBeats: boolean;
  shuffles: boolean;
  triplets: boolean;
  quintuplets: boolean;
  sextuplets: boolean;
  hiHatOpenings: boolean;
  hiHatPedalArticulations: boolean;
  rideBellAccents: boolean;
  cymbalChoking: boolean;
  tomGrooves: boolean;
  paradiddles: boolean;
  flamRudiments: boolean;
  dragRudiments: boolean;
}

export type GenerationEngineMode = "local" | "gemini" | "hybrid";

export interface GeneratorConfig {
  genre: GenreId;
  bpm: number; // 40..300
  timeSignature: TimeSignature;
  bars: number; // 1..16
  complexity: number; // 1..10
  humanization: number; // 0..100
  swing: number; // 0..100
  dynamicVariation: number; // 0..100
  rhythmicDensity: number; // 1..10
  grooveFeel: GrooveFeel;
  ghostNoteIntensity: number; // 0..100
  kickComplexity: number; // 1..10
  hiHatComplexity: number; // 1..10
  fillFrequency: number; // 0..100
  fillComplexity: number; // 1..10
  primaryCymbal: PrimaryCymbal;
  naturalLanguagePrompt: string;
  variationCount: number; // 3..6
  engineMode: GenerationEngineMode;
  enforceLimbConstraints: boolean;
  seed?: number;
  techniques: AdvancedTechniquesConfig;
  chokeSupported?: boolean;
  preferredFillInstruments?: InstrumentId[];
}

export interface GeneratedVariation {
  id: string;
  label: string;
  summary: string;
  source: "local" | "ai" | "hybrid";
  groove: import("./music").Groove;
  warnings: string[];
  fallbackUsed?: boolean;
  fallbackReason?: string;
}
