import { createRng, deriveSeed, hashSeed, newSeed } from "./rng";
import { ALL_EQUIPMENT, DRILLS, STRETCHES, isAvailable, primaryPattern } from "./movements";
import { formatItem, formatQty, niceQty, scaledLoad } from "./format";
import { buildDb } from "./custom";
import { WOD_NAMES } from "./names";
import { DEFAULT_GOAL, mainShare, normalizeGoal, normalizeTargets, patternsFor, profileFor, targetBoost } from "./goals";

export const DURATIONS = [30, 45, 60];

export const FOCI = [
  { id: "full", label: "Full body" },
  { id: "upper", label: "Upper" },
  { id: "lower", label: "Lower" },
  { id: "engine", label: "Engine" },
  { id: "gymnastics", label: "Gymnastics" },
];

export const INTENSITIES = [
  { id: 1, label: "Easy", hint: "RPE 5–6, smooth" },
  { id: 2, label: "Moderate", hint: "RPE 7–8, steady" },
  { id: 3, label: "Hard", hint: "RPE 8–9, push" },
];

export const LEVELS = [
  { id: 1, label: "Beginner" },
  { id: 2, label: "Intermediate" },
  { id: 3, label: "Advanced" },
];

export const DEFAULT_OPTIONS = {
  duration: 45,
  focus: "full",
  intensity: 2,
  level: 2,
  equipment: ALL_EQUIPMENT,
  smallSpace: false,
  cooldown: true,
  goal: DEFAULT_GOAL,
  targets: [],
};

const LOAD_FACTOR = { 1: 0.7, 2: 0.85, 3: 1 };
// Seconds of work per movement per round (AMRAP / For Time / Intervals).
const CHUNK_SEC = { 1: 25, 2: 35, 3: 45 };
// Seconds of work inside each EMOM minute.
const EMOM_WORK = { 1: 30, 2: 38, 3: 45 };
// Share of a For Time cap the work should fill.
const UTIL = { 1: 0.7, 2: 0.8, 3: 0.88 };
const TRANSITION_SEC = 5;

const INTENSITY_CUE = {
  1: "Easy day: smooth, nose-breathing pace. Leave 3+ reps in the tank every set.",
  2: "Steady and strong: hard but repeatable rounds. Break sets early, rest briefly.",
  3: "Push it: go unbroken where you can and keep breaks short and planned.",
};

const FOCUS_PATTERNS = {
  full: { strength: ["squat", "hinge", "olympic", "push-v"], metcon: null },
  upper: {
    strength: ["push-v", "push-h", "pull-v", "pull-h"],
    metcon: ["push-v", "push-h", "pull-v", "pull-h", "olympic", "mono", "core"],
  },
  lower: {
    strength: ["squat", "hinge", "lunge"],
    metcon: ["squat", "hinge", "lunge", "plyo", "olympic", "mono"],
  },
  engine: { strength: [], metcon: ["mono", "plyo"] },
  gymnastics: { strength: [], metcon: ["pull-v", "push-v", "core", "push-h", "plyo", "lunge"] },
};

const SEED_KEY = { warm: "warm", str: "main", skill: "main", wod: "wod", acc: "acc", cool: "cool" };

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
const labelOf = (list, id) => (list.find((x) => x.id === id) || {}).label || String(id);

export function normalizeOptions(o = {}) {
  const opts = { ...DEFAULT_OPTIONS, ...o };
  opts.duration = clamp(Math.round(Number(opts.duration) || 45), 20, 90);
  opts.intensity = clamp(Math.round(Number(opts.intensity) || 2), 1, 3);
  opts.level = clamp(Math.round(Number(opts.level) || 2), 1, 3);
  if (!FOCUS_PATTERNS[opts.focus]) opts.focus = "full";
  opts.equipment = (opts.equipment || []).filter((e) => ALL_EQUIPMENT.includes(e));
  opts.smallSpace = opts.smallSpace === true;
  opts.cooldown = opts.cooldown !== false;
  opts.goal = normalizeGoal(opts.goal);
  opts.targets = normalizeTargets(opts.targets);
  opts.custom = Array.isArray(opts.custom) ? opts.custom.filter((x) => x && typeof x === "object") : [];
  opts.disabled = Array.isArray(opts.disabled) ? opts.disabled.filter((x) => typeof x === "string") : [];
  return opts;
}

// Minutes per section. Warm-up and cooldown are fixed by duration; the remainder
// is split between the main block and the MetCon.
export function budget(opts) {
  const d = opts.duration;
  const warm = d <= 30 ? 6 : d <= 45 ? 8 : 10;
  const cool = opts.cooldown ? (d <= 30 ? 4 : d <= 45 ? 5 : 7) : 0;
  const rest = d - warm - cool;
  if (opts.focus === "engine") {
    const acc = d >= 45 ? Math.round(rest * 0.25) : 0;
    return { warm, main: 0, wod: rest - acc, acc, cool };
  }
  const main = Math.round(rest * mainShare(opts.goal, opts.targets));
  return { warm, main, wod: rest - main, acc: 0, cool };
}

// Movements the generator may pick for these options: built-ins the user hasn't hidden
// plus their custom movements, filtered by equipment, skill level and, in small-space
// mode (a hotel room), by whether the movement needs room to travel or lands hard.
export function movementPool(opts, db = buildDb(opts)) {
  const equip = new Set(opts.equipment);
  return db.list.filter((m) => m.skill <= opts.level && isAvailable(m, equip) && !(opts.smallSpace && m.space === "large"));
}

const STRENGTH_PATTERN_WEIGHT = {
  full: { squat: 3, hinge: 3, olympic: 2, "push-v": 1.5 },
};

function implementWeight(m) {
  if (m.equipment.includes("barbell")) return 15;
  if (m.load) return 2;
  return 1;
}

// ---------------------------------------------------------------- strength

function goalScheme(lift, intensity, sets, prog, g) {
  const barbell = lift.load && lift.load.kind === "bb";
  const side = lift.perSide ? "/side" : "";
  const step = prog.step || 0;
  const rpe = Math.min(9, g.rpe[intensity] + Math.min(step, 1));
  if (barbell) {
    let reps;
    let pct;
    if (g.pctBase) {
      pct = Math.min(g.pctMax, g.pctBase[intensity] + step * g.pctStep);
      reps = pct < 80 ? 5 : pct < 86 ? 3 : pct < 90 ? 2 : 1;
    } else {
      reps = g.bbReps[intensity];
      pct = Math.min(g.pctMax, g.bbPct[reps] + step * g.pctStep);
    }
    let n = clamp(sets, g.sets[0], g.sets[1]);
    if (g.pctBase && reps >= 3) n = Math.max(n, 5);
    return { text: `${n}×${reps} @ ${pct}% 1RM (RPE ${rpe})${g.tempo}, ${g.rest}`, pct, sets: n, reps };
  }
  const base = (lift.load ? g.looseReps : g.bodyReps)[intensity];
  const reps = clamp(base + (lift.load ? -step : step), 3, lift.max);
  const n = clamp(sets, g.sets[0], g.sets[1]);
  return { text: `${n}×${reps}${side} @ RPE ${rpe}${g.tempo}, ${g.rest}`, rpe, sets: n, reps };
}

export function strengthScheme(lift, intensity, sets, rng, prog = {}, goal = DEFAULT_GOAL) {
  const barbell = lift.load && lift.load.kind === "bb";
  const side = lift.perSide ? "/side" : "";
  const style = rng.pick(["straight", "climb", "top"]);

  if (prog.deload) {
    return barbell
      ? { text: "3×5 @ 60% 1RM: fast, perfect reps", pct: 60, sets: 3, reps: 5 }
      : { text: `3×8${side} @ RPE 5–6, easy tempo`, rpe: 5, sets: 3, reps: 8 };
  }
  const g = profileFor(goal).lift;
  if (prog.test && g && !g.pctBase && barbell) {
    return { text: "Work up to a heavy set of 8 (RPE 9), then 2×8 @ 85% of that load", pct: 90, sets: 3, reps: 8 };
  }
  if (prog.test) {
    return barbell
      ? { text: "Build to a heavy single over 6–8 sets (RPE 9), then 1×3 @ 85% of it", pct: 95, sets: 8, reps: 1 }
      : { text: `1 max-quality set${side} (stop 1 rep shy of failure), then 2 sets at 70% of those reps`, rpe: 9, sets: 3, reps: 0 };
  }

  if (g) return goalScheme(lift, intensity, sets, prog, g);

  const step = prog.step || 0;
  if (barbell) {
    const pct = Math.min(92, { 1: 65, 2: 75, 3: 82 }[intensity] + step * 5);
    const reps = pct < 72 ? 5 : pct < 79 ? 4 : pct < 84 ? 3 : pct < 89 ? 2 : 1;
    const rpe = pct < 70 ? 6 : pct < 78 ? 7 : pct < 84 ? 8 : 9;
    let text;
    if (style === "climb" && sets >= 4) text = `${sets}×${reps}, climbing ${pct - 10}% → ${pct}% 1RM (top set RPE ${rpe})`;
    else if (style === "top" && intensity === 3 && sets >= 4)
      text = `Build to a heavy ${reps} (RPE ${rpe + 1 > 9 ? 9 : rpe + 1}), then ${sets - 2}×${reps} @ ${pct}% 1RM`;
    else text = `${sets}×${reps} @ ${pct}% 1RM (RPE ${rpe}), rest 2 min`;
    return { text, pct, sets, reps };
  }

  const bodyweight = !lift.load;
  const baseReps = bodyweight ? { 1: 8, 2: 10, 3: 12 }[intensity] : { 1: 10, 2: 8, 3: 6 }[intensity];
  const reps = clamp(baseReps + (bodyweight ? step : -step), 3, lift.max);
  const rpe = { 1: 6, 2: 7, 3: 8 }[intensity] + Math.min(step, 1);
  const tempo = intensity === 1 || style === "climb" ? ", 3-s lowering" : "";
  return {
    text: `${sets}×${reps}${side} @ RPE ${rpe}${tempo}, rest 90 s`,
    rpe,
    sets,
    reps,
  };
}

function buildStrength(ctx, rng, extras) {
  const { opts, pool, b, avoid } = ctx;
  const goal = profileFor(opts.goal);
  const targets = opts.targets || [];
  let wanted = FOCUS_PATTERNS[opts.focus].strength;
  if (opts.focus === "full" && targets.length) {
    wanted = [...new Set([...wanted, ...patternsFor(targets).filter((p) => !["core", "mono", "plyo", "carry"].includes(p))])];
  }
  const strengthPool = pool.filter((m) => m.roles.includes("strength"));
  let cands = strengthPool.filter((m) => wanted.includes(primaryPattern(m)));
  if (!cands.length) cands = strengthPool;
  const notAvoided = cands.filter((m) => !avoid.has(primaryPattern(m)));
  if (notAvoided.length) cands = notAvoided;
  const loaded = cands.filter((m) => m.load);
  if (loaded.length >= 2) cands = loaded;
  if (!cands.length) return null;

  const patternWeight = STRENGTH_PATTERN_WEIGHT[opts.focus] || {};
  const locked = extras.liftId && strengthPool.find((m) => m.id === extras.liftId);
  const lift =
    locked || rng.weighted(cands, (m) => implementWeight(m) * (patternWeight[primaryPattern(m)] || 1) * targetBoost(m, targets, { gain: 2.5 }));

  const withAccessory = b.main >= 18;
  const primaryMinutes = withAccessory ? b.main - 8 : b.main;
  const sets = clamp(Math.round(primaryMinutes / 2.5), 3, 6);

  const lifts = [];
  const patterns = [primaryPattern(lift)];
  let accessory = null;
  let accessory2 = null;
  let core = null;
  let core2 = null;
  if (withAccessory) {
    const accPool = pool.filter(
      (m) =>
        m.roles.includes("accessory") && m.unit === "reps" && primaryPattern(m) !== primaryPattern(lift) && primaryPattern(m) !== "core",
    );
    const pullFirst = ["push-v", "push-h", "squat", "olympic"].includes(primaryPattern(lift));
    const accWeight = (m) => {
      const p = primaryPattern(m);
      let w = targets.length ? 1.5 : wanted.includes(p) ? 3 : 1;
      if (pullFirst && p.startsWith("pull")) w *= 2;
      return w * targetBoost(m, targets, { gain: 6, floor: 0.6 });
    };
    accessory = rng.weighted(accPool, accWeight);
    const corePool = pool.filter((m) => m.roles.includes("core") && m.unit !== "m");
    core = rng.weighted(corePool, () => 1);
    const liftTargets = targets.filter((t) => t !== "core" && t !== "cardio");
    if (accessory && (goal.acc.extra || liftTargets.length)) {
      accessory2 = rng.weighted(
        accPool.filter((m) => m !== accessory && primaryPattern(m) !== primaryPattern(accessory)),
        accWeight,
      );
    }
    if (core && (goal.acc.cores > 1 || targets.includes("core"))) {
      core2 = rng.weighted(
        corePool.filter((m) => m !== core),
        () => 1,
      );
    }
    if (accessory) patterns.push(primaryPattern(accessory));
    if (accessory2) patterns.push(primaryPattern(accessory2));
  }

  const scheme = strengthScheme(lift, opts.intensity, sets, rng, extras.progression, opts.goal);
  lifts.push({
    name: lift.name,
    text: scheme.text,
    cue: lift.cue,
    movement: lift.id,
    pct: scheme.pct,
    sets: scheme.sets,
    reps: scheme.reps,
  });

  if (accessory || core) {
    const accReps = goal.acc.reps[opts.intensity];
    const holdSec = { 1: 30, 2: 40, 3: 45 }[opts.intensity];
    const items = [];
    [accessory, accessory2].filter(Boolean).forEach((a) => {
      const reps = clamp(accReps, a.min, a.max);
      items.push(`${formatQty(reps, a)}, ${a.load ? "moderate load" : "controlled"}`);
    });
    [core, core2].filter(Boolean).forEach((c) => {
      items.push(formatQty(c.unit === "sec" ? holdSec : clamp(accReps + 4, c.min, c.max), c));
    });
    lifts.push({
      name: `Accessory superset · ${goal.acc.rounds} rounds`,
      items,
      cue: goal.acc.rest,
    });
  }

  return {
    id: "str",
    kind: "lifts",
    title: "Strength",
    meta: `${b.main} min`,
    minutes: b.main,
    cue: lift.load ? "Warm up to your working weight. Every rep should look the same." : "Own every rep. Slow lowering, full range.",
    lifts,
    log: { field: "anchor", label: "Weights used (all sets)" },
    avoid: [primaryPattern(lift)],
    patterns,
    movements: [lift, accessory, accessory2, core, core2].filter(Boolean).map((m) => m.id),
  };
}

function buildSkill(ctx, rng) {
  const { opts, pool, b, avoid } = ctx;
  const skills = pool.filter((m) => m.roles.includes("skill"));
  if (!skills.length) return null;
  const preferred = skills.filter((m) => !avoid.has(primaryPattern(m)));
  const src = preferred.length ? preferred : skills;
  const first = rng.weighted(src, (m) => (["pull-v", "push-v"].includes(primaryPattern(m)) ? 3 : 1) * m.skill);
  const rest = src.filter((m) => m !== first && primaryPattern(m) !== primaryPattern(first));
  const second = rng.weighted(rest.length ? rest : src.filter((m) => m !== first), (m) => m.skill) || null;
  const moves = [first, second].filter(Boolean);
  const minutes = Math.max(6, Math.floor(b.main / 2) * 2);
  const qty = (m) =>
    m.unit === "sec"
      ? niceQty({ 1: 20, 2: 30, 3: 40 }[opts.intensity], "sec", m)
      : niceQty((EMOM_WORK[opts.intensity] * 0.6) / m.pace, "reps", m);
  const labels = moves.length === 2 ? ["Odd minutes", "Even minutes"] : ["Every minute"];
  return {
    id: "skill",
    kind: "lifts",
    title: "Gymnastics skill",
    meta: `${b.main} min`,
    minutes: b.main,
    cue: "Quality over quantity: stop every set 1–2 reps before your form slips.",
    lifts: [
      {
        name: `EMOM ${minutes} min`,
        items: moves.map((m, i) => `${labels[i]}: ${formatQty(qty(m), m)}`),
        cue: moves
          .map((m) => (m.scale ? `${m.name}: ${m.scale}` : ""))
          .filter(Boolean)
          .join(" · "),
      },
    ],
    log: { field: "skill", label: "Reps / holds achieved" },
    avoid: moves.map(primaryPattern),
    patterns: moves.map(primaryPattern),
    movements: moves.map((m) => m.id),
  };
}

function buildMain(ctx, seed, extras) {
  if (!ctx.b.main) return null;
  const rng = createRng(seed);
  if (ctx.opts.focus === "gymnastics") {
    return buildSkill(ctx, rng) || buildStrength(ctx, rng, extras);
  }
  return buildStrength(ctx, rng, extras);
}

// ---------------------------------------------------------------- metcon

const FORMATS = ["amrap", "fortime", "emom", "intervals", "chipper"];

function formatWeight(f, focus, min, mc = profileFor().metcon) {
  const engine = focus === "engine";
  const gate = (def) => mc.gates[f] || def;
  let w;
  switch (f) {
    case "amrap":
      w = engine ? 1 : 3;
      break;
    case "fortime":
      w = engine ? 1 : 3;
      break;
    case "emom":
      w = min >= gate(8) ? 2 : 0;
      break;
    case "intervals":
      w = engine ? 5 : min >= gate(14) ? 1.5 : 0;
      break;
    case "chipper":
      w = min >= gate(15) ? (engine ? 0.5 : 1) : 0;
      break;
    default:
      w = 0;
  }
  return w * (mc.formats[f] === undefined ? 1 : mc.formats[f]);
}

export function pickBalanced(ctx, rng, count) {
  const { opts, pool, avoid } = ctx;
  const engine = opts.focus === "engine";
  const focusPats = FOCUS_PATTERNS[opts.focus].metcon;
  const mc = profileFor(opts.goal).metcon;
  const cands = pool.filter((m) => m.roles.includes("metcon"));
  const chosen = [];
  const usedPrimary = new Set();
  const usedAll = new Set();
  const modCount = { W: 0, G: 0, M: 0 };
  let monoCount = 0;
  let barbellCount = 0;

  const weight = (m, i) => {
    const p = primaryPattern(m);
    let w = m.weight;
    if (focusPats) w *= focusPats.includes(p) ? 3 : 0.4;
    w *= (mc.modality[m.modality] || 1) * (mc.patternBoost[p] || 1) * targetBoost(m, opts.targets, { gain: 1.6 });
    if (engine && m.modality === "M") w *= 3;
    if (opts.focus === "gymnastics" && m.modality === "G") w *= 2.5;
    if (m.patterns.some((x) => usedAll.has(x))) w *= 0.35;
    if (modCount[m.modality] >= 2) w *= 0.25;
    if (m.equipment.includes("barbell") && barbellCount >= 1) w *= 0.35;
    if (i === count - 1 && count >= 3 && modCount.M === 0 && m.modality === "M") w *= 2;
    return w;
  };

  for (let i = 0; i < count; i++) {
    const strict = cands.filter((m) => {
      if (chosen.includes(m)) return false;
      const p = primaryPattern(m);
      if (avoid.has(p)) return false;
      if (p === "mono") return monoCount < (engine ? 2 : 1);
      return !usedPrimary.has(p);
    });
    const relaxed = cands.filter((m) => !chosen.includes(m) && (primaryPattern(m) === "mono" || !usedPrimary.has(primaryPattern(m))));
    const pickFrom = strict.length ? strict : relaxed.length ? relaxed : cands.filter((m) => !chosen.includes(m));
    const m = rng.weighted(pickFrom, (x) => weight(x, i));
    if (!m) break;
    chosen.push(m);
    usedPrimary.add(primaryPattern(m));
    m.patterns.forEach((p) => usedAll.add(p));
    modCount[m.modality]++;
    if (primaryPattern(m) === "mono") monoCount++;
    if (m.equipment.includes("barbell")) barbellCount++;
  }
  return chosen;
}

function buildMetcon(ctx, seed) {
  const { opts, b, db } = ctx;
  const rng = createRng(seed);
  const k = opts.intensity;
  const mc = profileFor(opts.goal).metcon;
  const factor = LOAD_FACTOR[k] * mc.load;
  const util = UTIL[k] + mc.util;
  let min = b.wod;

  const style = rng.weighted(FORMATS, (f) => formatWeight(f, opts.focus, min, mc));
  let count =
    style === "chipper" ? rng.int(4, 5) : style === "fortime" || style === "intervals" ? rng.int(2, 3) : rng.int(2, min <= 10 ? 3 : 4);
  if (mc.extraMoves) count = clamp(count + mc.extraMoves, 2, style === "chipper" ? 6 : 5);
  if (style === "emom") count = Math.min(count, Math.floor(min / 2));
  const workMin = rng.pick([2, 3, 4]);
  const name = rng.pick(WOD_NAMES);
  const moves = pickBalanced(ctx, rng, count);
  count = moves.length;
  if (!count) return null;

  const make = (m, sec) => ({ id: m.id, qty: niceQty(sec / m.pace, m.unit, m), load: scaledLoad(m.load, factor) });
  const roundSec = (items) => items.reduce((s, it) => s + it.qty * db.byId[it.id].pace + TRANSITION_SEC, 0);

  let items;
  let format;
  let lines;
  let score;
  let rounds = null;
  let estSec;
  let cue = mc.cue ? `${INTENSITY_CUE[k]} ${mc.cue}` : INTENSITY_CUE[k];

  if (style === "amrap") {
    items = moves.map((m) => make(m, CHUNK_SEC[k]));
    format = `AMRAP ${min}`;
    lines = items.map((it) => formatItem(it, db.byId[it.id]));
    estSec = min * 60;
    rounds = Math.max(1, Math.round((estSec * util) / roundSec(items)));
    score = "Rounds + reps";
    cue = `${cue} Target: about ${rounds} rounds.`;
  } else if (style === "fortime") {
    const target = min * 60 * util;
    const base = moves.map((m) => make(m, CHUNK_SEC[k]));
    rounds = clamp(Math.round(target / roundSec(base)), 2, 10);
    const perRound = target / rounds - TRANSITION_SEC * count;
    const share = perRound / moves.length;
    items = moves.map((m) => make(m, Math.max(8, share)));
    format = "FOR TIME";
    lines = [`${rounds} rounds:`, ...items.map((it) => formatItem(it, db.byId[it.id]))];
    estSec = rounds * roundSec(items);
    score = "Time (or reps at the cap)";
  } else if (style === "emom") {
    min = Math.max(count * 2, Math.floor(min / count) * count);
    items = moves.map((m) => make(m, EMOM_WORK[k]));
    format = `EMOM ${min}`;
    lines = items.map((it, i) => `Min ${i + 1}: ${formatItem(it, db.byId[it.id])}`);
    rounds = min / count;
    estSec = min * 60;
    score = "Rounds completed with all reps";
    cue = `${cue} ${rounds} rounds. Finish each minute with 15–30 s to breathe.`;
  } else if (style === "intervals") {
    let work = Math.min(workMin, Math.max(2, Math.floor(min / 3)));
    const rest = work >= 4 ? 2 : 1;
    rounds = Math.floor((min + rest) / (work + rest));
    while (rounds < 3 && work > 2) {
      work -= 1;
      rounds = Math.floor((min + rest) / (work + rest));
    }
    min = rounds * work + (rounds - 1) * rest;
    items = moves.map((m) => make(m, CHUNK_SEC[k] * 0.8));
    format = `${rounds} × ${work}:00`;
    lines = [`${work} min AMRAP, ${rest} min rest:`, ...items.map((it) => formatItem(it, db.byId[it.id]))];
    estSec = rounds * work * 60;
    score = "Total rounds across all intervals";
    cue = `${cue} Hold the same pace in every interval.`;
  } else {
    const target = min * 60 * util;
    const share = target / count - TRANSITION_SEC;
    items = moves.map((m) => make(m, share));
    format = "CHIPPER";
    lines = ["For time, once through:", ...items.map((it) => formatItem(it, db.byId[it.id]))];
    rounds = 1;
    estSec = roundSec(items);
    score = "Time (or reps at the cap)";
  }

  const cap = style === "fortime" || style === "chipper" ? min : null;
  const scale = moves
    .filter((m) => m.scale)
    .map((m) => `${m.name}: ${m.scale}`)
    .join(" · ");

  return {
    id: "wod",
    kind: "wod",
    title: "MetCon",
    style,
    format,
    name,
    lines,
    scale,
    cue,
    score,
    cap,
    rounds,
    minutes: min,
    meta: cap ? `${min} min cap` : `${min} min`,
    estSec: Math.round(estSec),
    items,
    patterns: moves.map(primaryPattern),
    movements: moves.map((m) => m.id),
  };
}

// ---------------------------------------------------------------- accessory (engine days)

function buildAccessory(ctx, seed) {
  const { opts, pool, b } = ctx;
  if (!b.acc) return null;
  const rng = createRng(seed);
  const corePool = pool.filter((m) => m.roles.includes("core") && primaryPattern(m) === "core");
  const otherPool = pool.filter(
    (m) => (m.roles.includes("accessory") || m.roles.includes("core")) && primaryPattern(m) !== "core" && m.unit !== "sec",
  );
  const a = rng.weighted(
    otherPool,
    (m) => (["pull-h", "carry", "hinge"].includes(primaryPattern(m)) ? 3 : 1) * targetBoost(m, opts.targets, { gain: 3 }),
  );
  const c = rng.weighted(corePool, () => 1);
  const moves = [a, c].filter(Boolean);
  const rounds = clamp(Math.floor(b.acc / 3.5), 2, 4);
  const qty = (m) => {
    if (m.unit === "sec") return { 1: 20, 2: 30, 3: 40 }[opts.intensity];
    if (m.unit === "m") return { 1: 40, 2: 60, 3: 80 }[opts.intensity];
    return clamp({ 1: 10, 2: 12, 3: 15 }[opts.intensity], m.min, m.max);
  };
  return {
    id: "acc",
    kind: "lifts",
    title: "Core & accessory",
    meta: `${b.acc} min`,
    minutes: b.acc,
    lifts: [
      {
        name: `${rounds} rounds, not for time`,
        items: moves.map((m) => {
          const load = scaledLoad(m.load, LOAD_FACTOR[opts.intensity]);
          return formatItem({ qty: qty(m), load }, m);
        }),
        cue: "Rest 45–60 s between rounds. Breathe through the nose.",
      },
    ],
    patterns: moves.map(primaryPattern),
    movements: moves.map((m) => m.id),
  };
}

// ---------------------------------------------------------------- warm-up / cooldown

const PRIMERS = { row: "row", bike: "bike", run: "jog", "single-under": "jump rope" };

function monoFor(ctx, wod, rng) {
  const used = wod
    ? wod.items
        .map((it) => ctx.db.byId[it.id])
        .filter(Boolean)
        .find((m) => PRIMERS[m.id] && m.unit !== "reps") : null;
  if (used) return used;
  const machines = ctx.pool.filter((m) => ["row", "bike", "run"].includes(m.id));
  const rope = ctx.pool.filter((m) => m.id === "single-under");
  const pool = machines.length ? machines : rope;
  return pool.length ? rng.pick(pool) : null;
}

// Custom movements tagged warm-up / cooldown. Built-in prep work is the DRILLS and
// STRETCHES text above, so these lists are empty unless the user added their own.
const prepPool = (ctx, role) => ctx.pool.filter((m) => m.roles.includes(role));

function prepItem(m, role) {
  const warm = role === "warmup";
  let qty;
  if (m.unit === "sec") qty = warm ? (m.perSide ? 20 : 30) : m.perSide ? 45 : 60;
  else if (m.unit === "m") qty = primaryPattern(m) === "mono" ? 200 : 20;
  else if (m.unit === "cal") qty = warm ? 5 : 10;
  else qty = m.perSide ? 6 : 10;
  qty = clamp(qty, m.min, m.max);
  return `${formatQty(qty, m)}${m.load ? ", light" : warm ? "" : ", easy"}`;
}

// Drills that need a PVC pipe, a band or a bar; skipped when there is no gear to hand.
const GEAR_DRILL = /\b(PVC|band|empty-bar)\b/i;

function drillsFor(ctx, pattern) {
  const all = DRILLS[pattern];
  if (ctx.opts.equipment.length && !ctx.opts.smallSpace) return all;
  const bare = all.filter((d) => !GEAR_DRILL.test(d));
  return bare.length ? bare : all;
}

function buildWarmup(ctx, seed, { main, wod }) {
  const { b } = ctx;
  const rng = createRng(seed);
  const mono = monoFor(ctx, wod, rng);
  const primer = Math.max(2, Math.round(b.warm * 0.35));
  const items = [
    mono
      ? `${primer} min easy ${PRIMERS[mono.id]}, building the pace each minute`
      : ctx.opts.smallSpace
        ? `${primer} min: alternate 30 s jumping jacks and 30 s high knees in place, easy`
        : `${primer} min: alternate 30 s jumping jacks and 30 s shuttle runs, easy`,
  ];
  const patterns = [...new Set([...(main ? main.patterns : []), ...(wod ? wod.patterns : [])])].filter((p) => DRILLS[p]);
  const mine = prepPool(ctx, "warmup");
  const usedMine = new Set();
  const drills = patterns.slice(0, 3).map((p) => {
    const own = mine.filter((m) => primaryPattern(m) === p && !usedMine.has(m));
    const stock = drillsFor(ctx, p);
    if (!own.length) return rng.pick(stock);
    const pick = rng.weighted([...stock, ...own], (x) => (typeof x === "string" ? 1 : 2));
    if (typeof pick === "string") return pick;
    usedMine.add(pick);
    return prepItem(pick, "warmup");
  });
  const spare = mine.filter((m) => !usedMine.has(m));
  if (spare.length && drills.length < 4) {
    const extra = rng.pick(spare);
    usedMine.add(extra);
    drills.push(prepItem(extra, "warmup"));
  }
  if (drills.length < 3) drills.push("5 inchworms with a push-up");
  items.push(`${b.warm >= 8 ? 3 : 2} rounds: ${drills.join(" · ")}`);
  if (main && main.id === "str") {
    const lift = main.lifts[0];
    items.push(`Build-up: 3–4 ramping sets of ${lift.name}, finishing near your first working set`);
  } else if (main) {
    items.push("Skill primer: 2 easy sets of each skill movement, focus on positions");
  }
  if (wod) items.push("1 easy round of the MetCon movements at light load, then rest 1–2 min");
  return {
    id: "warm",
    kind: "list",
    title: "Warm-up",
    meta: `${b.warm} min`,
    minutes: b.warm,
    items,
    movements: [...(mono ? [mono.id] : []), ...[...usedMine].map((m) => m.id)],
  };
}

function buildCooldown(ctx, seed, { main, wod, acc }) {
  const { b } = ctx;
  if (!b.cool) return null;
  const rng = createRng(seed);
  const mono = monoFor(ctx, wod, rng);
  const patterns = [...new Set([...(wod ? wod.patterns : []), ...(main ? main.patterns : []), ...(acc ? acc.patterns : [])])].filter(
    (p) => STRETCHES[p],
  );
  const stretches = rng
    .shuffle(patterns)
    .slice(0, b.cool >= 6 ? 3 : 2)
    .map((p) => STRETCHES[p]);
  const mine = prepPool(ctx, "cooldown");
  const own = mine.length ? rng.pick(mine) : null;
  if (own) stretches.push(prepItem(own, "cooldown"));
  return {
    id: "cool",
    kind: "list",
    title: "Cooldown",
    meta: `${b.cool} min`,
    minutes: b.cool,
    items: [
      `${Math.min(3, b.cool - 1)} min easy ${mono && mono.unit !== "reps" ? PRIMERS[mono.id] : "walk"}, bring the heart rate down`,
      ...stretches,
      "Log your result and how it felt.",
    ],
    movements: own ? [own.id] : [],
  };
}

// ---------------------------------------------------------------- assembly

function makeCtx(opts, db, avoid = []) {
  return { opts, db, pool: movementPool(opts, db), b: budget(opts), avoid: new Set(avoid) };
}

function assemble(opts, seeds, extras, prev = {}, only = null) {
  const regen = (key) => !only || only === key;
  const db = buildDb(opts);
  const main = regen("main") ? buildMain(makeCtx(opts, db, prev.wod && only ? prev.wod.patterns : []), seeds.main, extras) : prev.main || null;
  const wod = regen("wod") ? buildMetcon(makeCtx(opts, db, main ? main.avoid : []), seeds.wod) : prev.wod || null;
  const acc = regen("acc") ? buildAccessory(makeCtx(opts, db, wod ? wod.patterns : []), seeds.acc) : prev.acc || null;
  const ctx = makeCtx(opts, db);
  const glue = !only || only === "main" || only === "wod";
  const warm = glue || only === "warm" ? buildWarmup(ctx, seeds.warm, { main, wod }) : prev.warm;
  const cool = glue || only === "cool" || only === "acc" ? buildCooldown(ctx, seeds.cool, { main, wod, acc }) : prev.cool;
  const sections = [warm, main, wod, acc, cool].filter(Boolean);
  return {
    seeds,
    options: opts,
    extras,
    title: wod ? wod.name : "Workout",
    subtitle: `${opts.duration} min · ${labelOf(FOCI, opts.focus)} · ${labelOf(INTENSITIES, opts.intensity)}`,
    minutes: sections.reduce((s, x) => s + (x.minutes || 0), 0),
    sections,
  };
}

export function generateWorkout(options = {}, seed = newSeed(), extras = {}) {
  const opts = normalizeOptions(options);
  const s = hashSeed(seed);
  const seeds = {
    main: deriveSeed(s, "main"),
    wod: deriveSeed(s, "wod"),
    acc: deriveSeed(s, "acc"),
    warm: deriveSeed(s, "warm"),
    cool: deriveSeed(s, "cool"),
  };
  return { seed: s, ...assemble(opts, seeds, extras) };
}

// `library` ({ custom, disabled }) lets a reroll use the movement list as it is now,
// e.g. after the user deleted a custom movement or hid a built-in.
export function regenerateSection(workout, sectionId, seed = newSeed(), library = null) {
  const key = SEED_KEY[sectionId];
  if (!key) return workout;
  const prev = {};
  workout.sections.forEach((sec) => {
    prev[SEED_KEY[sec.id]] = sec;
  });
  const seeds = { ...workout.seeds, [key]: hashSeed(seed) };
  const opts = normalizeOptions(library ? { ...workout.options, custom: library.custom, disabled: library.disabled } : workout.options);
  return { ...workout, ...assemble(opts, seeds, workout.extras || {}, prev, key) };
}

export function usedMovementIds(workout) {
  const ids = new Set();
  workout.sections.forEach((sec) => (sec.movements || []).forEach((id) => ids.add(id)));
  return [...ids];
}
