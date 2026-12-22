// Builds src/data/plan.json: the curated 8-week plan (3 main sessions + optional cardio).
// Run with `node scripts/build-base-plan.js`. If you still have the original v5.1
// plan.json you can drop it in place of the generated file instead: the shape is the same.
const fs = require("fs");
const path = require("path");

const BLOCK_OF_WEEK = ["A", "A", "A", "D", "B", "B", "B", "T"];

const blocks = {
  A: { n: "Foundation", d: "Weeks 1–3. Groove positions with moderate loads. Add 2.5–5 kg a week when every rep looked the same." },
  D: { n: "Deload", d: "Week 4. Volume down about 40%, loads light. Move well, sleep, recover." },
  B: { n: "Build", d: "Weeks 5–7. Heavier strength and denser MetCons. Push the pace on the last rounds." },
  T: { n: "Test", d: "Week 8. Heavy triples and a retest of the Week 1–2 benchmarks. Log everything." },
};

const sessionNames = { S1: "S1 Squat", S2: "S2 Press + Pull", S3: "S3 Hinge", C: "Cardio" };

const pct = {
  A: ["5×5 @ 70%", "5×4 @ 75%", "5×3 @ 80%"],
  D: ["3×5 @ 60%, fast and crisp"],
  B: ["4×4 @ 77.5%", "5×3 @ 82.5%", "4×2 @ 87.5%"],
  T: ["Build to a heavy 3 (RPE 9), then 1×3 @ 90% of it"],
};
const schemeFor = (week) => {
  const b = BLOCK_OF_WEEK[week - 1];
  const idx = b === "B" ? week - 5 : b === "A" ? week - 1 : 0;
  return pct[b][idx];
};

const warm = {
  S1: [
    "3 min easy row or bike",
    "2 rounds: 10 Cossack squats · 10 glute bridges · 5 inchworms",
    "Empty bar: 10 front squats · 5 strict presses",
    "Build to your first working set in 3–4 jumps",
  ],
  S2: [
    "3 min easy bike",
    "2 rounds: 10 PVC pass-throughs · 10 scap pull-ups · 10 band pull-aparts",
    "Empty bar: 10 strict presses · 10 bent-over rows",
    "Build to your first working set in 3–4 jumps",
  ],
  S3: [
    "3 min easy row",
    "2 rounds: 10 good mornings · 10 hip bridges · 20 s hollow hold",
    "Empty bar: 5 RDLs · 5 hang muscle cleans",
    "Build to your first working set in 3–4 jumps",
  ],
};

const cool = {
  S1: ["3 min easy bike", "Couch stretch 45 s/side", "Deep squat hold 60 s"],
  S2: ["3 min easy walk", "Lat stretch on the rig 45 s/side", "Doorway pec stretch 45 s/side"],
  S3: ["3 min easy row", "Pigeon 45 s/side", "Child's pose 60 s"],
};

const lifts = {
  S1: (w) => [
    { name: "Back Squat", text: schemeFor(w) + " 1RM, rest 2–3 min", cue: "Brace before every rep. Same depth every set." },
    {
      name: "Accessory superset · 3 rounds",
      items: ["10/side DB Bulgarian split squats", "30–45 s plank"],
      cue: "Rest 60 s between rounds.",
    },
  ],
  S2: (w) => [
    { name: "Strict Press", text: schemeFor(w) + " 1RM, rest 2 min", cue: "Glutes tight, no layback." },
    {
      name: "Pull superset · 4 rounds",
      items: ["5–8 strict pull-ups (banded ok)", "10/side DB rows"],
      cue: "Stop 1–2 reps short of failure.",
    },
  ],
  S3: (w) => [
    { name: "Deadlift", text: schemeFor(w) + " 1RM, rest 2–3 min", cue: "Wedge in, push the floor away, no hitching." },
    { name: "Accessory · 3 rounds", items: ["12 KB swings, crisp hips", "20 s hollow hold"], cue: "Rest 60 s between rounds." },
  ],
};

const W = (format, name, lines, scale) => ({ format, name, lines, scale });
const wods = {
  S1: [
    W(
      "AMRAP 12",
      "Base Camp",
      ["12 cal row", "10 goblet squats (24/16 kg)", "8 burpees"],
      "Fewer calories, lighter bell, step-back burpees.",
    ),
    W(
      "FOR TIME",
      "Ladder 21",
      ["21-15-9", "Thrusters (43/30 kg)", "Cal row", "Cap 10 min"],
      "Thrusters at a weight you can do 10 unbroken fresh.",
    ),
    W(
      "EMOM 16",
      "Four Corners",
      ["Min 1: 15 cal bike or row", "Min 2: 12 KB swings (24/16 kg)", "Min 3: 10 DB front squats (2×22.5/15 kg)", "Min 4: 8 burpees"],
      "Keep 15 s of rest in every minute. Cut reps before you miss a minute.",
    ),
    W("AMRAP 10", "Easy Spin", ["200 m run or 250 m row", "10 air squats", "10 sit-ups"], "Deload: conversational pace, nothing hard."),
    W(
      "5 RFT",
      "Red Line",
      ["12 cal row", "10 front squats (50/35 kg)", "8 bar-facing burpees", "Cap 18 min"],
      "Front squats at about 50% of your 1RM.",
    ),
    W(
      "4 × 4:00",
      "Gearbox",
      ["4 min AMRAP, 2 min rest:", "10 cal bike", "8 DB thrusters (2×22.5/15 kg)", "6 box jumps"],
      "Score total rounds. Same pace every interval.",
    ),
    W(
      "AMRAP 15",
      "Long Haul",
      ["12 DB walking lunges (2×22.5/15 kg)", "10 box jumps (60/50 cm)", "8 hang power cleans (52.5/35 kg)", "12 cal row"],
      "Step-ups for box jumps; DB hang cleans if the barbell slows you down.",
    ),
    W(
      "FOR TIME",
      "Ladder 21 (retest)",
      ["21-15-9", "Thrusters (43/30 kg)", "Cal row", "Cap 10 min"],
      "Same load as Week 2. Compare your time.",
    ),
  ],
  S2: [
    W("AMRAP 10", "Pulley", ["5 pull-ups", "10 push-ups", "15 air squats"], "Ring rows for pull-ups, hands-elevated push-ups."),
    W(
      "EMOM 12",
      "Shoulder Press",
      ["Odd: 10 DB push presses (2×22.5/15 kg)", "Even: 12 cal row"],
      "Pick a DB weight you can do 10 unbroken every time.",
    ),
    W(
      "3 RFT",
      "Hellcat",
      ["400 m run", "21 KB swings (24/16 kg)", "12 pull-ups", "Cap 14 min"],
      "500 m row instead of run; banded pull-ups.",
    ),
    W("3 ROUNDS", "Reset", ["10 ring rows", "10 DB strict presses, light", "200 m jog", "Not for time"], "Deload: easy and smooth."),
    W(
      "FOR TIME",
      "Press Gang",
      ["5-10-15-20-25", "Push-ups", "with 10 cal bike after each set", "Cap 15 min"],
      "Knee push-ups or hands on a box.",
    ),
    W("AMRAP 14", "Upper Deck", ["7 handstand push-ups", "10 toes-to-bar", "14 cal row"], "Pike push-ups and hanging knee raises."),
    W(
      "5 × 3:00",
      "Grip Shift",
      ["3 min on, 1 min off:", "12 DB snatches (22.5/15 kg)", "8 chest-to-bar pull-ups", "Max cal row in the time left"],
      "Score total calories. Pull-ups or ring rows.",
    ),
    W("AMRAP 10", "Pulley (retest)", ["5 pull-ups", "10 push-ups", "15 air squats"], "Same scaling as Week 1. Compare rounds."),
  ],
  S3: [
    W(
      "3 RFT",
      "Swing Shift",
      ["500 m row", "21 KB swings (24/16 kg)", "12 sit-ups", "Cap 14 min"],
      "400 m run instead of row; lighter bell.",
    ),
    W(
      "AMRAP 12",
      "Deadweight",
      ["6 deadlifts (100/70 kg)", "9 box jumps (60/50 cm)", "12 cal bike"],
      "Deadlifts at about 60% of 1RM; step-ups.",
    ),
    W(
      "EMOM 15",
      "Triple Threat",
      ["Min 1: 12 cal bike", "Min 2: 10 DB snatches (22.5/15 kg)", "Min 3: 8 burpees"],
      "Keep 15 s of rest every minute.",
    ),
    W("3 ROUNDS", "Recharge", ["300 m row", "10 KB deadlifts", "10 good mornings", "Not for time"], "Deload: smooth reps only."),
    W("FOR TIME", "Fast Pull", ["21-15-9", "Power cleans (52.5/35 kg)", "Burpees", "Cap 10 min"], "Hang power cleans or DB cleans."),
    W("4 RFT", "Hill Repeats", ["400 m run", "15 KB swings (24/16 kg)", "10 toes-to-bar", "Cap 18 min"], "Hanging knee raises; 500 m row."),
    W(
      "CHIPPER",
      "Long Pull",
      [
        "For time:",
        "50 cal row",
        "40 KB swings (24/16 kg)",
        "30 sit-ups",
        "20 DB snatches (22.5/15 kg)",
        "10 deadlifts (100/70 kg)",
        "Cap 20 min",
      ],
      "Scale reps by a third if the cap looks out of reach.",
    ),
    W(
      "3 RFT",
      "Swing Shift (retest)",
      ["500 m row", "21 KB swings (24/16 kg)", "12 sit-ups", "Cap 14 min"],
      "Same scaling as Week 1. Compare your time.",
    ),
  ],
};

const cardio = [
  ["30 min zone 2: row, bike or run", "Nose breathing only, you could hold a conversation"],
  ["35 min zone 2", "Last 5 min slightly quicker"],
  ["8 × 2 min steady / 1 min easy", "Steady = can speak in short sentences"],
  ["25 min easy, any machine", "Deload: keep it truly easy"],
  ["40 min zone 2", "Mix machines every 10 min if you like"],
  ["6 × 3 min hard / 2 min easy", "Hard = 8/10 effort, hold the same pace every rep"],
  ["10 × 1 min fast / 1 min easy", "Then 10 min easy"],
  ["2 km row or 5 km run time trial", "Log the time; compare it with next block"],
];

const weeks = BLOCK_OF_WEEK.map((block, i) => {
  const w = i + 1;
  const sessions = {};
  ["S1", "S2", "S3"].forEach((s) => {
    sessions[s] = [
      { id: "warm", kind: "list", title: "Warm-up", meta: "10 min", items: warm[s] },
      {
        id: "str",
        kind: "lifts",
        title: "Strength",
        meta: block === "D" ? "12 min" : "20 min",
        cue: "Percentages are of your 1RM (or a recent heavy 3 × 1.1).",
        lifts: lifts[s](w),
      },
      { id: "wod", kind: "wod", title: "MetCon", meta: "15 min", ...wods[s][i] },
      { id: "cool", kind: "list", title: "Cooldown", meta: "5 min", items: cool[s] },
    ];
  });
  sessions.C = [
    {
      id: "warm",
      kind: "list",
      title: "Warm-up",
      meta: "5 min",
      items: ["5 min very easy on the same machine", "10 leg swings/side, 10 arm circles"],
    },
    { id: "main", kind: "list", title: "Cardio", meta: "30–40 min", cue: cardio[i][1], items: [cardio[i][0]] },
    { id: "cool", kind: "list", title: "Cooldown", meta: "5 min", items: ["Easy walk", "Calf and hip flexor stretch, 45 s/side"] },
  ];
  return { week: w, block, sessions };
});

const out = path.join(__dirname, "..", "src", "data", "plan.json");
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ blocks, sessionNames, weeks }, null, 1) + "\n");
console.log(`Wrote ${out}`);
