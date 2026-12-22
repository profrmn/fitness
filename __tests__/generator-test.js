import {
  ALL_EQUIPMENT,
  MOVEMENT_BY_ID,
  budget,
  generateWorkout,
  normalizeOptions,
  regenerateSection,
  usedMovementIds,
} from "../src/generator";

const SEEDS = Array.from({ length: 60 }, (_, i) => 1000 + i * 7919);
const FOCI = ["full", "upper", "lower", "engine", "gymnastics"];
const section = (w, id) => w.sections.find((s) => s.id === id);
const mainOf = (w) => section(w, "str") || section(w, "skill");

describe("determinism", () => {
  test("same seed and options give identical workouts", () => {
    const opts = { duration: 45, focus: "full", intensity: 2 };
    expect(generateWorkout(opts, 42)).toEqual(generateWorkout(opts, 42));
    expect(generateWorkout(opts, "abc")).toEqual(generateWorkout(opts, "abc"));
  });

  test("different seeds give variety", () => {
    const opts = { duration: 45, focus: "full" };
    const titles = new Set(SEEDS.map((s) => section(generateWorkout(opts, s), "wod").lines.join("|")));
    expect(titles.size).toBeGreaterThan(SEEDS.length * 0.8);
    const formats = new Set(SEEDS.map((s) => section(generateWorkout(opts, s), "wod").style));
    expect(formats.size).toBeGreaterThanOrEqual(4);
  });
});

describe("equipment filtering", () => {
  const cases = [
    { name: "bodyweight only", equipment: [] },
    { name: "dumbbells only", equipment: ["dumbbell"] },
    { name: "kettlebell + pull-up bar", equipment: ["kettlebell", "pullup"] },
    { name: "barbell + rower", equipment: ["barbell", "rower"] },
    { name: "bike + jump rope", equipment: ["bike", "rope"] },
  ];

  test.each(cases)("$name: every movement only needs the selected equipment", ({ equipment }) => {
    const allowed = new Set(equipment);
    FOCI.forEach((focus) => {
      [30, 45, 60].forEach((duration) => {
        SEEDS.slice(0, 15).forEach((seed) => {
          const w = generateWorkout({ equipment, focus, duration, level: 3 }, seed);
          const ids = usedMovementIds(w);
          expect(ids.length).toBeGreaterThan(0);
          ids.forEach((id) => {
            const m = MOVEMENT_BY_ID[id];
            m.equipment.forEach((e) => expect(allowed.has(e)).toBe(true));
          });
        });
      });
    });
  });

  test("bodyweight only never mentions barbell, dumbbell or kettlebell loads", () => {
    SEEDS.forEach((seed) => {
      const w = generateWorkout({ equipment: [], focus: "full" }, seed);
      const wod = section(w, "wod");
      wod.items.forEach((it) => expect(it.load).toBeNull());
      expect(JSON.stringify(w)).not.toMatch(/kg/);
    });
  });

  test("skill level filters out advanced movements for beginners", () => {
    SEEDS.forEach((seed) => {
      const w = generateWorkout({ level: 1, focus: "gymnastics", equipment: ALL_EQUIPMENT }, seed);
      usedMovementIds(w).forEach((id) => expect(MOVEMENT_BY_ID[id].skill).toBe(1));
    });
  });

  test("unknown equipment ids are dropped", () => {
    expect(normalizeOptions({ equipment: ["barbell", "laser"] }).equipment).toEqual(["barbell"]);
  });
});

describe("duration scaling", () => {
  test.each(FOCI)("%s: sections fill but never exceed the chosen duration", (focus) => {
    [30, 45, 60].forEach((duration) => {
      [true, false].forEach((cooldown) => {
        SEEDS.forEach((seed) => {
          const w = generateWorkout({ duration, focus, cooldown }, seed);
          expect(w.minutes).toBeLessThanOrEqual(duration);
          expect(w.minutes).toBeGreaterThanOrEqual(duration - 6);
          expect(!!section(w, "cool")).toBe(cooldown);
        });
      });
    });
  });

  test("longer sessions get longer MetCons and strength blocks", () => {
    const b30 = budget(normalizeOptions({ duration: 30 }));
    const b45 = budget(normalizeOptions({ duration: 45 }));
    const b60 = budget(normalizeOptions({ duration: 60 }));
    expect(b30.wod).toBeLessThan(b45.wod);
    expect(b45.wod).toBeLessThan(b60.wod);
    expect(b30.main).toBeLessThan(b45.main);
    expect(b45.main).toBeLessThan(b60.main);
  });

  test("60-minute strength days add an accessory superset, 30-minute days do not", () => {
    SEEDS.slice(0, 20).forEach((seed) => {
      expect(section(generateWorkout({ duration: 60, focus: "lower" }, seed), "str").lifts).toHaveLength(2);
      expect(section(generateWorkout({ duration: 30, focus: "lower" }, seed), "str").lifts).toHaveLength(1);
    });
  });

  test("timed formats fit their time cap", () => {
    FOCI.forEach((focus) => {
      [30, 45, 60].forEach((duration) => {
        SEEDS.forEach((seed) => {
          const wod = section(generateWorkout({ duration, focus, intensity: 3 }, seed), "wod");
          expect(wod.estSec).toBeLessThanOrEqual(wod.minutes * 60);
          if (wod.style === "amrap") expect(wod.format).toBe(`AMRAP ${wod.minutes}`);
          if (wod.style === "emom") expect(wod.minutes % wod.items.length).toBe(0);
        });
      });
    });
  });

  test("engine focus skips heavy strength and has a long MetCon", () => {
    SEEDS.forEach((seed) => {
      const w = generateWorkout({ focus: "engine", duration: 45 }, seed);
      expect(mainOf(w)).toBeUndefined();
      expect(section(w, "wod").minutes).toBeGreaterThanOrEqual(20);
      expect(section(w, "acc")).toBeDefined();
    });
  });
});

describe("intensity scaling", () => {
  const at = (intensity, seed, extra = {}) => generateWorkout({ duration: 45, focus: "full", intensity, ...extra }, seed);

  test("same seed picks the same movements at every intensity", () => {
    SEEDS.forEach((seed) => {
      const ids = [1, 2, 3].map((i) => usedMovementIds(at(i, seed)).join(","));
      expect(new Set(ids).size).toBe(1);
    });
  });

  test("MetCon loads rise with intensity", () => {
    let compared = 0;
    SEEDS.forEach((seed) => {
      const [easy, mod, hard] = [1, 2, 3].map((i) => section(at(i, seed), "wod").items);
      easy.forEach((it, j) => {
        if (!it.load) return;
        compared++;
        for (let s = 0; s < 2; s++) {
          expect(mod[j].load.kg[s]).toBeGreaterThanOrEqual(it.load.kg[s]);
          expect(hard[j].load.kg[s]).toBeGreaterThanOrEqual(mod[j].load.kg[s]);
        }
        expect(hard[j].load.kg[0]).toBeGreaterThan(it.load.kg[0]);
      });
    });
    expect(compared).toBeGreaterThan(20);
  });

  test("MetCon volume rises with intensity", () => {
    SEEDS.forEach((seed) => {
      const easy = section(at(1, seed), "wod");
      const hard = section(at(3, seed), "wod");
      if (["fortime", "chipper"].includes(easy.style)) {
        expect(hard.estSec).toBeGreaterThan(easy.estSec);
      } else {
        easy.items.forEach((it, j) => expect(hard.items[j].qty).toBeGreaterThanOrEqual(it.qty));
        const total = (w) => w.items.reduce((s, it) => s + it.qty, 0);
        expect(total(hard)).toBeGreaterThan(total(easy));
      }
    });
  });

  test("barbell strength percentages rise with intensity", () => {
    let compared = 0;
    SEEDS.forEach((seed) => {
      const pcts = [1, 2, 3].map((i) => section(at(i, seed, { focus: "lower" }), "str").lifts[0].pct);
      if (pcts[0] === undefined) return;
      compared++;
      expect(pcts[0]).toBeLessThan(pcts[1]);
      expect(pcts[1]).toBeLessThan(pcts[2]);
    });
    expect(compared).toBeGreaterThan(10);
  });
});

describe("balance", () => {
  test("MetCon movements never repeat a primary pattern, and avoid the strength pattern", () => {
    ["full", "upper", "lower", "gymnastics"].forEach((focus) => {
      SEEDS.forEach((seed) => {
        const w = generateWorkout({ focus, duration: 60 }, seed);
        const wod = section(w, "wod");
        expect(new Set(wod.patterns).size).toBe(wod.patterns.length);
        const main = mainOf(w);
        if (main && main.id === "str") main.avoid.forEach((p) => expect(wod.patterns).not.toContain(p));
      });
    });
  });

  test("focus steers the strength lift", () => {
    SEEDS.forEach((seed) => {
      const lower = MOVEMENT_BY_ID[section(generateWorkout({ focus: "lower" }, seed), "str").lifts[0].movement];
      expect(["squat", "hinge", "lunge"]).toContain(lower.patterns[0]);
      const upper = MOVEMENT_BY_ID[section(generateWorkout({ focus: "upper" }, seed), "str").lifts[0].movement];
      expect(["push-v", "push-h", "pull-v", "pull-h"]).toContain(upper.patterns[0]);
    });
  });
});

describe("regenerating one section", () => {
  test("MetCon reroll keeps the strength block and changes the MetCon", () => {
    let changed = 0;
    SEEDS.forEach((seed) => {
      const w = generateWorkout({ focus: "full", duration: 45 }, seed);
      const r = regenerateSection(w, "wod", seed + 1);
      expect(section(r, "str")).toEqual(section(w, "str"));
      if (JSON.stringify(section(r, "wod")) !== JSON.stringify(section(w, "wod"))) changed++;
      section(w, "str").avoid.forEach((p) => expect(section(r, "wod").patterns).not.toContain(p));
    });
    expect(changed).toBeGreaterThan(SEEDS.length * 0.9);
  });

  test("strength reroll keeps the MetCon and updates the warm-up build-up", () => {
    SEEDS.forEach((seed) => {
      const w = generateWorkout({ focus: "lower", duration: 45 }, seed);
      const r = regenerateSection(w, "str", seed + 99);
      expect(section(r, "wod")).toEqual(section(w, "wod"));
      const lift = section(r, "str").lifts[0].name;
      expect(section(r, "warm").items.join(" ")).toContain(lift);
    });
  });

  test("cooldown reroll only touches the cooldown", () => {
    const w = generateWorkout({ duration: 60 }, 7);
    const r = regenerateSection(w, "cool", 8);
    ["warm", "str", "wod"].forEach((id) => expect(section(r, id)).toEqual(section(w, id)));
  });

  test("regeneration is deterministic", () => {
    const w = generateWorkout({}, 5);
    expect(regenerateSection(w, "wod", 77)).toEqual(regenerateSection(w, "wod", 77));
  });
});
