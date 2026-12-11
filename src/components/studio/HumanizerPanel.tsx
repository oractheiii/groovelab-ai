"use client";

import React, { useState } from "react";
import { RefreshCw, RotateCcw, Sparkles, Wand2 } from "lucide-react";
import { useStudio } from "@/store/useStudioStore";
import { HumanizeFeelStyle } from "@/lib/types/humanize";
import { InstrumentId } from "@/lib/types/music";
import { INSTRUMENTS } from "@/lib/music/constants";
import { createDefaultPerInstrumentHumanize } from "@/lib/music/humanizer";

const FEEL_STYLES: Array<{ id: HumanizeFeelStyle; label: string; desc: string }> = [
  { id: "natural", label: "Natural Live", desc: "Balanced studio drummer feel" },
  { id: "tight_metal", label: "Tight Modern Metal", desc: "Laser-tight kicks, subtle cymbal breath" },
  { id: "behind", label: "Behind the Beat", desc: "Laid-back snare & deep neo-soul pocket" },
  { id: "ahead", label: "Ahead of Beat", desc: "Pushed, energetic punk/thrash drive" },
  { id: "funk_pocket", label: "Funk Pocket", desc: "Crisp kick, late snare, dynamic hat shank/tip" },
  { id: "jazz_flow", label: "Jazz / Fusion Flow", desc: "Wide dynamic range & elastic ride timing" },
  { id: "loose_vintage", label: "Loose Vintage", desc: "Classic 70s live-room micro-timing" },
];

export function HumanizerPanel() {
  const {
    groove,
    humanizeConfig,
    setHumanizeConfig,
    applyHumanizeNow,
    revertHumanizeNow,
  } = useStudio();

  const [selectedInst, setSelectedInst] = useState<InstrumentId>("snare");
  const instCfg = humanizeConfig.perInstrument[selectedInst];

  const handleStyleChange = (style: HumanizeFeelStyle) => {
    setHumanizeConfig((prev) => ({
      ...prev,
      style,
      perInstrument: createDefaultPerInstrumentHumanize(style),
    }));
  };

  const updateInstrumentSetting = (
    field: keyof typeof instCfg,
    value: number | boolean
  ) => {
    setHumanizeConfig((prev) => ({
      ...prev,
      perInstrument: {
        ...prev.perInstrument,
        [selectedInst]: {
          ...prev.perInstrument[selectedInst],
          [field]: value,
        },
      },
    }));
  };

  return (
    <div className="flex h-full flex-col gap-3 rounded-xl border border-[#252938] bg-[#141721] p-3.5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Wand2 className="h-4 w-4 text-purple-400" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-white">
            Musical Humanizer
          </h2>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
            groove.humanizationApplied
              ? "bg-purple-500/20 text-purple-300 ring-1 ring-purple-500/40"
              : "bg-[#1d2130] text-slate-400"
          }`}
        >
          {groove.humanizationApplied ? "Active" : "Clean Grid"}
        </span>
      </div>

      {/* Master Intensity */}
      <div className="space-y-1.5 rounded-lg bg-[#0d1018] p-2.5 ring-1 ring-[#232737]">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-300">Humanize Amount</span>
          <span className="font-mono-studio font-semibold text-purple-300">
            {humanizeConfig.amount}%
          </span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={humanizeConfig.amount}
          onChange={(e) =>
            setHumanizeConfig((prev) => ({ ...prev, amount: Number(e.target.value) }))
          }
          className="studio-slider w-full"
        />
      </div>

      {/* Feel Style Presets */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
          Pocket & Feel Profile
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          {FEEL_STYLES.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => handleStyleChange(st.id)}
              title={st.desc}
              className={`rounded-lg px-2 py-1.5 text-left text-[11px] font-medium transition ${
                humanizeConfig.style === st.id
                  ? "bg-purple-600/25 text-purple-200 ring-1 ring-purple-500/60"
                  : "bg-[#0d1018] text-slate-400 ring-1 ring-[#232737] hover:text-slate-200"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      {/* Musical Dynamics Toggles */}
      <div className="space-y-1.5 rounded-lg bg-[#0d1018] p-2.5 text-xs ring-1 ring-[#232737]">
        <label className="flex cursor-pointer items-center justify-between">
          <span className="text-slate-300">Natural Hi-Hat Dynamics</span>
          <input
            type="checkbox"
            checked={humanizeConfig.naturalHiHatDynamics}
            onChange={(e) =>
              setHumanizeConfig((p) => ({ ...p, naturalHiHatDynamics: e.target.checked }))
            }
            className="accent-purple-500"
          />
        </label>
        <label className="flex cursor-pointer items-center justify-between">
          <span className="text-slate-300">Alternating Hand & Foot</span>
          <input
            type="checkbox"
            checked={humanizeConfig.alternatingLimbDynamics}
            onChange={(e) =>
              setHumanizeConfig((p) => ({ ...p, alternatingLimbDynamics: e.target.checked }))
            }
            className="accent-purple-500"
          />
        </label>
        <div className="flex items-center justify-between pt-1">
          <label className="flex cursor-pointer items-center gap-1.5 text-slate-300">
            <input
              type="checkbox"
              checked={humanizeConfig.useDeterministicSeed}
              onChange={(e) =>
                setHumanizeConfig((p) => ({ ...p, useDeterministicSeed: e.target.checked }))
              }
              className="accent-purple-500"
            />
            Seed
          </label>
          <div className="flex items-center gap-1">
            <input
              type="number"
              value={humanizeConfig.seed}
              onChange={(e) =>
                setHumanizeConfig((p) => ({ ...p, seed: Number(e.target.value) || 1 }))
              }
              className="w-20 rounded bg-[#161a26] px-2 py-0.5 font-mono-studio text-[11px] text-cyan-300 outline-none ring-1 ring-[#2a2f42]"
            />
            <button
              type="button"
              onClick={() =>
                setHumanizeConfig((p) => ({
                  ...p,
                  seed: Math.floor(Math.random() * 99999) + 1,
                }))
              }
              title="Randomize Seed"
              className="rounded bg-[#1d2233] p-1 text-slate-300 hover:bg-[#272e45]"
            >
              <RefreshCw className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>

      {/* Per-Instrument Humanization Editor */}
      <div className="space-y-2 rounded-lg bg-[#0d1018] p-2.5 ring-1 ring-[#232737]">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
            Per-Drum Control
          </span>
          <select
            aria-label="Select drum instrument to humanize"
            value={selectedInst}
            onChange={(e) => setSelectedInst(e.target.value as InstrumentId)}
            className="rounded bg-[#161a26] px-2 py-1 text-[11px] font-medium text-white outline-none ring-1 ring-[#2a2f42]"
          >
            {INSTRUMENTS.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </div>

        <label className="flex cursor-pointer items-center justify-between text-[11px] text-slate-300">
          <span>Enable for {INSTRUMENTS.find((i) => i.id === selectedInst)?.name}</span>
          <input
            type="checkbox"
            checked={instCfg.enabled}
            onChange={(e) => updateInstrumentSetting("enabled", e.target.checked)}
            className="accent-purple-500"
          />
        </label>

        <div className="space-y-1.5 text-[11px]">
          <div>
            <div className="flex justify-between text-slate-400">
              <span>Pocket Bias (-Ahead / +Behind)</span>
              <span className="font-mono-studio text-cyan-300">
                {instCfg.timingBiasTicks > 0 ? "+" : ""}
                {instCfg.timingBiasTicks}t
              </span>
            </div>
            <input
              type="range"
              min={-35}
              max={35}
              value={instCfg.timingBiasTicks}
              onChange={(e) => updateInstrumentSetting("timingBiasTicks", Number(e.target.value))}
              className="studio-slider w-full"
            />
          </div>

          <div>
            <div className="flex justify-between text-slate-400">
              <span>Timing Micro-Jitter</span>
              <span className="font-mono-studio text-purple-300">
                ±{instCfg.timingJitterTicks}t
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={35}
              value={instCfg.timingJitterTicks}
              onChange={(e) => updateInstrumentSetting("timingJitterTicks", Number(e.target.value))}
              className="studio-slider w-full"
            />
          </div>

          <div>
            <div className="flex justify-between text-slate-400">
              <span>Velocity Variation</span>
              <span className="font-mono-studio text-amber-300">
                ±{instCfg.velocityVariation}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={35}
              value={instCfg.velocityVariation}
              onChange={(e) =>
                updateInstrumentSetting("velocityVariation", Number(e.target.value))
              }
              className="studio-slider w-full"
            />
          </div>

          <div>
            <div className="flex justify-between text-slate-400">
              <span>Accent Contour</span>
              <span className="font-mono-studio text-emerald-300">
                +{instCfg.accentStrength}
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={25}
              value={instCfg.accentStrength}
              onChange={(e) => updateInstrumentSetting("accentStrength", Number(e.target.value))}
              className="studio-slider w-full"
            />
          </div>
        </div>
      </div>

      {/* Apply / Revert Reversible Actions */}
      <div className="mt-auto grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={() => applyHumanizeNow()}
          className="flex items-center justify-center gap-1.5 rounded-lg bg-purple-600 px-3 py-2 text-xs font-semibold text-white transition hover:bg-purple-500"
        >
          <Sparkles className="h-3.5 w-3.5" />
          Apply
        </button>
        <button
          type="button"
          onClick={revertHumanizeNow}
          className="flex items-center justify-center gap-1.5 rounded-lg bg-[#1e2233] px-3 py-2 text-xs font-medium text-slate-200 ring-1 ring-[#303750] transition hover:bg-[#282e45]"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Revert
        </button>
      </div>
    </div>
  );
}
