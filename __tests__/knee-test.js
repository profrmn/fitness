import basePlan from "../src/data/plan.json";
import {
  ALL_EQUIPMENT,
  KNEE_FAMILIES,
  KNEE_FAMILIES_ALL,
  KNEE_FAMILY_INFO,
  KNEE_OK_IDS,
  MOVEMENTS,
  MOVEMENT_BY_ID,
  PRESETS,
  countKneeSwaps,
  findKneeMoves,
  generatePlan,
  generateWorkout,
  kneeFamilyOf,
  kneeSubRecord,
  kneeSubsForText,
  kneeSubstitute,
  sectionLines,
  toMovement,
} from "../src/generator";
import { EMPTY, migrate } from "../src/state/migrate";

const SEEDS = Array.from({ length: 40 }, (_, i) => 50 + i * 1291);
const GEAR_SETS = [[], ...ALL_EQUIPMENT.map((e) => [e]), ["barbell", "dumbbell"], ["kettlebell", "rower"], ALL_EQUIPMENT];
const tagged = MOVEMENTS.filter((m) => m.knee);
const untagged = MOVEMENTS.filter((m) => !m.knee);
const KNEE_OK = new Set(KNEE_OK_IDS);
const gearName = (g) => (g.length ? g.join("+") : "bodyweight");

const subName = (text, equipment) => {
  const subs = kneeSubsForText(text, { equipment });
  return subs.length ? subs[0].sub.name : null;
};

const subOf = (text, equipment) => {
  const subs = kneeSubsForText(text, { equipment });
  return subs.length ? subs[0].sub : null;
};

// A swap must never be another knee-stressing movement.
function expectKneeFriendlySub(sub, equipment) {
  const have = new Set(equipment || ALL_EQUIPMENT);
  sub.equipment.forEach((e) => expect(have.has(e)).toBe(true));
  expect(findKneeMoves(sub.name)).toEqual([]);
  const m = MOVEMENT_BY_ID[sub.id];
  if (m) {
    expect(m.knee).toBeNull();
  }
}

describe("knee tags in the movement database", () => {
  test("every knee-stressing squat, lunge or jump is tagged with a known family", () => {
    // Hip hinges that only borrow a secondary lunge pattern (Single-leg RDL) are knee-friendly.
    // Controlled step-ups, reverse lunges and wall sits are intentionally untagged.
    const stresses = (m) =>
      !KNEE_OK.has(m.id) &&
      m.patterns.some((p, i) => ["squat", "lunge", "plyo"].includes(p) && (i === 0 || m.patterns[0] !== "hinge"));
    MOVEMENTS.filter(stresses).forEach((m) => {
      expect(m.knee).toBeTruthy();
      expect(KNEE_FAMILIES_ALL).toContain(m.knee);
    });
  });

  test("the tag table matches the database", () => {
    const ids = Object.values(KNEE_FAMILIES).flat();
    expect(new Set(ids).size).toBe(ids.length);
    ids.forEach((id) => expect(MOVEMENT_BY_ID[id]).toBeDefined());
    expect(tagged.map((m) => m.id).sort()).toEqual([...ids].sort());
    Object.keys(KNEE_FAMILIES).forEach((f) => expect(KNEE_FAMILY_INFO[f]).toBeDefined());
  });

  test("the movements the partner asked about are tagged", () => {
    [
      "bb-back-squat",
      "bb-front-squat",
      "db-goblet-squat",
      "db-split-squat",
      "walking-lunge",
      "cossack-squat",
      "bb-thruster",
      "box-jump",
      "jump-squat",
      "tuck-jump",
      "pistol",
      "burpee",
      "run",
      "shuttle",
      "skater",
    ].forEach((id) => expect(MOVEMENT_BY_ID[id].knee).toBeTruthy());
  });

  test("controlled step-ups, reverse lunges and wall sits stay knee-friendly", () => {
    KNEE_OK_IDS.forEach((id) => {
      expect(MOVEMENT_BY_ID[id]).toBeDefined();
      expect(MOVEMENT_BY_ID[id].knee).toBeNull();
      expect(findKneeMoves(MOVEMENT_BY_ID[id].name)).toEqual([]);
    });
  });

  test("knee-friendly staples are not tagged", () => {
    [
      "bb-bench-press",
      "bb-bent-row",
      "pull-up",
      "bb-strict-press",
      "dead-bug",
      "kb-woodchop-high-low",
      "kb-halo",
      "bb-rdl",
      "glute-bridge",
      "kb-swing",
      "bb-deadlift",
      "row",
      "bike",
      "plank",
      "hollow-hold",
      "push-up",
      "t2b",
      "mountain-climber",
      "bb-push-press",
      "db-push-press",
      "wall-sit",
      "box-step-up",
      "reverse-lunge",
      "kb-reverse-lunge",
    ].forEach((id) => expect(MOVEMENT_BY_ID[id].knee).toBeNull());
  });

  test("custom movements are judged by their patterns", () => {
    const rec = (patterns) => toMovement({ id: "c", name: "Thing", patterns, roles: ["metcon"] });
    expect(kneeFamilyOf(rec(["lunge"]))).toBe("lunge");
    expect(kneeFamilyOf(rec(["squat", "push-v"]))).toBe("squat");
    expect(kneeFamilyOf(rec(["plyo"]))).toBe("jump");
    expect(kneeFamilyOf(rec(["pull-h"]))).toBeNull();
    expect(kneeFamilyOf(MOVEMENT_BY_ID["bb-back-squat"])).toBe("squat");
  });
});

describe("every knee-stressing movement resolves to a valid swap", () => {
  test.each(GEAR_SETS.map((g) => [gearName(g), g]))("built-ins with %s", (_name, gear) => {
    tagged.forEach((m) => {
      const sub = kneeSubstitute(m.knee, gear);
      expect(sub).toBeTruthy();
      expectKneeFriendlySub(sub, gear);
      expect(sub.id).not.toBe(m.id);
    });
  });

  test("unknown equipment assumes a full gym", () => {
    tagged.forEach((m) => expectKneeFriendlySub(kneeSubstitute(m.knee, null), ALL_EQUIPMENT));
    expect(kneeSubstitute("squat", null).name).toBe("High Box Squat");
    expect(kneeSubstitute("squat", null).note).toBe("vertical shins");
  });

  test("every family and every listed swap is real, bodyweight-backed and knee-friendly", () => {
    KNEE_FAMILIES_ALL.forEach((family) => {
      const info = KNEE_FAMILY_INFO[family];
      info.subs.forEach((id) => {
        const rec = kneeSubRecord(id);
        expect(rec).toBeTruthy();
        expectKneeFriendlySub(rec, ALL_EQUIPMENT);
      });
      expect(kneeSubstitute(family, [])).toBeTruthy();
      expect(kneeSubstitute(family, []).equipment).toEqual([]);
    });
    expect(kneeSubstitute("nope")).toBeNull();
  });

  test("squat and lunge families prefer quad-focused swaps, not pure hip hinges", () => {
    const quadFamilies = ["squat", "frontsquat", "goblet", "airsquat", "lunge", "split"];
    const hingeIds = new Set(["bb-rdl", "db-rdl", "kb-rdl", "kb-swing", "kb-sl-rdl", "db-hip-thrust", "hip-thrust", "glute-bridge", "sl-glute-bridge", "sl-hip-thrust", "good-morning"]);
    quadFamilies.forEach((family) =>
      GEAR_SETS.forEach((gear) => {
        const sub = kneeSubstitute(family, gear);
        expect(hingeIds.has(sub.id)).toBe(false);
      }),
    );
  });

  test("posterior / lateral leg families still use hip-dominant swaps", () => {
    ["cossack", "pistol"].forEach((family) => {
      const sub = kneeSubstitute(family, []);
      const m = MOVEMENT_BY_ID[sub.id];
      expect(m.patterns[0]).toBe("hinge");
    });
    expect(kneeSubstitute("pistol", ["box"]).id).toBe("box-step-up");
  });
});

describe("equipment is respected", () => {
  test("bodyweight-only never suggests a barbell, dumbbell or kettlebell move", () => {
    tagged.forEach((m) => expect(kneeSubstitute(m.knee, []).equipment).toEqual([]));
    expect(subName("Back Squat", [])).toBe("Spanish Squat");
    expect(subName("10 lunges", [])).toBe("Reverse Lunge");
    expect(subName("20 box jumps", [])).toBe("Shadow Boxing");
    expect(subName("400 m run", [])).toBe("Shadow Boxing");
    expect(subName("12 thrusters", [])).toBe("Pike Push-up");
    expect(subName("Back Squat", [])).not.toMatch(/Romanian|Barbell|KB|DB|High Box/);
  });

  test("Full Gym / barbell / dumbbell / kettlebell pick quad-matched swaps", () => {
    expect(subName("Back Squat", ALL_EQUIPMENT)).toBe("High Box Squat");
    expect(subOf("Back Squat", ALL_EQUIPMENT).note).toBe("vertical shins");
    expect(subName("Back Squat", ["barbell", "box"])).toBe("High Box Squat");
    expect(subName("Back Squat", ["dumbbell", "box"])).toBe("DB High Box Squat");
    expect(subName("Back Squat", ["kettlebell", "box"])).toBe("KB High Box Squat");
    expect(subName("Back Squat", ["run"])).toBe("Reverse Sled Drag");
    expect(subName("Front Squat", ["barbell", "box"])).toBe("High Box Squat");
    expect(subName("12 goblet squats", ["kettlebell", "box"])).toBe("KB High Box Squat");
    expect(subName("12 goblet squats", ["dumbbell", "box"])).toBe("DB High Box Squat");
    expect(subName("12 goblet squats", ["kettlebell"])).toBe("Spanish Squat");
    expect(subName("10/side split squats", ["dumbbell", "box"])).toBe("DB Box Step-up");
    expect(subName("10/side split squats", ["kettlebell", "box"])).toBe("KB Box Step-up");
    expect(subName("10/side split squats", ["kettlebell"])).toBe("Short-Range Split Squat");
    expect(subName("10 lunges", ["dumbbell", "box"])).toBe("DB Box Step-up");
    expect(subName("10 lunges", ["kettlebell"])).toBe("KB Goblet Reverse Lunge");
    expect(subName("10 Cossack squats", [])).toBe("Hamstring Walkout");
  });

  test("controlled box step-ups are not swapped away", () => {
    expect(kneeSubsForText("10 box step-ups", { equipment: ["dumbbell", "box"] })).toEqual([]);
    expect(kneeSubsForText("12 Box Step-ups", { equipment: ALL_EQUIPMENT })).toEqual([]);
    expect(findKneeMoves("10 box step-ups")).toEqual([]);
  });

  test("plyo step-ups still count as jumps", () => {
    expect(findKneeMoves("10 plyo step-ups")[0].family).toBe("jump");
    expect(subName("10 jumping step-ups", ["rower"])).toBe("Row");
  });

  test("thrusters and wall balls swap to a press that spares the knees", () => {
    expect(subName("12 thrusters", ["dumbbell"])).toBe("DB Push Press");
    expect(subName("12 thrusters", ["kettlebell"])).toBe("KB Push Press");
    expect(subName("20 wall balls", ["kettlebell"])).toBe("KB Push Press");
    expect(subName("20 wall balls", [])).toBe("Pike Push-up");
  });

  test("jumps, running and burpees swap to low-impact conditioning", () => {
    expect(subName("15 box jumps", ["kettlebell"])).toBe("KB Swing");
    expect(subName("15 box jumps", ["rower"])).toBe("Row");
    expect(subName("15 broad jumps", ["bike"])).toBe("Bike");
    expect(subName("400 m run", ["rower", "bike"])).toBe("Row");
    expect(subName("400 m run", ["bike"])).toBe("Bike");
    expect(subName("30 tuck jumps", [])).toBe("Plank Shoulder Tap");
    expect(subName("30 tuck jumps", ["bike"])).toBe("Bike");
    expect(subName("8 burpees", ALL_EQUIPMENT)).toBe("Step-back Burpee (no jump)");
    expect(subName("20 double-unders", [])).toBe("Shadow Boxing");
  });
});

describe("presets pick the right squat and lunge swaps", () => {
  const byId = Object.fromEntries(PRESETS.map((p) => [p.id, p.options.equipment]));

  test("Full Gym prefers high box squats and weighted step-ups", () => {
    const gear = byId.gym;
    expect(subName("Back Squat", gear)).toBe("High Box Squat");
    expect(subName("Front Squat", gear)).toBe("High Box Squat");
    expect(subName("10 goblet squats", gear)).toBe("KB High Box Squat");
    expect(subName("10 lunges", gear)).toBe("DB Box Step-up");
    expect(subName("10/side DB Bulgarian split squats", gear)).toBe("DB Box Step-up");
    expect(subOf("Back Squat", gear).note).toMatch(/vertical shins/);
    expect(subOf("10 lunges", gear).note).toMatch(/controlled low box/);
  });

  test("Home + KB uses KB reverse lunges and Spanish / wall-sit squat options", () => {
    const gear = byId["home-kb"];
    expect(subName("Back Squat", gear)).toBe("Spanish Squat");
    expect(subName("12 goblet squats", gear)).toBe("Spanish Squat");
    expect(subName("10 lunges", gear)).toBe("KB Goblet Reverse Lunge");
    expect(subName("10/side split squats", gear)).toBe("Short-Range Split Squat");
    expect(subName("5 air squats", gear)).toBe("High Box Squat");
  });

  test("Home and Travel stay bodyweight and quad-focused", () => {
    [byId.home, byId.travel].forEach((gear) => {
      expect(subName("Back Squat", gear)).toBe("Spanish Squat");
      expect(subName("Front Squat", gear)).toBe("Spanish Squat");
      expect(subName("10 goblet squats", gear)).toBe("Spanish Squat");
      expect(subName("10 lunges", gear)).toBe("Reverse Lunge");
      expect(subName("10/side Bulgarian split squats", gear)).toBe("Short-Range Split Squat");
      expect(subName("5 squat-to-stands", gear)).toBe("High Box Squat");
      expect(kneeSubstitute("squat", gear).equipment).toEqual([]);
      expect(kneeSubstitute("lunge", gear).equipment).toEqual([]);
    });
  });
});

describe("text matching", () => {
  test("each built-in name (and plural) maps to its own family", () => {
    tagged.forEach((m) => {
      expect(findKneeMoves(m.name).map((f) => f.family)).toEqual([m.knee]);
      expect(findKneeMoves(m.many).map((f) => f.family)).toEqual([m.knee]);
      expect(findKneeMoves(`12 ${m.many} (2×20 kg)`).map((f) => f.family)).toEqual([m.knee]);
    });
  });

  test("knee-friendly movements return nothing, so nothing is cluttered", () => {
    untagged.forEach((m) => {
      expect(findKneeMoves(m.name)).toEqual([]);
      expect(findKneeMoves(m.many)).toEqual([]);
      expect(kneeSubsForText(`10 ${m.many}`)).toEqual([]);
    });
    [
      "Bench Press",
      "Strict Press",
      "5 pull-ups",
      "10 dead bugs",
      "KB Woodchopper (high to low)",
      "10 KB halos",
      "10 RDLs",
      "20 glute bridges",
      "12 KB swings, crisp hips",
      "20 s hollow hold",
      "10 toes-to-bar",
      "3 min easy row or bike",
      "Pigeon 45 s/side",
      "Step-back Burpee (no jump)",
      "Hanging Knee Raise",
      "Deadlift",
      "Build to your first working set in 3–4 jumps",
      "10 box step-ups",
      "8 reverse lunges/side",
      "40 s wall sit",
      "High Box Squat",
      "Spanish Squat",
      "DB Box Step-up",
      "Short-Range Split Squat",
      "Assisted Reverse Lunge",
      "Banded TKE",
      "Reverse Sled Drag",
    ].forEach((t) => expect(kneeSubsForText(t)).toEqual([]));
  });

  test("a line with several knee-stressing moves gets one swap per family", () => {
    const subs = kneeSubsForText("3 rounds: 8 reverse lunges/side · 10 lateral lunges · 6 world's greatest stretch/side");
    expect(subs.map((s) => s.family)).toEqual(["wgs", "lunge"]);
    expect(subs.find((s) => s.family === "lunge").sub.name).toBe("DB Box Step-up");
    expect(kneeSubsForText("alternate 30 s jumping jacks and 30 s high knees in place, easy")).toHaveLength(1);
  });

  test("specific names win over generic ones", () => {
    expect(findKneeMoves("KB Goblet Jump Squat")[0].family).toBe("jump");
    expect(findKneeMoves("Burpee Box Jump-over")[0].family).toBe("burpee");
    expect(findKneeMoves("KB Goblet Reverse Lunge")).toEqual([]);
    expect(findKneeMoves("DB Front Squat")[0].family).toBe("goblet");
    expect(findKneeMoves("Front Squat")[0].family).toBe("frontsquat");
    expect(findKneeMoves("Overhead Squat")[0].family).toBe("squat");
    expect(findKneeMoves("5 squat-to-stands")[0].family).toBe("airsquat");
    expect(findKneeMoves("Deep squat hold, 60 s")[0].family).toBe("deepsquat");
  });

  test("wall balls and wall walks are told apart; wall sits stay friendly", () => {
    expect(findKneeMoves("20 wall balls")[0].family).toBe("wallball");
    expect(findKneeMoves("40 s wall sit")).toEqual([]);
    expect(findKneeMoves("3 wall walks")).toEqual([]);
  });

  test("the user's own knee-stressing movements are matched by name", () => {
    const custom = [
      { id: "c1", name: "Sled Step Down", patterns: ["lunge"], roles: ["metcon"] },
      { id: "c2", name: "Cable Row", patterns: ["pull-h"], roles: ["metcon"] },
      { id: "c3", name: "Stair Hop", patterns: ["plyo"], roles: ["metcon"] },
    ];
    expect(kneeSubsForText("12 Sled Step Downs", { custom }).map((s) => s.family)).toEqual(["lunge"]);
    expect(kneeSubsForText("20 stair hops", { custom, equipment: [] })[0].sub.name).toBe("Shadow Boxing");
    expect(kneeSubsForText("12 Cable Rows", { custom })).toEqual([]);
    expect(kneeSubsForText("12 Sled Step Downs")).toEqual([]);
  });
});

describe("the built-in 8-week plan", () => {
  const lines = [];
  basePlan.weeks.forEach((w) =>
    Object.values(w.sessions).forEach((secs) => secs.forEach((sec) => sectionLines(sec).forEach((l) => lines.push(l)))),
  );

  test("every knee-stressing line resolves to a valid swap", () => {
    const KEYWORDS = /squat|lunge|thruster|wall ?ball|jump|burpee|\brun\b|\bjog\b|hop|skater|pistol|couch stretch/i;
    const friendly = /reverse lunge|wall sit|step-?up|high box|spanish squat/i;
    const risky = lines.filter((l) => KEYWORDS.test(l) && !friendly.test(l) && !/^Build to your first working set/.test(l));
    expect(risky.length).toBeGreaterThan(15);
    risky.forEach((l) => {
      const subs = kneeSubsForText(l);
      expect(subs.length).toBeGreaterThan(0);
      subs.forEach((s) => expectKneeFriendlySub(s.sub, null));
    });
  });

  test("covers the lifts and conditioning in the plan", () => {
    const families = new Set(lines.flatMap((l) => findKneeMoves(l).map((f) => f.family)));
    ["squat", "frontsquat", "goblet", "split", "cossack", "airsquat", "thruster", "jump", "burpee", "run", "deepsquat", "couch"].forEach(
      (f) => expect(families.has(f)).toBe(true),
    );
  });

  test("lines that are already knee-friendly stay clean", () => {
    [
      "Deadlift",
      "Strict Press",
      "12 KB swings, crisp hips",
      "10 KB deadlifts",
      "10 good mornings",
      "12 cal row",
      "10 toes-to-bar",
      "5 pull-ups",
    ].forEach((l) => {
      expect(lines).toContain(l);
      expect(kneeSubsForText(l)).toEqual([]);
    });
  });

  test("concrete swaps in the plan", () => {
    expect(subName("Back Squat", null)).toBe("High Box Squat");
    expect(subName("10 goblet squats (24/16 kg)", null)).toBe("KB High Box Squat");
    expect(subName("10/side DB Bulgarian split squats", null)).toBe("DB Box Step-up");
    expect(subName("8 burpees", null)).toBe("Step-back Burpee (no jump)");
    expect(subName("Couch stretch 45 s/side", null)).toBe("Edge-of-bed Hip Flexor Stretch");
  });

  test("swaps are counted per line", () => {
    const s1 = basePlan.weeks[0].sessions.S1;
    expect(countKneeSwaps(s1, { equipment: null })).toBeGreaterThanOrEqual(4);
    expect(countKneeSwaps([], {})).toBe(0);
    expect(countKneeSwaps(basePlan.weeks[0].sessions.S2, { equipment: null })).toBeLessThan(countKneeSwaps(s1, { equipment: null }));
  });
});

describe("generated workouts and plans", () => {
  const checkSections = (sections, equipment) => {
    sections.forEach((sec) =>
      sectionLines(sec).forEach((l) => kneeSubsForText(l, { equipment }).forEach((s) => expectKneeFriendlySub(s.sub, equipment))),
    );
  };

  test.each(PRESETS.map((p) => [p.id, p.options]))("%s workouts: every swap fits the gear", (_id, opts) => {
    SEEDS.forEach((seed) => {
      ["full", "lower", "engine", "upper"].forEach((focus) => {
        const w = generateWorkout({ ...opts, focus, duration: 45 }, seed);
        checkSections(w.sections, w.options.equipment);
      });
    });
  });

  test("lower-body days always have something to swap and every named movement is covered", () => {
    SEEDS.forEach((seed) => {
      const w = generateWorkout({ focus: "lower", duration: 60 }, seed);
      expect(countKneeSwaps(w.sections, { equipment: w.options.equipment })).toBeGreaterThan(0);
      w.sections.forEach((sec) =>
        (sec.movements || []).forEach((id) => {
          const m = MOVEMENT_BY_ID[id];
          if (!m || sec.kind === "list") return;
          const lines = sectionLines(sec).join(" | ");
          if (m.knee && lines.toLowerCase().includes(m.name.toLowerCase().replace(/ \(.*/, ""))) {
            expect(findKneeMoves(lines).length).toBeGreaterThan(0);
          }
        }),
      );
    });
  });

  test("a Travel / Hotel plan never suggests gear", () => {
    const travel = PRESETS.find((p) => p.id === "travel").options;
    const { plan } = generatePlan({ weeks: 6, seed: 4, options: { ...travel, goal: "muscle", targets: ["legs"] } });
    let swaps = 0;
    plan.weeks.forEach((wk) =>
      Object.values(wk.sessions).forEach((secs) =>
        secs.forEach((sec) =>
          sectionLines(sec).forEach((l) =>
            kneeSubsForText(l, { equipment: [] }).forEach((s) => {
              swaps++;
              expect(s.sub.equipment).toEqual([]);
            }),
          ),
        ),
      ),
    );
    expect(swaps).toBeGreaterThan(0);
  });

  test("workouts built without knee-stressing moves show no swaps (no clutter)", () => {
    const w = generateWorkout({ focus: "upper", duration: 30, equipment: ["dumbbell", "pullup"], smallSpace: true, cooldown: false }, 5);
    const lines = w.sections.flatMap((s) => sectionLines(s)).filter((l) => !/jumping jacks|high knees/i.test(l));
    expect(lines.length).toBeGreaterThan(5);
    const swaps = lines.filter((l) => kneeSubsForText(l, { equipment: ["dumbbell", "pullup"] }).length);
    swaps.forEach((l) => expect(l).toMatch(/squat|lunge|jump|burpee|thruster/i));
  });
});

describe("toggle state", () => {
  test("is off by default and survives a save and load", () => {
    expect(EMPTY.kneeSubs).toBe(false);
    expect(migrate(null, null).kneeSubs).toBe(false);
    const on = migrate(JSON.stringify({ ...migrate(null, null), kneeSubs: true }), null);
    expect(on.kneeSubs).toBe(true);
    expect(migrate(JSON.stringify(on), null).kneeSubs).toBe(true);
    expect(migrate(JSON.stringify({ ...on, kneeSubs: false }), null).kneeSubs).toBe(false);
  });

  test("old state without the flag, or with junk, reads as off", () => {
    const old = { ...EMPTY };
    delete old.kneeSubs;
    expect(migrate(JSON.stringify(old), null).kneeSubs).toBe(false);
    expect(migrate(JSON.stringify({ ...EMPTY, kneeSubs: "yes" }), null).kneeSubs).toBe(false);
    expect(migrate(JSON.stringify({ ...EMPTY, kneeSubs: 1 }), null).kneeSubs).toBe(false);
  });

  test("turning it on never changes the stored workout", () => {
    const w = generateWorkout({ duration: 45 }, 9);
    const before = JSON.stringify(w);
    w.sections.forEach((s) => sectionLines(s).forEach((l) => kneeSubsForText(l, { equipment: w.options.equipment })));
    expect(JSON.stringify(w)).toBe(before);
  });
});
