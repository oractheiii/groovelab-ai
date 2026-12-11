"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  DrumNote,
  GridResolution,
  Groove,
  INSTRUMENT_IDS,
  InstrumentId,
  InstrumentTrackState,
  StudioTab,
  TimeSignature,
} from "@/lib/types/music";
import { MidiMapProfile } from "@/lib/types/midi";
import { HumanizationConfig } from "@/lib/types/humanize";
import { SongArrangement } from "@/lib/types/arranger";
import { BUILT_IN_MIDI_PROFILES, SD3_CORE_PROFILE } from "@/lib/midi/maps";
import {
  applyHumanization,
  createDefaultHumanizationConfig,
  revertHumanization,
} from "@/lib/music/humanizer";
import {
  createDefaultGeneratorConfig,
  generateLocalGrooveVariations,
} from "@/lib/generator/localGenerator";
import { GrooveCollection, studioDb } from "@/lib/storage/indexedDb";
import { drumAudioEngine, PlaybackStateSnapshot } from "@/lib/audio/drumAudioEngine";
import { quantizeNotes, tickToBarAndOffset, ticksPerBar } from "@/lib/music/timing";
import { enforceLimbConstraints } from "@/lib/music/limbConstraints";
import { GeneratedVariation, GeneratorConfig } from "@/lib/types/generator";

const MAX_HISTORY = 50;

function createInitialGroove(): Groove {
  const cfg = createDefaultGeneratorConfig();
  cfg.genre = "funk_rock";
  cfg.bpm = 108;
  cfg.bars = 2;
  cfg.seed = 2026;
  cfg.fillFrequency = 60;
  cfg.humanization = 35;
  const vars = generateLocalGrooveVariations(cfg);
  return {
    ...vars[0].groove,
    id: "starter-groove-funk-rock",
    name: "Studio Starter — Funk Rock Pocket",
  };
}

function createDefaultTrackStates(): Record<InstrumentId, InstrumentTrackState> {
  const rec = {} as Record<InstrumentId, InstrumentTrackState>;
  for (const id of INSTRUMENT_IDS) {
    rec[id] = { volume: 0.85, muted: false, solo: false };
  }
  return rec;
}

function createInitialArrangement(starterGroove: Groove): SongArrangement {
  const now = new Date().toISOString();
  return {
    id: "default-song-arrangement",
    name: "Untitled Bass & Drum Session",
    bpm: starterGroove.bpm,
    sections: [
      {
        id: "sec-intro-1",
        type: "intro",
        label: "Intro",
        grooveId: starterGroove.id,
        grooveSnapshot: starterGroove,
        repetitions: 1,
        complexityOverride: 4,
        transition: "short_fill",
        addCrashOnEntry: true,
        color: "#38BDF8",
      },
      {
        id: "sec-verse-1",
        type: "verse",
        label: "Verse 1",
        grooveId: starterGroove.id,
        grooveSnapshot: starterGroove,
        repetitions: 2,
        complexityOverride: 6,
        transition: "full_bar_fill",
        addCrashOnEntry: true,
        color: "#8B5CF6",
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
}

export interface StudioToast {
  id: string;
  type: "info" | "success" | "warning" | "error";
  message: string;
}

interface StudioContextValue {
  activeTab: StudioTab["id"];
  setActiveTab: (tab: StudioTab["id"]) => void;

  // Active Groove & Undo/Redo
  groove: Groove;
  setGroove: (next: Groove, recordUndo?: boolean) => void;
  updateGrooveNotes: (updater: (notes: DrumNote[]) => DrumNote[], recordUndo?: boolean) => void;
  updateGrooveMeta: (patch: Partial<Pick<Groove, "name" | "bpm" | "timeSignature" | "bars" | "genre" | "tags">>) => void;
  duplicateBar: (barNumber: number) => void;
  quantizeActiveGroove: (resolution: GridResolution, strength?: number) => void;
  enforceLimbConstraintsNow: () => void;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;

  // Selection & Clipboard
  selectedNoteIds: Set<string>;
  setSelectedNoteIds: React.Dispatch<React.SetStateAction<Set<string>>>;
  copySelectedNotes: () => void;
  pasteNotesAtTick: (targetTick: number) => void;
  deleteSelectedNotes: () => void;
  clipboardCount: number;

  // Sequencer View Controls
  gridResolution: GridResolution;
  setGridResolution: (res: GridResolution) => void;
  zoom: number;
  setZoom: (z: number) => void;

  // Humanization
  humanizeConfig: HumanizationConfig;
  setHumanizeConfig: React.Dispatch<React.SetStateAction<HumanizationConfig>>;
  applyHumanizeNow: (overrideCfg?: HumanizationConfig) => void;
  revertHumanizeNow: () => void;

  // Playback & Mixer
  playback: PlaybackStateSnapshot;
  loop: boolean;
  setLoop: (val: boolean) => void;
  metronome: boolean;
  setMetronome: (val: boolean) => void;
  masterVolume: number;
  setMasterVolume: (val: number) => void;
  trackStates: Record<InstrumentId, InstrumentTrackState>;
  setTrackVolume: (id: InstrumentId, volume: number) => void;
  toggleTrackMute: (id: InstrumentId) => void;
  toggleTrackSolo: (id: InstrumentId) => void;
  playTransport: () => void;
  pauseTransport: () => void;
  stopTransport: () => void;
  auditionGroove: (g: Groove) => void;

  // Composer State
  generatorConfig: GeneratorConfig;
  setGeneratorConfig: React.Dispatch<React.SetStateAction<GeneratorConfig>>;
  generatedVariations: GeneratedVariation[];
  setGeneratedVariations: React.Dispatch<React.SetStateAction<GeneratedVariation[]>>;

  // Library & IndexedDB
  savedGrooves: Groove[];
  collections: GrooveCollection[];
  saveActiveGrooveToLibrary: (nameOverride?: string) => Promise<void>;
  saveGrooveToLibrary: (g: Groove) => Promise<void>;
  deleteGrooveFromLibrary: (id: string) => Promise<void>;
  toggleFavoriteGroove: (id: string) => Promise<void>;
  renameLibraryGroove: (id: string, name: string) => Promise<void>;
  updateLibraryGrooveTags: (id: string, tags: string[]) => Promise<void>;
  assignGrooveCollection: (grooveId: string, collectionId: string | null) => Promise<void>;
  createCollection: (name: string, color?: string) => Promise<void>;
  deleteCollection: (id: string) => Promise<void>;
  refreshLibrary: () => Promise<void>;

  // Song Arranger
  arrangement: SongArrangement;
  setArrangement: React.Dispatch<React.SetStateAction<SongArrangement>>;
  savedArrangements: SongArrangement[];
  saveArrangementToDb: (arr?: SongArrangement) => Promise<void>;

  // MIDI Profiles
  midiProfiles: MidiMapProfile[];
  activeMidiProfileId: string;
  activeMidiProfile: MidiMapProfile;
  setActiveMidiProfileId: (id: string) => void;
  saveCustomMidiProfile: (profile: MidiMapProfile) => Promise<void>;
  deleteCustomMidiProfile: (id: string) => Promise<void>;

  // Server Gemini Status & Toasts
  geminiConfigured: boolean;
  geminiModel: string;
  toasts: StudioToast[];
  notify: (message: string, type?: StudioToast["type"]) => void;
}

const StudioContext = createContext<StudioContextValue | null>(null);

export function StudioProvider({ children }: { children: React.ReactNode }) {
  const [activeTab, setActiveTab] = useState<StudioTab["id"]>("studio");
  const [groove, setGrooveState] = useState<Groove>(() => createInitialGroove());
  const [undoStack, setUndoStack] = useState<Groove[]>([]);
  const [redoStack, setRedoStack] = useState<Groove[]>([]);

  const [selectedNoteIds, setSelectedNoteIds] = useState<Set<string>>(new Set());
  const [clipboard, setClipboard] = useState<DrumNote[]>([]);

  const [gridResolution, setGridResolution] = useState<GridResolution>("1/16");
  const [zoom, setZoom] = useState<number>(1.0);

  const [humanizeConfig, setHumanizeConfig] = useState<HumanizationConfig>(() =>
    createDefaultHumanizationConfig("natural", 45, 4242)
  );

  // Playback state
  const [playback, setPlayback] = useState<PlaybackStateSnapshot>({
    isPlaying: false,
    isPaused: false,
    currentTick: 0,
    currentBar: 1,
    currentBeat: 1,
  });
  const [loop, setLoopState] = useState(true);
  const [metronome, setMetronomeState] = useState(false);
  const [masterVolume, setMasterVolumeState] = useState(0.85);
  const [trackStates, setTrackStates] = useState<Record<InstrumentId, InstrumentTrackState>>(
    () => createDefaultTrackStates()
  );

  // Composer state
  const [generatorConfig, setGeneratorConfig] = useState<GeneratorConfig>(() =>
    createDefaultGeneratorConfig()
  );
  const [generatedVariations, setGeneratedVariations] = useState<GeneratedVariation[]>([]);

  // Persistence
  const [savedGrooves, setSavedGrooves] = useState<Groove[]>([]);
  const [collections, setCollections] = useState<GrooveCollection[]>([]);
  const [arrangement, setArrangement] = useState<SongArrangement>(() =>
    createInitialArrangement(createInitialGroove())
  );
  const [savedArrangements, setSavedArrangements] = useState<SongArrangement[]>([]);

  // MIDI Profiles
  const [customMidiProfiles, setCustomMidiProfiles] = useState<MidiMapProfile[]>([]);
  const [activeMidiProfileId, setActiveMidiProfileIdState] = useState<string>(SD3_CORE_PROFILE.id);

  // Health & notifications
  const [geminiConfigured, setGeminiConfigured] = useState(false);
  const [geminiModel, setGeminiModel] = useState("gemini-2.5-flash");
  const [toasts, setToasts] = useState<StudioToast[]>([]);

  const grooveRef = useRef(groove);
  grooveRef.current = groove;

  const notify = useCallback((message: string, type: StudioToast["type"] = "info") => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, type, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  // Sync engine subscription
  useEffect(() => {
    const unsub = drumAudioEngine.subscribe((snap) => {
      setPlayback(snap);
    });
    return () => {
      unsub();
      drumAudioEngine.stop();
    };
  }, []);

  // Keep audio engine synchronized with active groove & mixer
  useEffect(() => {
    drumAudioEngine.setGroove(groove);
  }, [groove]);

  useEffect(() => {
    drumAudioEngine.setTrackStates(trackStates);
  }, [trackStates]);

  // Initial load from IndexedDB + server health check
  const refreshLibrary = useCallback(async () => {
    try {
      const [grooves, cols, arrs, maps, savedProfileId] = await Promise.all([
        studioDb.listGrooves(),
        studioDb.listCollections(),
        studioDb.listArrangements(),
        studioDb.listCustomMidiMaps(),
        studioDb.getSetting<string>("activeMidiProfileId", SD3_CORE_PROFILE.id),
      ]);
      setSavedGrooves(grooves);
      setCollections(cols);
      setSavedArrangements(arrs);
      if (arrs.length > 0) {
        setArrangement(arrs[0]);
      }
      setCustomMidiProfiles(maps);
      setActiveMidiProfileIdState(savedProfileId);
    } catch {
      // IndexedDB unavailable in SSR/private mode — graceful no-op
    }
  }, []);

  useEffect(() => {
    refreshLibrary();
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        setGeminiConfigured(Boolean(d.geminiConfigured));
        if (d.model) setGeminiModel(d.model);
      })
      .catch(() => {});
  }, [refreshLibrary]);

  const midiProfiles = useMemo(
    () => [...BUILT_IN_MIDI_PROFILES, ...customMidiProfiles],
    [customMidiProfiles]
  );

  const activeMidiProfile = useMemo(
    () => midiProfiles.find((p) => p.id === activeMidiProfileId) ?? SD3_CORE_PROFILE,
    [midiProfiles, activeMidiProfileId]
  );

  const setActiveMidiProfileId = useCallback((id: string) => {
    setActiveMidiProfileIdState(id);
    studioDb.setSetting("activeMidiProfileId", id).catch(() => {});
  }, []);

  const setGroove = useCallback((next: Groove, recordUndo = true) => {
    setGrooveState((prev) => {
      if (recordUndo) {
        setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), prev]);
        setRedoStack([]);
      }
      return { ...next, updatedAt: new Date().toISOString() };
    });
  }, []);

  const updateGrooveNotes = useCallback(
    (updater: (notes: DrumNote[]) => DrumNote[], recordUndo = true) => {
      setGrooveState((prev) => {
        if (recordUndo) {
          setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), prev]);
          setRedoStack([]);
        }
        return {
          ...prev,
          notes: updater(prev.notes),
          updatedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const updateGrooveMeta = useCallback(
    (
      patch: Partial<
        Pick<Groove, "name" | "bpm" | "timeSignature" | "bars" | "genre" | "tags">
      >
    ) => {
      setGrooveState((prev) => {
        const nextTs: TimeSignature = patch.timeSignature ?? prev.timeSignature;
        const nextBars = Math.max(1, Math.min(16, patch.bars ?? prev.bars));
        const maxTick = ticksPerBar(nextTs) * nextBars;
        const nextBpm = patch.bpm
          ? Math.max(40, Math.min(300, patch.bpm))
          : prev.bpm;

        if (patch.bpm) {
          drumAudioEngine.setBpm(nextBpm);
        }

        const clampedNotes = prev.notes
          .filter((n) => n.startTick < maxTick)
          .map((n) => ({
            ...n,
            bar: tickToBarAndOffset(n.startTick, nextTs).bar,
          }));

        return {
          ...prev,
          ...patch,
          bpm: nextBpm,
          timeSignature: nextTs,
          bars: nextBars,
          notes: clampedNotes,
          updatedAt: new Date().toISOString(),
        };
      });
    },
    []
  );

  const duplicateBar = useCallback(
    (barNumber: number) => {
      const g = grooveRef.current;
      if (g.bars >= 16) {
        notify("Maximum of 16 bars reached in sequencer.", "warning");
        return;
      }
      const barTicks = ticksPerBar(g.timeSignature);
      const sourceStart = (barNumber - 1) * barTicks;
      const sourceEnd = barNumber * barTicks;
      const newBarNum = g.bars + 1;
      const targetStart = (newBarNum - 1) * barTicks;

      const sourceNotes = g.notes.filter(
        (n) => n.startTick >= sourceStart && n.startTick < sourceEnd
      );
      const cloned: DrumNote[] = sourceNotes.map((n, idx) => ({
        ...n,
        id: `dup-${Date.now()}-${idx}-${n.instrument}`,
        bar: newBarNum,
        startTick: targetStart + (n.startTick - sourceStart),
      }));

      setGroove(
        {
          ...g,
          bars: newBarNum,
          notes: [...g.notes, ...cloned].sort((a, b) => a.startTick - b.startTick),
        },
        true
      );
      notify(`Duplicated Bar ${barNumber} → Bar ${newBarNum}`, "success");
    },
    [notify, setGroove]
  );

  const quantizeActiveGroove = useCallback(
    (resolution: GridResolution, strength = 1.0) => {
      const g = grooveRef.current;
      const quantized = quantizeNotes(
        g.notes,
        resolution,
        g.timeSignature,
        g.bars,
        strength,
        true
      );
      setGroove({ ...g, notes: quantized }, true);
      notify(`Quantized ${g.notes.length} notes to ${resolution}.`, "success");
    },
    [notify, setGroove]
  );

  const enforceLimbConstraintsNow = useCallback(() => {
    const g = grooveRef.current;
    const res = enforceLimbConstraints(g.notes, g.timeSignature);
    setGroove({ ...g, notes: res.notes }, true);
    if (res.removedCount > 0) {
      notify(
        `Resolved ${res.removedCount} overlapping hit(s) for realistic 4-limb drumming.`,
        "success"
      );
    } else {
      notify("Groove already passes 4-limb physical drummer constraints.", "info");
    }
  }, [notify, setGroove]);

  const undo = useCallback(() => {
    setUndoStack((prevUndo) => {
      if (prevUndo.length === 0) return prevUndo;
      const previous = prevUndo[prevUndo.length - 1];
      setRedoStack((r) => [...r.slice(-(MAX_HISTORY - 1)), grooveRef.current]);
      setGrooveState(previous);
      return prevUndo.slice(0, -1);
    });
  }, []);

  const redo = useCallback(() => {
    setRedoStack((prevRedo) => {
      if (prevRedo.length === 0) return prevRedo;
      const next = prevRedo[prevRedo.length - 1];
      setUndoStack((u) => [...u.slice(-(MAX_HISTORY - 1)), grooveRef.current]);
      setGrooveState(next);
      return prevRedo.slice(0, -1);
    });
  }, []);

  const copySelectedNotes = useCallback(() => {
    const selected = grooveRef.current.notes.filter((n) => selectedNoteIds.has(n.id));
    if (selected.length === 0) {
      notify("Select one or more notes on the grid first to copy.", "warning");
      return;
    }
    setClipboard(selected);
    notify(`Copied ${selected.length} note(s) to clipboard.`, "info");
  }, [notify, selectedNoteIds]);

  const pasteNotesAtTick = useCallback(
    (targetTick: number) => {
      if (clipboard.length === 0) {
        notify("Clipboard is empty. Copy notes first.", "warning");
        return;
      }
      const g = grooveRef.current;
      const minTick = Math.min(...clipboard.map((n) => n.startTick));
      const maxTick = ticksPerBar(g.timeSignature) * g.bars;
      const pasted: DrumNote[] = [];

      clipboard.forEach((n, idx) => {
        const newTick = targetTick + (n.startTick - minTick);
        if (newTick >= 0 && newTick < maxTick) {
          pasted.push({
            ...n,
            id: `paste-${Date.now()}-${idx}-${newTick}`,
            startTick: newTick,
            bar: tickToBarAndOffset(newTick, g.timeSignature).bar,
          });
        }
      });

      if (pasted.length > 0) {
        updateGrooveNotes(
          (notes) => [...notes, ...pasted].sort((a, b) => a.startTick - b.startTick),
          true
        );
        setSelectedNoteIds(new Set(pasted.map((p) => p.id)));
        notify(`Pasted ${pasted.length} note(s).`, "success");
      }
    },
    [clipboard, notify, updateGrooveNotes]
  );

  const deleteSelectedNotes = useCallback(() => {
    if (selectedNoteIds.size === 0) return;
    const count = selectedNoteIds.size;
    updateGrooveNotes((notes) => notes.filter((n) => !selectedNoteIds.has(n.id)), true);
    setSelectedNoteIds(new Set());
    notify(`Deleted ${count} note(s).`, "info");
  }, [notify, selectedNoteIds, updateGrooveNotes]);

  const applyHumanizeNow = useCallback(
    (overrideCfg?: HumanizationConfig) => {
      const cfg = overrideCfg ?? humanizeConfig;
      const g = grooveRef.current;
      const nextNotes = applyHumanization(g.notes, cfg, g.timeSignature);
      setGroove(
        {
          ...g,
          notes: nextNotes,
          humanizationApplied: cfg.enabled && cfg.amount > 0,
          humanizationSeed: cfg.seed,
        },
        true
      );
      notify(
        `Applied ${cfg.style.replace("_", " ")} humanization (${cfg.amount}%, seed ${cfg.seed}).`,
        "success"
      );
    },
    [humanizeConfig, notify, setGroove]
  );

  const revertHumanizeNow = useCallback(() => {
    const g = grooveRef.current;
    const reverted = revertHumanization(g.notes);
    setGroove(
      {
        ...g,
        notes: reverted,
        humanizationApplied: false,
      },
      true
    );
    notify("Reverted humanization to clean pre-humanized timing & velocity.", "info");
  }, [notify, setGroove]);

  // Transport controls
  const setLoop = useCallback((val: boolean) => {
    setLoopState(val);
    drumAudioEngine.setLoop(val);
  }, []);

  const setMetronome = useCallback((val: boolean) => {
    setMetronomeState(val);
    drumAudioEngine.setMetronome(val);
  }, []);

  const setMasterVolume = useCallback((val: number) => {
    setMasterVolumeState(val);
    drumAudioEngine.setMasterVolume(val);
  }, []);

  const setTrackVolume = useCallback((id: InstrumentId, volume: number) => {
    setTrackStates((prev) => ({
      ...prev,
      [id]: { ...prev[id], volume },
    }));
  }, []);

  const toggleTrackMute = useCallback((id: InstrumentId) => {
    setTrackStates((prev) => ({
      ...prev,
      [id]: { ...prev[id], muted: !prev[id].muted },
    }));
  }, []);

  const toggleTrackSolo = useCallback((id: InstrumentId) => {
    setTrackStates((prev) => ({
      ...prev,
      [id]: { ...prev[id], solo: !prev[id].solo },
    }));
  }, []);

  const playTransport = useCallback(() => {
    drumAudioEngine.play(grooveRef.current);
  }, []);

  const pauseTransport = useCallback(() => {
    drumAudioEngine.pause();
  }, []);

  const stopTransport = useCallback(() => {
    drumAudioEngine.stop();
  }, []);

  const auditionGroove = useCallback((g: Groove) => {
    drumAudioEngine.stop();
    drumAudioEngine.play(g);
  }, []);

  // Library operations
  const saveGrooveToLibrary = useCallback(
    async (g: Groove) => {
      const toSave: Groove = {
        ...g,
        id: g.id.startsWith("starter-") ? `lib-${Date.now()}` : g.id,
        updatedAt: new Date().toISOString(),
      };
      await studioDb.saveGroove(toSave);
      await refreshLibrary();
      notify(`Saved "${toSave.name}" to Groove Library.`, "success");
    },
    [notify, refreshLibrary]
  );

  const saveActiveGrooveToLibrary = useCallback(
    async (nameOverride?: string) => {
      const g = grooveRef.current;
      const toSave: Groove = {
        ...g,
        id: g.id.startsWith("starter-") ? `lib-${Date.now()}` : g.id,
        name: nameOverride?.trim() || g.name,
        updatedAt: new Date().toISOString(),
      };
      setGrooveState(toSave);
      await studioDb.saveGroove(toSave);
      await refreshLibrary();
      notify(`Saved "${toSave.name}" to IndexedDB Groove Library.`, "success");
    },
    [notify, refreshLibrary]
  );

  const deleteGrooveFromLibrary = useCallback(
    async (id: string) => {
      await studioDb.deleteGroove(id);
      await refreshLibrary();
      notify("Deleted groove from Library.", "info");
    },
    [notify, refreshLibrary]
  );

  const toggleFavoriteGroove = useCallback(
    async (id: string) => {
      const target = savedGrooves.find((g) => g.id === id);
      if (!target) return;
      await studioDb.saveGroove({ ...target, favorite: !target.favorite });
      await refreshLibrary();
    },
    [refreshLibrary, savedGrooves]
  );

  const renameLibraryGroove = useCallback(
    async (id: string, name: string) => {
      const target = savedGrooves.find((g) => g.id === id);
      if (!target || !name.trim()) return;
      await studioDb.saveGroove({ ...target, name: name.trim() });
      await refreshLibrary();
    },
    [refreshLibrary, savedGrooves]
  );

  const updateLibraryGrooveTags = useCallback(
    async (id: string, tags: string[]) => {
      const target = savedGrooves.find((g) => g.id === id);
      if (!target) return;
      await studioDb.saveGroove({ ...target, tags });
      await refreshLibrary();
    },
    [refreshLibrary, savedGrooves]
  );

  const assignGrooveCollection = useCallback(
    async (grooveId: string, collectionId: string | null) => {
      const target = savedGrooves.find((g) => g.id === grooveId);
      if (!target) return;
      await studioDb.saveGroove({ ...target, collectionId });
      await refreshLibrary();
    },
    [refreshLibrary, savedGrooves]
  );

  const createCollection = useCallback(
    async (name: string, color = "#8b5cf6") => {
      if (!name.trim()) return;
      await studioDb.saveCollection({
        id: `col-${Date.now()}`,
        name: name.trim(),
        color,
        createdAt: new Date().toISOString(),
      });
      await refreshLibrary();
      notify(`Created collection "${name.trim()}".`, "success");
    },
    [notify, refreshLibrary]
  );

  const deleteCollection = useCallback(
    async (id: string) => {
      await studioDb.deleteCollection(id);
      await refreshLibrary();
      notify("Deleted collection.", "info");
    },
    [notify, refreshLibrary]
  );

  const saveArrangementToDb = useCallback(
    async (arr?: SongArrangement) => {
      const target = arr ?? arrangement;
      await studioDb.saveArrangement(target);
      await refreshLibrary();
      notify(`Saved arrangement "${target.name}".`, "success");
    },
    [arrangement, notify, refreshLibrary]
  );

  const saveCustomMidiProfile = useCallback(
    async (profile: MidiMapProfile) => {
      await studioDb.saveMidiMap(profile);
      await refreshLibrary();
      setActiveMidiProfileId(profile.id);
      notify(`Saved MIDI profile "${profile.name}".`, "success");
    },
    [notify, refreshLibrary, setActiveMidiProfileId]
  );

  const deleteCustomMidiProfile = useCallback(
    async (id: string) => {
      await studioDb.deleteMidiMap(id);
      if (activeMidiProfileId === id) {
        setActiveMidiProfileId(SD3_CORE_PROFILE.id);
      }
      await refreshLibrary();
      notify("Deleted custom MIDI mapping profile.", "info");
    },
    [activeMidiProfileId, notify, refreshLibrary, setActiveMidiProfileId]
  );

  const value: StudioContextValue = {
    activeTab,
    setActiveTab,
    groove,
    setGroove,
    updateGrooveNotes,
    updateGrooveMeta,
    duplicateBar,
    quantizeActiveGroove,
    enforceLimbConstraintsNow,
    canUndo: undoStack.length > 0,
    canRedo: redoStack.length > 0,
    undo,
    redo,
    selectedNoteIds,
    setSelectedNoteIds,
    copySelectedNotes,
    pasteNotesAtTick,
    deleteSelectedNotes,
    clipboardCount: clipboard.length,
    gridResolution,
    setGridResolution,
    zoom,
    setZoom,
    humanizeConfig,
    setHumanizeConfig,
    applyHumanizeNow,
    revertHumanizeNow,
    playback,
    loop,
    setLoop,
    metronome,
    setMetronome,
    masterVolume,
    setMasterVolume,
    trackStates,
    setTrackVolume,
    toggleTrackMute,
    toggleTrackSolo,
    playTransport,
    pauseTransport,
    stopTransport,
    auditionGroove,
    generatorConfig,
    setGeneratorConfig,
    generatedVariations,
    setGeneratedVariations,
    savedGrooves,
    collections,
    saveActiveGrooveToLibrary,
    saveGrooveToLibrary,
    deleteGrooveFromLibrary,
    toggleFavoriteGroove,
    renameLibraryGroove,
    updateLibraryGrooveTags,
    assignGrooveCollection,
    createCollection,
    deleteCollection,
    refreshLibrary,
    arrangement,
    setArrangement,
    savedArrangements,
    saveArrangementToDb,
    midiProfiles,
    activeMidiProfileId,
    activeMidiProfile,
    setActiveMidiProfileId,
    saveCustomMidiProfile,
    deleteCustomMidiProfile,
    geminiConfigured,
    geminiModel,
    toasts,
    notify,
  };

  return <StudioContext.Provider value={value}>{children}</StudioContext.Provider>;
}

export function useStudio() {
  const ctx = useContext(StudioContext);
  if (!ctx) throw new Error("useStudio must be used inside StudioProvider");
  return ctx;
}
