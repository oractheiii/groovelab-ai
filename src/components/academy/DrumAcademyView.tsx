"use client";

import React, { useState } from "react";
import {
  BookOpen,
  GraduationCap,
  Loader2,
  Play,
  Send,
  Sliders,
  Sparkles,
  Square,
  CheckCircle2,
  GitCompare,
} from "lucide-react";
import { ACADEMY_LESSONS, AcademyLesson } from "@/lib/academy/curriculum";
import { useStudio } from "@/store/useStudioStore";
import { INSTRUMENT_MAP } from "@/lib/music/constants";
import { formatTimeSignature, totalGrooveTicks } from "@/lib/music/timing";
import { Groove } from "@/lib/types/music";

function MiniPatternPreview({ groove }: { groove: Groove }) {
  const total = totalGrooveTicks(groove.timeSignature, groove.bars);
  return (
    <div className="relative h-14 overflow-hidden rounded-lg bg-[#090b10] ring-1 ring-[#23283a]">
      {groove.notes.map((n) => {
        const leftPct = (n.startTick / Math.max(1, total)) * 100;
        const yMap: Record<string, number> = {
          crash_1: 14,
          splash: 14,
          china: 14,
          ride_bell: 26,
          ride: 28,
          hihat_open: 36,
          hihat_closed: 38,
          hihat_pedal: 45,
          tom_high: 54,
          tom_mid: 60,
          tom_floor: 66,
          snare_rimshot: 74,
          snare: 74,
          sidestick: 74,
          kick: 88,
        };
        return (
          <div
            key={n.id}
            style={{
              left: `${leftPct}%`,
              top: `${yMap[n.instrument] ?? 50}%`,
              backgroundColor: INSTRUMENT_MAP[n.instrument].color,
              opacity: Math.max(0.35, n.velocity / 127),
            }}
            className="absolute h-2 w-2 -translate-x-1/2 -translate-y-1/2 rounded-full"
          />
        );
      })}
    </div>
  );
}

export function DrumAcademyView() {
  const {
    groove: activeGroove,
    setGroove,
    setActiveTab,
    auditionGroove,
    stopTransport,
    playback,
    notify,
  } = useStudio();

  const [selectedId, setSelectedId] = useState<string>(ACADEMY_LESSONS[0].id);
  const [playingMode, setPlayingMode] = useState<"simple" | "expressive" | null>(null);
  const [question, setQuestion] = useState("");
  const [coachReply, setCoachReply] = useState<{ answer: string; source: string } | null>(null);
  const [asking, setAsking] = useState(false);

  const lesson: AcademyLesson =
    ACADEMY_LESSONS.find((l) => l.id === selectedId) ?? ACADEMY_LESSONS[0];

  const handlePlayCompare = (mode: "simple" | "expressive") => {
    if (playback.isPlaying && playingMode === mode) {
      stopTransport();
      setPlayingMode(null);
      return;
    }
    setPlayingMode(mode);
    auditionGroove(mode === "simple" ? lesson.simpleGroove : lesson.expressiveGroove);
  };

  const handleAskInstructor = async () => {
    if (!question.trim()) return;
    setAsking(true);
    try {
      const res = await fetch("/api/ai/instructor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: lesson.title,
          question,
          bpm: activeGroove.bpm,
          timeSignature: formatTimeSignature(activeGroove.timeSignature),
        }),
      });
      const data = await res.json();
      setCoachReply({ answer: data.answer, source: data.source || "local" });
    } catch {
      setCoachReply({
        answer:
          "Focus on dynamic contrast between ghost notes (vel 30–46) and accented backbeats (vel 110–122), and audition Kick + Snare soloed first.",
        source: "local",
      });
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Curriculum Sidebar (All 10–12 Core Topics) */}
      <div className="rounded-xl border border-[#252938] bg-[#141721] p-3.5 lg:col-span-4 xl:col-span-3">
        <div className="mb-3 flex items-center gap-2">
          <GraduationCap className="h-4 w-4 text-purple-400" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-white">
            Drum Academy Curriculum
          </h2>
        </div>

        <div className="space-y-1.5">
          {ACADEMY_LESSONS.map((item) => {
            const active = item.id === lesson.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedId(item.id);
                  setCoachReply(null);
                }}
                className={`w-full rounded-lg p-2.5 text-left transition ${
                  active
                    ? "bg-purple-600/25 text-white ring-1 ring-purple-500/50"
                    : "bg-[#0e1018] text-slate-300 ring-1 ring-[#232737] hover:bg-[#191d2b]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wide text-purple-300">
                    {item.category}
                  </span>
                  <span className="rounded bg-[#1a1f2e] px-1.5 py-0.5 text-[9px] text-slate-400">
                    {item.difficulty}
                  </span>
                </div>
                <div className="mt-0.5 text-xs font-semibold">{item.title}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Lesson Content & Simple vs Expressive Comparator */}
      <div className="space-y-4 lg:col-span-8 xl:col-span-9">
        {/* Lesson Theory Card */}
        <div className="rounded-xl border border-[#252938] bg-[#141721] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="rounded-full bg-purple-500/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-purple-300">
                {lesson.category} · {lesson.difficulty}
              </span>
              <h3 className="mt-1.5 text-lg font-bold text-white">{lesson.title}</h3>
            </div>
            <BookOpen className="h-5 w-5 text-purple-400/70" />
          </div>

          <p className="mt-2 text-sm leading-relaxed text-slate-300">{lesson.summary}</p>

          <div className="mt-4 space-y-2">
            {lesson.theoryBreakdown.map((point, idx) => (
              <div key={idx} className="flex items-start gap-2 text-xs text-slate-200">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-purple-400" />
                <span>{point}</span>
              </div>
            ))}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-lg bg-[#0d1018] p-3 text-xs ring-1 ring-emerald-500/25">
              <div className="font-bold text-emerald-300">Bass Player Perspective</div>
              <p className="mt-1 leading-relaxed text-slate-300">{lesson.bassistTip}</p>
            </div>
            <div className="rounded-lg bg-[#0d1018] p-3 text-xs ring-1 ring-sky-500/25">
              <div className="font-bold text-sky-300">Superior Drummer 3 & REAPER Tip</div>
              <p className="mt-1 leading-relaxed text-slate-300">{lesson.sd3Tip}</p>
            </div>
          </div>
        </div>

        {/* Simple vs. Expressive Programming Comparator */}
        <div className="rounded-xl border border-[#252938] bg-[#141721] p-5">
          <div className="mb-3 flex items-center gap-2">
            <GitCompare className="h-4 w-4 text-purple-400" />
            <h4 className="text-sm font-bold text-white">
              Simple vs. Advanced Expressive Programming (Interactive MIDI A/B)
            </h4>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {/* Simple Example */}
            <div className="rounded-xl border border-[#2a2f42] bg-[#0e1018] p-3.5">
              <div className="flex items-center justify-between">
                <span className="rounded bg-slate-700/60 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-300">
                  A · Simple / Flat
                </span>
                <span className="font-mono-studio text-[10px] text-slate-400">
                  {lesson.simpleGroove.bpm} BPM · {formatTimeSignature(lesson.simpleGroove.timeSignature)} ·{" "}
                  {lesson.simpleGroove.notes.length} hits
                </span>
              </div>
              <h5 className="mt-1.5 text-xs font-bold text-slate-200">
                {lesson.simpleGroove.name}
              </h5>
              <p className="mt-0.5 mb-2.5 text-[11px] text-slate-400">
                {lesson.simpleGroove.description}
              </p>

              <MiniPatternPreview groove={lesson.simpleGroove} />

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => handlePlayCompare("simple")}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold ${
                    playback.isPlaying && playingMode === "simple"
                      ? "bg-amber-500 text-slate-950"
                      : "bg-[#1c2130] text-slate-200 hover:bg-[#262d42]"
                  }`}
                >
                  {playback.isPlaying && playingMode === "simple" ? (
                    <>
                      <Square className="h-3 w-3 fill-current" /> Stop A
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3 fill-current" /> Audition Simple
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGroove(lesson.simpleGroove, true);
                    setActiveTab("studio");
                    notify("Loaded Simple lesson example into Drum Studio.", "info");
                  }}
                  className="flex items-center gap-1 rounded-lg bg-[#1c2130] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-[#262d42]"
                >
                  <Sliders className="h-3 w-3" /> Edit
                </button>
              </div>
            </div>

            {/* Expressive Example */}
            <div className="rounded-xl border border-purple-500/45 bg-[#12101f] p-3.5">
              <div className="flex items-center justify-between">
                <span className="rounded bg-purple-600 px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                  B · Advanced Expressive
                </span>
                <span className="font-mono-studio text-[10px] text-purple-300">
                  {lesson.expressiveGroove.bpm} BPM ·{" "}
                  {formatTimeSignature(lesson.expressiveGroove.timeSignature)} ·{" "}
                  {lesson.expressiveGroove.notes.length} hits
                </span>
              </div>
              <h5 className="mt-1.5 text-xs font-bold text-white">
                {lesson.expressiveGroove.name}
              </h5>
              <p className="mt-0.5 mb-2.5 text-[11px] text-slate-300">
                {lesson.expressiveGroove.description}
              </p>

              <MiniPatternPreview groove={lesson.expressiveGroove} />

              <div className="mt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => handlePlayCompare("expressive")}
                  className={`flex flex-1 items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-semibold ${
                    playback.isPlaying && playingMode === "expressive"
                      ? "bg-emerald-500 text-slate-950"
                      : "bg-purple-600 text-white hover:bg-purple-500"
                  }`}
                >
                  {playback.isPlaying && playingMode === "expressive" ? (
                    <>
                      <Square className="h-3 w-3 fill-current" /> Stop B
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3 fill-current" /> Audition Expressive
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setGroove(lesson.expressiveGroove, true);
                    setActiveTab("studio");
                    notify("Loaded Expressive MIDI lesson into Drum Studio!", "success");
                  }}
                  className="flex items-center gap-1 rounded-lg bg-[#231f3b] px-3 py-1.5 text-xs font-medium text-purple-200 ring-1 ring-purple-500/40 hover:bg-purple-600/40"
                >
                  <Sliders className="h-3 w-3" /> Edit in Studio
                </button>
              </div>
            </div>
          </div>

          <div className="mt-3 rounded-lg bg-[#0d1018] p-3 text-xs text-slate-300">
            <div className="mb-1 font-semibold text-purple-300">What Changed?</div>
            <ul className="space-y-1">
              {lesson.comparisonNotes.map((c, idx) => (
                <li key={idx}>• {c}</li>
              ))}
            </ul>
          </div>
        </div>

        {/* Practice Exercises + Live AI Drum Instructor */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-[#252938] bg-[#141721] p-4">
            <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-300">
              Guided Practice Exercises
            </h4>
            <div className="space-y-2.5">
              {lesson.practiceExercises.map((ex, idx) => (
                <div
                  key={idx}
                  className="rounded-lg bg-[#0d1018] p-3 ring-1 ring-[#242838]"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{ex.title}</span>
                    <span className="font-mono-studio text-[10px] text-emerald-300">
                      {ex.bpmTarget}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed text-slate-400">
                    {ex.instructions}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-[#252938] bg-[#141721] p-4">
            <h4 className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-purple-300">
              <Sparkles className="h-3.5 w-3.5" />
              Ask the AI Drum Instructor
            </h4>
            <p className="mb-2.5 text-[11px] text-slate-400">
              Ask about odd-meter counting, Superior Drummer 3 velocities, bass pocket locking, or
              rudiment phrasing.
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") handleAskInstructor();
                }}
                placeholder={`Ask about ${lesson.title.toLowerCase()}…`}
                className="flex-1 rounded-lg bg-[#0c0e14] px-3 py-2 text-xs text-white outline-none ring-1 ring-[#2a2f42] focus:ring-purple-500"
              />
              <button
                type="button"
                onClick={handleAskInstructor}
                disabled={asking}
                className="flex items-center gap-1 rounded-lg bg-purple-600 px-3 py-2 text-xs font-semibold text-white hover:bg-purple-500 disabled:opacity-60"
              >
                {asking ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                Ask
              </button>
            </div>

            {coachReply && (
              <div className="mt-3 rounded-lg bg-[#0d1018] p-3 text-xs leading-relaxed text-slate-200 ring-1 ring-purple-500/30">
                <div className="mb-1 text-[10px] font-semibold uppercase text-purple-300">
                  Instructor ({coachReply.source === "gemini" ? "Gemini AI" : "Local Coach"})
                </div>
                {coachReply.answer}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
