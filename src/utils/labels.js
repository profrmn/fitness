import { ALL_EQUIPMENT, EQUIPMENT, LEVELS, PATTERNS, UNITS } from "../generator";

export const formatDate = (ts) => new Date(ts).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });

export const labelOf = (list, id) => (list.find((x) => x.id === id) || {}).label;

export function equipmentSummary(equipment, smallSpace = false) {
  let text;
  if (!equipment.length) text = "Bodyweight only";
  else if (equipment.length === ALL_EQUIPMENT.length) text = "Full gym";
  else text = equipment.map((e) => labelOf(EQUIPMENT, e)).join(", ");
  return smallSpace ? `${text} · small space` : text;
}

// A library entry: a generated workout plus its own id, timestamp, ticks and logs.
export function toLibraryEntry(workout) {
  const now = Date.now();
  return { ...workout, id: `wk-${now.toString(36)}`, createdAt: now, done: {}, logs: {} };
}

// "Olympic lift + Squat · Bodyweight · Beginner · Metres"
export function movementSummary(m) {
  const parts = [
    m.patterns.map((p) => PATTERNS[p]).join(" + "),
    m.equipment.length ? m.equipment.map((e) => labelOf(EQUIPMENT, e)).join(", ") : m.load ? "Own implement" : "Bodyweight",
    labelOf(LEVELS, m.skill),
  ];
  if (m.unit !== "reps") parts.push(labelOf(UNITS, m.unit));
  return parts.join(" · ");
}
