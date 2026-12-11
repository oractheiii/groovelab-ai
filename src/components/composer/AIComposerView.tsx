"use client";

import React, { useState } from "react";
import {
  Cpu,
  Download,
  FolderPlus,
  Loader2,
  Play,
  Sliders,
  Sparkles,
  Square,
  Wand2,
  AlertCircle,
  Layers,
} from "lucide-react";
import { useStudio } from "@/store/useStudioStore";
import {
  AdvancedTechniquesConfig,
  GenerationEngineMode,
  GenreId,
  GrooveFeel,
  PrimaryCymbal,
} from "@/lib/types/generator";
import {
  COMMON_TIME_SIGNATURES,
  GENRE_CATALOG,
  INSTRUMENT_MAP,
} from "@/lib/music/constants";
import {
  formatTimeSignature,
  parseTimeSignature,
  totalGrooveTicks,
} from "@/lib/music/timing";
import { exportGrooveToMidi } from "@/lib/midi/midiEngine";
import { downloadMidiBytes } from "../layout/StudioHeader";
import { generateLocalGrooveVariations } from "@/lib/generator/localGenerator";

const TECHNIQUE_ITEMS: Array<{ key: keyof AdvancedTechniquesConfig; label: string }> = [
  { key: "ghostNotes", label: "Ghost Notes" },
  { key: "syncopation", label: "Syncopation" },
  { key: "linearDrumming", label: "Linear Drumming" },
  { key: "polyrhythms", label: "Polyrhythms" },
  { key: "polymeter", label: "Polymeter" },
  { key: "rhythmicDisplacement", label: "Rhythmic Displacement" },
  { key: "oddTimeSignatures", label: "Odd Time Signatures" },
  { key: "metricModulation", label: "Metric Modulation" },
  { key: "halfTime", label: "Half-Time Groove" },
  { key: "doubleTime", label: "Double-Time Groove" },
  { key: "doubleKickBursts", label: "Double-Kick Bursts" },
  { key: "blastBeats", label: "Blast Beats" },
  { key: "shuffles", label: "Shuffles" },
  { key: "triplets", label: "Triplets" },
  { key: "quintuplets", label: "Quintuplets" },
  { key: "sextuplets", label: "Sextuplets" },
  { key: "hiHatOpenings", label: "Hi-Hat Openings" },
  { key: "hiHatPedalArticulations", label: "Hi-Hat Pedal" },
  { key: "rideBellAccents", label: "Ride Bell Accents" },
  { key: "cymbalChoking", label: "Cymbal Choking" },
  { key: "tomGrooves", label: "Tom Grooves" },
  { key: "paradiddles", label: "Paradiddles" },
  { key: "flamRudiments", label: "Flam Rudiments" },
  { key: "dragRudiments", label: "Drag Rudiments" },
];

const PROMPT_CHIPS = [
  "Tight djent breakdown with polymetric kicks, china accents, and snare ghost chatter",
  "Deep funk-rock 16th pocket leaving space for slap bass with barking open hi-hats",
  "Flowing 7/8 progressive metal verse on ride bell with linear tom turnaround",
  "Laid-back neo-soul R&B pocket with late snare backbeat and subtle drags",
  "Driving salsa cascara on ride bell with 3-2 sidestick clave and tumbao kicks",
];

export function AIComposerView() {
  const {
    generatorConfig,
    setGeneratorConfig,
    generatedVariations,
    setGeneratedVariations,
    setGroove,
    setActiveTab,
    auditionGroove,
    stopTransport,
    playback,
    saveGrooveToLibrary,
    activeMidiProfile,
    geminiConfigured,
    notify,
  } = useStudio();

  const [isGenerating, setIsGenerating] = useState(false);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [auditioningId, setAuditioningId] = useState<string | null>(null);

  const handleGenreSelect = (genreId: GenreId) => {
    const info = GENRE_CATALOG.find((g) => g.id === genreId);
    setGeneratorConfig((prev) => ({
      ...prev,
      genre: genreId,
      bpm: info?.defaultBpm ?? prev.bpm,
      timeSignature: info?.defaultTimeSignature ?? prev.timeSignature,
      primaryCymbal: info?.defaultPrimaryCymbal ?? prev.primaryCymbal,
      swing: info?.defaultSwing ?? prev.swing,
    }));
  };

  const toggleTechnique = (key: keyof AdvancedTechniquesConfig) => {
    setGeneratorConfig((prev) => {
      const nextVal = !prev.techniques[key];
      const nextTs =
        key === "oddTimeSignatures" && nextVal && prev.timeSignature.numerator === 4
          ? { numerator: 7, denominator: 8 as const }
          : prev.timeSignature;
      return {
        ...prev,
        timeSignature: nextTs,
        techniques: {
          ...prev.techniques,
          [key]: nextVal,
        },
      };
    });
  };

  const handleGenerate = async () => {
    setIsGenerating(true);
    setStatusBanner(null);

    const payload = {
      ...generatorConfig,
      chokeSupported: activeMidiProfile.supportsCymbalChoke,
      seed: Math.floor(Math.random() * 1000000),
    };

    try {
      if (payload.engineMode === "local") {
        const localVars = generateLocalGrooveVariations(payload);
        setGeneratedVariations(localVars);
        setStatusBanner(
          `Generated ${localVars.length} original variations using the GrooveLab Local Algorithmic Engine.`
        );
        notify(`Generated ${localVars.length} local drum groove variations.`, "success");
      } else {
        const res = await fetch("/api/ai/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Generation request failed.");
        }
        setGeneratedVariations(data.variations ?? []);
        if (data.usedFallback) {
          setStatusBanner(data.fallbackReason || "Used local fallback engine.");
          notify("Gemini unavailable — gracefully generated variations via Local Engine.", "warning");
        } else {
          setStatusBanner(
            `Generated ${data.variations.length} validated variations via Gemini (${data.model || "AI"}) in ${payload.engineMode} mode.`
          );
          notify(`Generated ${data.variations.length} AI drum variations!`, "success");
        }
      }
    } catch (err) {
      const localVars = generateLocalGrooveVariations({ ...payload, engineMode: "local" });
      setGeneratedVariations(localVars);
      const msg = err instanceof Error ? err.message : "Network error";
      setStatusBanner(`Fallback active (${msg}) — generated ${localVars.length} local variations.`);
      notify("Fell back cleanly to Local Groove Generator.", "warning");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleExportVariation = (vIndex: number) => {
    const v = generatedVariations[vIndex];
    if (!v) return;
    try {
      const exp = exportGrooveToMidi(v.groove, activeMidiProfile);
      downloadMidiBytes(exp.bytes, exp.fileName);
      notify(`Exported "${exp.fileName}" (${activeMidiProfile.name}).`, "success");
    } catch (err) {
      notify(err instanceof Error ? err.message : "Export failed", "error");
    }
  };

  const activeTechCount = Object.values(generatorConfig.techniques).filter(Boolean).length;

  return (
    <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Left Configuration Column */}
      <div className="space-y-4 xl:col-span-7">
        {/* Engine Mode + Natural Language Prompt Card */}
        <div className="rounded-xl border border-[#252938] bg-[#141721] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-bold text-white">
                <Sparkles className="h-4 w-4 text-purple-400" />
                AI Drum Groove Composer
              </h2>
              <p className="text-xs text-slate-400">
                Compose original, limb-validated drum performances with structured JSON validation.
              </p>
            </div>

            {/* Engine Switcher: Local / Gemini AI / Hybrid */}
            <div className="flex items-center gap-1 rounded-lg bg-[#0c0e14] p-1 ring-1 ring-[#262b3b]">
              {(
                [
                  { id: "local", label: "Local Engine", icon: Cpu },
                  { id: "gemini", label: "Gemini AI", icon: Sparkles },
                  { id: "hybrid", label: "Hybrid AI", icon: Layers },
                ] as Array<{
                  id: GenerationEngineMode;
                  label: string;
                  icon: React.ComponentType<{ className?: string }>;
                }>
              ).map((m) => {
                const Icon = m.icon;
                const active = generatorConfig.engineMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setGeneratorConfig((p) => ({ ...p, engineMode: m.id }))}
                    className={`flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? "bg-purple-600 text-white"
                        : "text-slate-400 hover:bg-[#1a1e2c] hover:text-slate-200"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {!geminiConfigured && generatorConfig.engineMode !== "local" && (
            <div className="mb-3 flex items-center gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
              <span>
                <code>GEMINI_API_KEY</code> is not set in <code>.env.local</code> yet. Generating in{" "}
                {generatorConfig.engineMode} mode will automatically fall back to the Local
                Algorithmic Engine so you can keep composing immediately.
              </span>
            </div>
          )}

          <label className="block text-xs font-semibold text-slate-300">
            Natural-Language Musical Direction
          </label>
          <textarea
            rows={2}
            value={generatorConfig.naturalLanguagePrompt}
            onChange={(e) =>
              setGeneratorConfig((p) => ({ ...p, naturalLanguagePrompt: e.target.value }))
            }
            placeholder='e.g. "Heavy 7/8 progressive metal verse with syncopated kick locking to a low-B bass riff, ghosted snare inner beat, and china choke on bar 4"'
            className="mt-1.5 w-full rounded-lg bg-[#0b0d14] px-3 py-2 text-xs text-slate-100 placeholder-slate-500 outline-none ring-1 ring-[#2a2f42] focus:ring-purple-500"
          />
          <div className="mt-2 flex flex-wrap gap-1.5">
            {PROMPT_CHIPS.map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() =>
                  setGeneratorConfig((p) => ({ ...p, naturalLanguagePrompt: chip }))
                }
                className="rounded-full bg-[#1a1e2c] px-2.5 py-1 text-[10px] text-slate-300 ring-1 ring-[#2c3247] transition hover:bg-purple-600/20 hover:text-purple-200"
              >
                {chip.slice(0, 52)}…
              </button>
            ))}
          </div>
        </div>

        {/* 18 Musical Genres Selector */}
        <div className="rounded-xl border border-[#252938] bg-[#141721] p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Musical Genre (18 Genres)
            </h3>
            <span className="text-[11px] text-purple-300">
              {GENRE_CATALOG.find((g) => g.id === generatorConfig.genre)?.description}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-6">
            {GENRE_CATALOG.map((g) => {
              const selected = generatorConfig.genre === g.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => handleGenreSelect(g.id)}
                  className={`rounded-lg px-2 py-2 text-center text-[11px] font-medium transition ${
                    selected
                      ? "bg-purple-600 text-white shadow-sm shadow-purple-900/50"
                      : "bg-[#0d1018] text-slate-300 ring-1 ring-[#242838] hover:bg-[#1a1e2c] hover:text-white"
                  }`}
                >
                  {g.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Core Parameters Grid */}
        <div className="rounded-xl border border-[#252938] bg-[#141721] p-4">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-300">
            Performance & Arrangement Parameters
          </h3>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Tempo (40–300 BPM)</span>
              <input
                type="number"
                min={40}
                max={300}
                value={generatorConfig.bpm}
                onChange={(e) =>
                  setGeneratorConfig((p) => ({
                    ...p,
                    bpm: Math.max(40, Math.min(300, Number(e.target.value) || 120)),
                  }))
                }
                className="w-full rounded-lg bg-[#0c0e14] px-2.5 py-1.5 font-mono-studio text-xs font-semibold text-emerald-300 outline-none ring-1 ring-[#2a2f42]"
              />
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Time Signature</span>
              <select
                value={formatTimeSignature(generatorConfig.timeSignature)}
                onChange={(e) =>
                  setGeneratorConfig((p) => ({
                    ...p,
                    timeSignature: parseTimeSignature(e.target.value),
                  }))
                }
                className="w-full rounded-lg bg-[#0c0e14] px-2.5 py-1.5 font-mono-studio text-xs font-semibold text-sky-300 outline-none ring-1 ring-[#2a2f42]"
              >
                {COMMON_TIME_SIGNATURES.map((ts) => (
                  <option key={ts.label} value={ts.label}>
                    {ts.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Bars</span>
              <select
                value={generatorConfig.bars}
                onChange={(e) =>
                  setGeneratorConfig((p) => ({ ...p, bars: Number(e.target.value) }))
                }
                className="w-full rounded-lg bg-[#0c0e14] px-2.5 py-1.5 font-mono-studio text-xs text-white outline-none ring-1 ring-[#2a2f42]"
              >
                {[1, 2, 4, 6, 8, 12, 16].map((b) => (
                  <option key={b} value={b}>
                    {b} {b === 1 ? "Bar" : "Bars"}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs">
              <span className="text-slate-400">Variations (3–6)</span>
              <select
                value={generatorConfig.variationCount}
                onChange={(e) =>
                  setGeneratorConfig((p) => ({ ...p, variationCount: Number(e.target.value) }))
                }
                className="w-full rounded-lg bg-[#0c0e14] px-2.5 py-1.5 font-mono-studio text-xs text-purple-300 outline-none ring-1 ring-[#2a2f42]"
              >
                {[3, 4, 5, 6].map((n) => (
                  <option key={n} value={n}>
                    {n} Variations
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="text-slate-400">Groove Feel</span>
              <select
                value={generatorConfig.grooveFeel}
                onChange={(e) =>
                  setGeneratorConfig((p) => ({
                    ...p,
                    grooveFeel: e.target.value as GrooveFeel,
                  }))
                }
                className="w-full rounded-lg bg-[#0c0e14] px-2.5 py-1.5 text-xs text-white outline-none ring-1 ring-[#2a2f42]"
              >
                <option value="straight">Straight Precision</option>
                <option value="tight_modern">Tight Modern Metal</option>
                <option value="pocket_funk">Pocket Funk Bounce</option>
                <option value="laid_back">Laid-Back Behind Beat</option>
                <option value="pushed">Pushed Ahead of Beat</option>
                <option value="swung">Swung / Triplet Elasticity</option>
                <option value="half_time">Half-Time Heavy</option>
                <option value="double_time">Double-Time Drive</option>
                <option value="latin_clave">Latin Clave / Cascara</option>
              </select>
            </label>

            <label className="space-y-1 text-xs sm:col-span-2">
              <span className="text-slate-400">Primary Cymbal / Timekeeper</span>
              <select
                value={generatorConfig.primaryCymbal}
                onChange={(e) =>
                  setGeneratorConfig((p) => ({
                    ...p,
                    primaryCymbal: e.target.value as PrimaryCymbal,
                  }))
                }
                className="w-full rounded-lg bg-[#0c0e14] px-2.5 py-1.5 text-xs text-white outline-none ring-1 ring-[#2a2f42]"
              >
                <option value="hihat_closed">Closed Hi-Hat</option>
                <option value="hihat_open">Open / Washed Hi-Hat</option>
                <option value="ride">Ride Bow</option>
                <option value="ride_bell">Ride Bell</option>
                <option value="crash_1">Crash 1 Riding</option>
                <option value="china">China Cymbal (Djent / Breakdown)</option>
                <option value="tom_floor">Floor Tom Pulse</option>
              </select>
            </label>
          </div>

          {/* 10 Musical Sliders */}
          <div className="mt-4 grid grid-cols-1 gap-x-5 gap-y-3 sm:grid-cols-2">
            {(
              [
                { key: "complexity", label: "Rhythmic Complexity", min: 1, max: 10, suffix: "/10" },
                { key: "humanization", label: "Humanization", min: 0, max: 100, suffix: "%" },
                { key: "swing", label: "Swing", min: 0, max: 100, suffix: "%" },
                { key: "dynamicVariation", label: "Dynamic Variation", min: 0, max: 100, suffix: "%" },
                { key: "rhythmicDensity", label: "Rhythmic Density", min: 1, max: 10, suffix: "/10" },
                { key: "ghostNoteIntensity", label: "Ghost Note Intensity", min: 0, max: 100, suffix: "%" },
                { key: "kickComplexity", label: "Kick Drum Complexity", min: 1, max: 10, suffix: "/10" },
                { key: "hiHatComplexity", label: "Hi-Hat Complexity", min: 1, max: 10, suffix: "/10" },
                { key: "fillFrequency", label: "Fill Frequency", min: 0, max: 100, suffix: "%" },
                { key: "fillComplexity", label: "Fill Complexity", min: 1, max: 10, suffix: "/10" },
              ] as const
            ).map((s) => (
              <div key={s.key} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">{s.label}</span>
                  <span className="font-mono-studio font-semibold text-purple-300">
                    {generatorConfig[s.key]}
                    {s.suffix}
                  </span>
                </div>
                <input
                  type="range"
                  min={s.min}
                  max={s.max}
                  value={generatorConfig[s.key]}
                  onChange={(e) =>
                    setGeneratorConfig((p) => ({
                      ...p,
                      [s.key]: Number(e.target.value),
                    }))
                  }
                  className="studio-slider w-full"
                />
              </div>
            ))}
          </div>
        </div>

        {/* 24 Advanced Drum Programming Techniques */}
        <div className="rounded-xl border border-[#252938] bg-[#141721] p-4">
          <div className="mb-2.5 flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Advanced Drum Programming Techniques ({activeTechCount}/24 active)
            </h3>
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-emerald-300">
              <input
                type="checkbox"
                checked={generatorConfig.enforceLimbConstraints}
                onChange={(e) =>
                  setGeneratorConfig((p) => ({
                    ...p,
                    enforceLimbConstraints: e.target.checked,
                  }))
                }
                className="accent-emerald-500"
              />
              Enforce 4-Limb Realism
            </label>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {TECHNIQUE_ITEMS.map((t) => {
              const active = generatorConfig.techniques[t.key];
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => toggleTechnique(t.key)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-medium transition ${
                    active
                      ? "bg-purple-600/30 text-purple-200 ring-1 ring-purple-400/60"
                      : "bg-[#0d1018] text-slate-400 ring-1 ring-[#242838] hover:text-slate-200"
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Primary Generate CTA */}
        <button
          type="button"
          onClick={handleGenerate}
          disabled={isGenerating}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 px-6 py-3.5 text-sm font-bold text-white shadow-lg shadow-purple-900/40 transition hover:from-purple-500 hover:to-indigo-500 disabled:opacity-60"
        >
          {isGenerating ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Composing {generatorConfig.variationCount} Validated Drum Variations…
            </>
          ) : (
            <>
              <Wand2 className="h-4 w-4" />
              Generate {generatorConfig.variationCount} Drum Variations (
              {generatorConfig.engineMode === "local"
                ? "Local Engine"
                : generatorConfig.engineMode === "hybrid"
                ? "Hybrid AI"
                : "Gemini AI"}
              )
            </>
          )}
        </button>
      </div>

      {/* Right Column: Generated Variations Showcase */}
      <div className="space-y-3 xl:col-span-5">
        <div className="rounded-xl border border-[#252938] bg-[#141721] p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="text-sm font-bold text-white">
              Generated Variations ({generatedVariations.length})
            </h3>
            {playback.isPlaying && auditioningId && (
              <button
                type="button"
                onClick={() => {
                  stopTransport();
                  setAuditioningId(null);
                }}
                className="flex items-center gap-1 rounded bg-rose-500/20 px-2 py-1 text-[11px] font-medium text-rose-300 ring-1 ring-rose-500/40"
              >
                <Square className="h-3 w-3 fill-current" /> Stop Audition
              </button>
            )}
          </div>

          {statusBanner && (
            <div className="mb-3 rounded-lg bg-[#0d1018] px-3 py-2 text-xs text-slate-300 ring-1 ring-purple-500/30">
              {statusBanner}
            </div>
          )}

          {generatedVariations.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#2c3144] bg-[#0e1018] px-6 py-14 text-center">
              <Sparkles className="mb-3 h-8 w-8 text-purple-400/70" />
              <p className="text-sm font-medium text-slate-200">
                Ready to Compose Original Grooves
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-400">
                Configure your genre, meter, feel, and advanced techniques on the left, then click{" "}
                <strong className="text-purple-300">Generate</strong> to create 3–6 playable
                variations.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {generatedVariations.map((variation, idx) => {
                const g = variation.groove;
                const total = totalGrooveTicks(g.timeSignature, g.bars);
                const isAuditioning = playback.isPlaying && auditioningId === variation.id;

                return (
                  <div
                    key={variation.id}
                    className="rounded-xl border border-[#2a2f42] bg-[#0e1018] p-3.5 transition hover:border-purple-500/50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-xs font-bold text-white">{variation.label}</h4>
                          <span className="rounded bg-purple-500/15 px-1.5 py-0.5 font-mono-studio text-[10px] uppercase text-purple-300">
                            {variation.source}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-slate-400">{variation.summary}</p>
                      </div>
                      <div className="text-right font-mono-studio text-[10px] text-slate-400">
                        <div>
                          {Math.round(g.bpm)} BPM · {formatTimeSignature(g.timeSignature)}
                        </div>
                        <div className="text-emerald-300">{g.notes.length} hits</div>
                      </div>
                    </div>

                    {/* Mini Visual Pattern Sparkline */}
                    <div className="relative mt-2.5 h-12 overflow-hidden rounded-lg bg-[#090b10] ring-1 ring-[#1f2435]">
                      {g.notes.map((n) => {
                        const leftPct = (n.startTick / Math.max(1, total)) * 100;
                        const laneMap: Record<string, number> = {
                          crash_1: 12,
                          crash_2: 12,
                          china: 12,
                          splash: 12,
                          ride_bell: 25,
                          ride: 25,
                          hihat_open: 34,
                          hihat_closed: 34,
                          hihat_pedal: 42,
                          tom_high: 52,
                          tom_mid: 58,
                          tom_floor: 64,
                          snare_rimshot: 72,
                          snare: 72,
                          sidestick: 72,
                          kick: 86,
                        };
                        const topPct = laneMap[n.instrument] ?? 50;
                        return (
                          <div
                            key={n.id}
                            style={{
                              left: `${leftPct}%`,
                              top: `${topPct}%`,
                              backgroundColor: INSTRUMENT_MAP[n.instrument].color,
                              opacity: Math.max(0.35, n.velocity / 127),
                            }}
                            className="absolute h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
                          />
                        );
                      })}
                    </div>

                    {variation.warnings.length > 0 && (
                      <div className="mt-2 text-[10px] text-amber-300/90">
                        {variation.warnings[0]}
                      </div>
                    )}

                    {/* Action Row */}
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          if (isAuditioning) {
                            stopTransport();
                            setAuditioningId(null);
                          } else {
                            setAuditioningId(variation.id);
                            auditionGroove(g);
                          }
                        }}
                        className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition ${
                          isAuditioning
                            ? "bg-emerald-500 text-slate-950"
                            : "bg-[#1a1f2e] text-slate-200 hover:bg-[#252b40]"
                        }`}
                      >
                        {isAuditioning ? (
                          <>
                            <Square className="h-3 w-3 fill-current" /> Stop
                          </>
                        ) : (
                          <>
                            <Play className="h-3 w-3 fill-current" /> Audition
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setGroove(g, true);
                          setActiveTab("studio");
                          notify(`Loaded "${g.name}" into Drum Studio.`, "success");
                        }}
                        className="flex items-center gap-1 rounded-lg bg-purple-600 px-2.5 py-1.5 text-[11px] font-semibold text-white transition hover:bg-purple-500"
                      >
                        <Sliders className="h-3 w-3" /> Edit in Studio
                      </button>

                      <button
                        type="button"
                        onClick={() => saveGrooveToLibrary(g)}
                        className="flex items-center gap-1 rounded-lg bg-[#1a1f2e] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:bg-[#252b40]"
                      >
                        <FolderPlus className="h-3 w-3 text-emerald-400" /> Save
                      </button>

                      <button
                        type="button"
                        onClick={() => handleExportVariation(idx)}
                        className="ml-auto flex items-center gap-1 rounded-lg bg-[#1a1f2e] px-2.5 py-1.5 text-[11px] font-medium text-sky-300 hover:bg-[#252b40]"
                      >
                        <Download className="h-3 w-3" /> .mid
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
