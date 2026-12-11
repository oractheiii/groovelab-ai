import { DrumNote, InstrumentId, TimeSignature } from "../types/music";
import { LimbConflictReport } from "../types/analyzer";
import { INSTRUMENT_MAP } from "./constants";
import { tickToBarAndOffset } from "./timing";

const HAND_INSTRUMENTS = new Set<InstrumentId>([
  "snare",
  "snare_rimshot",
  "sidestick",
  "hihat_closed",
  "hihat_open",
  "ride",
  "ride_bell",
  "crash_1",
  "crash_2",
  "china",
  "splash",
  "tom_high",
  "tom_mid",
  "tom_floor",
]);

const HIHAT_FAMILY = new Set<InstrumentId>([
  "hihat_closed",
  "hihat_open",
  "hihat_pedal",
]);

const SNARE_FAMILY = new Set<InstrumentId>([
  "snare",
  "snare_rimshot",
  "sidestick",
]);

export interface LimbCheckResult {
  notes: DrumNote[];
  conflicts: LimbConflictReport[];
  removedCount: number;
}

/**
 * Priority when resolving simultaneous hand-limb overload (> 2 hand voices at the exact same tick).
 * Snare backbeats and primary crashes/hats win over secondary ghosts or redundant cymbals.
 */
function handPriority(note: DrumNote): number {
  let score = note.velocity;
  if (note.instrument === "snare" || note.instrument === "snare_rimshot") score += 60;
  if (note.instrument === "crash_1" || note.instrument === "crash_2" || note.instrument === "china") score += 45;
  if (note.instrument === "hihat_closed" || note.instrument === "hihat_open" || note.instrument === "ride" || note.instrument === "ride_bell") score += 35;
  if (note.articulation === "ghost") score -= 40;
  return score;
}

/**
 * Detect physical drummer limb conflicts without mutating notes.
 * Rules checked:
 * 1. At most 2 distinct hand instruments struck simultaneously (unless a flam grace-note offset).
 * 2. Cannot play both open hi-hat and closed hi-hat at the exact same instant.
 * 3. Cannot play two snare articulations (e.g., center snare + sidestick) at the same tick unless intended double-stop (still flagged if 3+ hand hits).
 * 4. Left foot cannot play pedal hi-hat simultaneously with 32nd-note double-kick bursts (checked when kick interval < 130 ticks).
 */
export function detectLimbConflicts(
  notes: DrumNote[],
  ts: TimeSignature
): LimbConflictReport[] {
  const conflicts: LimbConflictReport[] = [];
  // Bucket notes within a 20-tick simultaneity window
  const sorted = [...notes].sort((a, b) => a.startTick - b.startTick);
  const clusters: DrumNote[][] = [];

  for (const n of sorted) {
    const lastCluster = clusters[clusters.length - 1];
    if (lastCluster && Math.abs(n.startTick - lastCluster[0].startTick) <= 20) {
      lastCluster.push(n);
    } else {
      clusters.push([n]);
    }
  }

  for (const cluster of clusters) {
    const tick = cluster[0].startTick;
    const { bar } = tickToBarAndOffset(tick, ts);
    const handNotes = cluster.filter((n) => HAND_INSTRUMENTS.has(n.instrument));
    const uniqueHandInstruments = Array.from(new Set(handNotes.map((n) => n.instrument)));

    if (uniqueHandInstruments.length > 2) {
      conflicts.push({
        tick,
        bar,
        instruments: uniqueHandInstruments,
        reason: `${uniqueHandInstruments.length} simultaneous hand instruments (${uniqueHandInstruments.join(", ")}) exceed 2 human hands.`,
      });
    }

    const hasClosedHat = cluster.some((n) => n.instrument === "hihat_closed");
    const hasOpenHat = cluster.some((n) => n.instrument === "hihat_open");
    if (hasClosedHat && hasOpenHat) {
      conflicts.push({
        tick,
        bar,
        instruments: ["hihat_closed", "hihat_open"],
        reason: "Open and closed hi-hat cannot physically sound at the exact same tick.",
      });
    }

    const snareModes = cluster.filter((n) => SNARE_FAMILY.has(n.instrument));
    if (new Set(snareModes.map((n) => n.instrument)).size > 1) {
      conflicts.push({
        tick,
        bar,
        instruments: Array.from(new Set(snareModes.map((n) => n.instrument))),
        reason: "Conflicting snare articulations (e.g., snare + sidestick) at the same tick.",
      });
    }
  }

  // Check rapid double-kick conflicting with left-foot pedal hi-hat
  const kickTicks = sorted.filter((n) => n.instrument === "kick").map((n) => n.startTick);
  const pedalNotes = sorted.filter((n) => n.instrument === "hihat_pedal");
  for (const pedal of pedalNotes) {
    const nearbyKicks = kickTicks.filter((kt) => Math.abs(kt - pedal.startTick) <= 140);
    if (nearbyKicks.length >= 2) {
      const { bar } = tickToBarAndOffset(pedal.startTick, ts);
      conflicts.push({
        tick: pedal.startTick,
        bar,
        instruments: ["kick", "hihat_pedal"],
        reason: "Left foot cannot play pedal hi-hat during rapid double-bass kick burst.",
      });
    }
  }

  return conflicts;
}

/**
 * Enforces realistic 4-limb drummer constraints and assigns canonical limb annotations (RH/LH/RF/LF).
 */
export function enforceLimbConstraints(
  notes: DrumNote[],
  ts: TimeSignature
): LimbCheckResult {
  const sorted = [...notes].sort((a, b) => a.startTick - b.startTick);
  const conflictsBefore = detectLimbConflicts(sorted, ts);

  // Group by exact/near-exact simultaneity bucket (15 ticks)
  const clusters: DrumNote[][] = [];
  for (const n of sorted) {
    const last = clusters[clusters.length - 1];
    if (last && Math.abs(n.startTick - last[0].startTick) <= 15) {
      last.push(n);
    } else {
      clusters.push([n]);
    }
  }

  const kept: DrumNote[] = [];
  let removedCount = 0;

  // Track double-kick ticks for left-foot conflict removal
  const kickTicks = sorted.filter((n) => n.instrument === "kick").map((n) => n.startTick);

  for (const cluster of clusters) {
    // 1. Deduplicate identical instrument at same tick (keep highest velocity)
    const byInstrument = new Map<InstrumentId, DrumNote>();
    for (const n of cluster) {
      const existing = byInstrument.get(n.instrument);
      if (!existing || n.velocity > existing.velocity) {
        if (existing) removedCount++;
        byInstrument.set(n.instrument, n);
      } else {
        removedCount++;
      }
    }

    let working = Array.from(byInstrument.values());

    // 2. Resolve open + closed hi-hat clash (keep open if accented, else closed)
    if (byInstrument.has("hihat_closed") && byInstrument.has("hihat_open")) {
      const openHit = byInstrument.get("hihat_open")!;
      const closedHit = byInstrument.get("hihat_closed")!;
      const dropId = openHit.velocity >= closedHit.velocity ? closedHit.id : openHit.id;
      working = working.filter((n) => n.id !== dropId);
      removedCount++;
    }

    // 3. Resolve conflicting snare articulations at same tick
    const snareHits = working.filter((n) => SNARE_FAMILY.has(n.instrument));
    if (snareHits.length > 1) {
      snareHits.sort((a, b) => b.velocity - a.velocity);
      const dropIds = new Set(snareHits.slice(1).map((n) => n.id));
      working = working.filter((n) => !dropIds.has(n.id));
      removedCount += dropIds.size;
    }

    // 4. Remove pedal hi-hat during rapid double-kick burst
    working = working.filter((n) => {
      if (n.instrument !== "hihat_pedal") return true;
      const nearbyKicks = kickTicks.filter((kt) => Math.abs(kt - n.startTick) <= 140);
      if (nearbyKicks.length >= 2) {
        removedCount++;
        return false;
      }
      return true;
    });

    // 5. Enforce max 2 simultaneous hand voices
    const handVoices = working.filter((n) => HAND_INSTRUMENTS.has(n.instrument));
    const footVoices = working.filter((n) => !HAND_INSTRUMENTS.has(n.instrument));

    if (handVoices.length > 2) {
      handVoices.sort((a, b) => handPriority(b) - handPriority(a));
      const allowedHands = handVoices.slice(0, 2);
      removedCount += handVoices.length - 2;
      working = [...footVoices, ...allowedHands];
    }

    // Assign limbs cleanly
    let rhUsed = false;
    let lhUsed = false;
    for (const n of working) {
      const meta = INSTRUMENT_MAP[n.instrument];
      let limb: "RH" | "LH" | "RF" | "LF" = "RH";
      if (n.instrument === "kick") {
        limb = "RF";
      } else if (n.instrument === "hihat_pedal") {
        limb = "LF";
      } else if (meta.preferredLimb === "left_hand" && !lhUsed) {
        limb = "LH";
        lhUsed = true;
      } else if (meta.preferredLimb === "right_hand" && !rhUsed) {
        limb = "RH";
        rhUsed = true;
      } else if (!rhUsed) {
        limb = "RH";
        rhUsed = true;
      } else {
        limb = "LH";
        lhUsed = true;
      }
      kept.push({ ...n, limb });
    }
  }

  // Alternate RF/LF on rapid consecutive kick notes (<= 240 ticks apart)
  let lastKickTick = -9999;
  let lastKickFoot: "RF" | "LF" = "LF";
  for (let i = 0; i < kept.length; i++) {
    if (kept[i].instrument === "kick") {
      if (kept[i].startTick - lastKickTick <= 260) {
        lastKickFoot = lastKickFoot === "RF" ? "LF" : "RF";
      } else {
        lastKickFoot = "RF";
      }
      kept[i] = { ...kept[i], limb: lastKickFoot };
      lastKickTick = kept[i].startTick;
    }
  }

  return {
    notes: kept.sort((a, b) => a.startTick - b.startTick),
    conflicts: conflictsBefore,
    removedCount,
  };
}

export function isHiHatInstrument(id: InstrumentId): boolean {
  return HIHAT_FAMILY.has(id);
}
