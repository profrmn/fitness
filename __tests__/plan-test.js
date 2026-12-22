import { generatePlan, MOVEMENT_BY_ID } from "../src/generator";

describe("generatePlan", () => {
  test.each([4, 6, 8])("%i-week plan has the same shape as the base plan", (weeks) => {
    const { plan } = generatePlan({ weeks, seed: 11 });
    expect(plan.weeks).toHaveLength(weeks);
    plan.weeks.forEach((w, i) => {
      expect(w.week).toBe(i + 1);
      expect(plan.blocks[w.block]).toBeDefined();
      Object.keys(plan.sessionNames).forEach((s) => {
        const ids = w.sessions[s].map((x) => x.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(ids).toContain("wod");
      });
    });
    expect(plan.mainSessions).toEqual(["S1", "S2", "S3"]);
  });

  test("is deterministic for a seed", () => {
    expect(generatePlan({ seed: 3 })).toEqual(generatePlan({ seed: 3 }));
  });

  test("keeps the same lift through a block and progresses the load", () => {
    const { plan } = generatePlan({ weeks: 8, seed: 21, options: { intensity: 2 } });
    const lift = (week) => plan.weeks[week - 1].sessions.S1.find((x) => x.id === "str").lifts[0];
    expect(lift(2).movement).toBe(lift(1).movement);
    expect(lift(3).movement).toBe(lift(1).movement);
    expect(lift(4).movement).toBe(lift(1).movement);
    if (MOVEMENT_BY_ID[lift(1).movement].load?.kind === "bb") {
      expect(lift(2).pct).toBeGreaterThan(lift(1).pct);
      expect(lift(3).pct).toBeGreaterThan(lift(2).pct);
      expect(lift(4).pct).toBeLessThan(lift(1).pct);
    }
  });

  test("respects equipment across the whole plan", () => {
    const { plan } = generatePlan({ weeks: 6, seed: 9, options: { equipment: ["dumbbell", "pullup"] } });
    plan.weeks.forEach((w) =>
      Object.values(w.sessions).forEach((secs) =>
        secs.forEach((sec) =>
          (sec.movements || []).forEach((id) => MOVEMENT_BY_ID[id].equipment.forEach((e) => expect(["dumbbell", "pullup"]).toContain(e))),
        ),
      ),
    );
  });
});
