import { describe, expect, it } from "vitest";
import {
  GM_PROFILE,
  SD3_CORE_PROFILE,
  SD3_METAL_PROG_PROFILE,
  createCustomMidiProfile,
  exportMidiProfileJson,
  importMidiProfileJson,
  resolveMidiNote,
  reverseMapMidiNote,
} from "../src/lib/midi/maps";
import { validateGrooveForMidiExport } from "../src/lib/midi/validator";
import {
  exportGrooveToMidi,
  exportSongArrangementToMidi,
  importMidiToGroove,
} from "../src/lib/midi/midiEngine";
import { Groove } from "../src/lib/types/music";
import { PPQN } from "../src/lib/music/constants";
import { SongArrangement } from "../src/lib/types/arranger";

function makeSampleGroove(overrides: Partial<Groove> = {}): Groove {
  return {
    id: "test-groove-1",
    name: "Prog 7/8 Test Groove",
    genre: "progressive_metal",
    bpm: 132,
    timeSignature: { numerator: 7, denominator: 8 },
    bars: 2,
    ppqn: PPQN,
    notes: [
      { id: "1", instrument: "kick", bar: 1, startTick: 0, durationTicks: 240, velocity: 120, articulation: "hit" },
      { id: "2", instrument: "crash_1", bar: 1, startTick: 0, durationTicks: 480, velocity: 114, articulation: "choke" },
      { id: "3", instrument: "hihat_closed", bar: 1, startTick: 480, durationTicks: 180, velocity: 84, articulation: "closed" },
      { id: "4", instrument: "snare", bar: 1, startTick: 960, durationTicks: 200, velocity: 118, articulation: "accent" },
      { id: "5", instrument: "snare", bar: 1, startTick: 1440, durationTicks: 160, velocity: 38, articulation: "ghost" },
      { id: "6", instrument: "ride_bell", bar: 1, startTick: 1920, durationTicks: 240, velocity: 108, articulation: "bell" },
      { id: "7", instrument: "snare_rimshot", bar: 1, startTick: 2400, durationTicks: 200, velocity: 122, articulation: "rimshot" },
      { id: "8", instrument: "tom_floor", bar: 2, startTick: 3360 + 2880, durationTicks: 240, velocity: 115, articulation: "hit" },
    ],
    tags: ["prog", "7/8"],
    favorite: false,
    collectionId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    source: "manual",
    ...overrides,
  };
}

describe("Superior Drummer 3 & GM MIDI Mapping + Validation + Round-Trip I/O", () => {
  it("distinguishes SD3 extended articulations from GM standard mapping", () => {
    // SD3 Core maps crash_1 choke to MIDI 50, while GM does not support chokes
    const sd3Choke = resolveMidiNote(SD3_CORE_PROFILE, "crash_1", "choke");
    expect(sd3Choke.midiNote).toBe(50);
    expect(sd3Choke.chokeSupported).toBe(true);

    const gmChoke = resolveMidiNote(GM_PROFILE, "crash_1", "choke");
    expect(gmChoke.midiNote).toBe(49);
    expect(gmChoke.chokeSupported).toBe(false);

    // SD3 Metal/Prog maps closed hi-hat to tight articulation 22 and floor tom to 41
    expect(resolveMidiNote(SD3_METAL_PROG_PROFILE, "hihat_closed", "closed").midiNote).toBe(22);
    expect(resolveMidiNote(SD3_METAL_PROG_PROFILE, "tom_floor", "hit").midiNote).toBe(41);

    // Reverse mapping recovers exact SD3 choke articulation
    const rev = reverseMapMidiNote(SD3_CORE_PROFILE, 50, 110);
    expect(rev?.instrument).toBe("crash_1");
    expect(rev?.articulation).toBe("choke");
  });

  it("validates velocity range 1..127 and warns on unsupported chokes in GM", () => {
    const groove = makeSampleGroove();
    const gmReport = validateGrooveForMidiExport(groove, GM_PROFILE);
    expect(gmReport.valid).toBe(true);
    expect(gmReport.warnings.some((w) => w.code === "UNSUPPORTED_CHOKE")).toBe(true);

    const sd3Report = validateGrooveForMidiExport(groove, SD3_CORE_PROFILE);
    expect(sd3Report.valid).toBe(true);
    expect(sd3Report.chokeNotesIncluded).toBe(1);

    const badVelGroove = makeSampleGroove({
      notes: [
        {
          id: "bad",
          instrument: "kick",
          bar: 1,
          startTick: 0,
          durationTicks: 240,
          velocity: 140,
          articulation: "hit",
        },
      ],
    });
    const badReport = validateGrooveForMidiExport(badVelGroove, SD3_CORE_PROFILE);
    expect(badReport.valid).toBe(false);
    expect(badReport.errors[0].code).toBe("INVALID_VELOCITY");
  });

  it("round-trips a 7/8 groove through exportGrooveToMidi -> importMidiToGroove accurately", () => {
    const original = makeSampleGroove();
    const exported = exportGrooveToMidi(original, SD3_CORE_PROFILE);
    expect(exported.bytes.length).toBeGreaterThan(50);

    const reimported = importMidiToGroove(exported.bytes, SD3_CORE_PROFILE, "Roundtrip");
    expect(reimported.groove.bpm).toBeCloseTo(132, 0);
    expect(reimported.groove.timeSignature).toEqual({ numerator: 7, denominator: 8 });
    expect(reimported.importedNoteCount).toBe(original.notes.length);

    // Verify timing, velocity (1..127), and instruments survived round-trip within ±2 ticks
    for (const orig of original.notes) {
      const match = reimported.groove.notes.find(
        (n) => n.instrument === orig.instrument && Math.abs(n.startTick - orig.startTick) <= 2
      );
      expect(match, `Expected round-trip note for ${orig.instrument} @ ${orig.startTick}`).toBeDefined();
      expect(Math.abs((match?.velocity ?? 0) - orig.velocity)).toBeLessThanOrEqual(1);
    }
  });

  it("imports/exports custom MIDI mapping profiles as validated JSON", () => {
    const custom = createCustomMidiProfile("My SD3 Custom Kit", SD3_CORE_PROFILE);
    custom.instrumentNotes.kick = 35;
    custom.instrumentNotes.china = 59;
    const json = exportMidiProfileJson(custom);
    const restored = importMidiProfileJson(json);
    expect(restored.name).toBe("My SD3 Custom Kit");
    expect(restored.instrumentNotes.kick).toBe(35);
    expect(restored.instrumentNotes.china).toBe(59);
    expect(restored.isBuiltIn).toBe(false);
  });

  it("compiles and exports multi-section Song Arrangements to Standard MIDI", () => {
    const groove = makeSampleGroove();
    const song: SongArrangement = {
      id: "song-1",
      name: "Test Prog Epic",
      bpm: 132,
      sections: [
        {
          id: "s1",
          type: "intro",
          label: "Intro",
          grooveId: groove.id,
          grooveSnapshot: groove,
          repetitions: 1,
          complexityOverride: 5,
          transition: "short_fill",
          addCrashOnEntry: true,
          color: "#38BDF8",
        },
        {
          id: "s2",
          type: "chorus",
          label: "Chorus",
          grooveId: groove.id,
          grooveSnapshot: groove,
          repetitions: 2,
          complexityOverride: 7,
          transition: "double_kick_pickup",
          addCrashOnEntry: true,
          color: "#EC4899",
        },
      ],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    };

    const result = exportSongArrangementToMidi(song, SD3_CORE_PROFILE);
    expect(result.bytes.length).toBeGreaterThan(100);
    expect(result.validation.noteCount).toBeGreaterThan(20);
  });
});
