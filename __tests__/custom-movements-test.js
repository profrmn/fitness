import {
  MOVEMENTS,
  draftToRecord,
  emptyDraft,
  generatePlan,
  generateWorkout,
  movementPool,
  normalizeOptions,
  pluralize,
  recordToDraft,
  regenerateSection,
  toMovement,
  usedMovementIds,
  validateDraft,
} from "../src/generator";
import { EMPTY, migrate } from "../src/state/migrate";
import { deleteCustomMovement, movementLibrary, setBuiltinEnabled, upsertCustomMovement } from "../src/state/movements";

const SEEDS = Array.from({ length: 40 }, (_, i) => 500 + i * 6151);
const FOCI = ["full", "upper", "lower", "engine", "gymnastics"];
const section = (w, id) => w.sections.find((s) => s.id === id);
const idsWithRole = (role) => MOVEMENTS.filter((m) => m.roles.includes(role)).map((m) => m.id);

const record = (o) => draftToRecord({ ...emptyDraft(), ...o }, { now: 1700000000000 });

const sandbagClean = record({
  name: "Sandbag Clean",
  equipment: [],
  patterns: ["olympic", "squat"],
  roles: ["metcon"],
  unit: "reps",
  pace: 3,
  loadKind: "other",
  loadMen: "60",
  loadWomen: "40",
  scale: "lighter bag",
});

describe("custom movement records", () => {
  test("a record becomes an engine movement with the same fields as a built-in", () => {
    const m = toMovement(sandbagClean);
    const builtIn = MOVEMENTS[0];
    Object.keys(builtIn).forEach((k) => expect(m).toHaveProperty(k));
    expect(m).toMatchObject({
      id: sandbagClean.id,
      name: "Sandbag Clean",
      many: "Sandbag Cleans",
      patterns: ["olympic", "squat"],
      modality: "G",
      equipment: [],
      skill: 1,
      roles: ["metcon"],
      unit: "reps",
      pace: 3,
      load: { kind: "other", kg: [60, 40] },
      custom: true,
    });
    expect(sandbagClean.id).toMatch(/^custom-sandbagclean-/);
  });

  test("editing round-trips through the form draft", () => {
    const draft = recordToDraft(sandbagClean);
    expect(draft.loadMen).toBe("60");
    expect(draftToRecord(draft, { id: sandbagClean.id, now: 1 })).toMatchObject({ id: sandbagClean.id, name: "Sandbag Clean", load: sandbagClean.load });
  });

  test("malformed records are ignored instead of crashing", () => {
    expect(toMovement(null)).toBeNull();
    expect(toMovement({ id: "x", name: "No tags" })).toBeNull();
    expect(toMovement({ id: "x", name: "  ", patterns: ["squat"], roles: ["metcon"] })).toBeNull();
    const m = toMovement({ id: "x", name: "Odd", patterns: ["squat", "laser"], roles: ["metcon"], pace: -1, equipment: ["moon"] });
    expect(m.patterns).toEqual(["squat"]);
    expect(m.equipment).toEqual([]);
    expect(m.pace).toBeGreaterThan(0);
  });

  test("pluralize handles common endings", () => {
    expect(pluralize("Sandbag Clean")).toBe("Sandbag Cleans");
    expect(pluralize("Bear Crawl Press")).toBe("Bear Crawl Press");
    expect(pluralize("Sled Push")).toBe("Sled Pushes");
    expect(pluralize("Burpee Over Body")).toBe("Burpee Over Bodies");
  });
});

describe("validation", () => {
  const base = { ...emptyDraft(), name: "Sandbag Clean", patterns: ["olympic"] };

  test("name is required", () => {
    expect(validateDraft({ ...base, name: "" }).errors.name).toBeTruthy();
    expect(validateDraft({ ...base, name: "   " }).errors.name).toBeTruthy();
    expect(validateDraft(base).ok).toBe(true);
  });

  test("names that already exist are rejected, ignoring case, spacing and punctuation", () => {
    expect(validateDraft({ ...base, name: "back squat" }).errors.name).toMatch(/built-in/);
    expect(validateDraft({ ...base, name: "PUSH UPS" }).errors.name).toMatch(/built-in/);
    expect(validateDraft({ ...base, name: "sandbag-clean" }, [sandbagClean]).errors.name).toMatch(/already have/);
    expect(validateDraft({ ...base, name: "Sandbag Cleans" }, [sandbagClean]).errors.name).toMatch(/already have/);
  });

  test("editing a movement may keep its own name", () => {
    expect(validateDraft({ ...base, name: "Sandbag Clean" }, [sandbagClean], sandbagClean.id).ok).toBe(true);
  });

  test("pattern, role and load are checked", () => {
    const r = validateDraft({ ...base, patterns: [], roles: [], loadKind: "kb", loadMen: "abc" });
    expect(Object.keys(r.errors).sort()).toEqual(["load", "patterns", "roles"]);
    expect(validateDraft({ ...base, patterns: ["squat", "hinge", "lunge"] }).errors.patterns).toBeTruthy();
    expect(validateDraft({ ...base, loadKind: "kb", loadMen: "24", loadWomen: "" }).ok).toBe(true);
  });
});

describe("custom movements in the generator", () => {
  const allMetcon = idsWithRole("metcon");

  test("a custom movement is picked when it is the only MetCon match", () => {
    FOCI.forEach((focus) => {
      SEEDS.slice(0, 12).forEach((seed) => {
        const w = generateWorkout({ focus, equipment: [], custom: [sandbagClean], disabled: allMetcon }, seed);
        const wod = section(w, "wod");
        expect(wod.movements).toEqual([sandbagClean.id]);
        expect(wod.lines.join(" ")).toMatch(/Sandbag Clean/);
      });
    });
  });

  test("custom loads scale with intensity like built-ins", () => {
    const loadAt = (intensity) =>
      section(generateWorkout({ intensity, equipment: [], custom: [sandbagClean], disabled: allMetcon }, 7), "wod").items[0].load.kg;
    expect(loadAt(3)).toEqual([60, 40]);
    expect(loadAt(1)).toEqual([42.5, 27.5]);
  });

  test("custom movements obey equipment and skill filters", () => {
    const rowerOnly = record({ name: "Rower Burpee", equipment: ["rower"], patterns: ["mono"], roles: ["metcon"] });
    const advanced = record({ name: "Ring Handstand", patterns: ["push-v"], roles: ["metcon"], skill: 3 });
    SEEDS.slice(0, 10).forEach((seed) => {
      const noRower = generateWorkout({ equipment: [], level: 3, custom: [rowerOnly], disabled: allMetcon }, seed);
      expect(usedMovementIds(noRower)).not.toContain(rowerOnly.id);
      const beginner = generateWorkout({ equipment: [], level: 1, custom: [advanced], disabled: allMetcon }, seed);
      expect(usedMovementIds(beginner)).not.toContain(advanced.id);
      expect(section(beginner, "wod")).toBeUndefined();
    });
    expect(movementPool(normalizeOptions({ equipment: ["rower"], custom: [rowerOnly] })).map((m) => m.id)).toContain(rowerOnly.id);
  });

  test("a custom strength lift is used for the strength block and in generated plans", () => {
    const zercher = record({
      name: "Zercher Squat",
      equipment: ["barbell"],
      patterns: ["squat"],
      roles: ["strength"],
      skill: 2,
      loadKind: "bb",
      loadMen: "60",
      loadWomen: "40",
    });
    const opts = { focus: "lower", custom: [zercher], disabled: idsWithRole("strength") };
    SEEDS.slice(0, 10).forEach((seed) => {
      const lift = section(generateWorkout(opts, seed), "str").lifts[0];
      expect(lift.movement).toBe(zercher.id);
      expect(lift.text).toMatch(/1RM/);
    });
    const plan = generatePlan({ weeks: 4, options: opts, seed: 3, cardio: false });
    plan.plan.weeks.forEach((wk) => {
      ["S1", "S2", "S3"].forEach((key) => {
        const str = wk.sessions[key].find((s) => s.id === "str");
        if (str) expect(str.lifts[0].movement).toBe(zercher.id);
      });
    });
  });

  test("single-block reroll can pick custom movements", () => {
    const w = generateWorkout({ equipment: [] }, 11);
    const rerolled = regenerateSection(w, "wod", 12, { custom: [sandbagClean], disabled: allMetcon });
    expect(section(rerolled, "wod").movements).toEqual([sandbagClean.id]);
    expect(section(rerolled, "warm")).not.toBe(section(w, "warm"));
  });

  test("warm-up and cooldown roles show up in those blocks", () => {
    const worm = record({ name: "Spiderman Crawl", patterns: ["lunge"], roles: ["warmup"], unit: "m", pace: 1.2 });
    const breath = record({ name: "Box Breathing", patterns: ["core"], roles: ["cooldown"], unit: "sec", pace: 1 });
    SEEDS.slice(0, 10).forEach((seed) => {
      const w = generateWorkout({ custom: [worm, breath] }, seed);
      expect(section(w, "warm").items.join(" ")).toMatch(/Spiderman Crawl/);
      expect(section(w, "cool").items.join(" ")).toMatch(/60 s Box Breathing/);
      expect(usedMovementIds(w)).toEqual(expect.arrayContaining([worm.id, breath.id]));
    });
  });

  test("favourites are picked more often than normal custom movements", () => {
    const hits = (rec) =>
      SEEDS.concat(SEEDS.map((s) => s + 1)).filter((seed) =>
        usedMovementIds(generateWorkout({ equipment: [], custom: [rec] }, seed)).includes(rec.id),
      ).length;
    expect(hits({ ...sandbagClean, favorite: true })).toBeGreaterThan(hits(sandbagClean));
  });

  test("custom movements keep generation deterministic", () => {
    const opts = { custom: [sandbagClean] };
    expect(generateWorkout(opts, 99)).toEqual(generateWorkout(opts, 99));
  });
});

describe("hidden built-ins", () => {
  const hidden = [...MOVEMENTS.filter((m) => m.equipment.includes("barbell")).map((m) => m.id), "burpee", "row", "push-up", "air-squat"];

  test("disabled built-ins are never picked, in any block, focus or plan", () => {
    FOCI.forEach((focus) => {
      [30, 45, 60].forEach((duration) => {
        SEEDS.slice(0, 15).forEach((seed) => {
          const w = generateWorkout({ focus, duration, level: 3, disabled: hidden }, seed);
          usedMovementIds(w).forEach((id) => expect(hidden).not.toContain(id));
          const wod = section(w, "wod");
          const rerolled = regenerateSection(w, "wod", seed + 1);
          usedMovementIds(rerolled).forEach((id) => expect(hidden).not.toContain(id));
          if (wod) expect(wod.lines.join(" ")).not.toMatch(/\bRow\b/);
        });
      });
    });
    const plan = generatePlan({ weeks: 8, options: { disabled: hidden }, seed: 5 });
    plan.plan.weeks.forEach((wk) =>
      Object.values(wk.sessions).forEach((secs) =>
        secs.forEach((sec) => (sec.movements || []).forEach((id) => expect(hidden).not.toContain(id))),
      ),
    );
  });

  test("a hidden lift is not used even when a plan tries to lock it", () => {
    const w = generateWorkout({ focus: "lower", disabled: ["bb-back-squat"] }, 1, { liftId: "bb-back-squat" });
    expect(section(w, "str").lifts[0].movement).not.toBe("bb-back-squat");
  });

  test("toggling a built-in back on returns it to the pool", () => {
    let s = setBuiltinEnabled({ ...EMPTY }, "burpee", false);
    expect(movementPool(normalizeOptions(movementLibrary(s))).some((m) => m.id === "burpee")).toBe(false);
    s = setBuiltinEnabled(s, "burpee", true);
    expect(movementPool(normalizeOptions(movementLibrary(s))).some((m) => m.id === "burpee")).toBe(true);
  });
});

describe("deleting a custom movement", () => {
  test("removes it from the pool and from new workouts and rerolls", () => {
    const disabled = idsWithRole("metcon").filter((id) => id !== "air-squat");
    let s = upsertCustomMovement({ ...EMPTY, disabledMovements: disabled }, sandbagClean);
    const poolIds = () => movementPool(normalizeOptions({ equipment: [], ...movementLibrary(s) })).map((m) => m.id);
    expect(poolIds()).toContain(sandbagClean.id);
    const before = generateWorkout({ equipment: [], ...movementLibrary(s) }, 4);
    expect(usedMovementIds(before)).toContain(sandbagClean.id);

    s = deleteCustomMovement(s, sandbagClean.id);
    expect(s.customMovements).toEqual([]);
    expect(poolIds()).not.toContain(sandbagClean.id);
    SEEDS.forEach((seed) => {
      expect(usedMovementIds(generateWorkout({ equipment: [], ...movementLibrary(s) }, seed))).not.toContain(sandbagClean.id);
      expect(section(regenerateSection(before, "wod", seed, movementLibrary(s)), "wod").movements).not.toContain(sandbagClean.id);
    });
  });

  test("editing replaces the record in place", () => {
    let s = upsertCustomMovement({ ...EMPTY }, sandbagClean);
    s = upsertCustomMovement(s, { ...sandbagClean, name: "Sandbag Ground-to-Shoulder" });
    expect(s.customMovements).toHaveLength(1);
    expect(s.customMovements[0].name).toBe("Sandbag Ground-to-Shoulder");
  });
});

describe("persistence", () => {
  test("custom movements and hidden built-ins survive a reload; junk is dropped", () => {
    const saved = {
      ...EMPTY,
      customMovements: [sandbagClean, { id: "broken" }, "nope"],
      disabledMovements: ["burpee", "burpee", "not-a-movement", 3],
    };
    const s = migrate(JSON.stringify(saved));
    expect(s.customMovements).toEqual([sandbagClean]);
    expect(s.disabledMovements).toEqual(["burpee"]);
    expect(migrate(null, null).customMovements).toEqual([]);
  });
});
