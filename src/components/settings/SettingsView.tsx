"use client";

import React, { useRef, useState } from "react";
import {
  CheckCircle2,
  CopyPlus,
  Download,
  Play,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
  Upload,
  Compass,
} from "lucide-react";
import { useStudio } from "@/store/useStudioStore";
import { INSTRUMENTS } from "@/lib/music/constants";
import {
  createCustomMidiProfile,
  exportMidiProfileJson,
  importMidiProfileJson,
} from "@/lib/midi/maps";
import { MidiMapProfile } from "@/lib/types/midi";
import { Articulation, InstrumentId } from "@/lib/types/music";
import { drumAudioEngine } from "@/lib/audio/drumAudioEngine";
import { FUTURE_ROADMAP_ITEMS } from "@/lib/types/future";

const ARTICULATION_OVERRIDE_SLOTS: Array<{
  instrument: InstrumentId;
  articulation: Articulation;
  label: string;
}> = [
  { instrument: "snare", articulation: "rimshot", label: "Snare Rimshot Override" },
  { instrument: "snare", articulation: "flam", label: "Snare Flam (SD3 #68)" },
  { instrument: "snare", articulation: "drag", label: "Snare Drag / Ruff (SD3 #66)" },
  { instrument: "hihat_closed", articulation: "closed", label: "Hi-Hat Closed Tight (SD3 #22)" },
  { instrument: "hihat_closed", articulation: "half_open", label: "Hi-Hat Half-Open (SD3 #24)" },
  { instrument: "hihat_open", articulation: "open", label: "Hi-Hat Open Wide (SD3 #26)" },
  { instrument: "crash_1", articulation: "choke", label: "Crash 1 Choke (SD3 #50)" },
  { instrument: "crash_2", articulation: "choke", label: "Crash 2 Choke (SD3 #58)" },
  { instrument: "china", articulation: "choke", label: "China Choke (SD3 #54)" },
  { instrument: "splash", articulation: "choke", label: "Splash Choke (SD3 #56)" },
];

export function SettingsView() {
  const {
    midiProfiles,
    activeMidiProfile,
    setActiveMidiProfileId,
    saveCustomMidiProfile,
    deleteCustomMidiProfile,
    geminiConfigured,
    geminiModel,
    notify,
  } = useStudio();

  const [draft, setDraft] = useState<MidiMapProfile>(() => ({ ...activeMidiProfile }));
  const importRef = useRef<HTMLInputElement | null>(null);

  const selectProfileToEdit = (id: string) => {
    setActiveMidiProfileId(id);
    const found = midiProfiles.find((p) => p.id === id);
    if (found) setDraft(JSON.parse(JSON.stringify(found)));
  };

  const handleDuplicateAsCustom = () => {
    const custom = createCustomMidiProfile(`${draft.name} (Custom)`, draft);
    setDraft(custom);
    saveCustomMidiProfile(custom);
  };

  const handleUpdatePrimaryNote = (inst: InstrumentId, note: number) => {
    const clamped = Math.max(0, Math.min(127, note));
    setDraft((prev) => ({
      ...prev,
      instrumentNotes: {
        ...prev.instrumentNotes,
        [inst]: clamped,
      },
    }));
  };

  const handleUpdateArticulationOverride = (
    inst: InstrumentId,
    art: Articulation,
    rawVal: string
  ) => {
    setDraft((prev) => {
      const nextOverrides = { ...(prev.articulationOverrides ?? {}) };
      const instObj = { ...(nextOverrides[inst] ?? {}) };
      if (rawVal.trim() === "") {
        delete instObj[art];
      } else {
        instObj[art] = Math.max(0, Math.min(127, Number(rawVal) || 0));
      }
      nextOverrides[inst] = instObj;
      return { ...prev, articulationOverrides: nextOverrides };
    });
  };

  const handleSaveDraft = async () => {
    if (draft.isBuiltIn) {
      const custom = createCustomMidiProfile(`${draft.name} (User Edit)`, draft);
      setDraft(custom);
      await saveCustomMidiProfile(custom);
    } else {
      await saveCustomMidiProfile(draft);
    }
  };

  const handleExportProfile = () => {
    const json = exportMidiProfileJson(draft);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${draft.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-midimap.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    notify(`Exported MIDI mapping profile "${draft.name}".`, "success");
  };

  const handleImportProfile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const imported = importMidiProfileJson(text);
      setDraft(imported);
      await saveCustomMidiProfile(imported);
    } catch (err) {
      notify(
        `Invalid MIDI profile JSON: ${err instanceof Error ? err.message : "parse error"}`,
        "error"
      );
    } finally {
      if (importRef.current) importRef.current.value = "";
    }
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#252938] bg-[#141721] p-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-white">
            <Settings className="h-4 w-4 text-purple-400" />
            Superior Drummer 3 MIDI Mapping & Studio Settings
          </h2>
          <p className="text-xs text-slate-400">
            Assign exact MIDI note numbers to drum instruments and SD3 articulations, import/export
            profiles, and verify server-side AI configuration.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={importRef}
            type="file"
            accept=".json"
            className="hidden"
            onChange={handleImportProfile}
          />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg bg-[#1d2233] px-3 py-1.5 text-xs font-medium text-sky-300 ring-1 ring-[#2f364f] hover:bg-[#272e45]"
          >
            <Upload className="h-3.5 w-3.5" /> Import Profile JSON
          </button>
          <button
            type="button"
            onClick={handleExportProfile}
            className="flex items-center gap-1.5 rounded-lg bg-[#1d2233] px-3 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-[#2f364f] hover:bg-[#272e45]"
          >
            <Download className="h-3.5 w-3.5" /> Export Profile JSON
          </button>
          <button
            type="button"
            onClick={handleDuplicateAsCustom}
            className="flex items-center gap-1.5 rounded-lg bg-[#1d2233] px-3 py-1.5 text-xs font-medium text-purple-200 ring-1 ring-purple-500/35 hover:bg-purple-600/25"
          >
            <CopyPlus className="h-3.5 w-3.5" /> Clone as Custom
          </button>
          <button
            type="button"
            onClick={handleSaveDraft}
            className="flex items-center gap-1.5 rounded-lg bg-purple-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-purple-500"
          >
            <Save className="h-3.5 w-3.5" /> Save Profile
          </button>
        </div>
      </div>

      {/* Main Grid: Profile List + Mapping Table */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Profile Selector Sidebar */}
        <div className="space-y-4 xl:col-span-4">
          <div className="rounded-xl border border-[#252938] bg-[#141721] p-4">
            <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-300">
              MIDI Mapping Profiles
            </h3>
            <div className="space-y-2">
              {midiProfiles.map((p) => {
                const active = p.id === activeMidiProfile.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => selectProfileToEdit(p.id)}
                    className={`cursor-pointer rounded-xl border p-3 transition ${
                      active
                        ? "border-purple-500 bg-purple-600/15"
                        : "border-[#252a3c] bg-[#0e1018] hover:border-[#3c4460]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{p.name}</span>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded bg-[#1a1f2e] px-1.5 py-0.5 text-[10px] text-purple-300">
                          {p.vendor}
                        </span>
                        {!p.isBuiltIn && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteCustomMidiProfile(p.id);
                            }}
                            className="rounded p-1 text-slate-400 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400">{p.description}</p>
                    <div className="mt-1.5 font-mono-studio text-[10px] text-slate-400">
                      Ch {p.channel + 1} · Cymbal Chokes:{" "}
                      <span className={p.supportsCymbalChoke ? "text-emerald-300" : "text-amber-300"}>
                        {p.supportsCymbalChoke ? "Supported" : "Fallback"}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* API Security & REAPER Integration Guide */}
          <div className="rounded-xl border border-[#252938] bg-[#141721] p-4 space-y-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <h3 className="text-xs font-bold uppercase tracking-wider text-white">
                Server-Side Gemini API Status
              </h3>
            </div>
            <div className="rounded-lg bg-[#0d1018] p-3 text-xs ring-1 ring-[#232737]">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">GEMINI_API_KEY</span>
                <span
                  className={`font-semibold ${
                    geminiConfigured ? "text-emerald-400" : "text-amber-300"
                  }`}
                >
                  {geminiConfigured ? "Configured (Server-Only)" : "Not Set (Local Mode)"}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-slate-400">Model</span>
                <span className="font-mono-studio text-purple-300">{geminiModel}</span>
              </div>
              <p className="mt-2 text-[11px] text-slate-400">
                API keys are read strictly inside Next.js server route handlers via{" "}
                <code>process.env.GEMINI_API_KEY</code> and are never exposed to the browser bundle.
              </p>
            </div>

            <div className="rounded-lg bg-[#0d1018] p-3 text-[11px] leading-relaxed text-slate-300 ring-1 ring-[#232737]">
              <div className="mb-1 font-bold text-purple-300">
                REAPER + Superior Drummer 3 Quick Workflow
              </div>
              <ol className="list-decimal space-y-1 pl-4 text-slate-400">
                <li>Select <strong>Superior Drummer 3 (Core Library)</strong> or your custom profile.</li>
                <li>Click <strong>Export MIDI</strong> (automatic validation checks velocity 1–127 & chokes).</li>
                <li>Drag the downloaded <code>.mid</code> directly onto your SD3 VSTi track in REAPER.</li>
                <li>Accept tempo/time-signature import when prompted by REAPER for odd-meter lock.</li>
              </ol>
            </div>
          </div>
        </div>

        {/* Interactive Mapping Editor */}
        <div className="space-y-4 xl:col-span-8">
          <div className="rounded-xl border border-[#252938] bg-[#141721] p-4">
            <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <label className="space-y-1 text-xs sm:col-span-2">
                <span className="text-slate-400">Profile Name</span>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft((p) => ({ ...p, name: e.target.value }))}
                  className="w-full rounded-lg bg-[#0c0e14] px-2.5 py-1.5 text-xs font-semibold text-white outline-none ring-1 ring-[#2a2f42]"
                />
              </label>

              <div className="flex items-end gap-3">
                <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-[#0c0e14] px-3 py-2 text-xs text-slate-200 ring-1 ring-[#2a2f42]">
                  <input
                    type="checkbox"
                    checked={draft.supportsCymbalChoke}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, supportsCymbalChoke: e.target.checked }))
                    }
                    className="accent-purple-500"
                  />
                  Supports Cymbal Chokes
                </label>
              </div>
            </div>

            <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              Primary 16-Piece Kit MIDI Note Assignments (0–127)
            </h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {INSTRUMENTS.map((inst) => (
                <div
                  key={inst.id}
                  className="flex items-center justify-between gap-2 rounded-lg bg-[#0d1018] px-2.5 py-2 ring-1 ring-[#232737]"
                >
                  <button
                    type="button"
                    onClick={() =>
                      drumAudioEngine.previewHit(inst.id, 108, inst.defaultArticulation)
                    }
                    className="flex min-w-0 items-center gap-1.5 text-left"
                  >
                    <span
                      className="h-3 w-1.5 rounded-full"
                      style={{ backgroundColor: inst.color }}
                    />
                    <span className="truncate text-xs text-slate-200">{inst.name}</span>
                  </button>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={0}
                      max={127}
                      value={draft.instrumentNotes[inst.id]}
                      onChange={(e) =>
                        handleUpdatePrimaryNote(inst.id, Number(e.target.value))
                      }
                      className="w-14 rounded bg-[#161a26] px-1.5 py-1 text-center font-mono-studio text-xs font-semibold text-purple-300 outline-none ring-1 ring-[#2c334a]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        drumAudioEngine.previewHit(inst.id, 108, inst.defaultArticulation)
                      }
                      title="Preview sound"
                      className="rounded p-1 text-slate-400 hover:text-emerald-400"
                    >
                      <Play className="h-3 w-3 fill-current" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            {/* Articulation Overrides (SD3 Extended Notes) */}
            <h4 className="mt-5 mb-2 text-xs font-bold uppercase tracking-wider text-slate-400">
              Articulation-Specific MIDI Overrides (Superior Drummer 3 Extended Mapping)
            </h4>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {ARTICULATION_OVERRIDE_SLOTS.map((slot) => {
                const val = draft.articulationOverrides?.[slot.instrument]?.[slot.articulation];
                return (
                  <div
                    key={`${slot.instrument}-${slot.articulation}`}
                    className="flex items-center justify-between gap-2 rounded-lg bg-[#0d1018] px-3 py-2 ring-1 ring-[#232737]"
                  >
                    <span className="text-xs text-slate-300">{slot.label}</span>
                    <input
                      type="number"
                      min={0}
                      max={127}
                      placeholder="Default"
                      value={val ?? ""}
                      onChange={(e) =>
                        handleUpdateArticulationOverride(
                          slot.instrument,
                          slot.articulation,
                          e.target.value
                        )
                      }
                      className="w-20 rounded bg-[#161a26] px-2 py-1 text-center font-mono-studio text-xs text-cyan-300 placeholder-slate-600 outline-none ring-1 ring-[#2c334a]"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Transparent Future Expansion Architecture Section */}
          <div className="rounded-xl border border-[#252938] bg-[#141721] p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
                <Compass className="h-4 w-4 text-sky-400" />
                Planned Architecture Extensions (Not Yet Active)
              </h3>
              <span className="rounded-full bg-slate-700/60 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-slate-300">
                Roadmap · Interfaces Ready
              </span>
            </div>
            <p className="mb-3 text-xs text-slate-400">
              GrooveLab AI&apos;s 960 PPQN data model includes typed TypeScript contracts in{" "}
              <code>src/lib/types/future.ts</code> for the following planned modules. These are not
              yet operational:
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {FUTURE_ROADMAP_ITEMS.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg bg-[#0d1018] p-2.5 text-xs ring-1 ring-[#222737]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-slate-200">{item.title}</span>
                    <span className="rounded bg-[#1a1f2e] px-1.5 py-0.5 font-mono-studio text-[9px] uppercase text-slate-400">
                      {item.status}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
