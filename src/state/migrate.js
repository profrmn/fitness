import { DEFAULT_OPTIONS } from "../generator/generator";
import { toMovement } from "../generator/custom";
import { MOVEMENT_BY_ID } from "../generator/movements";
import { normalizeGoal, normalizeTargets } from "../generator/goals";

export const STORE_KEY = "forge:v2:state";
export const LEGACY_KEY = "plan-v5.1:state";
export const BASE_PLAN = "base";

export const EMPTY = {
  version: 2,
  week: 1,
  session: "S1",
  done: {},
  logs: {},
  checkin: {},
  activePlan: BASE_PLAN,
  plans: {},
  positions: {},
  library: [],
  draft: null,
  customMovements: [],
  disabledMovements: [],
  genPrefs: { ...DEFAULT_OPTIONS, planWeeks: 8, planCardio: true },
  themePref: "dark",
  kneeSubs: false,
  migratedFrom: null,
};

const isObj = (x) => !!x && typeof x === "object" && !Array.isArray(x);

function parse(raw) {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw);
    return isObj(v) ? v : null;
  } catch {
    return null;
  }
}

function sanitize(s) {
  const out = { ...EMPTY, ...s };
  out.week = Number.isInteger(out.week) && out.week > 0 ? out.week : 1;
  out.session = typeof out.session === "string" ? out.session : "S1";
  ["done", "logs", "checkin", "plans", "positions"].forEach((k) => {
    if (!isObj(out[k])) out[k] = {};
  });
  if (!Array.isArray(out.library)) out.library = [];
  if (!isObj(out.draft)) out.draft = null;
  out.customMovements = Array.isArray(out.customMovements) ? out.customMovements.filter((r) => toMovement(r)) : [];
  out.disabledMovements = Array.isArray(out.disabledMovements)
    ? [...new Set(out.disabledMovements.filter((id) => typeof id === "string" && MOVEMENT_BY_ID[id]))]
    : [];
  out.genPrefs = { ...EMPTY.genPrefs, ...(isObj(s.genPrefs) ? s.genPrefs : {}) };
  out.genPrefs.goal = normalizeGoal(out.genPrefs.goal);
  out.genPrefs.targets = normalizeTargets(out.genPrefs.targets);
  out.kneeSubs = out.kneeSubs === true;
  if (out.activePlan !== BASE_PLAN && !out.plans[out.activePlan]) out.activePlan = BASE_PLAN;
  if (!["dark", "light", "system"].includes(out.themePref)) out.themePref = "dark";
  return out;
}

// Current-format data wins. Otherwise v5.1 data ({ week, session, done, logs, checkin })
// is imported as-is: its keys (`w1:S1:wod`, `w1:S1:wod:result`, `w1:bw`) are still the
// keys the base plan uses, so every tick and log carries over. The legacy key itself is
// never written or removed.
export function migrate(rawCurrent, rawLegacy) {
  const current = parse(rawCurrent);
  if (current) return sanitize(current);
  const legacy = parse(rawLegacy);
  if (legacy) {
    const { week, session, done, logs, checkin } = legacy;
    return sanitize({ week, session, done, logs, checkin, migratedFrom: LEGACY_KEY });
  }
  return sanitize({});
}

// Each plan remembers its own week/session so switching plans doesn't lose your place.
export function switchPlan(s, id) {
  const target = id === BASE_PLAN || s.plans[id] ? id : BASE_PLAN;
  const positions = { ...s.positions, [s.activePlan]: { week: s.week, session: s.session } };
  const pos = positions[target] || { week: 1, session: "S1" };
  return { ...s, positions, activePlan: target, week: pos.week, session: pos.session };
}

export const progressKey = (planId, week, session, id) => `${planId && planId !== BASE_PLAN ? `${planId}|` : ""}w${week}:${session}:${id}`;
