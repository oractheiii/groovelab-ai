import { InstrumentId } from "./music";

export type HumanizeFeelStyle =
  | "natural"
  | "ahead"
  | "behind"
  | "tight_metal"
  | "loose_vintage"
  | "funk_pocket"
  | "jazz_flow";

export interface InstrumentHumanizeSettings {
  enabled: boolean;
  /** Max timing jitter in ticks (at 960 PPQN, 10 ticks ≈ 5ms at 120 BPM) */
  timingJitterTicks: number;
  /** Intentional systematic pocket offset in ticks (-45..+45; negative = ahead, positive = laid back) */
  timingBiasTicks: number;
  /** Velocity variation range (0..40) */
  velocityVariation: number;
  /** Accent boost on strong beats / downbeats (0..25) */
  accentStrength: number;
  /** Alternating hand/foot subtle velocity drop on weak strokes (0..20) */
  alternatingDelta: number;
}

export interface HumanizationConfig {
  enabled: boolean;
  amount: number; // 0..100 global master scale
  style: HumanizeFeelStyle;
  seed: number;
  useDeterministicSeed: boolean;
  naturalHiHatDynamics: boolean;
  alternatingLimbDynamics: boolean;
  perInstrument: Record<InstrumentId, InstrumentHumanizeSettings>;
}
