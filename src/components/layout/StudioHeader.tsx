"use client";

import React, { useRef, useState } from "react";
import {
  Activity,
  BookOpen,
  Download,
  FolderHeart,
  Layers,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Settings,
  Sliders,
  Sparkles,
  Square,
  Upload,
  Volume2,
  AlertTriangle,
  CheckCircle2,
  X,
} from "lucide-react";
import { useStudio } from "@/store/useStudioStore";
import { StudioTab } from "@/lib/types/music";
import { COMMON_TIME_SIGNATURES } from "@/lib/music/constants";
import { formatTimeSignature, parseTimeSignature } from "@/lib/music/timing";
import { exportGrooveToMidi, importMidiToGroove } from "@/lib/midi/midiEngine";
import { validateGrooveForMidiExport } from "@/lib/midi/validator";
import { MidiValidationReport } from "@/lib/types/midi";

const TABS: Array<{ id: StudioTab["id"]; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { id: "studio", label: "Drum Studio", icon: Sliders },
  { id: "composer", label: "AI Composer", icon: Sparkles },
  { id: "arranger", label: "Song Arranger", icon: Layers },
  { id: "library", label: "Groove Library", icon: FolderHeart },
  { id: "analyzer", label: "Groove Analyzer", icon: Activity },
  { id: "academy", label: "Drum Academy", icon: BookOpen },
  { id: "settings", label: "Settings", icon: Settings },
];

export function downloadMidiBytes(bytes: Uint8Array, fileName: string) {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blob = new Blob([copy.buffer], { type: "audio/midi" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function StudioHeader() {
  const {
    activeTab,
    setActiveTab,
    groove,
    setGroove,
    updateGrooveMeta,
    playback,
    loop,
    setLoop,
    metronome,
    setMetronome,
    masterVolume,
    setMasterVolume,
    playTransport,
    pauseTransport,
    stopTransport,
    midiProfiles,
    activeMidiProfile,
    setActiveMidiProfileId,
    geminiConfigured,
    notify,
  } = useStudio();

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [validationModal, setValidationModal] = useState<MidiValidationReport | null>(null);

  const handleValidateAndExport = () => {
    const report = validateGrooveForMidiExport(groove, activeMidiProfile);
    if (!report.valid || report.warnings.length > 0) {
      setValidationModal(report);
      return;
    }
    try {
      const result = exportGrooveToMidi(groove, activeMidiProfile);
      downloadMidiBytes(result.bytes, result.fileName);
      notify(
        `Exported "${result.fileName}" (${result.validation.noteCount} notes, ${activeMidiProfile.name}) — ready to drag into REAPER / SD3.`,
        "success"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "MIDI export failed.", "error");
    }
  };

  const handleConfirmExport = () => {
    try {
      const result = exportGrooveToMidi(groove, activeMidiProfile);
      downloadMidiBytes(result.bytes, result.fileName);
      setValidationModal(null);
      notify(
        `Exported "${result.fileName}" (${result.validation.noteCount} notes) with ${activeMidiProfile.name}.`,
        "success"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "MIDI export failed.", "error");
    }
  };

  const handleMidiImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const baseName = file.name.replace(/\.mid(i)?$/i, "");
      const res = importMidiToGroove(buf, activeMidiProfile, baseName);
      setGroove(res.groove, true);
      notify(
        `Imported "${file.name}" (${res.importedNoteCount} drum notes at ${res.groove.bpm} BPM).${
          res.unmappedMidiNotes.length
            ? ` ${res.unmappedMidiNotes.length} unmapped MIDI note(s) ignored.`
            : ""
        }`,
        "success"
      );
    } catch (err) {
      notify(
        `Failed to import MIDI: ${err instanceof Error ? err.message : "Invalid file"}`,
        "error"
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const currentTsStr = formatTimeSignature(groove.timeSignature);
  const tsOptions = COMMON_TIME_SIGNATURES.some((o) => o.label === currentTsStr)
    ? COMMON_TIME_SIGNATURES
    : [{ label: currentTsStr, value: groove.timeSignature }, ...COMMON_TIME_SIGNATURES];

  return (
    <header className="sticky top-0 z-40 border-b border-[#252938] bg-[#11131a]/95 backdrop-blur-md">
      {/* Row 1: Brand + Primary Navigation Tabs + Status */}
      <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-3 px-4 py-2.5">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gradient-to-br from-purple-600 to-indigo-700 shadow-lg shadow-purple-900/30 ring-1 ring-purple-400/30">
            <ListMusic className="h-5 w-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-white">
                GrooveLab <span className="text-purple-400">AI</span>
              </span>
              <span className="rounded bg-purple-500/15 px-1.5 py-0.5 font-mono-studio text-[10px] font-medium text-purple-300 ring-1 ring-purple-500/30">
                960 PPQN
              </span>
            </div>
            <p className="text-[11px] text-slate-400">
              Intelligent Drum Studio · SD3 · REAPER · Reason
            </p>
          </div>
        </div>

        {/* 7 Navigation Tabs */}
        <nav
          aria-label="Primary studio navigation"
          className="flex flex-wrap items-center gap-1 rounded-xl bg-[#0b0d12] p-1 ring-1 ring-[#242838]"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? "bg-purple-600 text-white shadow-sm shadow-purple-900/40"
                    : "text-slate-400 hover:bg-[#191c26] hover:text-slate-100"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* AI Connection Status Badge */}
        <div className="hidden items-center gap-2 xl:flex">
          <span
            title={
              geminiConfigured
                ? "Server-side GEMINI_API_KEY detected"
                : "Running Local Algorithmic Engine — add GEMINI_API_KEY in .env.local for live Gemini AI"
            }
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium ring-1 ${
              geminiConfigured
                ? "bg-emerald-500/10 text-emerald-300 ring-emerald-500/30"
                : "bg-amber-500/10 text-amber-300 ring-amber-500/30"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                geminiConfigured ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            {geminiConfigured ? "Gemini AI Ready" : "Local Engine Active"}
          </span>
        </div>
      </div>

      {/* Row 2: Global DAW Transport Bar */}
      <div className="border-t border-[#1e2230] bg-[#141721]">
        <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-3 px-4 py-2">
          {/* Left: Transport Buttons + LCD */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg bg-[#0c0e14] p-1 ring-1 ring-[#262b3b]">
              <button
                type="button"
                onClick={playTransport}
                title="Play preview (Space)"
                className={`flex h-7 w-8 items-center justify-center rounded transition ${
                  playback.isPlaying
                    ? "bg-emerald-500 text-slate-950 shadow"
                    : "text-slate-200 hover:bg-[#1e2230]"
                }`}
              >
                <Play className="h-3.5 w-3.5 fill-current" />
              </button>
              <button
                type="button"
                onClick={pauseTransport}
                title="Pause"
                className={`flex h-7 w-8 items-center justify-center rounded transition ${
                  playback.isPaused
                    ? "bg-amber-500 text-slate-950"
                    : "text-slate-300 hover:bg-[#1e2230]"
                }`}
              >
                <Pause className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={stopTransport}
                title="Stop & rewind"
                className="flex h-7 w-8 items-center justify-center rounded text-slate-300 transition hover:bg-[#1e2230] hover:text-white"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
              <div className="mx-0.5 h-5 w-px bg-[#262b3b]" />
              <button
                type="button"
                onClick={() => setLoop(!loop)}
                title="Toggle Loop"
                className={`flex h-7 items-center gap-1 rounded px-2 text-[11px] font-medium transition ${
                  loop
                    ? "bg-purple-600/25 text-purple-300 ring-1 ring-purple-500/40"
                    : "text-slate-400 hover:bg-[#1e2230]"
                }`}
              >
                <Repeat className="h-3.5 w-3.5" />
                Loop
              </button>
              <button
                type="button"
                onClick={() => setMetronome(!metronome)}
                title="Toggle Metronome Click"
                className={`flex h-7 items-center gap-1 rounded px-2 text-[11px] font-medium transition ${
                  metronome
                    ? "bg-cyan-500/20 text-cyan-300 ring-1 ring-cyan-500/40"
                    : "text-slate-400 hover:bg-[#1e2230]"
                }`}
              >
                Click
              </button>
            </div>

            {/* Bar.Beat LCD Display */}
            <div className="flex items-center gap-3 rounded-lg bg-[#090b10] px-3 py-1 font-mono-studio text-xs ring-1 ring-[#262b3b]">
              <div>
                <span className="mr-1.5 text-[10px] uppercase text-slate-500">Pos</span>
                <span className="font-semibold text-purple-300">
                  {String(playback.currentBar).padStart(2, "0")}.{playback.currentBeat}
                </span>
              </div>
              <div className="h-4 w-px bg-[#232737]" />
              <label className="flex items-center gap-1.5">
                <span className="text-[10px] uppercase text-slate-500">BPM</span>
                <input
                  type="number"
                  min={40}
                  max={300}
                  value={Math.round(groove.bpm)}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    if (!Number.isNaN(val)) updateGrooveMeta({ bpm: val });
                  }}
                  className="w-14 rounded bg-[#151824] px-1.5 py-0.5 text-center font-mono-studio text-xs font-semibold text-emerald-300 outline-none ring-1 ring-[#2a2f42] focus:ring-purple-500"
                />
              </label>
              <div className="h-4 w-px bg-[#232737]" />
              <label className="flex items-center gap-1.5">
                <span className="text-[10px] uppercase text-slate-500">Meter</span>
                <select
                  value={currentTsStr}
                  onChange={(e) =>
                    updateGrooveMeta({ timeSignature: parseTimeSignature(e.target.value) })
                  }
                  className="rounded bg-[#151824] px-1.5 py-0.5 font-mono-studio text-xs font-semibold text-sky-300 outline-none ring-1 ring-[#2a2f42] focus:ring-purple-500"
                >
                  {tsOptions.map((o) => (
                    <option key={o.label} value={o.label}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <div className="h-4 w-px bg-[#232737]" />
              <label className="flex items-center gap-1.5">
                <span className="text-[10px] uppercase text-slate-500">Bars</span>
                <select
                  value={groove.bars}
                  onChange={(e) => updateGrooveMeta({ bars: Number(e.target.value) })}
                  className="rounded bg-[#151824] px-1.5 py-0.5 font-mono-studio text-xs font-semibold text-amber-300 outline-none ring-1 ring-[#2a2f42] focus:ring-purple-500"
                >
                  {[1, 2, 3, 4, 6, 8, 12, 16].map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Right: Master Volume + Active MIDI Map + Import/Export */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Master Volume */}
            <div className="flex items-center gap-1.5 rounded-lg bg-[#0c0e14] px-2.5 py-1 ring-1 ring-[#262b3b]">
              <Volume2 className="h-3.5 w-3.5 text-slate-400" />
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(masterVolume * 100)}
                onChange={(e) => setMasterVolume(Number(e.target.value) / 100)}
                aria-label="Master preview volume"
                className="studio-slider w-16"
              />
              <span className="w-7 text-right font-mono-studio text-[10px] text-slate-400">
                {Math.round(masterVolume * 100)}%
              </span>
            </div>

            {/* Active MIDI Mapping Profile Selector */}
            <select
              aria-label="Active MIDI Mapping Profile"
              value={activeMidiProfile.id}
              onChange={(e) => setActiveMidiProfileId(e.target.value)}
              className="rounded-lg bg-[#0c0e14] px-2.5 py-1.5 text-xs font-medium text-slate-200 outline-none ring-1 ring-[#2a2f42] focus:ring-purple-500"
            >
              {midiProfiles.map((p) => (
                <option key={p.id} value={p.id}>
                  Map: {p.name}
                </option>
              ))}
            </select>

            <input
              ref={fileInputRef}
              type="file"
              accept=".mid,.midi"
              className="hidden"
              onChange={handleMidiImport}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 rounded-lg bg-[#1d2130] px-2.5 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-[#2f354a] transition hover:bg-[#272c40]"
            >
              <Upload className="h-3.5 w-3.5 text-sky-400" />
              Import MIDI
            </button>
            <button
              type="button"
              onClick={handleValidateAndExport}
              className="flex items-center gap-1.5 rounded-lg bg-purple-600 px-3 py-1.5 text-xs font-semibold text-white shadow-sm shadow-purple-900/40 transition hover:bg-purple-500"
            >
              <Download className="h-3.5 w-3.5" />
              Export MIDI
            </button>
          </div>
        </div>

        {/* Transparent Audio Preview Separation Bar */}
        <div className="border-t border-[#1a1d29] bg-[#0e1017] px-4 py-1 text-center text-[11px] text-slate-400">
          <span className="font-medium text-purple-300">Browser Preview Audio:</span> Synthesized Web Audio drum preview is separate from your final{" "}
          <span className="text-slate-200">Superior Drummer 3</span> kit sound. Drag exported{" "}
          <code className="rounded bg-[#1a1d28] px-1 text-slate-300">.mid</code> files into REAPER or Reason for final SD3 sample rendering.
        </div>
      </div>

      {/* Automatic Pre-Export MIDI Validation Modal */}
      {validationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-[#2f354a] bg-[#151822] p-5 shadow-2xl">
            <div className="mb-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {validationModal.valid ? (
                  <AlertTriangle className="h-5 w-5 text-amber-400" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-rose-400" />
                )}
                <h3 className="text-base font-semibold text-white">
                  Pre-Export MIDI Validation ({activeMidiProfile.name})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setValidationModal(null)}
                className="rounded p-1 text-slate-400 hover:bg-[#232738] hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-4 grid grid-cols-3 gap-2 rounded-lg bg-[#0d0f16] p-3 text-xs">
              <div>
                <div className="text-slate-500">Total Notes</div>
                <div className="font-mono-studio font-semibold text-white">
                  {validationModal.noteCount}
                </div>
              </div>
              <div>
                <div className="text-slate-500">MIDI Note Range</div>
                <div className="font-mono-studio font-semibold text-sky-300">
                  {validationModal.mappedNoteRange
                    ? `${validationModal.mappedNoteRange[0]}–${validationModal.mappedNoteRange[1]}`
                    : "—"}
                </div>
              </div>
              <div>
                <div className="text-slate-500">Choke Notes</div>
                <div className="font-mono-studio font-semibold text-amber-300">
                  {validationModal.chokeNotesIncluded}
                </div>
              </div>
            </div>

            {validationModal.errors.length > 0 && (
              <div className="mb-3 space-y-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">
                <div className="font-semibold text-rose-300">Blocking Errors:</div>
                {validationModal.errors.map((e, i) => (
                  <div key={i}>• {e.message}</div>
                ))}
              </div>
            )}

            {validationModal.warnings.length > 0 && (
              <div className="mb-4 max-h-44 space-y-1.5 overflow-y-auto rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
                <div className="font-semibold text-amber-300">
                  Warnings ({validationModal.warnings.length}):
                </div>
                {validationModal.warnings.slice(0, 8).map((w, i) => (
                  <div key={i}>• {w.message}</div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setValidationModal(null)}
                className="rounded-lg bg-[#232738] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-[#2d3247]"
              >
                Cancel
              </button>
              {validationModal.valid && (
                <button
                  type="button"
                  onClick={handleConfirmExport}
                  className="flex items-center gap-1.5 rounded-lg bg-purple-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-purple-500"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Export Anyway (.mid)
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
