import { describe, expect, it } from "vitest";
import { PPQN } from "../src/lib/music/constants";
import {
  barAndOffsetToTick,
  classifySubdivision,
  computeSwingShift,
  quantizeNotes,
  resolutionToTicks,
  secondsToTicks,
  tickToBarAndOffset,
  ticksPerBar,
  ticksPerBeat,
  ticksToSeconds,
  totalGrooveTicks,
} from "../src/lib/music/timing";
import { DrumNote } from "../src/lib/types/music";

describe("High-Resolution 960 PPQN Timing & Time Signatures", () => {
  it("computes exact ticks per beat and bar across standard and odd time signatures", () => {
    expect(PPQN).toBe(960);
    expect(ticksPerBar({ numerator: 4, denominator: 4 })).toBe(3840);
    expect(ticksPerBar({ numerator: 3, denominator: 4 })).toBe(2880);
    expect(ticksPerBar({ numerator: 5, denominator: 4 })).toBe(4800);
    expect(ticksPerBar({ numerator: 7, denominator: 8 })).toBe(3360);
    expect(ticksPerBar({ numerator: 5, denominator: 8 })).toBe(2400);
    expect(ticksPerBar({ numerator: 12, denominator: 8 })).toBe(5760);
    expect(ticksPerBar({ numerator: 7, denominator: 16 })).toBe(1680);
    expect(ticksPerBeat({ numerator: 7, denominator: 8 })).toBe(480);
    expect(totalGrooveTicks({ numerator: 7, denominator: 8 }, 4)).toBe(13440);
  });

  it("supports exact integer ticks for straight, triplet, quintuplet, and sextuplet grids", () => {
    expect(resolutionToTicks("1/4")).toBe(960);
    expect(resolutionToTicks("1/8")).toBe(480);
    expect(resolutionToTicks("1/16")).toBe(240);
    expect(resolutionToTicks("1/32")).toBe(120);
    expect(resolutionToTicks("1/8T")).toBe(320); // 3 * 320 = 960
    expect(resolutionToTicks("1/16T")).toBe(160); // 6 * 160 = 960
    expect(resolutionToTicks("1/16Q")).toBe(192); // 5 * 192 = 960
    expect(resolutionToTicks("1/16S")).toBe(160); // 6 * 160 = 960

    expect(classifySubdivision(0)).toBe("Quarter");
    expect(classifySubdivision(480)).toBe("8th");
    expect(classifySubdivision(240)).toBe("16th");
    expect(classifySubdivision(320)).toBe("8th Triplet");
    expect(classifySubdivision(192)).toBe("Quintuplet");
  });

  it("converts cleanly between ticks, bars, and seconds", () => {
    // At 120 BPM, 1 quarter note (960 ticks) = 0.5 seconds
    expect(ticksToSeconds(960, 120)).toBeCloseTo(0.5, 6);
    expect(secondsToTicks(0.5, 120)).toBe(960);

    const ts78 = { numerator: 7, denominator: 8 as const };
    const abs = barAndOffsetToTick(3, 960, ts78);
    expect(abs).toBe(2 * 3360 + 960);
    expect(tickToBarAndOffset(abs, ts78)).toEqual({ bar: 3, tickInBar: 960 });
  });

  it("applies musical swing shifts to offbeats only and quantizes notes cleanly", () => {
    expect(computeSwingShift(0, 66, 240)).toBe(0); // Downbeat untouched
    expect(computeSwingShift(240, 66, 240)).toBeGreaterThan(50); // Offbeat delayed
    expect(computeSwingShift(480, 66, 240)).toBe(0); // Next pair anchor untouched

    const sloppy: DrumNote[] = [
      {
        id: "n1",
        instrument: "snare",
        bar: 1,
        startTick: 978,
        durationTicks: 200,
        velocity: 110,
        articulation: "hit",
        timingOffset: 12,
      },
    ];
    const snapped = quantizeNotes(sloppy, "1/16", { numerator: 4, denominator: 4 }, 1, 1.0, true);
    expect(snapped[0].startTick).toBe(960);
    expect(snapped[0].timingOffset).toBe(0);
  });
});
