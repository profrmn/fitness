import { FOCI, generateWorkout, normalizeOptions } from "./generator";
import { deriveSeed, hashSeed, newSeed } from "./rng";
import { DEFAULT_GOAL, goalLabel } from "./goals";

export const PLAN_LENGTHS = [4, 6, 8];

const LAYOUTS = {
  4: ["A", "A", "A", "D"],
  6: ["A", "A", "A", "D", "B", "B"],
  8: ["A", "A", "A", "D", "B", "B", "B", "T"],
};

const BLOCKS = {
  A: { n: "Block 1 · Build", d: "Groove positions and bank quality volume. Strength climbs about 5% a week." },
  D: { n: "Deload", d: "Volume and intensity drop. Move well, sleep, recover, then come back stronger." },
  B: { n: "Block 2 · Push", d: "Heavier strength and denser MetCons. Same lifts, more load." },
  T: { n: "Test week", d: "Build to heavy singles and push the MetCons. Log everything." },
};

// Block copy that says what the block does for the chosen goal. Deload is the same for all.
const GOAL_BLOCKS = {
  muscle: {
    A: {
      n: "Block 1 · Volume",
      d: "3–4 sets of 8–12 with a slow lowering and extra accessory work. Add a little load when every rep is clean.",
    },
    B: { n: "Block 2 · Overload", d: "Same lifts, heavier and fewer reps per set. Accessories stay high-volume; finishers stay short." },
    T: { n: "Test week", d: "Rep PRs: work up to a heavy set of 8 and beat last block's weights. Log everything." },
  },
  fatloss: {
    A: { n: "Block 1 · Engine", d: "Longer, denser MetCons and full-body circuits. Lifts are light enough to keep rest short." },
    B: { n: "Block 2 · Burn", d: "More rounds, more intervals, less standing around. Same movements, brisker pace." },
    T: { n: "Test week", d: "Retest your benchmark MetCons and your best rep sets. Log everything." },
  },
  lean: {
    A: { n: "Block 1 · Shape", d: "Hypertrophy-range lifts, crisp MetCons and extra core work. Keep reps sharp and even." },
    B: { n: "Block 2 · Sharpen", d: "Heavier sets, denser finishers. Same lifts, a little more load." },
    T: { n: "Test week", d: "Rep PRs on your main lifts and a benchmark MetCon. Log everything." },
  },
  strength: {
    A: { n: "Block 1 · Base", d: "5×5 and 5×3 work at moderate-heavy loads with full rest. Strength climbs about 5% a week." },
    B: { n: "Block 2 · Heavy", d: "Heavier triples and doubles, short high-output MetCons. Same lifts, more load." },
    T: { n: "Test week", d: "Build to heavy singles and push the MetCons. Log everything." },
  },
};

const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

function sessionLayout(opts, cardio) {
  const third = opts.focus === "gymnastics" ? "gymnastics" : "full";
  const label = (FOCI.find((f) => f.id === third) || {}).label;
  const list = [
    { key: "S1", focus: "lower", name: "S1 · Lower" },
    { key: "S2", focus: "upper", name: "S2 · Upper" },
    { key: "S3", focus: third, name: `S3 · ${label}` },
  ];
  if (cardio) list.push({ key: "C", focus: "engine", name: "Cardio", cardio: true });
  return list;
}

export function generatePlan({ weeks = 8, options = {}, seed = newSeed(), cardio = true } = {}) {
  const opts = normalizeOptions(options);
  const layout = LAYOUTS[weeks] || LAYOUTS[8];
  const s = hashSeed(seed);
  const sessions = sessionLayout(opts, cardio);
  const locks = {};
  const usedBlocks = {};

  const planWeeks = layout.map((block, i) => {
    const week = i + 1;
    usedBlocks[block] = (GOAL_BLOCKS[opts.goal] || {})[block] || BLOCKS[block];
    let step = 0;
    for (let j = i - 1; j >= 0 && layout[j] === block; j--) step++;
    const progression = block === "D" ? { deload: true } : block === "T" ? { test: true } : { step };
    const lockBlock = block === "D" ? "A" : block === "T" ? (layout.includes("B") ? "B" : "A") : block;
    const intensity =
      block === "D" ? 1 : block === "B" ? clamp(opts.intensity + (opts.goal === "strength" || step >= 1 ? 1 : 0), 1, 3) : opts.intensity;
    const duration = block === "D" ? Math.max(30, opts.duration - 15) : opts.duration;

    const out = {};
    sessions.forEach((sess) => {
      const lockKey = `${lockBlock}:${sess.key}`;
      const workout = generateWorkout(
        {
          ...opts,
          focus: sess.focus,
          intensity: sess.cardio ? Math.min(intensity, 2) : intensity,
          duration: sess.cardio ? Math.min(duration, 45) : duration,
        },
        deriveSeed(s, `w${week}:${sess.key}`),
        { liftId: locks[lockKey], progression },
      );
      const str = workout.sections.find((x) => x.id === "str");
      if (str && !locks[lockKey]) locks[lockKey] = str.lifts[0].movement;
      out[sess.key] = workout.sections;
    });
    return { week, block, sessions: out };
  });

  const focusLabel = (FOCI.find((f) => f.id === opts.focus) || {}).label;
  const custom = opts.goal !== DEFAULT_GOAL || opts.targets.length > 0;
  return {
    id: `plan-${s.toString(36)}`,
    seed: s,
    name: `${layout.length}-week ${(custom ? goalLabel(opts.goal) : focusLabel).toLowerCase()} plan`,
    options: opts,
    plan: {
      blocks: usedBlocks,
      sessionNames: Object.fromEntries(sessions.map((x) => [x.key, x.name])),
      mainSessions: sessions.filter((x) => !x.cardio).map((x) => x.key),
      weeks: planWeeks,
    },
  };
}
