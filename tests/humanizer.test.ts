import { describe, expect, it } from "vitest";
import {
  applyHumanization,
  createDefaultHumanizationConfig,
  revertHumanization,
} from "../src/lib/music/humanizer";
import { DrumNote } from "../src/lib/types/music";

const TS_4_4 = { numerator: 4, denominator: 4 as const };

const CLEAN_NOTES: DrumNote[] = [
  { id: "k1", instrument: "kick", bar: 1, startTick: 0, durationTicks: 240, velocity: 115, articulation: "hit" },
  { id: "h1", instrument: "hihat_closed", bar: 1, startTick: 0, durationTicks: 180, velocity: 90, articulation: "closed" },
  { id: "h2", instrument: "hihat_closed", bar: 1, startTick: 240, durationTicks: 180, velocity: 90, articulation: "closed" },
  { id: "h3", instrument: "hihat_closed", bar: 1, startTick: 480, durationTicks: 180, velocity: 90, articulation: "closed" },
  { id: "s1", instrument: "snare", bar: 1, startTick: 960, durationTicks: 200, velocity: 112, articulation: "hit" },
  { id: "g1", instrument: "snare", bar: 1, startTick: 1680, durationTicks: 160, velocity: 38, articulation: "ghost" },
  { id: "s2", instrument: "snare", bar: 1, startTick: 2880, durationTicks: 200, velocity: 112, articulation: "hit" },
];

describe("Musical Humanization Engine", () => {
  it("is deterministic when using the same random seed", () => {
    const cfg = createDefaultHumanizationConfig("funk_pocket", 70, 99123);
    const passA = applyHumanization(CLEAN_NOTES, cfg, TS_4_4);
    const passB = applyHumanization(CLEAN_NOTES, cfg, TS_4_4);

    expect(passA.map((n) => n.velocity)).toEqual(passB.map((n) => n.velocity));
    expect(passA.map((n) => n.humanizeOffsetTicks)).toEqual(
      passB.map((n) => n.humanizeOffsetTicks)
    );
  });

  it("is 100% reversible back to original velocity and zero humanize timing offset", () => {
    const cfg = createDefaultHumanizationConfig("behind", 80, 4242);
    const humanized = applyHumanization(CLEAN_NOTES, cfg, TS_4_4);

    // Ensure humanization actually moved snare behind the beat
    const snareAfter = humanized.find((n) => n.id === "s1")!;
    expect(snareAfter.humanizeOffsetTicks).toBeGreaterThan(0);

    // Revert must restore exact original values
    const reverted = revertHumanization(humanized);
    for (const orig of CLEAN_NOTES) {
      const restored = reverted.find((n) => n.id === orig.id)!;
      expect(restored.velocity).toBe(orig.velocity);
      expect(restored.humanizeOffsetTicks).toBe(0);
      expect(restored.humanizeVelocityDelta).toBe(0);
    }
  });

  it("preserves ghost notes inside soft dynamic bounds and applies natural hi-hat contour", () => {
    const cfg = createDefaultHumanizationConfig("natural", 75, 1337);
    const humanized = applyHumanization(CLEAN_NOTES, cfg, TS_4_4);

    const ghost = humanized.find((n) => n.id === "g1")!;
    expect(ghost.velocity).toBeLessThanOrEqual(62);
    expect(ghost.velocity).toBeGreaterThanOrEqual(12);

    const hatDownbeat = humanized.find((n) => n.id === "h1")!;
    const hatSixteenth = humanized.find((n) => n.id === "h2")!;
    expect(hatDownbeat.velocity).toBeGreaterThan(hatSixteenth.velocity);
  });

  it("respects ahead-of-beat vs behind-the-beat pocket bias", () => {
    const aheadCfg = createDefaultHumanizationConfig("ahead", 90, 500);
    const behindCfg = createDefaultHumanizationConfig("behind", 90, 500);

    const ahead = applyHumanization(CLEAN_NOTES, aheadCfg, TS_4_4).find((n) => n.id === "s2")!;
    const behind = applyHumanization(CLEAN_NOTES, behindCfg, TS_4_4).find((n) => n.id === "s2")!;

    expect(ahead.humanizeOffsetTicks!).toBeLessThan(behind.humanizeOffsetTicks!);
  });
});
