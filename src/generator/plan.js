import { FOCI, generateWorkout, normalizeOptions } from "./generator";
import { deriveSeed, hashSeed, newSeed } from "./rng";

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
    usedBlocks[block] = BLOCKS[block];
    let step = 0;
    for (let j = i - 1; j >= 0 && layout[j] === block; j--) step++;
    const progression = block === "D" ? { deload: true } : block === "T" ? { test: true } : { step };
    const lockBlock = block === "D" ? "A" : block === "T" ? (layout.includes("B") ? "B" : "A") : block;
    const intensity = block === "D" ? 1 : block === "B" ? clamp(opts.intensity + (step >= 1 ? 1 : 0), 1, 3) : opts.intensity;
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
  return {
    id: `plan-${s.toString(36)}`,
    seed: s,
    name: `${layout.length}-week ${focusLabel.toLowerCase()} plan`,
    options: opts,
    plan: {
      blocks: usedBlocks,
      sessionNames: Object.fromEntries(sessions.map((x) => [x.key, x.name])),
      mainSessions: sessions.filter((x) => !x.cardio).map((x) => x.key),
      weeks: planWeeks,
    },
  };
}
