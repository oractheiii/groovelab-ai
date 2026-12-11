/**
 * Architectural extension interfaces for future GrooveLab AI modules.
 *
 * IMPORTANT: None of the capabilities defined in this file are currently
 * implemented or active in production. They define stable contracts so future
 * audio-analysis, bass/guitar synchronization, and Web MIDI modules can plug
 * into GrooveLab AI without breaking the core 960 PPQN Groove data model.
 */

import { DrumNote, Groove, TimeSignature } from "./music";

export type PlannedFeatureStatus = "planned";

export interface RiffOnsetEvent {
  timeSeconds: number;
  tick: number;
  pitchMidi?: number;
  accentStrength: number; // 0..1
  isLowEndTransient: boolean;
}

export interface BassMidiRiffAnalysisContract {
  status: PlannedFeatureStatus;
  parseBassMidi(buffer: ArrayBuffer): Promise<{
    bpm: number;
    timeSignature: TimeSignature;
    onsets: RiffOnsetEvent[];
  }>;
}

export interface AudioRiffUploadContract {
  status: PlannedFeatureStatus;
  sourceInstrument: "bass_guitar" | "electric_guitar" | "drum_recording";
  extractOnsets(audioBuffer: AudioBuffer): Promise<{
    estimatedBpm: number;
    onsets: RiffOnsetEvent[];
  }>;
}

export interface KickToRiffSyncContract {
  status: PlannedFeatureStatus;
  lockKickToOnsets(
    groove: Groove,
    riffOnsets: RiffOnsetEvent[],
    lockTightness: number // 0..1
  ): DrumNote[];
}

export interface ElectronicDrumMidiInputContract {
  status: PlannedFeatureStatus;
  connectWebMidiInput(deviceId: string): Promise<void>;
  onIncomingHit(callback: (note: number, velocity: number, timestampMs: number) => void): () => void;
}

export interface ExternalWebMidiOutputContract {
  status: PlannedFeatureStatus;
  listOutputDevices(): Promise<Array<{ id: string; name: string; manufacturer?: string }>>;
  sendDrumNote(deviceId: string, channel: number, midiNote: number, velocity: number, durationMs: number): void;
}

export interface PlannedRoadmapItem {
  id: string;
  title: string;
  description: string;
  status: PlannedFeatureStatus;
  architectureHook: string;
}

export const FUTURE_ROADMAP_ITEMS: PlannedRoadmapItem[] = [
  {
    id: "bass-midi-analysis",
    title: "Bass Guitar MIDI Riff Analysis",
    description: "Import a bass MIDI track to detect root-note phrasing, rhythmic accents, and space for kick-drum pocket locking.",
    status: "planned",
    architectureHook: "BassMidiRiffAnalysisContract",
  },
  {
    id: "bass-audio-upload",
    title: "Bass Guitar Audio Upload & Transient Detection",
    description: "Upload DI or amp bass stems to extract rhythmic onsets and groove push/pull feel.",
    status: "planned",
    architectureHook: "AudioRiffUploadContract (bass_guitar)",
  },
  {
    id: "guitar-audio-upload",
    title: "Guitar Riff Audio Upload",
    description: "Analyze palm-muted djent/metal/rock guitar chugs for automatic rhythmic grouping and polymetric phrasing.",
    status: "planned",
    architectureHook: "AudioRiffUploadContract (electric_guitar)",
  },
  {
    id: "kick-riff-sync",
    title: "Automatic Kick-to-Riff Synchronization",
    description: "Map detected riff accents directly onto kick patterns with adjustable lock tightness and human feel.",
    status: "planned",
    architectureHook: "KickToRiffSyncContract",
  },
  {
    id: "ai-accompaniment",
    title: "AI-Generated Drum Accompaniment",
    description: "Compose complete verse/chorus/breakdown drum parts tailored to an uploaded bass or guitar scratch track.",
    status: "planned",
    architectureHook: "Groove + RiffOnsetEvent[] pipeline",
  },
  {
    id: "groove-extraction",
    title: "Groove Extraction from Recordings",
    description: "Extract micro-timing templates and swing maps from live drum recordings into the Humanization Engine.",
    status: "planned",
    architectureHook: "AudioRiffUploadContract (drum_recording)",
  },
  {
    id: "edrum-midi-input",
    title: "Electronic Drum Kit MIDI Input",
    description: "Record live performances from Roland/Alesis/Yamaha e-drums directly into the 960 PPQN grid.",
    status: "planned",
    architectureHook: "ElectronicDrumMidiInputContract",
  },
  {
    id: "web-midi-output",
    title: "Web MIDI Output to External Hardware & DAWs",
    description: "Stream GrooveLab AI playback in real time via Web MIDI to Superior Drummer 3 standalone or REAPER virtual ports.",
    status: "planned",
    architectureHook: "ExternalWebMidiOutputContract",
  },
];
