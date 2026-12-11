"use client";

import React, { useEffect } from "react";
import { StudioProvider, useStudio } from "@/store/useStudioStore";
import { StudioHeader } from "@/components/layout/StudioHeader";
import { DrumSequencer } from "@/components/studio/DrumSequencer";
import { AIComposerView } from "@/components/composer/AIComposerView";
import { SongArrangerView } from "@/components/arranger/SongArrangerView";
import { GrooveLibraryView } from "@/components/library/GrooveLibraryView";
import { GrooveAnalyzerView } from "@/components/analyzer/GrooveAnalyzerView";
import { DrumAcademyView } from "@/components/academy/DrumAcademyView";
import { SettingsView } from "@/components/settings/SettingsView";

function StudioShell() {
  const {
    activeTab,
    playback,
    playTransport,
    pauseTransport,
    undo,
    redo,
    deleteSelectedNotes,
    toasts,
  } = useStudio();

  // Global DAW Keyboard Shortcuts (Space = Play/Pause, Ctrl+Z/Y = Undo/Redo, Delete = remove selected notes)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (isInput) return;

      if (e.code === "Space") {
        e.preventDefault();
        if (playback.isPlaying) pauseTransport();
        else playTransport();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        redo();
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (activeTab === "studio") {
          deleteSelectedNotes();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeTab, deleteSelectedNotes, pauseTransport, playTransport, playback.isPlaying, redo, undo]);

  return (
    <div className="flex min-h-screen flex-col bg-[#0d0e12]">
      <StudioHeader />

      <main className="mx-auto w-full max-w-[1680px] flex-1 px-4 py-4">
        {activeTab === "studio" && <DrumSequencer />}
        {activeTab === "composer" && <AIComposerView />}
        {activeTab === "arranger" && <SongArrangerView />}
        {activeTab === "library" && <GrooveLibraryView />}
        {activeTab === "analyzer" && <GrooveAnalyzerView />}
        {activeTab === "academy" && <DrumAcademyView />}
        {activeTab === "settings" && <SettingsView />}
      </main>

      {/* Subtle Toast Stack */}
      <div className="pointer-events-none fixed right-4 bottom-4 z-50 flex flex-col gap-2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto max-w-sm rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-xl backdrop-blur-md ${
              t.type === "success"
                ? "border-emerald-500/40 bg-emerald-950/90 text-emerald-100"
                : t.type === "error"
                ? "border-rose-500/40 bg-rose-950/90 text-rose-100"
                : t.type === "warning"
                ? "border-amber-500/40 bg-amber-950/90 text-amber-100"
                : "border-purple-500/40 bg-[#1a1829]/95 text-slate-100"
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </div>
  );
}

export default function HomePage() {
  return (
    <StudioProvider>
      <StudioShell />
    </StudioProvider>
  );
}
