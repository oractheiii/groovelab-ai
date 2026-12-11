export const INSTRUMENT_IDS = [
  "kick",
  "snare",
  "snare_rimshot",
  "sidestick",
  "hihat_closed",
  "hihat_open",
  "hihat_pedal",
  "ride",
  "ride_bell",
  "crash_1",
  "crash_2",
  "china",
  "splash",
  "tom_high",
  "tom_mid",
  "tom_floor",
] as const;

export type InstrumentId = (typeof INSTRUMENT_IDS)[number];

export const ARTICULATIONS = [
  "hit",
  "ghost",
  "accent",
  "rimshot",
  "sidestick",
  "flam",
  "drag",
  "open",
  "closed",
  "half_open",
  "pedal",
  "bell",
  "choke",
] as const;

export type Articulation = (typeof ARTICULATIONS)[number];

export type LimbType = "right_hand" | "left_hand" | "right_foot" | "left_foot" | "either_hand" | "either_foot";

export interface InstrumentMeta {
  id: InstrumentId;
  name: string;
  shortName: string;
  category: "kick" | "snare" | "hihat" | "cymbal" | "tom";
  color: string;
  bgTint: string;
  defaultArticulation: Articulation;
  preferredLimb: LimbType;
  chokeGroup?: "hihat" | "crash_1" | "crash_2" | "china" | "splash";
  supportsChoke?: boolean;
  defaultDurationTicks: number;
}

export interface TimeSignature {
  numerator: number;
  denominator: 2 | 4 | 8 | 16;
}

export type GridResolution =
  | "1/4"
  | "1/8"
  | "1/16"
  | "1/32"
  | "1/8T"
  | "1/16T"
  | "1/16Q" // quintuplet (5 per beat)
  | "1/16S"; // sextuplet (6 per beat)

export interface DrumNote {
  id: string;
  instrument: InstrumentId;
  /** 1-based bar number for readability and AI parity */
  bar: number;
  /** Absolute canonical start tick across the entire groove (0-indexed, 960 PPQN) */
  startTick: number;
  /** Duration in ticks (960 PPQN) */
  durationTicks: number;
  /** Effective velocity (1..127) */
  velocity: number;
  /** Articulation identifier */
  articulation: Articulation;
  /** User-edited micro-timing offset in ticks (-240..+240) */
  timingOffset?: number;
  /** Pre-humanization snapshot so humanization is 100% reversible */
  humanizeOffsetTicks?: number;
  humanizeVelocityDelta?: number;
  /** Optional assigned limb from limb-constraint engine */
  limb?: "RH" | "LH" | "RF" | "LF";
}

export interface InstrumentTrackState {
  volume: number; // 0..1
  muted: boolean;
  solo: boolean;
}

export interface Groove {
  id: string;
  name: string;
  genre: string;
  bpm: number;
  timeSignature: TimeSignature;
  bars: number;
  ppqn: number; // Always 960 internally
  notes: DrumNote[];
  tags: string[];
  favorite: boolean;
  collectionId?: string | null;
  createdAt: string;
  updatedAt: string;
  source: "local" | "ai" | "hybrid" | "imported" | "academy" | "manual";
  description?: string;
  musicalNotes?: string;
  humanizationApplied?: boolean;
  humanizationSeed?: number;
}

export interface StudioTab {
  id:
    | "studio"
    | "composer"
    | "arranger"
    | "library"
    | "analyzer"
    | "academy"
    | "settings";
  label: string;
}
