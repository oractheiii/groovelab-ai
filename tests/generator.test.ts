import { describe, expect, it } from "vitest";
import { GENRES } from "../src/lib/types/generator";
import {
  createDefaultGeneratorConfig,
  createDefaultTechniques,
  generateLocalGrooveVariations,
} from "../src/lib/generator/localGenerator";
import { detectLimbConflicts } from "../src/lib/music/limbConstraints";
import { AIDrumEventSchema } from "../src/lib/schemas/drumSchemas";
import { totalGrooveTicks } from "../src/lib/music/timing";

describe("Local Groove Generator, All 18 Genres, 24 Techniques & Zod Validation", () => {
  it("generates 3+ valid, limb-realistic variations for every single one of the 18 genres", () => {
    for (const genre of GENRES) {
      const cfg = createDefaultGeneratorConfig();
      cfg.genre = genre;
      cfg.bars = 2;
      cfg.variationCount = 3;
      cfg.seed = 2026;
      cfg.enforceLimbConstraints = true;

      const variations = generateLocalGrooveVariations(cfg);
      expect(variations.length, `Genre ${genre} should return 3 variations`).toBe(3);

      for (const v of variations) {
        const g = v.groove;
        const maxTick = totalGrooveTicks(g.timeSignature, g.bars);
        expect(g.notes.length, `Genre ${genre} should produce non-empty notes`).toBeGreaterThan(4);

        for (const n of g.notes) {
          expect(n.velocity).toBeGreaterThanOrEqual(1);
          expect(n.velocity).toBeLessThanOrEqual(127);
          expect(n.startTick).toBeGreaterThanOrEqual(0);
          expect(n.startTick).toBeLessThan(maxTick);
        }

        const conflicts = detectLimbConflicts(g.notes, g.timeSignature);
        expect(
          conflicts.length,
          `Genre ${genre} variation "${v.label}" should pass 4-limb constraints`
        ).toBe(0);
      }
    }
  });

  it("supports all 24 advanced drum programming techniques without error", () => {
    const allKeys = Object.keys(createDefaultTechniques()) as Array<
      keyof ReturnType<typeof createDefaultTechniques>
    >;
    expect(allKeys.length).toBe(24);

    for (const techKey of allKeys) {
      const cfg = createDefaultGeneratorConfig();
      cfg.bars = 2;
      cfg.variationCount = 3;
      cfg.seed = 777;
      cfg.techniques = createDefaultTechniques();
      // Reset all false then activate one at a time
      for (const k of allKeys) cfg.techniques[k] = false;
      cfg.techniques[techKey] = true;
      if (techKey === "oddTimeSignatures") {
        cfg.timeSignature = { numerator: 7, denominator: 8 };
      }

      const vars = generateLocalGrooveVariations(cfg);
      expect(vars.length).toBe(3);
      expect(vars[0].groove.notes.length).toBeGreaterThan(0);
    }
  });

  it("rejects invalid AI drum events via Zod schema before rendering or export", () => {
    // Valid event passes
    const good = AIDrumEventSchema.safeParse({
      instrument: "snare",
      bar: 1,
      startTick: 960,
      durationTicks: 200,
      velocity: 112,
      articulation: "rimshot",
    });
    expect(good.success).toBe(true);

    // Invalid velocity (>127) fails
    expect(
      AIDrumEventSchema.safeParse({
        instrument: "kick",
        bar: 1,
        startTick: 0,
        durationTicks: 200,
        velocity: 150,
        articulation: "hit",
      }).success
    ).toBe(false);

    // Unsupported instrument fails
    expect(
      AIDrumEventSchema.safeParse({
        instrument: "cowbell_invalid",
        bar: 1,
        startTick: 0,
        durationTicks: 200,
        velocity: 100,
        articulation: "hit",
      }).success
    ).toBe(false);

    // Unsupported articulation fails
    expect(
      AIDrumEventSchema.safeParse({
        instrument: "crash_1",
        bar: 1,
        startTick: 0,
        durationTicks: 200,
        velocity: 100,
        articulation: "laser_beam",
      }).success
    ).toBe(false);

    // Negative startTick fails
    expect(
      AIDrumEventSchema.safeParse({
        instrument: "snare",
        bar: 1,
        startTick: -40,
        durationTicks: 200,
        velocity: 90,
        articulation: "hit",
      }).success
    ).toBe(false);
  });
});
