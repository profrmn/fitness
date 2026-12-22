// User-defined movements and hidden built-ins.
//
// A custom movement is stored exactly as the user entered it (a "record") and turned
// into the same shape as a built-in movement by `toMovement`, so every generator rule
// (equipment, skill level, pattern balance, roles, pace, load scaling) applies to it.

import { ALL_EQUIPMENT, MOVEMENTS, PATTERNS, defineMovement } from "./movements";

export const ROLES = [
  { id: "strength", label: "Strength lift", hint: "Main lift of the session" },
  { id: "metcon", label: "MetCon", hint: "Conditioning piece" },
  { id: "skill", label: "Gymnastics skill", hint: "EMOM skill practice" },
  { id: "accessory", label: "Accessory", hint: "Superset after the lift" },
  { id: "core", label: "Core", hint: "Core and accessory work" },
  { id: "warmup", label: "Warm-up", hint: "Prep drills" },
  { id: "cooldown", label: "Cooldown", hint: "Stretch / easy finisher" },
];

export const MODALITIES = [
  { id: "W", label: "Weightlifting" },
  { id: "G", label: "Bodyweight" },
  { id: "M", label: "Cardio" },
];

export const UNITS = [
  { id: "reps", label: "Reps" },
  { id: "cal", label: "Calories" },
  { id: "m", label: "Metres" },
  { id: "sec", label: "Seconds" },
];

// Seconds per unit at a sustainable MetCon pace.
export const PACES = {
  reps: [
    { id: "fast", label: "Fast", sec: 1.2, hint: "≈1 s per rep, like air squats" },
    { id: "steady", label: "Steady", sec: 2.5, hint: "≈2.5 s per rep, like wall balls" },
    { id: "slow", label: "Slow", sec: 4, hint: "≈4 s per rep, like burpee box jumps" },
    { id: "grind", label: "Very slow", sec: 8, hint: "≈8 s per rep, like rope climbs" },
  ],
  cal: [
    { id: "fast", label: "Fast", sec: 3, hint: "≈3 s per calorie, like a bike sprint" },
    { id: "steady", label: "Steady", sec: 4, hint: "≈4 s per calorie, like rowing" },
    { id: "slow", label: "Slow", sec: 5.5, hint: "≈5.5 s per calorie, like a ski erg" },
  ],
  m: [
    { id: "fast", label: "Fast", sec: 0.3, hint: "≈0.3 s per metre, like running" },
    { id: "steady", label: "Steady", sec: 0.6, hint: "≈0.6 s per metre, like a farmer carry" },
    { id: "slow", label: "Slow", sec: 1.2, hint: "≈1.2 s per metre, like a sled push" },
  ],
  sec: [{ id: "hold", label: "Real time", sec: 1, hint: "Holds and timed efforts" }],
};

export const LOAD_KINDS = [
  { id: "bb", label: "Barbell" },
  { id: "db", label: "1 dumbbell" },
  { id: "db2", label: "2 dumbbells" },
  { id: "kb", label: "1 kettlebell" },
  { id: "kb2", label: "2 kettlebells" },
  { id: "other", label: "Other implement" },
];

export const NAME_MAX = 40;
export const FAVORITE_WEIGHT = 2.5;
const ROLE_IDS = ROLES.map((r) => r.id);
const UNIT_IDS = UNITS.map((u) => u.id);
const LOAD_IDS = LOAD_KINDS.map((k) => k.id);

const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);
const nameKey = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

export function pluralize(name) {
  if (/s$/i.test(name)) return name;
  if (/(x|ch|sh)$/i.test(name)) return `${name}es`;
  if (/[^aeiou]y$/i.test(name)) return `${name.slice(0, -1)}ies`;
  return `${name}s`;
}

export const defaultPace = (unit) => (PACES[unit] || PACES.reps)[PACES[unit] && PACES[unit].length > 1 ? 1 : 0].sec;

// Sensible modality for the picked tags, used until the user picks one themselves.
export function suggestModality({ patterns = [], equipment = [] }) {
  if (patterns[0] === "mono") return "M";
  if (equipment.some((e) => ["barbell", "dumbbell", "kettlebell"].includes(e))) return "W";
  return "G";
}

export function emptyDraft() {
  return {
    name: "",
    equipment: [],
    patterns: [],
    modality: null,
    skill: 1,
    roles: ["metcon"],
    unit: "reps",
    pace: defaultPace("reps"),
    perSide: false,
    favorite: false,
    loadKind: null,
    loadMen: "",
    loadWomen: "",
    scale: "",
    cue: "",
  };
}

export function recordToDraft(rec) {
  return {
    ...emptyDraft(),
    ...rec,
    modality: rec.modality || null,
    loadKind: rec.load ? rec.load.kind : null,
    loadMen: rec.load ? String(rec.load.kg[0]) : "",
    loadWomen: rec.load ? String(rec.load.kg[1]) : "",
  };
}

const num = (v) => {
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? n : NaN;
};

// Returns { ok, errors } where errors maps a field name to a message.
// `existing` is the list of custom records; `excludeId` is the record being edited.
export function validateDraft(draft, existing = [], excludeId = null) {
  const errors = {};
  const name = String(draft.name || "").trim();
  if (!name) errors.name = "Give the movement a name.";
  else if (name.length < 2) errors.name = "Use at least 2 characters.";
  else if (name.length > NAME_MAX) errors.name = `Keep it under ${NAME_MAX} characters.`;
  else {
    const key = nameKey(name);
    const builtIn = MOVEMENTS.find((m) => nameKey(m.name) === key || nameKey(m.many) === key);
    const mine = existing.find((r) => r.id !== excludeId && (nameKey(r.name) === key || nameKey(pluralize(r.name)) === key));
    // A built-in added in an app update may share a name the user already took.
    const current = existing.find((r) => r.id === excludeId);
    const keepsName = !!current && nameKey(current.name) === key;
    if (builtIn && !keepsName) errors.name = `"${builtIn.name}" is already in the built-in list.`;
    else if (mine) errors.name = `You already have "${mine.name}".`;
  }
  const patterns = draft.patterns || [];
  if (!patterns.length) errors.patterns = "Pick at least one movement pattern.";
  else if (patterns.length > 2 || patterns.some((p) => !PATTERNS[p])) errors.patterns = "Pick one or two patterns.";
  const roles = draft.roles || [];
  if (!roles.length) errors.roles = "Pick where the generator may use it.";
  if (!UNIT_IDS.includes(draft.unit)) errors.unit = "Pick how it is measured.";
  if (!(num(draft.pace) > 0)) errors.pace = "Pick a pace.";
  if (draft.loadKind) {
    const men = num(draft.loadMen);
    const women = draft.loadWomen === "" ? men : num(draft.loadWomen);
    if (!(men > 0 && men <= 400) || !(women > 0 && women <= 400)) errors.load = "Enter a load between 0 and 400 kg, or pick No load.";
  }
  return { ok: !Object.keys(errors).length, errors };
}

const slug = (name) => nameKey(name).slice(0, 16) || "move";

// Draft (form state) -> stored record. Assumes validateDraft passed.
export function draftToRecord(draft, { id, now = Date.now() } = {}) {
  const name = String(draft.name).trim().replace(/\s+/g, " ");
  const men = num(draft.loadMen);
  const women = draft.loadWomen === "" ? men : num(draft.loadWomen);
  const unit = draft.unit;
  return {
    id: id || `custom-${slug(name)}-${now.toString(36)}`,
    name,
    equipment: ALL_EQUIPMENT.filter((e) => (draft.equipment || []).includes(e)),
    patterns: draft.patterns.slice(0, 2),
    modality: draft.modality || suggestModality(draft),
    skill: [1, 2, 3].includes(draft.skill) ? draft.skill : 1,
    roles: ROLE_IDS.filter((r) => draft.roles.includes(r)),
    unit,
    pace: num(draft.pace),
    perSide: (unit === "reps" || unit === "sec") && !!draft.perSide,
    favorite: !!draft.favorite,
    load: draft.loadKind ? { kind: draft.loadKind, kg: [men, women] } : null,
    scale: String(draft.scale || "").trim(),
    cue: String(draft.cue || "").trim(),
    createdAt: draft.createdAt || now,
    updatedAt: now,
  };
}

// Stored record -> engine movement. Returns null for anything malformed so a broken
// record can never crash generation.
export function toMovement(rec) {
  if (!isObj(rec) || typeof rec.id !== "string" || typeof rec.name !== "string" || !rec.name.trim()) return null;
  const patterns = (Array.isArray(rec.patterns) ? rec.patterns : []).filter((p) => PATTERNS[p]).slice(0, 2);
  const roles = (Array.isArray(rec.roles) ? rec.roles : []).filter((r) => ROLE_IDS.includes(r));
  if (!patterns.length || !roles.length) return null;
  const unit = UNIT_IDS.includes(rec.unit) ? rec.unit : "reps";
  const pace = Number(rec.pace) > 0 ? Number(rec.pace) : defaultPace(unit);
  const load =
    isObj(rec.load) && LOAD_IDS.includes(rec.load.kind) && Array.isArray(rec.load.kg) && rec.load.kg.every((x) => Number(x) > 0)
      ? { kind: rec.load.kind, kg: rec.load.kg.slice(0, 2).map(Number) }
      : null;
  const name = rec.name.trim();
  return defineMovement(rec.id, name, {
    many: unit === "reps" ? pluralize(name) : name,
    patterns,
    modality: ["W", "G", "M"].includes(rec.modality) ? rec.modality : suggestModality({ patterns, equipment: rec.equipment || [] }),
    equipment: (Array.isArray(rec.equipment) ? rec.equipment : []).filter((e) => ALL_EQUIPMENT.includes(e)),
    skill: [1, 2, 3].includes(rec.skill) ? rec.skill : 1,
    roles,
    unit,
    pace,
    load,
    perSide: !!rec.perSide,
    weight: rec.favorite ? FAVORITE_WEIGHT : 1,
    scale: typeof rec.scale === "string" ? rec.scale : "",
    cue: typeof rec.cue === "string" ? rec.cue : "",
    custom: true,
  });
}

// The movement database for one generation request: built-ins minus the ones the user
// hid, plus their custom movements.
export function buildDb({ custom = [], disabled = [] } = {}) {
  const off = new Set(disabled);
  const list = MOVEMENTS.filter((m) => !off.has(m.id));
  const seen = new Set(MOVEMENTS.map((m) => m.id));
  (custom || []).forEach((rec) => {
    const m = toMovement(rec);
    if (m && !seen.has(m.id)) {
      seen.add(m.id);
      list.push(m);
    }
  });
  return { list, byId: Object.fromEntries(list.map((m) => [m.id, m])) };
}
