import {
  ALL_EQUIPMENT,
  DEFAULT_OPTIONS,
  EQUIPMENT_FILTERS,
  MOVEMENTS,
  PATTERNS,
  PRESETS,
  activePreset,
  applyPreset,
  generatePlan,
  generateWorkout,
  movementPool,
  normalizeOptions,
  regenerateSection,
  usedMovementIds,
} from "../src/generator";
import { migrate } from "../src/state/migrate";
import { equipmentSummary } from "../src/utils/labels";

const SEEDS = Array.from({ length: 60 }, (_, i) => 700 + i * 3571);
const FOCI = ["full", "upper", "lower", "engine", "gymnastics"];
const ids = (list) => list.map((m) => m.id);
const byId = Object.fromEntries(MOVEMENTS.map((m) => [m.id, m]));
const preset = (id) => PRESETS.find((p) => p.id === id);
const options = (id, extra = {}) => normalizeOptions({ ...DEFAULT_OPTIONS, ...preset(id).options, ...extra });

// Every movement id a workout names, in any section.
const usedIn = (w) => usedMovementIds(w).map((id) => byId[id]);
const planIds = (plan) => {
  const out = new Set();
  plan.plan.weeks.forEach((wk) => Object.values(wk.sessions).forEach((secs) => secs.forEach((s) => (s.movements || []).forEach((id) => out.add(id)))));
  return [...out].map((id) => byId[id]);
};

const SPACE_HEAVY = ["run", "shuttle", "walking-lunge", "jumping-lunge", "broad-jump", "tuck-jump"];

describe("presets", () => {
  test("there are four, with the expected gear and space", () => {
    expect(ids(PRESETS)).toEqual(["travel", "home", "home-kb", "gym"]);
    expect(preset("travel").options).toMatchObject({ equipment: [], smallSpace: true, duration: 30 });
    expect(preset("home").options).toMatchObject({ equipment: [], smallSpace: false });
    expect(preset("home-kb").options).toMatchObject({ equipment: ["kettlebell"], smallSpace: false });
    expect(preset("gym").options).toMatchObject({ equipment: ALL_EQUIPMENT, smallSpace: false });
  });

  test("applying a preset sets gear and space, keeps focus and level, and returns the gear to full after a trip", () => {
    const mine = { ...DEFAULT_OPTIONS, focus: "upper", level: 3, duration: 60 };
    const travel = applyPreset(mine, "travel");
    expect(travel).toMatchObject({ equipment: [], smallSpace: true, duration: 30, intensity: 2, focus: "upper", level: 3 });
    const back = applyPreset(travel, "gym");
    expect(back.equipment).toEqual(ALL_EQUIPMENT);
    expect(back.smallSpace).toBe(false);
    expect(back).toMatchObject({ focus: "upper", level: 3 });
    expect(applyPreset(mine, "nope")).toBe(mine);
  });

  test("the active preset follows gear and space, and anything else is Custom", () => {
    PRESETS.forEach((p) => expect(activePreset(applyPreset(DEFAULT_OPTIONS, p.id)).id).toBe(p.id));
    const travel = applyPreset(DEFAULT_OPTIONS, "travel");
    expect(activePreset({ ...travel, duration: 60, intensity: 3 }).id).toBe("travel");
    expect(activePreset({ ...travel, equipment: ["kettlebell"] }).id).toBe("custom");
    expect(activePreset({ ...travel, smallSpace: false }).id).toBe("home");
    expect(activePreset({ ...travel, equipment: ["rope"], smallSpace: false }).id).toBe("custom");
    expect(activePreset({ ...DEFAULT_OPTIONS, equipment: ["kettlebell", "barbell"] }).id).toBe("custom");
  });

  test("applying a preset does not share the equipment array", () => {
    const a = applyPreset(DEFAULT_OPTIONS, "gym");
    a.equipment.pop();
    expect(preset("gym").options.equipment).toEqual(ALL_EQUIPMENT);
  });

  test("old saved settings pick up the new flag", () => {
    const state = migrate(JSON.stringify({ genPrefs: { duration: 60, equipment: [] } }), null);
    expect(state.genPrefs.smallSpace).toBe(false);
    expect(state.genPrefs.duration).toBe(60);
    expect(normalizeOptions({ smallSpace: "yes" }).smallSpace).toBe(false);
  });

  test("summaries mention small space", () => {
    expect(equipmentSummary([], true)).toBe("Bodyweight only · small space");
    expect(equipmentSummary([])).toBe("Bodyweight only");
    expect(equipmentSummary(ALL_EQUIPMENT)).toBe("Full gym");
  });
});

describe("small-space movement tags", () => {
  test("space-heavy built-ins are tagged large and everything else small", () => {
    SPACE_HEAVY.forEach((id) => expect(byId[id].space).toBe("large"));
    MOVEMENTS.forEach((m) => expect(["small", "large"]).toContain(m.space));
    ["air-squat", "push-up", "burpee", "skater", "mountain-climber", "jumping-jack"].forEach((id) => expect(byId[id].space).toBe("small"));
  });

  test("the small-space pool has no large movements and no equipment", () => {
    const pool = movementPool(options("travel", { level: 3 }));
    pool.forEach((m) => {
      expect(m.space).toBe("small");
      expect(m.equipment).toEqual([]);
    });
    SPACE_HEAVY.forEach((id) => expect(ids(pool)).not.toContain(id));
  });

  test("without the flag the large movements are still available", () => {
    const pool = ids(movementPool(options("home", { level: 3 })));
    ["shuttle", "walking-lunge", "broad-jump"].forEach((id) => expect(pool).toContain(id));
  });

  test("carries over a distance count as large, so small space with a kettlebell skips them", () => {
    const pool = ids(movementPool(normalizeOptions({ equipment: ["kettlebell"], smallSpace: true, level: 3 })));
    expect(pool).toContain("kb-swing");
    expect(pool).toContain("kb-suitcase-march");
    ["kb-farmer", "kb-suitcase-carry", "kb-overhead-carry", "kb-bottoms-up-carry", "kb-rack-carry"].forEach((id) => expect(pool).not.toContain(id));
  });
});

describe("new home and hotel bodyweight movements", () => {
  const added = [
    "diamond-push-up",
    "tempo-push-up",
    "reverse-snow-angel",
    "prone-ytw",
    "bulgarian-split-squat",
    "reverse-lunge",
    "cossack-squat",
    "wall-sit",
    "sl-glute-bridge",
    "bw-sl-rdl",
    "inchworm",
    "plank-shoulder-tap",
    "dead-bug",
    "bird-dog",
    "shadow-boxing",
    "high-knees",
  ];

  test.each(added)("%s is bodyweight, small-space and fully tagged", (id) => {
    const m = byId[id];
    expect(m).toBeDefined();
    expect(m.equipment).toEqual([]);
    expect(m.space).toBe("small");
    expect(m.load).toBeNull();
    expect(m.patterns.length).toBeGreaterThanOrEqual(1);
    m.patterns.forEach((p) => expect(PATTERNS).toHaveProperty([p]));
    expect(m.roles.length).toBeGreaterThan(0);
    expect(m.pace).toBeGreaterThan(0);
    expect(["G", "M"]).toContain(m.modality);
  });

  test("ids and names stay unique", () => {
    const key = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    expect(new Set(ids(MOVEMENTS)).size).toBe(MOVEMENTS.length);
    expect(new Set(MOVEMENTS.map((m) => key(m.name))).size).toBe(MOVEMENTS.length);
  });

  test("the small-space bodyweight pool covers every kind of work", () => {
    const pool = movementPool(options("travel", { level: 2 }));
    const main = new Set(pool.map((m) => m.patterns[0]));
    ["squat", "hinge", "lunge", "push-v", "push-h", "pull-h", "core", "plyo", "mono"].forEach((p) => expect(main).toContain(p));
    expect(pool.filter((m) => m.roles.includes("strength")).length).toBeGreaterThanOrEqual(12);
    expect(pool.filter((m) => m.patterns[0] === "pull-h").length).toBeGreaterThanOrEqual(3);
    expect(pool.filter((m) => m.modality === "M").length).toBeGreaterThanOrEqual(3);
  });

  test("the bodyweight filter in the Movements browser lists them", () => {
    expect(EQUIPMENT_FILTERS.map((f) => f.id)).toContain("bodyweight");
    expect(MOVEMENTS.filter((m) => !m.equipment.length).map((m) => m.id)).toEqual(expect.arrayContaining(added));
  });

  test("every one of them can turn up in a Travel / Hotel workout", () => {
    const seen = new Set();
    FOCI.forEach((focus) =>
      SEEDS.forEach((seed) => {
        const w = generateWorkout(options("travel", { focus, duration: 60, level: 3 }), seed);
        usedMovementIds(w).forEach((id) => seen.add(id));
      }),
    );
    expect(added.filter((id) => !seen.has(id))).toEqual([]);
  });
});

describe("Travel / Hotel workouts", () => {
  const check = (movements) =>
    movements.forEach((m) => {
      expect(m.equipment).toEqual([]);
      expect(m.space).toBe("small");
      expect(SPACE_HEAVY).not.toContain(m.id);
    });

  test.each(FOCI)("%s: never uses gear, runs, shuttles, or big-space movements", (focus) => {
    [1, 2, 3].forEach((level) =>
      [20, 30, 45, 60].forEach((duration) =>
        SEEDS.slice(0, 20).forEach((seed) => {
          const w = generateWorkout(options("travel", { focus, level, duration }), seed);
          check(usedIn(w));
          expect(w.options.smallSpace).toBe(true);
        }),
      ),
    );
  });

  test("the warm-up primer never mentions shuttle runs or jogging", () => {
    SEEDS.forEach((seed) => {
      const w = generateWorkout(options("travel"), seed);
      const text = JSON.stringify(w.sections.find((s) => s.id === "warm").items);
      expect(text).not.toMatch(/shuttle|jog/i);
      expect(text).toMatch(/high knees|jump/i);
    });
  });

  test.each(["travel", "home"])("%s warm-ups only ask for drills that need no gear", (id) => {
    FOCI.forEach((focus) =>
      SEEDS.forEach((seed) => {
        const w = generateWorkout(options(id, { focus, level: 3 }), seed);
        expect(JSON.stringify(w.sections.find((s) => s.id === "warm").items)).not.toMatch(/PVC|band|empty-bar/i);
      }),
    );
  });

  test("shuffle all, block rerolls and a re-created workout keep the constraint", () => {
    SEEDS.slice(0, 25).forEach((seed) => {
      let w = generateWorkout(options("travel", { duration: 45 }), seed);
      ["str", "wod", "acc", "warm", "cool"].forEach((id, i) => {
        w = regenerateSection(w, id, seed + i + 1, { custom: [], disabled: [] });
        check(usedIn(w));
        expect(w.options.smallSpace).toBe(true);
      });
      check(usedIn(generateWorkout(w.options, seed + 99)));
    });
  });

  test("a multi-week plan stays in the hotel room", () => {
    [4, 6, 8].forEach((weeks) => check(planIds(generatePlan({ weeks, options: options("travel", { level: 3 }), seed: weeks * 7, cardio: true }))));
  });

  test("the workouts are varied", () => {
    const seen = new Set();
    SEEDS.forEach((seed) => usedMovementIds(generateWorkout(options("travel", { duration: 45 }), seed)).forEach((id) => seen.add(id)));
    expect(seen.size).toBeGreaterThanOrEqual(25);
  });

  test("a hidden built-in stays hidden", () => {
    SEEDS.slice(0, 20).forEach((seed) => {
      const w = generateWorkout({ ...options("travel"), disabled: ["push-up", "air-squat"] }, seed);
      expect(usedMovementIds(w)).not.toContain("push-up");
      expect(usedMovementIds(w)).not.toContain("air-squat");
    });
  });
});

describe("Home, Home + KB and Full Gym", () => {
  test("Home uses bodyweight only and may use the larger-space movements", () => {
    const seen = new Set();
    FOCI.forEach((focus) =>
      SEEDS.forEach((seed) => {
        const w = generateWorkout(options("home", { focus, level: 3, duration: 60 }), seed);
        usedIn(w).forEach((m) => {
          expect(m.equipment).toEqual([]);
          seen.add(m.id);
        });
      }),
    );
    expect(SPACE_HEAVY.filter((id) => seen.has(id)).length).toBeGreaterThanOrEqual(3);
  });

  test("Home + KB uses bodyweight and kettlebell only, and does use the kettlebell", () => {
    let kb = 0;
    FOCI.forEach((focus) =>
      SEEDS.slice(0, 30).forEach((seed) => {
        const w = generateWorkout(options("home-kb", { focus, level: 3, duration: 60 }), seed);
        usedIn(w).forEach((m) => {
          m.equipment.forEach((e) => expect(e).toBe("kettlebell"));
          if (m.equipment.length) kb++;
        });
      }),
    );
    expect(kb).toBeGreaterThan(50);
  });

  test("Full Gym brings every piece of equipment back", () => {
    const afterTrip = applyPreset(applyPreset(DEFAULT_OPTIONS, "travel"), "gym");
    const pool = ids(movementPool(normalizeOptions({ ...afterTrip, level: 3 })));
    expect(pool).toEqual(ids(MOVEMENTS.filter((m) => m.skill <= 3)));
    const used = new Set();
    SEEDS.forEach((seed) => usedMovementIds(generateWorkout({ ...afterTrip, level: 3, duration: 60 }, seed)).forEach((id) => used.add(id)));
    expect(MOVEMENTS.filter((m) => m.equipment.includes("barbell")).some((m) => used.has(m.id))).toBe(true);
    expect([...used].some((id) => byId[id].equipment.includes("run") || id === "shuttle")).toBe(true);
  });

  test("Home + KB with small space adds the room constraint on top", () => {
    SEEDS.slice(0, 30).forEach((seed) => {
      const w = generateWorkout({ ...options("home-kb", { level: 3 }), smallSpace: true }, seed);
      usedIn(w).forEach((m) => expect(m.space).toBe("small"));
    });
  });
});
