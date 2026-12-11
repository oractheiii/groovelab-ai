import { describe, expect, it } from "vitest";
import {
  analyzeGrooveMetrics,
  buildLocalMusicalAnalysis,
} from "../src/lib/analyzer/grooveAnalyzer";
import { Groove } from "../src/lib/types/music";
import { PPQN } from "../src/lib/music/constants";

describe("Groove Analyzer Engine", () => {
  it("extracts accurate ghost-note, velocity, syncopation, and limb conflict metrics", () => {
    const groove: Groove = {
      id: "an-1",
      name: "Funk Pocket Analysis",
      genre: "funk_rock",
      bpm: 104,
      timeSignature: { numerator: 4, denominator: 4 },
      bars: 1,
      ppqn: PPQN,
      notes: [
        { id: "1", instrument: "kick", bar: 1, startTick: 0, durationTicks: 240, velocity: 118, articulation: "hit" },
        { id: "2", instrument: "kick", bar: 1, startTick: 720, durationTicks: 240, velocity: 104, articulation: "hit" },
        { id: "3", instrument: "snare", bar: 1, startTick: 960, durationTicks: 200, velocity: 116, articulation: "accent", timingOffset: 10 },
        { id: "4", instrument: "snare", bar: 1, startTick: 1680, durationTicks: 160, velocity: 34, articulation: "ghost", timingOffset: 8 },
        { id: "5", instrument: "snare", bar: 1, startTick: 2880, durationTicks: 200, velocity: 120, articulation: "accent", timingOffset: 12 },
        { id: "6", instrument: "hihat_closed", bar: 1, startTick: 0, durationTicks: 180, velocity: 96, articulation: "closed" },
        { id: "7", instrument: "hihat_open", bar: 1, startTick: 1440, durationTicks: 240, velocity: 94, articulation: "open" },
      ],
      tags: [],
      favorite: false,
      collectionId: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      source: "manual",
    };

    const metrics = analyzeGrooveMetrics(groove);
    expect(metrics.totalNotes).toBe(7);
    expect(metrics.ghostNoteCount).toBe(1);
    expect(metrics.kickCount).toBe(2);
    expect(metrics.snareCount).toBe(3);
    expect(metrics.velocityMin).toBe(34);
    expect(metrics.velocityMax).toBe(120);
    expect(metrics.physicallyRealistic).toBe(true);
    expect(metrics.backbeatStrength).toBeGreaterThan(80);

    const localAI = buildLocalMusicalAnalysis(groove, metrics);
    expect(localAI.musicalExplanation.length).toBeGreaterThan(40);
    expect(localAI.suggestions).toHaveLength(5);
  });

  it("flags physically impossible >2 simultaneous hand hits", () => {
    const impossible: Groove = {
      id: "an-bad",
      name: "3-Hand Test",
      genre: "test",
      bpm: 120,
      timeSignature: { numerator: 4, denominator: 4 },
      bars: 1,
      ppqn: PPQN,
      notes: [
        { id: "1", instrument: "snare", bar: 1, startTick: 0, durationTicks: 200, velocity: 110, articulation: "hit" },
        { id: "2", instrument: "crash_1", bar: 1, startTick: 0, durationTicks: 200, velocity: 110, articulation: "hit" },
        { id: "3", instrument: "tom_high", bar: 1, startTick: 0, durationTicks: 200, velocity: 110, articulation: "hit" },
      ],
      tags: [],
      favorite: false,
      collectionId: null,
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
      source: "manual",
    };

    const metrics = analyzeGrooveMetrics(impossible);
    expect(metrics.physicallyRealistic).toBe(false);
    expect(metrics.limbConflicts.length).toBe(1);
  });
});
