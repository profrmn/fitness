// Training goals and target areas.
//
// A goal (what the plan is for) shapes the rep schemes, set counts, rest, the split between
// the strength block and the MetCon, and the MetCon style. Target areas (where to put the
// extra work) bias lift, accessory and MetCon selection. Pure data plus a few helpers: the
// generator reads `profileFor(goal)` instead of branching on goal ids.

export const GOALS = [
  { id: "muscle", label: "Build Muscle", hint: "Hypertrophy: 3–4×8–12, more accessory volume, short finishers" },
  { id: "fatloss", label: "Lose Fat", hint: "Metabolic: dense, longer MetCons, full-body circuits, brisk pace" },
  { id: "lean", label: "Get Lean", hint: "Recomp: hypertrophy-range lifts, crisp MetCons, extra core" },
  { id: "strength", label: "Strength & Power", hint: "Heavy 5×5 / 5×3 lifts, full rest, short high-output MetCons" },
  { id: "fitness", label: "Overall Fitness", hint: "Balanced strength, engine, gymnastics and conditioning" },
];

export const DEFAULT_GOAL = "fitness";
export const GOAL_IDS = GOALS.map((g) => g.id);

export const TARGETS = [
  { id: "legs", label: "Legs & Glutes" },
  { id: "arms", label: "Arms & Shoulders" },
  { id: "chestback", label: "Chest & Back" },
  { id: "core", label: "Core" },
  { id: "cardio", label: "Cardio / Engine" },
];

export const TARGET_IDS = TARGETS.map((t) => t.id);
export const MAX_TARGETS = 3;
export const BALANCED_LABEL = "Balanced / Full Body";

export const goalLabel = (id) => (GOALS.find((g) => g.id === id) || GOALS[GOALS.length - 1]).label;
export const targetLabel = (id) => (TARGETS.find((t) => t.id === id) || {}).label || String(id);

export function normalizeGoal(goal) {
  return GOAL_IDS.includes(goal) ? goal : DEFAULT_GOAL;
}

// Known ids only, no repeats, at most MAX_TARGETS (the first ones win).
export function normalizeTargets(targets) {
  if (!Array.isArray(targets)) return [];
  return [...new Set(targets.filter((t) => TARGET_IDS.includes(t)))].slice(0, MAX_TARGETS);
}

// Toggle one target on or off. When already full, the oldest pick drops out so a tap
// always does something.
export function toggleTarget(targets, id) {
  const cur = normalizeTargets(targets);
  if (cur.includes(id)) return cur.filter((t) => t !== id);
  return [...cur, id].slice(-MAX_TARGETS);
}

export function targetsSummary(targets) {
  const list = normalizeTargets(targets);
  return list.length ? list.map(targetLabel).join(" · ") : BALANCED_LABEL;
}

// What a stored plan or workout was built for. Records saved before goals existed have
// neither field and read as an overall-fitness, balanced plan.
export function goalInfo(rec) {
  const o = (rec && rec.options) || {};
  const goal = normalizeGoal(o.goal);
  const targets = normalizeTargets(o.targets);
  return { goal, goalLabel: goalLabel(goal), targets, targetLabels: targets.map(targetLabel), targetsText: targetsSummary(targets) };
}

// ---------------------------------------------------------------- body areas

const PATTERN_AREAS = {
  squat: ["legs"],
  hinge: ["legs"],
  lunge: ["legs"],
  plyo: ["legs", "cardio"],
  "push-v": ["arms"],
  "push-h": ["chestback"],
  "pull-v": ["chestback", "arms"],
  "pull-h": ["chestback"],
  olympic: [],
  core: ["core"],
  carry: ["core", "arms"],
  mono: ["cardio"],
};

export function areasOf(m) {
  if (m.areas && m.areas.length) return m.areas;
  const out = new Set();
  m.patterns.forEach((p) => (PATTERN_AREAS[p] || []).forEach((a) => out.add(a)));
  return [...out];
}

// Patterns that train a target area (used to widen the lift pool of a full-body day).
export function patternsFor(targets) {
  const want = new Set(targets);
  return Object.keys(PATTERN_AREAS).filter((p) => PATTERN_AREAS[p].some((a) => want.has(a)));
}

// Weight multiplier for a movement given the chosen targets: the more of the chosen areas
// it trains the bigger the boost; movements that train none are nudged down a little so
// the targets show up without removing pattern variety.
export function targetBoost(m, targets, { gain = 2, floor = 0.85 } = {}) {
  if (!targets || !targets.length) return 1;
  const areas = areasOf(m);
  const hits = targets.filter((t) => areas.includes(t)).length;
  return hits ? 1 + (gain * hits) / targets.length : floor;
}

// ---------------------------------------------------------------- profiles
//
// lift:    barbell and implement/bodyweight rep schemes. `null` keeps the original
//          (overall fitness) scheme untouched.
// acc:     accessory superset: rounds, reps by intensity, rest, extra accessory, core count.
// metcon:  format weights, extra movements per round, density, modality weights, load factor.

const FITNESS = {
  mainShare: 0.45,
  lift: null,
  acc: { rounds: 3, reps: { 1: 12, 2: 10, 3: 8 }, rest: "Rest 60 s between rounds. Smooth, controlled reps.", extra: false, cores: 1 },
  metcon: { formats: {}, gates: {}, extraMoves: 0, util: 0, modality: {}, load: 1, patternBoost: {}, cue: "" },
};

export const PROFILES = {
  fitness: FITNESS,
  muscle: {
    mainShare: 0.6,
    lift: {
      sets: [3, 4],
      bbReps: { 1: 12, 2: 10, 3: 8 },
      bbPct: { 12: 65, 10: 70, 8: 75, 6: 80 },
      pctStep: 2.5,
      pctMax: 85,
      rest: "rest 90 s",
      tempo: ", 3-s lowering",
      looseReps: { 1: 12, 2: 10, 3: 8 },
      bodyReps: { 1: 10, 2: 12, 3: 12 },
      rpe: { 1: 7, 2: 8, 3: 8 },
    },
    acc: {
      rounds: 4,
      reps: { 1: 12, 2: 12, 3: 10 },
      rest: "Rest 45–60 s between rounds. Chase the pump, control the lowering.",
      extra: true,
      cores: 1,
    },
    metcon: {
      formats: { amrap: 1, fortime: 1.4, emom: 1.5, intervals: 0.4, chipper: 0.2 },
      gates: {},
      extraMoves: 0,
      util: -0.03,
      modality: { W: 1.15 },
      load: 0.95,
      patternBoost: {},
      cue: "Finisher: short and hard, then log it and stretch what you just trained.",
    },
  },
  fatloss: {
    mainShare: 0.3,
    lift: {
      sets: [3, 3],
      bbReps: { 1: 12, 2: 12, 3: 10 },
      bbPct: { 12: 65, 10: 70, 8: 75, 6: 80 },
      pctStep: 2.5,
      pctMax: 80,
      rest: "rest 60 s",
      tempo: "",
      looseReps: { 1: 15, 2: 12, 3: 12 },
      bodyReps: { 1: 12, 2: 15, 3: 15 },
      rpe: { 1: 6, 2: 7, 3: 8 },
    },
    acc: { rounds: 3, reps: { 1: 12, 2: 15, 3: 15 }, rest: "Rest 30–45 s between rounds. Keep the heart rate up.", extra: false, cores: 1 },
    metcon: {
      formats: { amrap: 1.2, fortime: 1, emom: 0.4, intervals: 1.8, chipper: 1.6 },
      gates: { intervals: 10, chipper: 12 },
      extraMoves: 1,
      util: 0.07,
      modality: { M: 1.6, W: 1.1 },
      load: 0.9,
      patternBoost: { squat: 1.3, hinge: 1.3, olympic: 1.3, "push-v": 1.2, "pull-h": 1.2, lunge: 1.2, core: 0.6 },
      cue: "Metabolic day: keep moving, short planned breaks, never stand around.",
    },
  },
  lean: {
    mainShare: 0.5,
    lift: {
      sets: [3, 4],
      bbReps: { 1: 10, 2: 8, 3: 6 },
      bbPct: { 12: 65, 10: 70, 8: 75, 6: 80 },
      pctStep: 2.5,
      pctMax: 85,
      rest: "rest 75 s",
      tempo: ", controlled lowering",
      looseReps: { 1: 12, 2: 10, 3: 8 },
      bodyReps: { 1: 10, 2: 12, 3: 12 },
      rpe: { 1: 6, 2: 7, 3: 8 },
    },
    acc: {
      rounds: 3,
      reps: { 1: 12, 2: 12, 3: 10 },
      rest: "Rest 45 s between rounds. Crisp reps, then straight into the core work.",
      extra: false,
      cores: 2,
    },
    metcon: {
      formats: { amrap: 1, fortime: 1.2, emom: 1.3, intervals: 1.3, chipper: 0.6 },
      gates: {},
      extraMoves: 0,
      util: 0.02,
      modality: { G: 1.2, M: 1.1 },
      load: 0.95,
      patternBoost: { core: 1.6 },
      cue: "Crisp and athletic: sharp reps, even pace, finish with the core.",
    },
  },
  strength: {
    mainShare: 0.6,
    lift: {
      sets: [4, 5],
      pctBase: { 1: 72, 2: 80, 3: 85 },
      pctStep: 5,
      pctMax: 92,
      rest: "rest 3 min",
      tempo: ", explosive up",
      looseReps: { 1: 6, 2: 5, 3: 5 },
      bodyReps: { 1: 5, 2: 6, 3: 8 },
      rpe: { 1: 7, 2: 8, 3: 9 },
    },
    acc: { rounds: 3, reps: { 1: 8, 2: 6, 3: 6 }, rest: "Rest 90 s between rounds. Heavy and tight, no grinding.", extra: false, cores: 1 },
    metcon: {
      formats: { amrap: 0.7, fortime: 1.3, emom: 1.6, intervals: 1, chipper: 0.2 },
      gates: { emom: 6 },
      extraMoves: -1,
      util: 0,
      modality: { W: 1.4, M: 0.8 },
      load: 1,
      patternBoost: {},
      cue: "Short, heavy-ish and fast: quality reps, then recover fully.",
    },
  },
};

export const profileFor = (goal) => PROFILES[normalizeGoal(goal)];

// Effective strength share of the working time. A cardio target moves minutes to the MetCon.
export function mainShare(goal, targets = []) {
  const base = profileFor(goal).mainShare;
  return targets.includes("cardio") ? Math.max(0.3, base - 0.08) : base;
}
