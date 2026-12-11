"use client";

import React, { useState } from "react";
import { SlidersHorizontal, Clock } from "lucide-react";
import { useStudio } from "@/store/useStudioStore";
import { INSTRUMENT_MAP } from "@/lib/music/constants";
import { getEffectiveTick } from "@/lib/music/timing";
import { DrumNote, InstrumentId } from "@/lib/types/music";

interface VelocityEditorProps {
  pxPerTick: number;
  gridWidth: number;
  labelColWidth: number;
  totalTicks: number;
  barTicks: number;
}

export function VelocityEditor({
  pxPerTick,
  gridWidth,
  labelColWidth,
  totalTicks,
  barTicks,
}: VelocityEditorProps) {
  const { groove, updateGrooveNotes, selectedNoteIds, setSelectedNoteIds, playback } =
    useStudio();

  const [mode, setMode] = useState<"velocity" | "timing">("velocity");
  const [filterInstrument, setFilterInstrument] = useState<InstrumentId | "all">("all");

  const visibleNotes = groove.notes.filter(
    (n) => filterInstrument === "all" || n.instrument === filterInstrument
  );

  const selectedList = groove.notes.filter((n) => selectedNoteIds.has(n.id));
  const primarySelected = selectedList[0] ?? null;

  const handleVelocityDrag = (e: React.MouseEvent, note: DrumNote) => {
    e.stopPropagation();
    setSelectedNoteIds(new Set([note.id]));
    const container = (e.currentTarget as HTMLElement).parentElement;
    if (!container) return;
    const rect = container.getBoundingClientRect();

    const updateFromClientY = (clientY: number) => {
      const ratio = 1 - (clientY - rect.top) / rect.height;
      const clamped = Math.max(1, Math.min(127, Math.round(ratio * 127)));
      updateGrooveNotes(
        (notes) =>
          notes.map((n) =>
            n.id === note.id
              ? {
                  ...n,
                  velocity: clamped,
                  articulation:
                    n.instrument === "snare" && clamped <= 48
                      ? "ghost"
                      : n.articulation === "ghost" && clamped > 60
                      ? "hit"
                      : n.articulation,
                }
              : n
          ),
        false
      );
    };

    updateFromClientY(e.clientY);

    const onMove = (ev: MouseEvent) => updateFromClientY(ev.clientY);
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const handleTimingDrag = (e: React.MouseEvent, note: DrumNote) => {
    e.stopPropagation();
    setSelectedNoteIds(new Set([note.id]));
    const container = (e.currentTarget as HTMLElement).parentElement;
    if (!container) return;
    const rect = container.getBoundingClientRect();

    const updateFromClientY = (clientY: number) => {
      // Center = 0 ticks; top = +60 ticks (behind beat), bottom = -60 ticks (ahead of beat)
      const norm = 0.5 - (clientY - rect.top) / rect.height; // -0.5..+0.5
      const offset = Math.max(-60, Math.min(60, Math.round(norm * 120)));
      updateGrooveNotes(
        (notes) =>
          notes.map((n) => (n.id === note.id ? { ...n, timingOffset: offset } : n)),
        false
      );
    };

    updateFromClientY(e.clientY);
    const onMove = (ev: MouseEvent) => updateFromClientY(ev.clientY);
    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const scaleSelectedVelocity = (delta: number) => {
    const targets = selectedNoteIds.size > 0 ? selectedNoteIds : new Set(visibleNotes.map((n) => n.id));
    updateGrooveNotes(
      (notes) =>
        notes.map((n) =>
          targets.has(n.id)
            ? { ...n, velocity: Math.max(1, Math.min(127, n.velocity + delta)) }
            : n
        ),
      true
    );
  };

  return (
    <div className="overflow-hidden rounded-xl border border-[#252938] bg-[#12151f]">
      <div className="flex">
        {/* Left Controls Column */}
        <div
          style={{ width: labelColWidth }}
          className="flex shrink-0 flex-col justify-between border-r border-[#262b3b] bg-[#151823] p-2.5"
        >
          <div className="space-y-2">
            <div className="flex items-center gap-1 rounded-lg bg-[#0c0e14] p-0.5 ring-1 ring-[#262b3b]">
              <button
                type="button"
                onClick={() => setMode("velocity")}
                className={`flex flex-1 items-center justify-center gap-1 rounded py-1 text-[11px] font-medium transition ${
                  mode === "velocity"
                    ? "bg-purple-600 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <SlidersHorizontal className="h-3 w-3" /> Velocity
              </button>
              <button
                type="button"
                onClick={() => setMode("timing")}
                className={`flex flex-1 items-center justify-center gap-1 rounded py-1 text-[11px] font-medium transition ${
                  mode === "timing"
                    ? "bg-purple-600 text-white"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                <Clock className="h-3 w-3" /> Offset
              </button>
            </div>

            <select
              aria-label="Filter velocity lane by instrument"
              value={filterInstrument}
              onChange={(e) => setFilterInstrument(e.target.value as InstrumentId | "all")}
              className="w-full rounded bg-[#0c0e14] px-2 py-1 text-[11px] text-slate-200 outline-none ring-1 ring-[#2a2f42]"
            >
              <option value="all">All Instruments ({groove.notes.length})</option>
              {Object.values(INSTRUMENT_MAP).map((inst) => (
                <option key={inst.id} value={inst.id}>
                  {inst.name}
                </option>
              ))}
            </select>

            {mode === "velocity" && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => scaleSelectedVelocity(-8)}
                  className="flex-1 rounded bg-[#1d2233] py-1 text-[10px] font-medium text-slate-300 hover:bg-[#272d42]"
                >
                  -8 Vel
                </button>
                <button
                  type="button"
                  onClick={() => scaleSelectedVelocity(8)}
                  className="flex-1 rounded bg-[#1d2233] py-1 text-[10px] font-medium text-slate-300 hover:bg-[#272d42]"
                >
                  +8 Vel
                </button>
              </div>
            )}
          </div>

          {/* Selected Note Inspector */}
          <div className="mt-2 rounded bg-[#0c0e14] p-2 font-mono-studio text-[10px] text-slate-400 ring-1 ring-[#242838]">
            {primarySelected ? (
              <div className="space-y-0.5">
                <div className="font-semibold text-white">
                  {INSTRUMENT_MAP[primarySelected.instrument].name}
                </div>
                <div>
                  Vel: <span className="text-amber-300">{primarySelected.velocity}</span> ·{" "}
                  <span className="text-purple-300">{primarySelected.articulation}</span>
                </div>
                <div>
                  Offset:{" "}
                  <span className="text-cyan-300">
                    {(primarySelected.timingOffset ?? 0) >= 0 ? "+" : ""}
                    {primarySelected.timingOffset ?? 0}t
                  </span>{" "}
                  (Hum{" "}
                  {(primarySelected.humanizeOffsetTicks ?? 0) >= 0 ? "+" : ""}
                  {primarySelected.humanizeOffsetTicks ?? 0}t)
                </div>
              </div>
            ) : (
              <div>Drag any stalk to sculpt velocity (1–127) or micro-timing offset.</div>
            )}
          </div>
        </div>

        {/* Right Velocity / Offset Graph */}
        <div className="relative flex-1 overflow-x-auto bg-[#0d1018]">
          <div style={{ width: gridWidth, height: 146 }} className="relative select-none">
            {/* Horizontal Reference Guides */}
            {mode === "velocity" ? (
              <>
                {[127, 96, 64, 32].map((lvl) => {
                  const topPct = (1 - lvl / 127) * 100;
                  return (
                    <div
                      key={lvl}
                      style={{ top: `${topPct}%` }}
                      className="pointer-events-none absolute left-0 right-0 border-t border-dashed border-[#1f2436]"
                    >
                      <span className="pl-1 font-mono-studio text-[9px] text-slate-600">
                        {lvl}
                      </span>
                    </div>
                  );
                })}
              </>
            ) : (
              <>
                <div className="pointer-events-none absolute top-1/2 left-0 right-0 border-t border-purple-500/40">
                  <span className="pl-1 font-mono-studio text-[9px] text-purple-400">
                    0t (Grid)
                  </span>
                </div>
                <div className="pointer-events-none absolute top-1 left-1 font-mono-studio text-[9px] text-slate-500">
                  +60t Behind Beat
                </div>
                <div className="pointer-events-none absolute bottom-1 left-1 font-mono-studio text-[9px] text-slate-500">
                  -60t Ahead of Beat
                </div>
              </>
            )}

            {/* Bar Divider Lines */}
            {Array.from({ length: groove.bars }, (_, bIdx) => (
              <div
                key={bIdx}
                style={{ left: Math.round(bIdx * barTicks * pxPerTick) }}
                className="pointer-events-none absolute top-0 bottom-0 w-px bg-purple-500/25"
              />
            ))}

            {/* Velocity or Timing Stalks */}
            {visibleNotes.map((note) => {
              const x = Math.round(getEffectiveTick(note, totalTicks) * pxPerTick);
              const color = INSTRUMENT_MAP[note.instrument].color;
              const isSelected = selectedNoteIds.has(note.id);

              if (mode === "velocity") {
                const heightPct = Math.max(4, (note.velocity / 127) * 100);
                return (
                  <div
                    key={note.id}
                    onMouseDown={(e) => handleVelocityDrag(e, note)}
                    title={`${INSTRUMENT_MAP[note.instrument].name}: Velocity ${note.velocity}`}
                    style={{ left: x - 4, height: `${heightPct}%` }}
                    className="group absolute bottom-0 flex w-2.5 cursor-ns-resize flex-col items-center justify-start"
                  >
                    <div
                      style={{ backgroundColor: color }}
                      className={`h-2.5 w-2.5 shrink-0 rounded-full transition ${
                        isSelected ? "scale-125 ring-2 ring-white" : "group-hover:scale-125"
                      }`}
                    />
                    <div
                      style={{ backgroundColor: color }}
                      className={`w-[3px] flex-1 opacity-75 ${isSelected ? "opacity-100" : ""}`}
                    />
                  </div>
                );
              } else {
                const offset = note.timingOffset ?? 0;
                const clamped = Math.max(-60, Math.min(60, offset));
                const centerY = 73;
                const deltaPx = (clamped / 60) * 62;
                const topPx = clamped >= 0 ? centerY - deltaPx : centerY;
                const barH = Math.max(4, Math.abs(deltaPx));
                return (
                  <div
                    key={note.id}
                    onMouseDown={(e) => handleTimingDrag(e, note)}
                    title={`${INSTRUMENT_MAP[note.instrument].name}: Timing Offset ${offset > 0 ? "+" : ""}${offset} ticks`}
                    style={{ left: x - 4, top: topPx, height: barH }}
                    className="group absolute flex w-2.5 cursor-ns-resize flex-col items-center"
                  >
                    <div
                      style={{ backgroundColor: color }}
                      className={`h-full w-1.5 rounded-sm ${
                        isSelected ? "ring-2 ring-white" : "opacity-85 hover:opacity-100"
                      }`}
                    />
                  </div>
                );
              }
            })}

            {/* Synchronized Playhead */}
            <div
              style={{ left: Math.round(playback.currentTick * pxPerTick) }}
              className="pointer-events-none absolute top-0 bottom-0 z-20 w-0.5 bg-emerald-400/80"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
