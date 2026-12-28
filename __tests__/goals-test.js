import {
  ALL_EQUIPMENT,
  BALANCED_LABEL,
  DEFAULT_OPTIONS,
  GOALS,
  MAX_TARGETS,
  MOVEMENT_BY_ID,
  PRESETS,
  TARGETS,
  areasOf,
  budget,
  generatePlan,
  generateWorkout,
  goalInfo,
  normalizeGoal,
  normalizeOptions,
  normalizeTargets,
  regenerateSection,
  strengthScheme,
  targetsSummary,
  toggleTarget,
} from "../src/generator";
import { createRng } from "../src/generator/rng";
import { EMPTY, migrate } from "../src/state/migrate";

const SEEDS = Array.from({ length: 50 }, (_, i) => 100 + i * 977);
const GOAL_IDS = GOALS.map((g) => g.id);
const section = (w, id) => w.sections.find((s) => s.id === id);
const avg = (list) => list.reduce((a, b) => a + b, 0) / list.length;
const preset = (id) => PRESETS.find((p) => p.id === id).options;

const work = (opts, fn, seeds = SEEDS) => seeds.map((seed) => fn(generateWorkout({ duration: 60, focus: "full", ...opts }, seed)));

describe("goal and target options", () => {
  test("five goals and five target areas with descriptions", () => {
    expect(GOAL_IDS).toEqual(["muscle", "fatloss", "lean", "strength", "fitness"]);
    GOALS.forEach((g) => expect(g.hint.length).toBeGreaterThan(10));
    expect(TARGETS.map((t) => t.id)).toEqual(["legs", "arms", "chestback", "core", "cardio"]);
  });

  test("defaults are overall fitness with balanced targets", () => {
    expect(DEFAULT_OPTIONS.goal).toBe("fitness");
    expect(DEFAULT_OPTIONS.targets).toEqual([]);
    expect(normalizeOptions({}).goal).toBe("fitness");
    expect(targetsSummary([])).toBe(BALANCED_LABEL);
  });

  test("unknown goals fall back and targets are cleaned", () => {
    expect(normalizeGoal("bulk")).toBe("fitness");
    expect(normalizeGoal("muscle")).toBe("muscle");
    expect(normalizeTargets("legs")).toEqual([]);
    expect(normalizeTargets(["legs", "legs", "nope", "arms", "core", "cardio"])).toEqual(["legs", "arms", "core"]);
    expect(normalizeOptions({ goal: 5, targets: ["x"] })).toMatchObject({ goal: "fitness", targets: [] });
  });

  test("toggleTarget adds, removes and drops the oldest when full", () => {
    expect(toggleTarget([], "legs")).toEqual(["legs"]);
    expect(toggleTarget(["legs"], "legs")).toEqual([]);
    expect(toggleTarget(["legs", "arms", "core"], "cardio")).toEqual(["arms", "core", "cardio"]);
    expect(toggleTarget(["legs", "arms", "core"], "cardio")).toHaveLength(MAX_TARGETS);
  });

  test("every built-in trains at least one area, custom areas win", () => {
    Object.values(MOVEMENT_BY_ID).forEach((m) => expect(areasOf(m).length > 0 || m.patterns[0] === "olympic").toBe(true));
    expect(areasOf(MOVEMENT_BY_ID["db-curl"])).toEqual(["arms"]);
    expect(areasOf(MOVEMENT_BY_ID["bb-back-squat"])).toEqual(["legs"]);
    expect(areasOf(MOVEMENT_BY_ID["pull-up"])).toContain("chestback");
  });
});

describe("goals change the programming", () => {
  test("Build Muscle uses 3–4 sets of 8–12 with a slow lowering", () => {
    const lifts = work({ goal: "muscle", focus: "lower" }, (w) => section(w, "str").lifts[0]);
    lifts.forEach((l) => {
      expect(l.sets).toBeGreaterThanOrEqual(3);
      expect(l.sets).toBeLessThanOrEqual(4);
      expect(l.reps).toBeGreaterThanOrEqual(8);
      expect(l.reps).toBeLessThanOrEqual(12);
      expect(l.text).toMatch(/lowering/);
    });
  });

  test("Strength & Power uses heavy 5×5 / 5×3 style sets with long rest", () => {
    const lifts = work({ goal: "strength", focus: "lower" }, (w) => section(w, "str").lifts[0]);
    lifts.forEach((l) => {
      expect(l.sets).toBeGreaterThanOrEqual(4);
      expect(l.sets).toBeLessThanOrEqual(5);
      expect(l.reps).toBeLessThanOrEqual(6);
      expect(l.text).toMatch(/rest 3 min/);
    });
    const barbell = lifts.filter((l) => MOVEMENT_BY_ID[l.movement].load?.kind === "bb");
    expect(barbell.length).toBeGreaterThan(0);
    barbell.forEach((l) => expect(l.reps).toBeLessThanOrEqual(5));
  });

  test("rep ranges separate the goals", () => {
    const meanReps = (goal) => avg(work({ goal, focus: "lower" }, (w) => section(w, "str").lifts[0].reps));
    expect(meanReps("strength")).toBeLessThan(meanReps("lean"));
    expect(meanReps("lean")).toBeLessThan(meanReps("muscle"));
    expect(meanReps("muscle")).toBeLessThanOrEqual(meanReps("fatloss"));
    expect(meanReps("fatloss")).toBeGreaterThanOrEqual(10);
    expect(meanReps("fitness")).toBeLessThan(meanReps("muscle"));
  });

  test("barbell percentages climb with the week for every goal and the test week changes shape", () => {
    const lift = MOVEMENT_BY_ID["bb-back-squat"];
    GOAL_IDS.forEach((goal) => {
      const rng = () => createRng(5);
      const w0 = strengthScheme(lift, 2, 4, rng(), { step: 0 }, goal);
      const w2 = strengthScheme(lift, 2, 4, rng(), { step: 2 }, goal);
      expect(w2.pct).toBeGreaterThan(w0.pct);
      expect(strengthScheme(lift, 2, 4, rng(), { deload: true }, goal).text).toMatch(/60%/);
    });
    const test = (goal) => strengthScheme(lift, 2, 4, createRng(5), { test: true }, goal).text;
    expect(test("muscle")).toMatch(/set of 8/);
    expect(test("strength")).toMatch(/heavy single/);
    expect(test("fitness")).toMatch(/heavy single/);
  });

  test("strength share of the session: muscle and strength > lean > fitness > fat loss", () => {
    const main = (goal) => budget(normalizeOptions({ duration: 60, goal })).main;
    expect(main("muscle")).toBeGreaterThan(main("fitness"));
    expect(main("strength")).toBeGreaterThan(main("fitness"));
    expect(main("lean")).toBeGreaterThan(main("fitness"));
    expect(main("fitness")).toBeGreaterThan(main("fatloss"));
  });

  test("Lose Fat has the longest, densest MetCons with more movements and intervals", () => {
    const stat = (goal) => {
      const wods = work({ goal }, (w) => section(w, "wod"));
      return {
        minutes: avg(wods.map((x) => x.minutes)),
        moves: avg(wods.map((x) => x.items.length)),
        interval: wods.filter((x) => ["intervals", "chipper"].includes(x.style)).length / wods.length,
        emom: wods.filter((x) => x.style === "emom").length / wods.length,
      };
    };
    const fat = stat("fatloss");
    const fit = stat("fitness");
    const muscle = stat("muscle");
    const strength = stat("strength");
    expect(fat.minutes).toBeGreaterThan(fit.minutes + 3);
    expect(fit.minutes).toBeGreaterThan(muscle.minutes);
    expect(fat.moves).toBeGreaterThan(fit.moves + 0.5);
    expect(strength.moves).toBeLessThan(fit.moves);
    expect(fat.interval).toBeGreaterThan(muscle.interval + 0.2);
    expect(fat.interval).toBeGreaterThan(fit.interval);
    expect(strength.minutes).toBeLessThan(fit.minutes - 4);
  });

  test("Build Muscle adds accessory volume: more rounds and a second accessory", () => {
    const acc = (goal) => work({ goal, duration: 60 }, (w) => section(w, "str").lifts[1]);
    acc("muscle").forEach((a) => {
      expect(a.name).toMatch(/4 rounds/);
      expect(a.items.length).toBeGreaterThanOrEqual(3);
    });
    expect(avg(acc("muscle").map((a) => a.items.length))).toBeGreaterThan(avg(acc("fitness").map((a) => a.items.length)));
    acc("lean").forEach((a) => expect(a.items.length).toBeGreaterThanOrEqual(3));
  });

  test("goal cues reach the MetCon", () => {
    const cue = (goal) => section(generateWorkout({ duration: 45, goal }, 7), "wod").cue;
    expect(cue("fatloss")).toMatch(/Metabolic/);
    expect(cue("strength")).toMatch(/heavy-ish/);
    expect(cue("fitness")).not.toMatch(/Metabolic|Finisher|Crisp/);
  });

  test("Overall Fitness stays balanced: strength, engine and gymnastics all show up", () => {
    const mods = new Set();
    work({ goal: "fitness" }, (w) => section(w, "wod").movements.forEach((id) => mods.add(MOVEMENT_BY_ID[id].modality)));
    expect([...mods].sort()).toEqual(["G", "M", "W"]);
  });
});

describe("target areas bias the plan", () => {
  const SHARE_SEEDS = SEEDS.slice(0, 25);
  // Share of strength, accessory and MetCon movements that train `area` across whole plans.
  const share = (area, options) => {
    let n = 0;
    let hit = 0;
    SHARE_SEEDS.forEach((seed) => {
      const { plan } = generatePlan({ weeks: 4, seed, options });
      plan.weeks.forEach((w) =>
        Object.values(w.sessions).forEach((secs) =>
          secs
            .filter((s) => ["str", "wod", "acc"].includes(s.id))
            .forEach((s) =>
              (s.movements || []).forEach((id) => {
                n++;
                if (areasOf(MOVEMENT_BY_ID[id]).includes(area)) hit++;
              }),
            ),
        ),
      );
    });
    return hit / n;
  };

  test.each([
    ["legs", 0.08],
    ["arms", 0.08],
    ["chestback", 0.08],
    ["core", 0.05],
    ["cardio", 0.05],
  ])("%s target raises that area's share of the plan", (area, margin) => {
    expect(share(area, { targets: [area] })).toBeGreaterThan(share(area, {}) + margin);
  });

  test("works together with a goal", () => {
    expect(share("legs", { goal: "muscle", targets: ["legs"] })).toBeGreaterThan(share("legs", { goal: "muscle" }) + 0.08);
    expect(share("arms", { goal: "fatloss", targets: ["arms"] })).toBeGreaterThan(share("arms", { goal: "fatloss" }) + 0.05);
  });

  test("two targets both gain", () => {
    const both = { targets: ["legs", "arms"] };
    expect(share("legs", both)).toBeGreaterThan(share("legs", {}) + 0.03);
    expect(share("arms", both)).toBeGreaterThan(share("arms", {}) + 0.05);
  });

  test("Arms & Shoulders brings arm accessories; Core adds a second core move", () => {
    const names = new Set();
    SHARE_SEEDS.forEach((seed) => {
      const w = generateWorkout({ duration: 60, focus: "full", targets: ["arms"] }, seed);
      (section(w, "str").movements || []).forEach((id) => names.add(id));
    });
    expect(["db-curl", "db-lateral-raise", "db-triceps-extension", "box-dip"].some((id) => names.has(id))).toBe(true);
    const core = work({ targets: ["core"] }, (w) => section(w, "str").lifts[1].items.length);
    const plain = work({}, (w) => section(w, "str").lifts[1].items.length);
    expect(avg(core)).toBeGreaterThan(avg(plain));
  });

  test("a Cardio target moves minutes from strength to the MetCon", () => {
    const o = (targets) => budget(normalizeOptions({ duration: 60, targets }));
    expect(o(["cardio"]).wod).toBeGreaterThan(o([]).wod);
    expect(o(["cardio"]).main).toBeLessThan(o([]).main);
  });

  test("pattern balance holds: no MetCon repeats a primary pattern more than the usual rule allows", () => {
    SHARE_SEEDS.forEach((seed) => {
      const w = generateWorkout({ duration: 60, focus: "full", targets: ["legs", "arms"], goal: "muscle" }, seed);
      const wod = section(w, "wod");
      const primary = wod.movements.map((id) => MOVEMENT_BY_ID[id].patterns[0]).filter((p) => p !== "mono");
      expect(new Set(primary).size).toBe(primary.length);
    });
  });
});

describe("equipment and small-space constraints still hold", () => {
  const combos = [];
  GOAL_IDS.forEach((goal) => [[], ["legs"], ["arms", "chestback"], ["core", "cardio"]].forEach((targets) => combos.push([goal, targets])));

  test.each(["travel", "home", "home-kb", "gym"])("%s preset across every goal and target mix", (id) => {
    const opts = preset(id);
    const have = new Set(opts.equipment);
    combos.forEach(([goal, targets]) => {
      SEEDS.slice(0, 6).forEach((seed) => {
        const w = generateWorkout({ ...opts, goal, targets }, seed);
        expect(section(w, "wod")).toBeTruthy();
        w.sections.forEach((s) =>
          (s.movements || []).forEach((mid) => {
            const m = MOVEMENT_BY_ID[mid];
            m.equipment.forEach((e) => expect(have.has(e)).toBe(true));
            if (opts.smallSpace) expect(m.space).toBe("small");
          }),
        );
      });
    });
  });

  test("a Travel / Hotel plan with goals and targets uses no gear and no big-space movements", () => {
    GOAL_IDS.forEach((goal) => {
      const { plan } = generatePlan({ weeks: 6, seed: 31, options: { ...preset("travel"), goal, targets: ["legs", "arms"] } });
      plan.weeks.forEach((wk) =>
        Object.values(wk.sessions).forEach((secs) =>
          secs.forEach((s) =>
            (s.movements || []).forEach((id) => {
              expect(MOVEMENT_BY_ID[id].equipment).toEqual([]);
              expect(MOVEMENT_BY_ID[id].space).toBe("small");
            }),
          ),
        ),
      );
    });
  });

  test("rerolling one block keeps the goal and targets", () => {
    const w = generateWorkout({ duration: 45, goal: "fatloss", targets: ["legs"] }, 9);
    const again = regenerateSection(w, "wod", 77);
    expect(again.options).toMatchObject({ goal: "fatloss", targets: ["legs"] });
  });
});

describe("generated plans", () => {
  test("record the goal and targets and are named for the goal", () => {
    const rec = generatePlan({ weeks: 8, seed: 3, options: { goal: "strength", targets: ["legs", "core"] } });
    expect(rec.options).toMatchObject({ goal: "strength", targets: ["legs", "core"] });
    expect(rec.name).toBe("8-week strength & power plan");
    expect(goalInfo(rec)).toMatchObject({
      goal: "strength",
      goalLabel: "Strength & Power",
      targets: ["legs", "core"],
      targetsText: "Legs & Glutes · Core",
    });
  });

  test("the default plan keeps its old name and reads as overall fitness, balanced", () => {
    const rec = generatePlan({ weeks: 8, seed: 3 });
    expect(rec.name).toBe("8-week full body plan");
    expect(goalInfo(rec)).toMatchObject({ goal: "fitness", targets: [], targetsText: BALANCED_LABEL });
  });

  test("block copy follows the goal and is deterministic", () => {
    const a = generatePlan({ weeks: 8, seed: 3, options: { goal: "muscle", targets: ["arms"] } });
    expect(a.plan.blocks.A.n).toMatch(/Volume/);
    expect(a.plan.blocks.D.n).toBe("Deload");
    expect(generatePlan({ weeks: 8, seed: 3 }).plan.blocks.A.n).toBe("Block 1 · Build");
    expect(generatePlan({ weeks: 8, seed: 3, options: { goal: "muscle", targets: ["arms"] } })).toEqual(a);
  });

  test("each goal progresses over the weeks and still has a deload", () => {
    GOAL_IDS.forEach((goal) => {
      const { plan } = generatePlan({ weeks: 8, seed: 21, options: { goal, intensity: 2 } });
      const lift = (week) => section({ sections: plan.weeks[week - 1].sessions.S1 }, "str").lifts[0];
      expect(lift(4).text).toMatch(/60%|RPE 5/);
      expect(lift(2).movement).toBe(lift(1).movement);
      if (MOVEMENT_BY_ID[lift(1).movement].load?.kind === "bb") expect(lift(3).pct).toBeGreaterThan(lift(1).pct);
    });
  });

  test("plans with a goal still keep the three-session shape", () => {
    const { plan } = generatePlan({ weeks: 4, seed: 11, options: { goal: "lean", targets: ["core"] } });
    expect(plan.mainSessions).toEqual(["S1", "S2", "S3"]);
    plan.weeks.forEach((w) => Object.keys(plan.sessionNames).forEach((s) => expect(w.sessions[s].map((x) => x.id)).toContain("wod")));
  });
});

describe("state migration", () => {
  test("old saved state gets overall fitness and no targets, and keeps its plans untouched", () => {
    const old = {
      ...EMPTY,
      genPrefs: { duration: 30 },
      plans: { p1: { id: "p1", name: "old", options: { duration: 45 }, plan: { weeks: [] }, createdAt: 1 } },
    };
    delete old.genPrefs.goal;
    const s = migrate(JSON.stringify(old), null);
    expect(s.genPrefs).toMatchObject({ duration: 30, goal: "fitness", targets: [] });
    expect(s.plans.p1).toEqual(old.plans.p1);
    expect(goalInfo(s.plans.p1)).toMatchObject({ goal: "fitness", targets: [] });
  });

  test("goal and target prefs survive a round trip and bad values are cleaned", () => {
    const good = migrate(JSON.stringify({ ...EMPTY, genPrefs: { ...EMPTY.genPrefs, goal: "muscle", targets: ["legs", "core"] } }), null);
    expect(good.genPrefs).toMatchObject({ goal: "muscle", targets: ["legs", "core"] });
    const bad = migrate(
      JSON.stringify({ ...EMPTY, genPrefs: { ...EMPTY.genPrefs, goal: "x", targets: ["legs", "legs", 4, "arms", "core", "cardio"] } }),
      null,
    );
    expect(bad.genPrefs).toMatchObject({ goal: "fitness", targets: ["legs", "arms", "core"] });
  });

  test("legacy v5.1 import gets the defaults", () => {
    const s = migrate(null, JSON.stringify({ week: 3, session: "S2", done: {}, logs: {}, checkin: {} }));
    expect(s.genPrefs).toMatchObject({ goal: "fitness", targets: [] });
    expect(s.kneeSubs).toBe(false);
  });

  test("equipment set is untouched by the new options", () => {
    expect(normalizeOptions({ goal: "muscle" }).equipment).toEqual(ALL_EQUIPMENT);
  });
});
