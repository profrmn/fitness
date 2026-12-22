// Search and filter logic for the Movements browser.

import { EQUIPMENT } from "./movements";

export const BODYWEIGHT_FILTER = "bodyweight";

// Kettlebell leads so it stays visible without scrolling on a phone.
export const EQUIPMENT_FILTERS = [
  ...EQUIPMENT.filter((e) => e.id === "kettlebell"),
  { id: BODYWEIGHT_FILTER, label: "Bodyweight" },
  ...EQUIPMENT.filter((e) => e.id !== "kettlebell"),
];

const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

// Names abbreviate these ("KB Swing") or leave them out ("Turkish Get-up").
const ALIASES = { kettlebell: "kettlebells kb", dumbbell: "dumbbells db" };

function matchesQuery(m, query) {
  const name = norm(m.name);
  if (name.includes(norm(query))) return true;
  const text = [name, ...m.equipment.map((e) => ALIASES[e] || "")].join(" ");
  return query
    .split(/\s+/)
    .map(norm)
    .filter(Boolean)
    .every((word) => text.includes(word));
}

function matchesEquipment(m, equipment) {
  if (equipment === BODYWEIGHT_FILTER) return !m.equipment.length;
  return m.equipment.includes(equipment);
}

// Every filter is optional; the ones that are set must all match.
export function filterMovements(list, { query = "", pattern = null, equipment = null } = {}) {
  return list.filter(
    (m) => matchesQuery(m, query) && (!pattern || m.patterns.includes(pattern)) && (!equipment || matchesEquipment(m, equipment)),
  );
}
