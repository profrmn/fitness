import {
  ALL_EQUIPMENT,
  EQUIPMENT_FILTERS,
  MOVEMENTS,
  PATTERNS,
  ROLES,
  UNITS,
  draftToRecord,
  emptyDraft,
  filterMovements,
  generatePlan,
  generateWorkout,
  movementPool,
  normalizeOptions,
  regenerateSection,
  usedMovementIds,
  validateDraft,
} from "../src/generator";

const KB_SIZES = [8, 12, 16, 20, 24, 28, 32];
const SEEDS = Array.from({ length: 150 }, (_, i) => 300 + i * 4099);
const kettlebell = MOVEMENTS.filter((m) => m.equipment.includes("kettlebell"));
const kbCore = kettlebell.filter((m) => m.patterns.includes("core"));
const ids = (list) => list.map((m) => m.id);
const nameKey = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

describe("built-in movement data", () => {
  test("ids and names are unique", () => {
    expect(new Set(ids(MOVEMENTS)).size).toBe(MOVEMENTS.length);
    expect(new Set(MOVEMENTS.map((m) => nameKey(m.name))).size).toBe(MOVEMENTS.length);
  });

  test.each(kettlebell.map((m) => [m.name, m]))("%s is fully tagged", (_, m) => {
    expect(m.patterns.length).toBeGreaterThanOrEqual(1);
    expect(m.patterns.length).toBeLessThanOrEqual(2);
    m.patterns.forEach((p) => expect(PATTERNS).toHaveProperty([p]));
    m.equipment.forEach((e) => expect(ALL_EQUIPMENT).toContain(e));
    expect(m.roles.length).toBeGreaterThan(0);
    m.roles.forEach((r) => expect(ids(ROLES)).toContain(r));
    expect(ids(UNITS)).toContain(m.unit);
    expect(["W", "G", "M"]).toContain(m.modality);
    expect([1, 2, 3]).toContain(m.skill);
    expect(m.pace).toBeGreaterThan(0);
    expect(m.max).toBeGreaterThanOrEqual(m.min);
    if (m.modality === "W") expect(m.load).not.toBeNull();
    if (m.load) {
      expect(["kb", "kb2"]).toContain(m.load.kind);
      expect(m.load.kg).toHaveLength(2);
      m.load.kg.forEach((kg) => expect(KB_SIZES).toContain(kg));
    }
    // Metres are walked in one go, so sides are handled by the cue.
    if (m.unit === "m") expect(m.perSide).toBe(false);
  });

  test("kettlebells cover every pattern as the main pattern", () => {
    const covered = new Set(kettlebell.map((m) => m.patterns[0]));
    expect([...covered].sort()).toEqual(Object.keys(PATTERNS).sort());
  });

  test("the modern kettlebell core movements are listed under Core", () => {
    expect(ids(kbCore)).toEqual(
      expect.arrayContaining([
        "kb-woodchop-high-low",
        "kb-woodchop-low-high",
        "kb-windmill",
        "tgu",
        "kb-half-tgu",
        "kb-halo",
        "kb-around-the-world",
        "kb-plank-pull-through",
        "kb-suitcase-carry",
        "kb-suitcase-march",
        "kb-figure-8",
        "kb-dead-bug",
        "kb-overhead-march",
        "kb-russian-twist",
      ]),
    );
  });
});

describe("kettlebell movements in the generator", () => {
  const poolIds = (o) => ids(movementPool(normalizeOptions({ level: 3, ...o })));

  test("they are eligible only when a kettlebell is selected", () => {
    expect(poolIds({ equipment: ["kettlebell"] })).toEqual(expect.arrayContaining(ids(kbCore)));
    const without = poolIds({ equipment: ALL_EQUIPMENT.filter((e) => e !== "kettlebell") });
    kettlebell.forEach((m) => expect(without).not.toContain(m.id));
  });

  test("every built-in kettlebell movement can turn up in a workout", () => {
    const seen = new Set();
    ["full", "upper", "lower", "engine", "gymnastics"].forEach((focus) =>
      SEEDS.forEach((seed) => {
        const w = generateWorkout({ equipment: ["kettlebell", "box", "pullup"], focus, duration: 60, level: 3 }, seed);
        usedMovementIds(w).forEach((id) => seen.add(id));
      }),
    );
    expect(ids(kettlebell).filter((id) => !seen.has(id))).toEqual([]);
  });

  test("rerolls and plans use them, and hidden ones stay out", () => {
    const hidden = ["kb-windmill", "kb-halo", "kb-thruster"];
    const options = { equipment: ["kettlebell"], duration: 60, level: 3, disabled: hidden };
    const used = new Set();
    SEEDS.slice(0, 40).forEach((seed) =>
      usedMovementIds(regenerateSection(generateWorkout(options, seed), "wod", seed + 1)).forEach((id) => used.add(id)),
    );
    generatePlan({ weeks: 8, options, seed: 9 }).plan.weeks.forEach((wk) =>
      Object.values(wk.sessions).forEach((secs) => secs.forEach((sec) => (sec.movements || []).forEach((id) => used.add(id)))),
    );
    expect(ids(kbCore).some((id) => used.has(id))).toBe(true);
    hidden.forEach((id) => expect(used).not.toContain(id));
  });
});

describe("Movements filters", () => {
  test("no filters returns everything", () => {
    expect(filterMovements(MOVEMENTS)).toEqual(MOVEMENTS);
  });

  test("equipment filters cover all equipment plus bodyweight, kettlebell first", () => {
    expect(EQUIPMENT_FILTERS[0].id).toBe("kettlebell");
    expect(ids(EQUIPMENT_FILTERS).sort()).toEqual([...ALL_EQUIPMENT, "bodyweight"].sort());
  });

  test("equipment combines with pattern and search", () => {
    expect(filterMovements(MOVEMENTS, { equipment: "kettlebell" })).toEqual(kettlebell);
    expect(ids(filterMovements(MOVEMENTS, { equipment: "kettlebell", pattern: "core" })).sort()).toEqual(ids(kbCore).sort());
    expect(ids(filterMovements(MOVEMENTS, { equipment: "kettlebell", pattern: "core", query: "chop" }))).toEqual([
      "kb-woodchop-high-low",
      "kb-woodchop-low-high",
    ]);
    const core = ids(filterMovements(MOVEMENTS, { pattern: "core" }));
    expect(core).toEqual(expect.arrayContaining([...ids(kbCore), "sit-up"]));
  });

  test("a pattern filter lists movements with that main pattern first", () => {
    const main = filterMovements(MOVEMENTS, { pattern: "core" }).map((m) => m.patterns[0] === "core");
    expect(main).toContain(false);
    expect(main.lastIndexOf(true)).toBeLessThan(main.indexOf(false));
  });

  test("bodyweight lists only movements without equipment", () => {
    const list = filterMovements(MOVEMENTS, { equipment: "bodyweight" });
    expect(ids(list)).toContain("push-up");
    list.forEach((m) => expect(m.equipment).toEqual([]));
  });

  test("search understands full implement names and ignores punctuation", () => {
    expect(filterMovements(MOVEMENTS, { query: "kettlebell" })).toEqual(kettlebell);
    expect(ids(filterMovements(MOVEMENTS, { query: "Kettlebell windmill" }))).toEqual(["kb-windmill"]);
    expect(ids(filterMovements(MOVEMENTS, { query: "push up" }))).toContain("push-up");
    expect(filterMovements(MOVEMENTS, { query: "zzz" })).toEqual([]);
  });
});

test("a custom movement that shares a new built-in's name can still be edited", () => {
  const draft = { ...emptyDraft(), name: "KB Windmill", patterns: ["core"] };
  const mine = draftToRecord(draft, { now: 1 });
  expect(validateDraft(draft, [mine], mine.id).ok).toBe(true);
  expect(validateDraft(draft).errors.name).toMatch(/built-in/);
  expect(validateDraft({ ...draft, name: "KB Halo" }, [mine], mine.id).errors.name).toMatch(/built-in/);
});
