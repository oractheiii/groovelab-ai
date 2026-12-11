import { Articulation, INSTRUMENT_IDS, InstrumentId } from "../types/music";
import { MidiMapProfile } from "../types/midi";
import { MidiMapProfileSchema } from "../schemas/drumSchemas";

export const GM_PROFILE: MidiMapProfile = {
  id: "gm-standard",
  name: "General MIDI (GM Standard)",
  description:
    "Universal General MIDI drum map (Channel 10). Works with REAPER, Reason, and most drum samplers. Cymbal chokes are not part of standard GM.",
  isBuiltIn: true,
  vendor: "General MIDI",
  supportsCymbalChoke: false,
  channel: 9,
  instrumentNotes: {
    kick: 36,
    snare: 38,
    snare_rimshot: 40,
    sidestick: 37,
    hihat_closed: 42,
    hihat_open: 46,
    hihat_pedal: 44,
    ride: 51,
    ride_bell: 53,
    crash_1: 49,
    crash_2: 57,
    china: 52,
    splash: 55,
    tom_high: 48,
    tom_mid: 45,
    tom_floor: 43,
  },
  articulationOverrides: {
    snare: {
      rimshot: 40,
      sidestick: 37,
    },
  },
  createdAt: "2026-01-01T00:00:00.000Z",
};

export const SD3_CORE_PROFILE: MidiMapProfile = {
  id: "sd3-core",
  name: "Superior Drummer 3 (Core Library)",
  description:
    "Toontrack Superior Drummer 3 Core Library extended mapping including dedicated rimshots, flams, tight/half-open hi-hat articulations, and cymbal chokes.",
  isBuiltIn: true,
  vendor: "Superior Drummer 3",
  supportsCymbalChoke: true,
  channel: 9,
  instrumentNotes: {
    kick: 36,
    snare: 38,
    snare_rimshot: 40,
    sidestick: 37,
    hihat_closed: 42,
    hihat_open: 46,
    hihat_pedal: 44,
    ride: 51,
    ride_bell: 53,
    crash_1: 49,
    crash_2: 57,
    china: 52,
    splash: 55,
    tom_high: 48,
    tom_mid: 45,
    tom_floor: 43,
  },
  articulationOverrides: {
    snare: {
      rimshot: 40,
      sidestick: 37,
      flam: 68, // SD3 Snare Flam
      drag: 66, // SD3 Snare Ruff / Drag
      ghost: 38,
    },
    snare_rimshot: {
      rimshot: 40,
      accent: 40,
    },
    hihat_closed: {
      closed: 22, // SD3 Hats Closed Edge/Tight
      half_open: 24, // SD3 Hats Open 1
    },
    hihat_open: {
      open: 26, // SD3 Hats Open 3
      half_open: 25, // SD3 Hats Open 2
    },
    hihat_pedal: {
      pedal: 44,
    },
    ride: {
      bell: 53,
    },
    crash_1: {
      choke: 50, // SD3 Crash 1 Mute/Choke
    },
    crash_2: {
      choke: 58, // SD3 Crash 2 Mute/Choke
    },
    china: {
      choke: 54, // SD3 China Mute/Choke
    },
    splash: {
      choke: 56, // SD3 Splash Mute/Choke
    },
  },
  createdAt: "2026-01-01T00:00:00.000Z",
};

export const SD3_METAL_PROG_PROFILE: MidiMapProfile = {
  id: "sd3-metal-prog",
  name: "Superior Drummer 3 (Metal / Prog Extended)",
  description:
    "Optimized for Metal Foundry, Progressive Foundry & Death & Darkness SDX: tight closed hat (22), wide open hat (26), dedicated chokes, and deep floor tom (41).",
  isBuiltIn: true,
  vendor: "Superior Drummer 3",
  supportsCymbalChoke: true,
  channel: 9,
  instrumentNotes: {
    kick: 36,
    snare: 38,
    snare_rimshot: 40,
    sidestick: 37,
    hihat_closed: 22,
    hihat_open: 26,
    hihat_pedal: 44,
    ride: 51,
    ride_bell: 53,
    crash_1: 49,
    crash_2: 57,
    china: 52,
    splash: 55,
    tom_high: 48,
    tom_mid: 47,
    tom_floor: 41,
  },
  articulationOverrides: {
    snare: {
      rimshot: 40,
      sidestick: 37,
      flam: 68,
      drag: 66,
    },
    hihat_closed: {
      half_open: 24,
    },
    hihat_open: {
      half_open: 25,
    },
    crash_1: {
      choke: 50,
    },
    crash_2: {
      choke: 58,
    },
    china: {
      choke: 54,
    },
    splash: {
      choke: 56,
    },
  },
  createdAt: "2026-01-01T00:00:00.000Z",
};

export const BUILT_IN_MIDI_PROFILES: MidiMapProfile[] = [
  SD3_CORE_PROFILE,
  SD3_METAL_PROG_PROFILE,
  GM_PROFILE,
];

/**
 * Resolve the MIDI note number (0..127) for an instrument + articulation under a mapping profile.
 */
export function resolveMidiNote(
  profile: MidiMapProfile,
  instrument: InstrumentId,
  articulation: Articulation
): { midiNote: number; usedFallback: boolean; chokeSupported: boolean } {
  const override = profile.articulationOverrides?.[instrument]?.[articulation];
  if (typeof override === "number" && override >= 0 && override <= 127) {
    return {
      midiNote: override,
      usedFallback: false,
      chokeSupported: articulation !== "choke" || profile.supportsCymbalChoke,
    };
  }

  const baseNote = profile.instrumentNotes[instrument] ?? GM_PROFILE.instrumentNotes[instrument];
  if (articulation === "choke") {
    return {
      midiNote: baseNote,
      usedFallback: true,
      chokeSupported: false,
    };
  }

  return {
    midiNote: baseNote,
    usedFallback: false,
    chokeSupported: true,
  };
}

/**
 * Reverse-map an incoming MIDI note number to canonical InstrumentId + Articulation.
 * Checks articulation overrides first, then primary instrument notes, then GM fallback.
 */
export function reverseMapMidiNote(
  profile: MidiMapProfile,
  midiNote: number,
  velocity = 100
): { instrument: InstrumentId; articulation: Articulation; matchedProfile: boolean } | null {
  // 1. Check primary instrument rows on active profile first so dedicated rows
  // (ride_bell, snare_rimshot, sidestick, hihat_open, etc.) round-trip cleanly!
  for (const inst of INSTRUMENT_IDS) {
    if (profile.instrumentNotes[inst] === midiNote) {
      let articulation: Articulation = "hit";
      if (inst === "snare" && velocity <= 52) articulation = "ghost";
      else if (inst === "snare_rimshot") articulation = "rimshot";
      else if (inst === "sidestick") articulation = "sidestick";
      else if (inst === "hihat_closed") articulation = "closed";
      else if (inst === "hihat_open") articulation = "open";
      else if (inst === "hihat_pedal") articulation = "pedal";
      else if (inst === "ride_bell") articulation = "bell";
      return { instrument: inst, articulation, matchedProfile: true };
    }
  }

  // 2. Check extended articulation overrides (e.g. SD3 chokes 50/54/56/58, flams 68, tight hat 22)
  for (const inst of INSTRUMENT_IDS) {
    const overrides = profile.articulationOverrides?.[inst];
    if (!overrides) continue;
    for (const [art, noteNum] of Object.entries(overrides)) {
      if (noteNum === midiNote) {
        return {
          instrument: inst,
          articulation: art as Articulation,
          matchedProfile: true,
        };
      }
    }
  }

  // 3. Common acoustic drum fallback (GM + SD3 alternates like kick 35, hats 22/26, toms 41/47/50, ride 59)
  const fallbackTable: Record<number, { instrument: InstrumentId; articulation: Articulation }> = {
    35: { instrument: "kick", articulation: "hit" },
    36: { instrument: "kick", articulation: "hit" },
    37: { instrument: "sidestick", articulation: "sidestick" },
    38: { instrument: "snare", articulation: velocity <= 52 ? "ghost" : "hit" },
    39: { instrument: "snare_rimshot", articulation: "rimshot" },
    40: { instrument: "snare_rimshot", articulation: "rimshot" },
    41: { instrument: "tom_floor", articulation: "hit" },
    42: { instrument: "hihat_closed", articulation: "closed" },
    43: { instrument: "tom_floor", articulation: "hit" },
    44: { instrument: "hihat_pedal", articulation: "pedal" },
    45: { instrument: "tom_mid", articulation: "hit" },
    46: { instrument: "hihat_open", articulation: "open" },
    47: { instrument: "tom_mid", articulation: "hit" },
    48: { instrument: "tom_high", articulation: "hit" },
    49: { instrument: "crash_1", articulation: "hit" },
    50: { instrument: "tom_high", articulation: "hit" },
    51: { instrument: "ride", articulation: "hit" },
    52: { instrument: "china", articulation: "hit" },
    53: { instrument: "ride_bell", articulation: "bell" },
    55: { instrument: "splash", articulation: "hit" },
    57: { instrument: "crash_2", articulation: "hit" },
    59: { instrument: "ride", articulation: "hit" },
    22: { instrument: "hihat_closed", articulation: "closed" },
    24: { instrument: "hihat_closed", articulation: "half_open" },
    25: { instrument: "hihat_open", articulation: "half_open" },
    26: { instrument: "hihat_open", articulation: "open" },
    66: { instrument: "snare", articulation: "drag" },
    68: { instrument: "snare", articulation: "flam" },
  };

  const fallback = fallbackTable[midiNote];
  if (fallback) {
    return { ...fallback, matchedProfile: false };
  }
  return null;
}

export function exportMidiProfileJson(profile: MidiMapProfile): string {
  return JSON.stringify(profile, null, 2);
}

export function importMidiProfileJson(rawJson: string): MidiMapProfile {
  const parsed = JSON.parse(rawJson);
  const validated = MidiMapProfileSchema.parse(parsed);
  return {
    ...validated,
    isBuiltIn: false,
    articulationOverrides: validated.articulationOverrides ?? {},
  };
}

export function createCustomMidiProfile(
  name: string,
  base: MidiMapProfile = SD3_CORE_PROFILE
): MidiMapProfile {
  return {
    ...base,
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name,
    description: `Custom MIDI drum mapping derived from ${base.name}.`,
    isBuiltIn: false,
    vendor: "Custom",
    instrumentNotes: { ...base.instrumentNotes },
    articulationOverrides: JSON.parse(JSON.stringify(base.articulationOverrides ?? {})),
    createdAt: new Date().toISOString(),
  };
}
