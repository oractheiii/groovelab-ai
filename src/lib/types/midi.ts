import { Articulation, InstrumentId } from "./music";

export interface MidiArticulationMapping {
  instrument: InstrumentId;
  articulation: Articulation;
  midiNote: number; // 0..127
  label: string;
}

export interface MidiMapProfile {
  id: string;
  name: string;
  description: string;
  isBuiltIn: boolean;
  vendor: "General MIDI" | "Superior Drummer 3" | "Custom";
  supportsCymbalChoke: boolean;
  /** Primary MIDI note per instrument row */
  instrumentNotes: Record<InstrumentId, number>;
  /** Optional articulation-specific overrides (e.g. SD3 rimshot, flam, choke, half-open hat) */
  articulationOverrides: Partial<Record<InstrumentId, Partial<Record<Articulation, number>>>>;
  /** MIDI channel (0-indexed; channel 9 = MIDI ch 10 drums) */
  channel: number;
  createdAt: string;
}

export interface MidiValidationIssue {
  severity: "error" | "warning";
  code: string;
  message: string;
  noteId?: string;
  bar?: number;
}

export interface MidiValidationReport {
  valid: boolean;
  errors: MidiValidationIssue[];
  warnings: MidiValidationIssue[];
  noteCount: number;
  mappedNoteRange: [number, number] | null;
  unmappedArticulations: string[];
  chokeNotesIncluded: number;
  limbConflictCount: number;
}
