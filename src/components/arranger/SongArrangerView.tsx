"use client";

import React, { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Download,
  GripVertical,
  Layers,
  Play,
  Plus,
  Save,
  Trash2,
} from "lucide-react";
import { useStudio } from "@/store/useStudioStore";
import {
  SONG_SECTION_TYPES,
  SongSectionItem,
  SongSectionType,
  TransitionStyle,
} from "@/lib/types/arranger";
import { SONG_SECTION_META } from "@/lib/music/constants";
import {
  exportGrooveToMidi,
  exportSongArrangementToMidi,
  flattenSectionToGroove,
} from "@/lib/midi/midiEngine";
import { downloadMidiBytes } from "../layout/StudioHeader";
import { formatTimeSignature } from "@/lib/music/timing";

const TRANSITION_OPTIONS: Array<{ id: TransitionStyle; label: string }> = [
  { id: "none", label: "None (Straight)" },
  { id: "short_fill", label: "Short 2-Beat Fill" },
  { id: "full_bar_fill", label: "Full-Bar Fill" },
  { id: "double_kick_pickup", label: "Double-Kick Pickup" },
  { id: "crash_swell", label: "Crash Swell Build" },
  { id: "stop_hit", label: "Dramatic Stop-Hit Choke" },
];

export function SongArrangerView() {
  const {
    groove: activeGroove,
    savedGrooves,
    arrangement,
    setArrangement,
    saveArrangementToDb,
    activeMidiProfile,
    auditionGroove,
    notify,
  } = useStudio();

  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    arrangement.sections[0]?.id ?? null
  );

  const availableGrooves = [
    activeGroove,
    ...savedGrooves.filter((g) => g.id !== activeGroove.id),
  ];

  const selectedSection =
    arrangement.sections.find((s) => s.id === selectedSectionId) ??
    arrangement.sections[0] ??
    null;

  const totalBars = arrangement.sections.reduce(
    (sum, s) => sum + s.grooveSnapshot.bars * s.repetitions,
    0
  );

  const addSection = (type: SongSectionType) => {
    const meta = SONG_SECTION_META[type];
    const newSec: SongSectionItem = {
      id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      type,
      label: meta.label,
      grooveId: activeGroove.id,
      grooveSnapshot: activeGroove,
      repetitions: 2,
      complexityOverride: meta.defaultComplexity,
      transition: "short_fill",
      addCrashOnEntry: true,
      color: meta.color,
    };
    setArrangement((prev) => ({
      ...prev,
      sections: [...prev.sections, newSec],
    }));
    setSelectedSectionId(newSec.id);
  };

  const updateSection = (id: string, patch: Partial<SongSectionItem>) => {
    setArrangement((prev) => ({
      ...prev,
      sections: prev.sections.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const removeSection = (id: string) => {
    setArrangement((prev) => ({
      ...prev,
      sections: prev.sections.filter((s) => s.id !== id),
    }));
  };

  const moveSection = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= arrangement.sections.length || fromIdx === toIdx) return;
    setArrangement((prev) => {
      const copy = [...prev.sections];
      const [moved] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, moved);
      return { ...prev, sections: copy };
    });
  };

  const handleExportSection = (section: SongSectionItem) => {
    try {
      const flat = flattenSectionToGroove(section, arrangement.bpm);
      const res = exportGrooveToMidi(flat, activeMidiProfile);
      downloadMidiBytes(res.bytes, res.fileName);
      notify(`Exported section "${section.label}" (${res.validation.noteCount} notes).`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Section export failed.", "error");
    }
  };

  const handleExportFullSong = () => {
    try {
      const res = exportSongArrangementToMidi(arrangement, activeMidiProfile);
      downloadMidiBytes(res.bytes, res.fileName);
      notify(
        `Exported full song "${res.fileName}" (${totalBars} bars, ${res.validation.noteCount} drum hits) for REAPER / SD3!`,
        "success"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Song export failed.", "error");
    }
  };

  return (
    <div className="space-y-4">
      {/* Header & Global Song Settings */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#252938] bg-[#141721] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-base font-bold text-white">
              <Layers className="h-4 w-4 text-purple-400" />
              Song Arranger Timeline
            </h2>
            <p className="text-xs text-slate-400">
              Drag and drop song sections, configure fills and repetitions, and export complete drum
              tracks to REAPER & Superior Drummer 3.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={arrangement.name}
            onChange={(e) => setArrangement((p) => ({ ...p, name: e.target.value }))}
            aria-label="Song Arrangement Title"
            className="w-52 rounded-lg bg-[#0c0e14] px-2.5 py-1.5 text-xs font-semibold text-white outline-none ring-1 ring-[#2a2f42] focus:ring-purple-500"
          />
          <label className="flex items-center gap-1.5 rounded-lg bg-[#0c0e14] px-2.5 py-1.5 text-xs ring-1 ring-[#2a2f42]">
            <span className="text-slate-400">Song BPM</span>
            <input
              type="number"
              min={40}
              max={300}
              value={arrangement.bpm}
              onChange={(e) =>
                setArrangement((p) => ({
                  ...p,
                  bpm: Math.max(40, Math.min(300, Number(e.target.value) || 120)),
                }))
              }
              className="w-14 bg-transparent text-center font-mono-studio font-semibold text-emerald-300 outline-none"
            />
          </label>

          <button
            type="button"
            onClick={() => saveArrangementToDb()}
            className="flex items-center gap-1.5 rounded-lg bg-[#1d2233] px-3 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-[#2f364f] hover:bg-[#272e45]"
          >
            <Save className="h-3.5 w-3.5 text-emerald-400" />
            Save Song
          </button>

          <button
            type="button"
            onClick={handleExportFullSong}
            disabled={arrangement.sections.length === 0}
            className="flex items-center gap-1.5 rounded-lg bg-purple-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-purple-500 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" />
            Export Complete Song (.mid)
          </button>
        </div>
      </div>

      {/* Add Section Palette (All 9 Required Section Types) */}
      <div className="rounded-xl border border-[#252938] bg-[#141721] p-3.5">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-semibold uppercase tracking-wider text-slate-400">
            Add Song Section
          </span>
          <span className="font-mono-studio text-slate-400">
            {arrangement.sections.length} sections · <strong className="text-purple-300">{totalBars}</strong> total bars
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {SONG_SECTION_TYPES.map((type) => {
            const meta = SONG_SECTION_META[type];
            return (
              <button
                key={type}
                type="button"
                onClick={() => addSection(type)}
                className="flex items-center gap-1.5 rounded-lg bg-[#0d1018] px-2.5 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-[#262b3b] transition hover:bg-[#1a1f2e]"
              >
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                <Plus className="h-3 w-3 text-slate-400" />
                {meta.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Horizontal Drag-and-Drop Timeline */}
      <div className="rounded-xl border border-[#252938] bg-[#11141e] p-4">
        <div className="mb-2 text-[11px] text-slate-400">
          Drag section blocks to reorder your arrangement, or click any block to edit its groove,
          repetitions, complexity, and transition fill.
        </div>

        {arrangement.sections.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#2b3044] py-12 text-center text-xs text-slate-400">
            No sections yet. Click any section button above (Intro, Verse, Chorus, Breakdown…) to
            build your timeline.
          </div>
        ) : (
          <div className="flex gap-2.5 overflow-x-auto pb-2">
            {arrangement.sections.map((sec, idx) => {
              const isSelected = selectedSection?.id === sec.id;
              const secBars = sec.grooveSnapshot.bars * sec.repetitions;
              return (
                <div
                  key={sec.id}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null && dragIndex !== idx) {
                      moveSection(dragIndex, idx);
                    }
                    setDragIndex(null);
                  }}
                  onClick={() => setSelectedSectionId(sec.id)}
                  style={{
                    minWidth: Math.max(178, secBars * 26),
                    borderTopColor: sec.color,
                  }}
                  className={`cursor-pointer rounded-xl border border-t-4 bg-[#161925] p-3 transition ${
                    isSelected
                      ? "border-purple-500 ring-1 ring-purple-500/40"
                      : "border-[#272c3f] hover:border-[#3c4460]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1.5">
                      <GripVertical className="h-3.5 w-3.5 cursor-grab text-slate-500" />
                      <span className="text-xs font-bold text-white">{sec.label}</span>
                    </div>
                    <span className="rounded bg-[#0d1018] px-1.5 py-0.5 font-mono-studio text-[10px] text-purple-300">
                      {secBars} bars
                    </span>
                  </div>

                  <div className="mt-1.5 truncate text-[11px] text-slate-300">
                    {sec.grooveSnapshot.name}
                  </div>
                  <div className="mt-1 flex flex-wrap gap-1 font-mono-studio text-[10px] text-slate-400">
                    <span>{formatTimeSignature(sec.grooveSnapshot.timeSignature)}</span>
                    <span>· {sec.repetitions}x</span>
                    <span>· C{sec.complexityOverride}</span>
                    {sec.transition !== "none" && (
                      <span className="text-amber-300">· {sec.transition.replace(/_/g, " ")}</span>
                    )}
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-1 border-t border-[#232737] pt-2">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveSection(idx, idx - 1);
                        }}
                        disabled={idx === 0}
                        title="Move Left"
                        className="rounded bg-[#0d1018] p-1 text-slate-400 hover:text-white disabled:opacity-30"
                      >
                        <ArrowLeft className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveSection(idx, idx + 1);
                        }}
                        disabled={idx === arrangement.sections.length - 1}
                        title="Move Right"
                        className="rounded bg-[#0d1018] p-1 text-slate-400 hover:text-white disabled:opacity-30"
                      >
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          auditionGroove(flattenSectionToGroove(sec, arrangement.bpm));
                        }}
                        title="Audition Section"
                        className="rounded bg-emerald-500/15 p-1 text-emerald-300 hover:bg-emerald-500/30"
                      >
                        <Play className="h-3 w-3 fill-current" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleExportSection(sec);
                        }}
                        title="Export Section MIDI"
                        className="rounded bg-sky-500/15 p-1 text-sky-300 hover:bg-sky-500/30"
                      >
                        <Download className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeSection(sec.id);
                        }}
                        title="Remove Section"
                        className="rounded bg-rose-500/15 p-1 text-rose-300 hover:bg-rose-500/30"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Selected Section Inspector */}
      {selectedSection && (
        <div className="rounded-xl border border-[#252938] bg-[#141721] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-purple-300">
              Section Inspector — {selectedSection.label}
            </h3>
            <button
              type="button"
              onClick={() => handleExportSection(selectedSection)}
              className="flex items-center gap-1 rounded-lg bg-[#1d2233] px-2.5 py-1 text-xs font-medium text-sky-300 hover:bg-[#272e45]"
            >
              <Download className="h-3.5 w-3.5" /> Export This Section (.mid)
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Section Label</span>
              <input
                type="text"
                value={selectedSection.label}
                onChange={(e) => updateSection(selectedSection.id, { label: e.target.value })}
                className="w-full rounded-lg bg-[#0c0e14] px-2.5 py-1.5 text-xs text-white outline-none ring-1 ring-[#2a2f42]"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Assigned Groove</span>
              <select
                value={selectedSection.grooveId}
                onChange={(e) => {
                  const found = availableGrooves.find((g) => g.id === e.target.value);
                  if (found) {
                    updateSection(selectedSection.id, {
                      grooveId: found.id,
                      grooveSnapshot: found,
                    });
                  }
                }}
                className="w-full rounded-lg bg-[#0c0e14] px-2.5 py-1.5 text-xs text-white outline-none ring-1 ring-[#2a2f42]"
              >
                {availableGrooves.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name} ({g.bars}b, {formatTimeSignature(g.timeSignature)})
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Repetitions ({selectedSection.repetitions}x)</span>
              <input
                type="range"
                min={1}
                max={8}
                value={selectedSection.repetitions}
                onChange={(e) =>
                  updateSection(selectedSection.id, { repetitions: Number(e.target.value) })
                }
                className="studio-slider mt-2 w-full"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-slate-400">
                Section Fill Complexity ({selectedSection.complexityOverride}/10)
              </span>
              <input
                type="range"
                min={1}
                max={10}
                value={selectedSection.complexityOverride}
                onChange={(e) =>
                  updateSection(selectedSection.id, {
                    complexityOverride: Number(e.target.value),
                  })
                }
                className="studio-slider mt-2 w-full"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-slate-400">End-of-Section Transition</span>
              <select
                value={selectedSection.transition}
                onChange={(e) =>
                  updateSection(selectedSection.id, {
                    transition: e.target.value as TransitionStyle,
                  })
                }
                className="w-full rounded-lg bg-[#0c0e14] px-2.5 py-1.5 text-xs text-white outline-none ring-1 ring-[#2a2f42]"
              >
                {TRANSITION_OPTIONS.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="mt-3 inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
            <input
              type="checkbox"
              checked={selectedSection.addCrashOnEntry}
              onChange={(e) =>
                updateSection(selectedSection.id, { addCrashOnEntry: e.target.checked })
              }
              className="accent-purple-500"
            />
            Add Crash 1 accent on Bar 1 entry of this section
          </label>
        </div>
      )}
    </div>
  );
}
