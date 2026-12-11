import { InstrumentId, TimeSignature } from "./music";

export interface VelocityHistogramBucket {
  range: string;
  min: number;
  max: number;
  count: number;
}

export interface LimbConflictReport {
  tick: number;
  bar: number;
  instruments: InstrumentId[];
  reason: string;
}

export interface GrooveAnalysisMetrics {
  bpm: number;
  timeSignature: TimeSignature;
  bars: number;
  totalNotes: number;
  notesPerBar: number;
  rhythmicDensityScore: number; // 0..100
  syncopationScore: number; // 0..100
  dominantSubdivision: string;
  subdivisionBreakdown: Record<string, number>;
  ghostNoteCount: number;
  ghostNoteRatio: number; // 0..1
  kickCount: number;
  snareCount: number;
  kickSnareOverlapCount: number;
  kickSnareBalance: string;
  backbeatStrength: number; // 0..100
  velocityMin: number;
  velocityMax: number;
  velocityMean: number;
  velocityStdDev: number;
  velocityHistogram: VelocityHistogramBucket[];
  timingSpreadTicks: number;
  timingMeanOffsetTicks: number;
  pocketFeelEstimate: string;
  accentPatternSummary: string;
  instrumentCounts: Partial<Record<InstrumentId, number>>;
  limbConflicts: LimbConflictReport[];
  physicallyRealistic: boolean;
}

export interface GrooveSuggestion {
  category: "more_interesting" | "heavier" | "simpler" | "funkier" | "more_realistic";
  title: string;
  explanation: string;
  actionableTip: string;
}

export interface GrooveAIAnalysisResult {
  musicalExplanation: string;
  grooveStrengths: string[];
  bassInteractionInsight: string;
  suggestions: GrooveSuggestion[];
  source: "gemini" | "local";
}
