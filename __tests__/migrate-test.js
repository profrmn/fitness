import { EMPTY, LEGACY_KEY, migrate, progressKey, switchPlan } from "../src/state/migrate";

const legacy = {
  week: 3,
  session: "S2",
  done: { "w1:S1:warm": true, "w3:S2:wod": true },
  logs: { "w1:S1:wod:result": "7+4", "w1:S1:str:anchor": "80 kg" },
  checkin: { "w1:bw": "82.4", "w1:notes": "felt good" },
};

describe("storage migration", () => {
  test("imports v5.1 data and keeps its keys", () => {
    const s = migrate(null, JSON.stringify(legacy));
    expect(s.week).toBe(3);
    expect(s.session).toBe("S2");
    expect(s.done).toEqual(legacy.done);
    expect(s.logs).toEqual(legacy.logs);
    expect(s.checkin).toEqual(legacy.checkin);
    expect(s.migratedFrom).toBe(LEGACY_KEY);
    expect(s.library).toEqual([]);
    expect(s.activePlan).toBe("base");
  });

  test("current-format data wins over legacy data", () => {
    const current = { ...EMPTY, week: 6, library: [{ id: "x" }] };
    const s = migrate(JSON.stringify(current), JSON.stringify(legacy));
    expect(s.week).toBe(6);
    expect(s.library).toEqual([{ id: "x" }]);
  });

  test("corrupt or missing data falls back to defaults", () => {
    expect(migrate("{nope", "also bad").week).toBe(1);
    expect(migrate(null, null)).toEqual({ ...EMPTY });
    expect(migrate(JSON.stringify({ done: "x", library: 4 })).done).toEqual({});
  });

  test("new generator prefs are merged into older saved prefs", () => {
    const s = migrate(JSON.stringify({ genPrefs: { duration: 60 } }));
    expect(s.genPrefs.duration).toBe(60);
    expect(s.genPrefs.focus).toBe("full");
  });

  test("switching plans remembers each plan's week and session", () => {
    let s = migrate(null, JSON.stringify(legacy));
    s = { ...s, plans: { p1: { id: "p1" } } };
    s = switchPlan(s, "p1");
    expect([s.activePlan, s.week, s.session]).toEqual(["p1", 1, "S1"]);
    s = switchPlan({ ...s, week: 5, session: "S3" }, "base");
    expect([s.activePlan, s.week, s.session]).toEqual(["base", 3, "S2"]);
    s = switchPlan(s, "p1");
    expect([s.week, s.session]).toEqual([5, "S3"]);
    expect(switchPlan(s, "missing").activePlan).toBe("base");
  });

  test("base-plan progress keys match the v5.1 format", () => {
    expect(progressKey("base", 1, "S1", "wod")).toBe("w1:S1:wod");
    expect(progressKey("plan-abc", 1, "S1", "wod")).toBe("plan-abc|w1:S1:wod");
  });
});
