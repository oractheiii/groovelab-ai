import { Groove } from "../types/music";
import { MidiMapProfile, MidiValidationIssue, MidiValidationReport } from "../types/midi";
import { getEffectiveTick, totalGrooveTicks } from "../music/timing";
import { detectLimbConflicts } from "../music/limbConstraints";
import { resolveMidiNote } from "./maps";

/**
 * Automatic pre-export MIDI validator.
 * Checks timing integrity, velocity range (1..127), note number bounds (0..127),
 * choke articulation compatibility with the selected profile, duplicate simultaneous notes,
 * and drummer physical limb constraints.
 */
export function validateGrooveForMidiExport(
  groove: Groove,
  profile: MidiMapProfile
): MidiValidationReport {
  const errors: MidiValidationIssue[] = [];
  const warnings: MidiValidationIssue[] = [];
  const unmappedArticulations = new Set<string>();

  if (groove.bpm < 40 || groove.bpm > 300) {
    errors.push({
      severity: "error",
      code: "INVALID_BPM",
      message: `Tempo ${groove.bpm} BPM is outside valid range (40–300 BPM).`,
    });
  }

  if (groove.bars < 1 || groove.bars > 256) {
    errors.push({
      severity: "error",
      code: "INVALID_BARS",
      message: `Bar count ${groove.bars} is invalid.`,
    });
  }

  if (groove.notes.length === 0) {
    warnings.push({
      severity: "warning",
      code: "EMPTY_GROOVE",
      message: "Groove contains 0 notes. Exported MIDI file will be empty.",
    });
  }

  const maxTick = totalGrooveTicks(groove.timeSignature, groove.bars);
  let minMidi = 127;
  let maxMidi = 0;
  let chokeNotesIncluded = 0;

  const seenNoteAtTick = new Set<string>();

  for (const note of groove.notes) {
    if (!Number.isFinite(note.velocity) || note.velocity < 1 || note.velocity > 127) {
      errors.push({
        severity: "error",
        code: "INVALID_VELOCITY",
        message: `Note ${note.instrument} in bar ${note.bar} has out-of-range velocity (${note.velocity}). Must be 1–127.`,
        noteId: note.id,
        bar: note.bar,
      });
    }

    if (!Number.isFinite(note.durationTicks) || note.durationTicks <= 0) {
      errors.push({
        severity: "error",
        code: "INVALID_DURATION",
        message: `Note ${note.instrument} in bar ${note.bar} has invalid duration (${note.durationTicks} ticks).`,
        noteId: note.id,
        bar: note.bar,
      });
    }

    const effTick = getEffectiveTick(note);
    if (effTick < 0 || effTick >= maxTick) {
      warnings.push({
        severity: "warning",
        code: "TICK_OUT_OF_BOUNDS",
        message: `Note ${note.instrument} at tick ${effTick} exceeds groove length (${maxTick} ticks) and will be clamped.`,
        noteId: note.id,
        bar: note.bar,
      });
    }

    const mapped = resolveMidiNote(profile, note.instrument, note.articulation);
    if (mapped.midiNote < 0 || mapped.midiNote > 127) {
      errors.push({
        severity: "error",
        code: "INVALID_MIDI_NOTE",
        message: `Mapped MIDI note ${mapped.midiNote} for ${note.instrument} is outside 0–127.`,
        noteId: note.id,
        bar: note.bar,
      });
    } else {
      minMidi = Math.min(minMidi, mapped.midiNote);
      maxMidi = Math.max(maxMidi, mapped.midiNote);
    }

    if (note.articulation === "choke") {
      if (mapped.chokeSupported) {
        chokeNotesIncluded++;
      } else {
        unmappedArticulations.add(`${note.instrument}:choke`);
        warnings.push({
          severity: "warning",
          code: "UNSUPPORTED_CHOKE",
          message: `Profile "${profile.name}" does not map cymbal choke for ${note.instrument}; falling back to standard cymbal hit (MIDI ${mapped.midiNote}). Switch to a Superior Drummer 3 profile for true chokes.`,
          noteId: note.id,
          bar: note.bar,
        });
      }
    }

    const dedupeKey = `${effTick}:${mapped.midiNote}`;
    if (seenNoteAtTick.has(dedupeKey)) {
      warnings.push({
        severity: "warning",
        code: "DUPLICATE_NOTE_TICK",
        message: `Duplicate MIDI note ${mapped.midiNote} (${note.instrument}) at tick ${effTick}. Export will retain the louder hit.`,
        noteId: note.id,
        bar: note.bar,
      });
    }
    seenNoteAtTick.add(dedupeKey);
  }

  const limbConflicts = detectLimbConflicts(groove.notes, groove.timeSignature);
  if (limbConflicts.length > 0) {
    warnings.push({
      severity: "warning",
      code: "LIMB_CONFLICTS",
      message: `Detected ${limbConflicts.length} potential physical limb conflict(s) (e.g. >2 simultaneous hands). Export is allowed, or enable Limb Constraints in Studio.`,
    });
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    noteCount: groove.notes.length,
    mappedNoteRange: groove.notes.length > 0 ? [minMidi, maxMidi] : null,
    unmappedArticulations: Array.from(unmappedArticulations),
    chokeNotesIncluded,
    limbConflictCount: limbConflicts.length,
  };
}
