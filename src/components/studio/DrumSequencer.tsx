"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  ClipboardPaste,
  Copy,
  CopyPlus,
  Grid,
  Hand,
  Redo2,
  Save,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
  Wand2,
} from "lucide-react";
import { useStudio } from "@/store/useStudioStore";
import {
  ARTICULATIONS,
  Articulation,
  DrumNote,
  GridResolution,
  InstrumentId,
} from "@/lib/types/music";
import {
  GRID_RESOLUTIONS,
  INSTRUMENTS,
  INSTRUMENT_MAP,
  PPQN,
} from "@/lib/music/constants";
import {
  getEffectiveTick,
  resolutionToTicks,
  tickToBarAndOffset,
  ticksPerBar,
  ticksPerBeat,
  totalGrooveTicks,
} from "@/lib/music/timing";
import { drumAudioEngine } from "@/lib/audio/drumAudioEngine";
import { VelocityEditor } from "./VelocityEditor";
import { HumanizerPanel } from "./HumanizerPanel";

const ROW_HEIGHT = 30;
const LABEL_COL_WIDTH = 228;

export function DrumSequencer() {
  const {
    groove,
    updateGrooveNotes,
    updateGrooveMeta,
    duplicateBar,
    quantizeActiveGroove,
    enforceLimbConstraintsNow,
    canUndo,
    canRedo,
    undo,
    redo,
    selectedNoteIds,
    setSelectedNoteIds,
    copySelectedNotes,
    pasteNotesAtTick,
    deleteSelectedNotes,
    clipboardCount,
    gridResolution,
    setGridResolution,
    zoom,
    setZoom,
    playback,
    trackStates,
    setTrackVolume,
    toggleTrackMute,
    toggleTrackSolo,
    saveActiveGrooveToLibrary,
    activeMidiProfile,
    notify,
  } = useStudio();

  const [brushArticulation, setBrushArticulation] = useState<Articulation>("hit");
  const [brushVelocity, setBrushVelocity] = useState<number>(106);
  const [showHumanizer, setShowHumanizer] = useState<boolean>(true);
  const [draggingNote, setDraggingNote] = useState<{
    noteId: string;
    originTick: number;
    originRowIdx: number;
    currentTick: number;
    currentRowIdx: number;
  } | null>(null);
  const [marquee, setMarquee] = useState<{
    startX: number;
    startY: number;
    currX: number;
    currY: number;
  } | null>(null);

  const gridScrollRef = useRef<HTMLDivElement | null>(null);
  const gridBodyRef = useRef<HTMLDivElement | null>(null);

  const barTicks = ticksPerBar(groove.timeSignature);
  const beatTicks = ticksPerBeat(groove.timeSignature);
  const totalTicks = totalGrooveTicks(groove.timeSignature, groove.bars);
  const stepTicks = resolutionToTicks(gridResolution);

  // Pixels per quarter note scaled by zoom
  const pxPerQuarter = Math.round(136 * zoom);
  const pxPerTick = pxPerQuarter / PPQN;
  const gridWidth = Math.max(600, Math.round(totalTicks * pxPerTick));

  const gridLines = useMemo(() => {
    const lines: Array<{ tick: number; type: "bar" | "beat" | "sub" }> = [];
    for (let t = 0; t <= totalTicks; t += stepTicks) {
      let type: "bar" | "beat" | "sub" = "sub";
      if (t % barTicks === 0) type = "bar";
      else if (t % beatTicks === 0) type = "beat";
      lines.push({ tick: t, type });
    }
    return lines;
  }, [barTicks, beatTicks, stepTicks, totalTicks]);

  const anySolo = useMemo(
    () => Object.values(trackStates).some((s) => s.solo),
    [trackStates]
  );

  // Add or remove note when clicking empty cell
  const handleGridClick = (
    e: React.MouseEvent<HTMLDivElement>,
    instrument: InstrumentId
  ) => {
    if (draggingNote) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const rawTick = x / pxPerTick;
    const snappedTick = Math.max(
      0,
      Math.min(totalTicks - stepTicks, Math.floor(rawTick / stepTicks) * stepTicks)
    );

    const existing = groove.notes.find(
      (n) =>
        n.instrument === instrument &&
        Math.abs(n.startTick - snappedTick) < Math.min(80, stepTicks * 0.45)
    );

    if (existing) {
      if (e.shiftKey || e.ctrlKey || e.metaKey) {
        setSelectedNoteIds((prev) => {
          const next = new Set(prev);
          if (next.has(existing.id)) next.delete(existing.id);
          else next.add(existing.id);
          return next;
        });
      } else {
        updateGrooveNotes((notes) => notes.filter((n) => n.id !== existing.id), true);
        setSelectedNoteIds((prev) => {
          const next = new Set(prev);
          next.delete(existing.id);
          return next;
        });
      }
      return;
    }

    const meta = INSTRUMENT_MAP[instrument];
    const art: Articulation =
      brushArticulation === "hit" ? meta.defaultArticulation : brushArticulation;
    const vel = art === "ghost" ? Math.min(48, brushVelocity) : brushVelocity;
    const { bar } = tickToBarAndOffset(snappedTick, groove.timeSignature);

    const newNote: DrumNote = {
      id: `note-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      instrument,
      bar,
      startTick: snappedTick,
      durationTicks: meta.defaultDurationTicks,
      velocity: vel,
      articulation: art,
      timingOffset: 0,
      humanizeOffsetTicks: 0,
      humanizeVelocityDelta: 0,
    };

    updateGrooveNotes(
      (notes) => [...notes, newNote].sort((a, b) => a.startTick - b.startTick),
      true
    );
    setSelectedNoteIds(new Set([newNote.id]));
    drumAudioEngine.previewHit(instrument, vel, art);
  };

  // Dragging notes in time & across rows
  const handleNoteMouseDown = (
    e: React.MouseEvent,
    note: DrumNote,
    rowIdx: number
  ) => {
    e.stopPropagation();
    if (e.button === 2) {
      // Right-click deletes immediately
      updateGrooveNotes((notes) => notes.filter((n) => n.id !== note.id), true);
      return;
    }

    if (e.shiftKey || e.ctrlKey || e.metaKey) {
      setSelectedNoteIds((prev) => {
        const next = new Set(prev);
        if (next.has(note.id)) next.delete(note.id);
        else next.add(note.id);
        return next;
      });
      return;
    }

    if (!selectedNoteIds.has(note.id)) {
      setSelectedNoteIds(new Set([note.id]));
    }

    drumAudioEngine.previewHit(note.instrument, note.velocity, note.articulation);

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    let moved = false;

    const onMove = (moveEvent: MouseEvent) => {
      const dx = moveEvent.clientX - startClientX;
      const dy = moveEvent.clientY - startClientY;
      if (!moved && Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
      moved = true;

      const deltaTicks = Math.round(dx / pxPerTick / stepTicks) * stepTicks;
      const deltaRows = Math.round(dy / ROW_HEIGHT);
      const nextTick = Math.max(
        0,
        Math.min(totalTicks - stepTicks, note.startTick + deltaTicks)
      );
      const nextRowIdx = Math.max(
        0,
        Math.min(INSTRUMENTS.length - 1, rowIdx + deltaRows)
      );

      setDraggingNote({
        noteId: note.id,
        originTick: note.startTick,
        originRowIdx: rowIdx,
        currentTick: nextTick,
        currentRowIdx: nextRowIdx,
      });
    };

    const onUp = (upEvent: MouseEvent) => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);

      if (moved) {
        const dx = upEvent.clientX - startClientX;
        const dy = upEvent.clientY - startClientY;
        const deltaTicks = Math.round(dx / pxPerTick / stepTicks) * stepTicks;
        const deltaRows = Math.round(dy / ROW_HEIGHT);

        if (deltaTicks !== 0 || deltaRows !== 0) {
          const nextTick = Math.max(
            0,
            Math.min(totalTicks - stepTicks, note.startTick + deltaTicks)
          );
          const nextRowIdx = Math.max(
            0,
            Math.min(INSTRUMENTS.length - 1, rowIdx + deltaRows)
          );
          const nextInstrument = INSTRUMENTS[nextRowIdx].id;
          const { bar } = tickToBarAndOffset(nextTick, groove.timeSignature);

          updateGrooveNotes(
            (notes) =>
              notes
                .map((n) =>
                  n.id === note.id
                    ? {
                        ...n,
                        instrument: nextInstrument,
                        startTick: nextTick,
                        bar,
                      }
                    : n
                )
                .sort((a, b) => a.startTick - b.startTick),
            true
          );
        }
      }
      setDraggingNote(null);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  // Alt-drag marquee multi-selection
  const handleGridMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!e.altKey || !gridBodyRef.current) return;
    const rect = gridBodyRef.current.getBoundingClientRect();
    const startX = e.clientX - rect.left;
    const startY = e.clientY - rect.top;
    setMarquee({ startX, startY, currX: startX, currY: startY });

    const onMove = (ev: MouseEvent) => {
      const currX = ev.clientX - rect.left;
      const currY = ev.clientY - rect.top;
      setMarquee({ startX, startY, currX, currY });

      const minX = Math.min(startX, currX);
      const maxX = Math.max(startX, currX);
      const minY = Math.min(startY, currY);
      const maxY = Math.max(startY, currY);

      const hits = new Set<string>();
      for (const n of groove.notes) {
        const nx = getEffectiveTick(n, totalTicks) * pxPerTick;
        const rowIndex = INSTRUMENTS.findIndex((i) => i.id === n.instrument);
        const ny = rowIndex * ROW_HEIGHT + ROW_HEIGHT / 2;
        if (nx >= minX && nx <= maxX && ny >= minY && ny <= maxY) {
          hits.add(n.id);
        }
      }
      setSelectedNoteIds(hits);
    };

    const onUp = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      setMarquee(null);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  };

  const handlePasteToNextBar = () => {
    const targetTick = Math.min(totalTicks - stepTicks, barTicks);
    pasteNotesAtTick(targetTick);
  };

  const playheadX = Math.round(playback.currentTick * pxPerTick);

  return (
    <div className="flex flex-col gap-3">
      {/* Sequencer Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#252938] bg-[#141721] px-3 py-2">
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={groove.name}
            onChange={(e) => updateGrooveMeta({ name: e.target.value })}
            aria-label="Active Groove Name"
            className="w-56 rounded-lg bg-[#0c0e14] px-2.5 py-1.5 text-xs font-semibold text-white outline-none ring-1 ring-[#2a2f42] focus:ring-purple-500"
          />

          <div className="flex items-center gap-1 rounded-lg bg-[#0c0e14] p-0.5 ring-1 ring-[#242838]">
            <button
              type="button"
              onClick={undo}
              disabled={!canUndo}
              title="Undo"
              className="rounded p-1.5 text-slate-300 transition hover:bg-[#1c202e] disabled:opacity-30"
            >
              <Undo2 className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={!canRedo}
              title="Redo"
              className="rounded p-1.5 text-slate-300 transition hover:bg-[#1c202e] disabled:opacity-30"
            >
              <Redo2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1 rounded-lg bg-[#0c0e14] p-0.5 ring-1 ring-[#242838]">
            <button
              type="button"
              onClick={copySelectedNotes}
              title="Copy Selected Notes"
              className="flex items-center gap-1 rounded px-2 py-1 text-[11px] text-slate-300 hover:bg-[#1c202e]"
            >
              <Copy className="h-3 w-3" /> Copy
            </button>
            <button
              type="button"
              onClick={handlePasteToNextBar}
              disabled={clipboardCount === 0}
              title="Paste Clipboard Notes"
              className="flex items-center gap-1 rounded px-2 py-1 text-[11px] text-slate-300 hover:bg-[#1c202e] disabled:opacity-35"
            >
              <ClipboardPaste className="h-3 w-3" /> Paste
            </button>
            <button
              type="button"
              onClick={deleteSelectedNotes}
              disabled={selectedNoteIds.size === 0}
              title="Delete Selected Notes"
              className="flex items-center gap-1 rounded px-2 py-1 text-[11px] text-rose-300 hover:bg-rose-500/15 disabled:opacity-35"
            >
              <Trash2 className="h-3 w-3" /> Del ({selectedNoteIds.size})
            </button>
          </div>

          <button
            type="button"
            onClick={() => duplicateBar(groove.bars)}
            title="Duplicate last bar and extend groove"
            className="flex items-center gap-1 rounded-lg bg-[#1b1f2e] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 ring-1 ring-[#2c3247] hover:bg-[#24293d]"
          >
            <CopyPlus className="h-3.5 w-3.5 text-purple-400" />
            Dup Bar {groove.bars}
          </button>

          <button
            type="button"
            onClick={() => quantizeActiveGroove(gridResolution, 1.0)}
            title={`Quantize all notes to ${gridResolution}`}
            className="flex items-center gap-1 rounded-lg bg-[#1b1f2e] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 ring-1 ring-[#2c3247] hover:bg-[#24293d]"
          >
            <Grid className="h-3.5 w-3.5 text-cyan-400" />
            Quantize {gridResolution}
          </button>

          <button
            type="button"
            onClick={enforceLimbConstraintsNow}
            title="Enforce physical 4-limb drummer constraints"
            className="flex items-center gap-1 rounded-lg bg-[#1b1f2e] px-2.5 py-1.5 text-[11px] font-medium text-slate-200 ring-1 ring-[#2c3247] hover:bg-[#24293d]"
          >
            <Hand className="h-3.5 w-3.5 text-emerald-400" />
            4-Limb Check
          </button>
        </div>

        {/* Right: Resolution, Brush, Zoom, Humanizer Toggle, Save */}
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex items-center gap-1 text-[11px] text-slate-400">
            Grid
            <select
              value={gridResolution}
              onChange={(e) => setGridResolution(e.target.value as GridResolution)}
              className="rounded-lg bg-[#0c0e14] px-2 py-1 font-mono-studio text-[11px] font-medium text-purple-300 outline-none ring-1 ring-[#2a2f42]"
            >
              {GRID_RESOLUTIONS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1 text-[11px] text-slate-400">
            Articulation
            <select
              value={brushArticulation}
              onChange={(e) => setBrushArticulation(e.target.value as Articulation)}
              className="rounded-lg bg-[#0c0e14] px-2 py-1 text-[11px] text-slate-200 outline-none ring-1 ring-[#2a2f42]"
            >
              {ARTICULATIONS.map((a) => (
                <option key={a} value={a}>
                  {a.replace("_", " ")}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-1 text-[11px] text-slate-400">
            Vel
            <input
              type="number"
              min={1}
              max={127}
              value={brushVelocity}
              onChange={(e) =>
                setBrushVelocity(Math.max(1, Math.min(127, Number(e.target.value) || 100)))
              }
              className="w-12 rounded-lg bg-[#0c0e14] px-1.5 py-1 text-center font-mono-studio text-[11px] text-amber-300 outline-none ring-1 ring-[#2a2f42]"
            />
          </label>

          <div className="flex items-center gap-0.5 rounded-lg bg-[#0c0e14] p-0.5 ring-1 ring-[#242838]">
            <button
              type="button"
              onClick={() => setZoom(Math.max(0.55, Math.round((zoom - 0.15) * 100) / 100))}
              title="Zoom Out"
              className="rounded p-1 text-slate-300 hover:bg-[#1c202e]"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="w-10 text-center font-mono-studio text-[10px] text-slate-400">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom(Math.min(2.2, Math.round((zoom + 0.15) * 100) / 100))}
              title="Zoom In"
              className="rounded p-1 text-slate-300 hover:bg-[#1c202e]"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowHumanizer((s) => !s)}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium ring-1 transition ${
              showHumanizer
                ? "bg-purple-600/25 text-purple-200 ring-purple-500/50"
                : "bg-[#1b1f2e] text-slate-300 ring-[#2c3247] hover:bg-[#24293d]"
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
            Humanizer
          </button>

          <button
            type="button"
            onClick={() => saveActiveGrooveToLibrary()}
            className="flex items-center gap-1 rounded-lg bg-emerald-600/90 px-3 py-1.5 text-[11px] font-semibold text-white transition hover:bg-emerald-500"
          >
            <Save className="h-3.5 w-3.5" />
            Save
          </button>
        </div>
      </div>

      {/* Main Studio Area: Sequencer + Velocity Lane (+ Collapsible Humanizer Sidebar) */}
      <div className="grid grid-cols-1 gap-3 xl:grid-cols-12">
        <div className={showHumanizer ? "xl:col-span-9 flex flex-col gap-3" : "xl:col-span-12 flex flex-col gap-3"}>
          {/* Interactive 16-Row Drum Sequencer Grid */}
          <div className="overflow-hidden rounded-xl border border-[#252938] bg-[#12151f] shadow-xl">
            <div className="flex">
              {/* Left Sticky Instrument Header Column */}
              <div
                style={{ width: LABEL_COL_WIDTH }}
                className="shrink-0 border-r border-[#262b3b] bg-[#151823]"
              >
                {/* Ruler Corner */}
                <div className="flex h-8 items-center justify-between border-b border-[#262b3b] px-3 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <span>16-Piece Drum Kit</span>
                  <span className="font-mono-studio text-purple-300">
                    {groove.notes.length} hits
                  </span>
                </div>

                {/* 16 Instrument Track Headers */}
                {INSTRUMENTS.map((inst) => {
                  const st = trackStates[inst.id];
                  const isDimmed = (anySolo && !st.solo) || (!anySolo && st.muted);
                  const midiNum = activeMidiProfile.instrumentNotes[inst.id];
                  return (
                    <div
                      key={inst.id}
                      style={{ height: ROW_HEIGHT }}
                      className={`flex items-center justify-between gap-1.5 border-b border-[#1d2130] px-2 transition ${
                        isDimmed ? "opacity-45" : ""
                      } hover:bg-[#1b1f2e]`}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          drumAudioEngine.previewHit(inst.id, 108, inst.defaultArticulation)
                        }
                        title={`Audition ${inst.name} (MIDI #${midiNum})`}
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                      >
                        <span
                          className="h-3.5 w-1.5 shrink-0 rounded-full"
                          style={{ backgroundColor: inst.color }}
                        />
                        <span className="truncate text-[11px] font-medium text-slate-200">
                          {inst.name}
                        </span>
                        <span className="ml-auto font-mono-studio text-[9px] text-slate-500">
                          #{midiNum}
                        </span>
                      </button>

                      {/* Mini Mixer: Volume, Mute, Solo */}
                      <div className="flex items-center gap-1">
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={Math.round(st.volume * 100)}
                          onChange={(e) =>
                            setTrackVolume(inst.id, Number(e.target.value) / 100)
                          }
                          title={`${inst.name} Volume`}
                          className="studio-slider w-10"
                        />
                        <button
                          type="button"
                          onClick={() => toggleTrackMute(inst.id)}
                          title={`Mute ${inst.name}`}
                          className={`h-4 w-4 rounded text-[9px] font-bold transition ${
                            st.muted
                              ? "bg-rose-500 text-white"
                              : "bg-[#222638] text-slate-400 hover:text-white"
                          }`}
                        >
                          M
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleTrackSolo(inst.id)}
                          title={`Solo ${inst.name}`}
                          className={`h-4 w-4 rounded text-[9px] font-bold transition ${
                            st.solo
                              ? "bg-amber-400 text-slate-950"
                              : "bg-[#222638] text-slate-400 hover:text-white"
                          }`}
                        >
                          S
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Right Scrollable Piano-Roll / Drum Grid */}
              <div
                ref={gridScrollRef}
                className="relative flex-1 overflow-x-auto bg-[#0f1119]"
              >
                <div style={{ width: gridWidth }} className="relative select-none">
                  {/* Top Bar / Beat Ruler */}
                  <div className="relative h-8 border-b border-[#262b3b] bg-[#141721]">
                    {Array.from({ length: groove.bars }, (_, bIdx) => {
                      const barStartX = bIdx * barTicks * pxPerTick;
                      const barW = barTicks * pxPerTick;
                      return (
                        <div
                          key={bIdx}
                          style={{ left: barStartX, width: barW }}
                          className="absolute top-0 flex h-full items-center justify-between border-l border-purple-500/40 px-2"
                        >
                          <span className="font-mono-studio text-[11px] font-semibold text-purple-300">
                            Bar {bIdx + 1}
                          </span>
                          <span className="font-mono-studio text-[9px] text-slate-500">
                            {groove.timeSignature.numerator}/{groove.timeSignature.denominator}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  {/* 16 Interactive Rows */}
                  <div
                    ref={gridBodyRef}
                    onMouseDown={handleGridMouseDown}
                    className="relative"
                    style={{ height: INSTRUMENTS.length * ROW_HEIGHT }}
                  >
                    {/* Vertical Grid Subdivision Lines */}
                    {gridLines.map((line) => (
                      <div
                        key={line.tick}
                        style={{ left: Math.round(line.tick * pxPerTick) }}
                        className={`pointer-events-none absolute top-0 bottom-0 w-px ${
                          line.type === "bar"
                            ? "bg-purple-500/35"
                            : line.type === "beat"
                            ? "bg-[#2b3146]"
                            : "bg-[#1a1e2b]"
                        }`}
                      />
                    ))}

                    {/* Instrument Lanes + Notes */}
                    {INSTRUMENTS.map((inst, rowIdx) => {
                      const rowNotes = groove.notes.filter((n) => n.instrument === inst.id);
                      return (
                        <div
                          key={inst.id}
                          onClick={(e) => handleGridClick(e, inst.id)}
                          onContextMenu={(e) => e.preventDefault()}
                          style={{ height: ROW_HEIGHT }}
                          className={`relative border-b border-[#191d2a] transition-colors ${
                            rowIdx % 2 === 0 ? "bg-transparent" : "bg-white/[0.015]"
                          } hover:bg-purple-500/[0.04]`}
                        >
                          {rowNotes.map((note) => {
                            const isDragged = draggingNote?.noteId === note.id;
                            const displayTick = isDragged
                              ? draggingNote.currentTick
                              : getEffectiveTick(note, totalTicks);
                            const x = Math.round(displayTick * pxPerTick);
                            const isSelected = selectedNoteIds.has(note.id);
                            const isGhost =
                              note.articulation === "ghost" || note.velocity <= 50;
                            const isChoke = note.articulation === "choke";
                            const opacity = Math.max(0.4, note.velocity / 127);

                            return (
                              <div
                                key={note.id}
                                onMouseDown={(e) => handleNoteMouseDown(e, note, rowIdx)}
                                onClick={(e) => e.stopPropagation()}
                                title={`${inst.name} | Bar ${note.bar} | Tick ${note.startTick} | Vel ${note.velocity} | ${note.articulation}${
                                  note.timingOffset ? ` | Offset ${note.timingOffset > 0 ? "+" : ""}${note.timingOffset}t` : ""
                                }${
                                  note.humanizeOffsetTicks
                                    ? ` | Hum ${note.humanizeOffsetTicks > 0 ? "+" : ""}${note.humanizeOffsetTicks}t`
                                    : ""
                                }`}
                                style={{
                                  left: x - 6,
                                  backgroundColor: inst.color,
                                  opacity,
                                  transform: isDragged
                                    ? `translateY(${(draggingNote.currentRowIdx - rowIdx) * ROW_HEIGHT}px)`
                                    : undefined,
                                }}
                                className={`absolute top-1.5 z-10 flex h-[18px] cursor-grab items-center justify-center rounded-sm px-1 text-[9px] font-bold text-slate-950 shadow-sm transition-transform active:cursor-grabbing ${
                                  isGhost ? "w-3 rounded-full ring-1 ring-white/50" : "min-w-[14px]"
                                } ${
                                  isSelected
                                    ? "z-20 ring-2 ring-white shadow-md shadow-purple-500/40"
                                    : "hover:brightness-125"
                                }`}
                              >
                                {isChoke
                                  ? "X"
                                  : note.articulation === "flam"
                                  ? "F"
                                  : note.articulation === "drag"
                                  ? "D"
                                  : isGhost
                                  ? "g"
                                  : ""}
                              </div>
                            );
                          })}
                        </div>
                      );
                    })}

                    {/* Alt-Drag Marquee Box */}
                    {marquee && (
                      <div
                        style={{
                          left: Math.min(marquee.startX, marquee.currX),
                          top: Math.min(marquee.startY, marquee.currY),
                          width: Math.abs(marquee.currX - marquee.startX),
                          height: Math.abs(marquee.currY - marquee.startY),
                        }}
                        className="pointer-events-none absolute z-30 border border-purple-400 bg-purple-500/20"
                      />
                    )}

                    {/* Live Playhead */}
                    <div
                      style={{ left: playheadX }}
                      className="pointer-events-none absolute top-0 bottom-0 z-30 w-0.5 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Grid Interaction Hint Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#222638] bg-[#141721] px-3 py-1.5 text-[11px] text-slate-400">
              <span>
                Click cell to add/remove · Drag note to move time/drum · Right-click to delete ·{" "}
                <strong className="text-slate-300">Shift+Click</strong> or{" "}
                <strong className="text-slate-300">Alt+Drag</strong> to multi-select
              </span>
              <span className="font-mono-studio text-[10px] text-slate-500">
                Resolution: {gridResolution} ({stepTicks} ticks) · Humanized:{" "}
                {groove.humanizationApplied ? `Yes (seed ${groove.humanizationSeed ?? "—"})` : "Clean"}
              </span>
            </div>
          </div>

          {/* Synchronized Velocity & Micro-Timing Editor underneath Grid */}
          <VelocityEditor
            pxPerTick={pxPerTick}
            gridWidth={gridWidth}
            labelColWidth={LABEL_COL_WIDTH}
            totalTicks={totalTicks}
            barTicks={barTicks}
          />
        </div>

        {/* Right Docked Humanization Panel */}
        {showHumanizer && (
          <div className="xl:col-span-3">
            <HumanizerPanel />
          </div>
        )}
      </div>
    </div>
  );
}
