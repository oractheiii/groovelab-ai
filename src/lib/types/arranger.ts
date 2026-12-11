import { Groove } from "./music";

export const SONG_SECTION_TYPES = [
  "intro",
  "verse",
  "pre_chorus",
  "chorus",
  "bridge",
  "breakdown",
  "instrumental",
  "solo",
  "outro",
] as const;

export type SongSectionType = (typeof SONG_SECTION_TYPES)[number];

export type TransitionStyle =
  | "none"
  | "short_fill"
  | "full_bar_fill"
  | "crash_swell"
  | "stop_hit"
  | "double_kick_pickup";

export interface SongSectionItem {
  id: string;
  type: SongSectionType;
  label: string;
  grooveId: string;
  grooveSnapshot: Groove;
  repetitions: number; // 1..8
  complexityOverride: number; // 1..10
  transition: TransitionStyle;
  addCrashOnEntry: boolean;
  color: string;
}

export interface SongArrangement {
  id: string;
  name: string;
  bpm: number;
  sections: SongSectionItem[];
  createdAt: string;
  updatedAt: string;
}
