"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  Music2,
  Play,
  Sliders,
  Sparkles,
  Upload,
  Wand2,
} from "lucide-react";
import { useStudio } from "@/store/useStudioStore";
import { Groove } from "@/lib/types/music";
import { GrooveAIAnalysisResult, GrooveAnalysisMetrics } from "@/lib/types/analyzer";
import {
  analyzeGrooveMetrics,
  buildLocalMusicalAnalysis,
} from "@/lib/analyzer/grooveAnalyzer";
import { importMidiToGroove } from "@/lib/midi/midiEngine";
import { formatTimeSignature } from "@/lib/music/timing";
import { applyHumanization, createDefaultHumanizationConfig } from "@/lib/music/humanizer";
import { applyAdvancedTechniques } from "@/lib/generator/techniques";
import { createDefaultGeneratorConfig } from "@/lib/generator/localGenerator";
import { SeededRNG } from "@/lib/generator/prng";

export function GrooveAnalyzerView() {
  const {
    groove: activeStudioGroove,
    setGroove,
    setActiveTab,
    activeMidiProfile,
    auditionGroove,
    notify,
  } = useStudio();

  const fileRef = useRef<HTMLInputElement | null>(null);
  const [targetGroove, setTargetGroove] = useState<Groove>(activeStudioGroove);
  const [aiResult, setAiResult] = useState<GrooveAIAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const metrics: GrooveAnalysisMetrics = useMemo(
    () => analyzeGrooveMetrics(targetGroove),
    [targetGroove]
  );

  const displayAnalysis: GrooveAIAnalysisResult = useMemo(
    () => aiResult ?? buildLocalMusicalAnalysis(targetGroove, metrics),
    [aiResult, metrics, targetGroove]
  );

  const handleUploadMidi = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const imported = importMidiToGroove(
        buf,
        activeMidiProfile,
        file.name.replace(/\.mid(i)?$/i, "")
      );
      setTargetGroove(imported.groove);
      setAiResult(null);
      notify(
        `Loaded "${file.name}" (${imported.importedNoteCount} hits) for deep groove analysis.`,
        "success"
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Could not parse MIDI file.", "error");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleRunDeepAIAnalysis = async () => {
    setIsAnalyzing(true);
    try {
      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ groove: targetGroove }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Analysis failed.");
      setAiResult(data.analysis);
      notify(
        data.analysis.source === "gemini"
          ? "Completed live Gemini AI musical analysis!"
          : "Completed local music-theory groove analysis.",
        "success"
      );
    } catch {
      setAiResult(buildLocalMusicalAnalysis(targetGroove, metrics));
      notify("Completed deterministic local groove analysis.", "info");
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Real working transformation actions for the 5 suggestion categories!
  const applyTransformation = (
    category: "more_interesting" | "heavier" | "simpler" | "funkier" | "more_realistic"
  ) => {
    const rng = new SeededRNG(Date.now() % 100000);
    const baseCfg = createDefaultGeneratorConfig();
    baseCfg.timeSignature = targetGroove.timeSignature;
    baseCfg.bars = targetGroove.bars;
    baseCfg.bpm = targetGroove.bpm;
    baseCfg.techniques = {
      ...baseCfg.techniques,
      ghostNotes: false,
      hiHatOpenings: false,
    };

    let transformedNotes = [...targetGroove.notes];
    let suffix = "";

    if (category === "more_interesting") {
      baseCfg.techniques.ghostNotes = true;
      baseCfg.techniques.rideBellAccents = true;
      baseCfg.ghostNoteIntensity = 72;
      transformedNotes = applyAdvancedTechniques(transformedNotes, baseCfg, rng);
      suffix = " (More Interesting)";
    } else if (category === "heavier") {
      baseCfg.techniques.halfTime = true;
      baseCfg.techniques.doubleKickBursts = true;
      transformedNotes = applyAdvancedTechniques(transformedNotes, baseCfg, rng).map((n) =>
        n.instrument === "hihat_closed" ? { ...n, instrument: "china", articulation: "hit" } : n
      );
      suffix = " (Heavier)";
    } else if (category === "simpler") {
      transformedNotes = transformedNotes.filter(
        (n) => n.articulation !== "ghost" && (n.instrument !== "kick" || n.startTick % 480 === 0)
      );
      suffix = " (Simpler Pocket)";
    } else if (category === "funkier") {
      baseCfg.techniques.ghostNotes = true;
      baseCfg.techniques.hiHatOpenings = true;
      baseCfg.ghostNoteIntensity = 65;
      baseCfg.swing = 18;
      transformedNotes = applyAdvancedTechniques(transformedNotes, baseCfg, rng);
      transformedNotes = applyHumanization(
        transformedNotes,
        createDefaultHumanizationConfig("funk_pocket", 55, 777),
        targetGroove.timeSignature
      );
      suffix = " (Funkier)";
    } else if (category === "more_realistic") {
      transformedNotes = applyHumanization(
        transformedNotes,
        createDefaultHumanizationConfig("natural", 55, 4242),
        targetGroove.timeSignature
      );
      suffix = " (Humanized Realistic)";
    }

    const updated: Groove = {
      ...targetGroove,
      id: `xfm-${Date.now()}`,
      name: `${targetGroove.name}${suffix}`,
      notes: transformedNotes,
      updatedAt: new Date().toISOString(),
    };
    setTargetGroove(updated);
    setGroove(updated, true);
    notify(`Applied "${category.replace("_", " ")}" transformation and loaded into Drum Studio!`, "success");
  };

  const maxHistCount = Math.max(1, ...metrics.velocityHistogram.map((b) => b.count));

  return (
    <div className="space-y-4">
      {/* Top Action Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#252938] bg-[#141721] p-4">
        <div>
          <h2 className="flex items-center gap-2 text-base font-bold text-white">
            <Activity className="h-4 w-4 text-purple-400" />
            AI Groove Analyzer
          </h2>
          <p className="text-xs text-slate-400">
            Inspect any imported MIDI file or your active studio groove for pocket feel, dynamic
            distribution, syncopation, and 4-limb realism.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setTargetGroove(activeStudioGroove);
              setAiResult(null);
            }}
            className="rounded-lg bg-[#1c2030] px-3 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-[#2e354d] hover:bg-[#252b40]"
          >
            Analyze Active Studio Groove
          </button>

          <input
            ref={fileRef}
            type="file"
            accept=".mid,.midi"
            className="hidden"
            onChange={handleUploadMidi}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 rounded-lg bg-[#1c2030] px-3 py-1.5 text-xs font-medium text-sky-300 ring-1 ring-[#2e354d] hover:bg-[#252b40]"
          >
            <Upload className="h-3.5 w-3.5" />
            Import MIDI to Analyze
          </button>

          <button
            type="button"
            onClick={() => auditionGroove(targetGroove)}
            className="flex items-center gap-1.5 rounded-lg bg-[#1c2030] px-3 py-1.5 text-xs font-medium text-emerald-300 ring-1 ring-[#2e354d] hover:bg-[#252b40]"
          >
            <Play className="h-3.5 w-3.5 fill-current" /> Audition
          </button>

          <button
            type="button"
            onClick={() => {
              setGroove(targetGroove, true);
              setActiveTab("studio");
            }}
            className="flex items-center gap-1.5 rounded-lg bg-[#1c2030] px-3 py-1.5 text-xs font-medium text-slate-200 ring-1 ring-[#2e354d] hover:bg-[#252b40]"
          >
            <Sliders className="h-3.5 w-3.5" /> Open in Studio
          </button>

          <button
            type="button"
            onClick={handleRunDeepAIAnalysis}
            disabled={isAnalyzing}
            className="flex items-center gap-1.5 rounded-lg bg-purple-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-purple-500 disabled:opacity-60"
          >
            {isAnalyzing ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            Run AI Critique
          </button>
        </div>
      </div>

      {/* KPI Metrics Grid */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        {[
          { label: "Groove", value: targetGroove.name, sub: `${metrics.bars} bars` },
          {
            label: "Tempo & Meter",
            value: `${Math.round(metrics.bpm)} BPM`,
            sub: formatTimeSignature(metrics.timeSignature),
          },
          {
            label: "Primary Subdivision",
            value: metrics.dominantSubdivision,
            sub: `${metrics.notesPerBar} hits/bar`,
          },
          {
            label: "Syncopation",
            value: `${metrics.syncopationScore}/100`,
            sub: `Density ${metrics.rhythmicDensityScore}/100`,
          },
          {
            label: "Ghost Notes",
            value: `${metrics.ghostNoteCount}`,
            sub: `${Math.round(metrics.ghostNoteRatio * 100)}% of snare hits`,
          },
          {
            label: "Limb Ergonomics",
            value: metrics.physicallyRealistic ? "Playable ✓" : `${metrics.limbConflicts.length} Conflicts`,
            sub: metrics.physicallyRealistic ? "4-limb verified" : "Check simultaneous hands",
          },
        ].map((kpi, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-[#252938] bg-[#141721] p-3"
          >
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
              {kpi.label}
            </div>
            <div className="mt-1 truncate font-mono-studio text-sm font-bold text-white">
              {kpi.value}
            </div>
            <div className="mt-0.5 truncate text-[11px] text-purple-300">{kpi.sub}</div>
          </div>
        ))}
      </div>

      {/* Middle Diagnostics: Velocity Distribution + Subdivision & Pocket Breakdown */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="rounded-xl border border-[#252938] bg-[#141721] p-4 lg:col-span-5">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-300">
            Velocity Distribution & Dynamic Range
          </h3>
          <div className="mb-3 flex items-center justify-between rounded-lg bg-[#0d1018] px-3 py-2 font-mono-studio text-xs">
            <span className="text-slate-400">
              Min <strong className="text-white">{metrics.velocityMin}</strong>
            </span>
            <span className="text-slate-400">
              Mean <strong className="text-purple-300">{metrics.velocityMean}</strong>
            </span>
            <span className="text-slate-400">
              Max <strong className="text-amber-300">{metrics.velocityMax}</strong>
            </span>
            <span className="text-slate-400">
              σ <strong className="text-emerald-300">{metrics.velocityStdDev}</strong>
            </span>
          </div>

          <div className="space-y-2">
            {metrics.velocityHistogram.map((b) => (
              <div key={b.range} className="space-y-0.5">
                <div className="flex justify-between text-[11px]">
                  <span className="text-slate-300">{b.range}</span>
                  <span className="font-mono-studio text-slate-400">{b.count} hits</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#0b0d14]">
                  <div
                    style={{ width: `${(b.count / maxHistCount) * 100}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-purple-600 to-cyan-400"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-[#252938] bg-[#141721] p-4 lg:col-span-7">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-300">
            Rhythmic Structure, Pocket & Physical Constraints
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-lg bg-[#0d1018] p-3 text-xs ring-1 ring-[#232737]">
              <div className="font-semibold text-purple-300">Kick & Snare Relationship</div>
              <p className="mt-1 text-slate-200">{metrics.kickSnareBalance}</p>
              <p className="mt-1 font-mono-studio text-[11px] text-slate-400">
                Kick: {metrics.kickCount} · Snare/Rim: {metrics.snareCount} · Unison Overlaps:{" "}
                {metrics.kickSnareOverlapCount}
              </p>
            </div>

            <div className="rounded-lg bg-[#0d1018] p-3 text-xs ring-1 ring-[#232737]">
              <div className="font-semibold text-cyan-300">Timing Variation & Pocket</div>
              <p className="mt-1 text-slate-200">{metrics.pocketFeelEstimate}</p>
              <p className="mt-1 font-mono-studio text-[11px] text-slate-400">
                Mean Offset: {metrics.timingMeanOffsetTicks > 0 ? "+" : ""}
                {metrics.timingMeanOffsetTicks}t · Spread: ±{metrics.timingSpreadTicks}t
              </p>
            </div>

            <div className="rounded-lg bg-[#0d1018] p-3 text-xs ring-1 ring-[#232737]">
              <div className="font-semibold text-amber-300">Accent Pattern</div>
              <p className="mt-1 text-slate-300">{metrics.accentPatternSummary}</p>
            </div>

            <div className="rounded-lg bg-[#0d1018] p-3 text-xs ring-1 ring-[#232737]">
              <div className="font-semibold text-emerald-300">Subdivision Footprint</div>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {Object.entries(metrics.subdivisionBreakdown).map(([sub, count]) => (
                  <span
                    key={sub}
                    className="rounded bg-[#181c29] px-2 py-0.5 font-mono-studio text-[10px] text-slate-200"
                  >
                    {sub}: {count}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {metrics.limbConflicts.length > 0 && (
            <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200">
              <div className="mb-1 flex items-center gap-1.5 font-semibold text-amber-300">
                <AlertTriangle className="h-4 w-4" />
                Possible Physical Playing Constraints ({metrics.limbConflicts.length})
              </div>
              {metrics.limbConflicts.slice(0, 4).map((c, idx) => (
                <div key={idx} className="text-[11px]">
                  • Bar {c.bar} (tick {c.tick}): {c.reason}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Musical Explanation + 5 Actionable Enhancement Cards */}
      <div className="rounded-xl border border-[#252938] bg-[#141721] p-4">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <Music2 className="h-4 w-4 text-purple-400" />
            Why This Groove Works Musically
          </h3>
          <span className="rounded-full bg-purple-500/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-purple-300">
            Source: {displayAnalysis.source === "gemini" ? "Gemini AI" : "Music Theory Engine"}
          </span>
        </div>

        <p className="text-sm leading-relaxed text-slate-200">
          {displayAnalysis.musicalExplanation}
        </p>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-lg bg-[#0d1018] p-3 ring-1 ring-[#232737]">
            <div className="mb-1.5 text-xs font-semibold text-emerald-300">
              Musical Strengths
            </div>
            <ul className="space-y-1 text-xs text-slate-300">
              {displayAnalysis.grooveStrengths.map((s, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-lg bg-[#0d1018] p-3 ring-1 ring-[#232737]">
            <div className="mb-1.5 text-xs font-semibold text-sky-300">
              Bass Guitar Interaction Insight
            </div>
            <p className="text-xs leading-relaxed text-slate-300">
              {displayAnalysis.bassInteractionInsight}
            </p>
          </div>
        </div>

        <h4 className="mt-5 mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-400">
          One-Click Musical Enhancement Suggestions
        </h4>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-5">
          {displayAnalysis.suggestions.map((sug, i) => (
            <div
              key={i}
              className="flex flex-col justify-between rounded-xl border border-[#282d40] bg-[#0e1018] p-3"
            >
              <div>
                <span className="inline-block rounded bg-purple-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-purple-300">
                  {sug.category.replace("_", " ")}
                </span>
                <h5 className="mt-2 text-xs font-bold text-white">{sug.title}</h5>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                  {sug.explanation}
                </p>
                <p className="mt-2 rounded bg-[#151926] p-2 text-[10px] text-slate-300">
                  <strong className="text-purple-300">Tip:</strong> {sug.actionableTip}
                </p>
              </div>
              <button
                type="button"
                onClick={() => applyTransformation(sug.category)}
                className="mt-3 flex w-full items-center justify-center gap-1 rounded-lg bg-[#1d2233] py-1.5 text-[11px] font-semibold text-purple-200 ring-1 ring-purple-500/30 transition hover:bg-purple-600 hover:text-white"
              >
                <Wand2 className="h-3 w-3" /> Apply Transform
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
