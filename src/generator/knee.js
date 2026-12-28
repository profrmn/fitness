// Knee-friendly substitutes for a training partner with sore knees.
//
// Knee-stressing movements (squats, lunges, step-ups, thrusters, wall balls, jumps, burpees,
// running) belong to a *family*. Built-in movements carry their family in `m.knee`
// (movements.js); free text (the static 8-week plan, warm-up drills, saved workouts,
// custom movements) is matched by the rules below. Each family has an ordered list of
// swaps that train the same muscles or give the same stimulus without loading the knee
// joint (hip-dominant glute and hamstring work, low-impact conditioning). The first swap
// whose equipment is on hand wins and the last one in every list is bodyweight, so every
// family always resolves.
//
// Pure JS, no React Native imports.

import { ALL_EQUIPMENT, MOVEMENT_BY_ID } from "./movements";

const EXTRA_SUBS = {
  "figure-4": {
    name: "Figure-4 Glute Stretch",
    equipment: [],
    cue: "Lying on your back, ankle over the opposite knee, pull the thigh toward you.",
  },
  "edge-hip-flexor": {
    name: "Edge-of-bed Hip Flexor Stretch",
    equipment: [],
    cue: "Lie on the bed edge, hug one knee in, let the other leg hang and relax.",
  },
};

export const KNEE_FAMILY_INFO = {
  squat: { label: "Squats", subs: ["bb-rdl", "db-hip-thrust", "kb-rdl", "hip-thrust"] },
  frontsquat: { label: "Front squats", subs: ["good-morning", "db-hip-thrust", "kb-rdl", "hip-thrust"] },
  goblet: { label: "Goblet / front-rack squats", subs: ["kb-swing", "db-rdl", "glute-bridge"] },
  airsquat: { label: "Bodyweight squats", subs: ["kb-swing", "glute-bridge"] },
  wallsit: { label: "Wall sits", subs: ["glute-bridge-march"] },
  cossack: { label: "Cossack squats", subs: ["hamstring-walkout"] },
  pistol: { label: "Pistol squats", subs: ["sl-hip-thrust"] },
  lunge: { label: "Lunges", subs: ["kb-sl-rdl", "sl-glute-bridge"] },
  split: { label: "Split squats", subs: ["kb-sl-rdl", "db-rdl", "sl-hip-thrust"] },
  stepup: { label: "Step-ups", subs: ["db-hip-thrust", "sl-hip-thrust"] },
  thruster: { label: "Thrusters", subs: ["db-push-press", "kb-push-press", "bb-push-press", "pike-push-up"] },
  wallball: { label: "Wall balls", subs: ["db-push-press", "kb-push-press", "pike-push-up"] },
  jump: { label: "Jumps", subs: ["kb-swing", "row", "bike", "shadow-boxing"] },
  hop: { label: "Hops", subs: ["bike", "plank-shoulder-tap"] },
  run: { label: "Running", subs: ["row", "bike", "kb-swing", "shadow-boxing"] },
  rope: { label: "Jump rope", subs: ["row", "bike", "shadow-boxing"] },
  jacks: { label: "Jacks / high knees", subs: ["shadow-boxing"] },
  burpee: { label: "Burpees", subs: ["step-back-burpee"] },
  deepsquat: { label: "Deep squat hold", subs: ["figure-4"] },
  couch: { label: "Couch stretch", subs: ["edge-hip-flexor"] },
  wgs: { label: "World's greatest stretch", subs: ["inchworm"] },
};

export const KNEE_FAMILIES_ALL = Object.keys(KNEE_FAMILY_INFO);

const subRecord = (id) => {
  const m = MOVEMENT_BY_ID[id];
  if (m) return { id, name: m.name, equipment: m.equipment, cue: m.cue };
  const x = EXTRA_SUBS[id];
  return x ? { id, name: x.name, equipment: x.equipment, cue: x.cue } : null;
};

export const kneeSubRecord = subRecord;

// `equipment` is the workout's gear. null / undefined means unknown (the static plan),
// which assumes a full gym; [] means bodyweight only.
export function kneeSubstitute(family, equipment = null) {
  const info = KNEE_FAMILY_INFO[family];
  if (!info) return null;
  const have = new Set(equipment || ALL_EQUIPMENT);
  for (const id of info.subs) {
    const rec = subRecord(id);
    if (rec && rec.equipment.every((e) => have.has(e))) return rec;
  }
  return null;
}

// A built-in carries its family. A custom movement is judged by its patterns.
export function kneeFamilyOf(m) {
  if (!m) return null;
  if (m.knee) return m.knee;
  if (!m.custom) return null;
  const p = m.patterns || [];
  if (p.includes("plyo")) return "jump";
  if (p.includes("lunge")) return "lunge";
  if (p.includes("squat")) return "squat";
  return null;
}

// ---------------------------------------------------------------- text rules
//
// Order matters: a range matched by an earlier rule is not matched again, so the
// specific rules ("jump squat", "burpee box jump-over", "goblet reverse lunge") come
// before the generic ones ("squat", "lunge").

const RULES = [
  { family: "deepsquat", re: /\bdeep squat hold\b/gi },
  { family: "couch", re: /\bcouch stretch\b/gi },
  { family: "wgs", re: /\bworld['’]?s greatest stretch\b/gi },
  { family: "wallball", re: /\bwall[- ]?balls?\b/gi },
  { family: "thruster", re: /\bthrusters?\b/gi },
  { family: "burpee", re: /\bburpees?(?:[- ]box[- ]jump[- ]?overs?)?/gi, skip: /step[- ]?back|no[- ]jump|low[- ]impact/i },
  {
    family: "jump",
    re: /\b(?:(?:kb|db)[- ])?(?:goblet[- ])?jump(?:ing)?[- ](?:squats?|lunges?)\b|\bbroad[- ]jumps?\b|\bbox[- ]jumps?\b/gi,
  },
  {
    family: "hop",
    re: /\btuck[- ]jumps?\b|\bskater(?:[- ]hops?)?\b|\b(?:kb[- ])?lateral[- ]hop[- ]overs?\b|\bpogo(?: hops?)?\b|\bsnap[- ]downs?\b|\bskips in place\b/gi,
  },
  { family: "split", re: /\b(?:(?:db|kb)[- ])?(?:bulgarian[- ])?split[- ]squats?\b/gi },
  { family: "cossack", re: /\b(?:kb[- ])?cossack[- ]squats?\b/gi },
  { family: "pistol", re: /\bpistols?(?:[- ]squats?)?\b/gi },
  { family: "lunge", re: /\blunges?\b/gi },
  { family: "stepup", re: /\b(?:box[- ])?step[- ]?ups?\b/gi },
  { family: "wallsit", re: /\bwall[- ]sits?\b/gi },
  { family: "airsquat", re: /\b(?:(?:air|tempo|bodyweight|body[- ]weight)[- ]squats?|squat[- ]to[- ]stands?)\b/gi },
  {
    family: "goblet",
    re: /\b(?:(?:db|kb)[- ](?:double[- ])?front[- ]squats?|(?:(?:db|kb)[- ])?goblet(?:[- ]hold)?[- ]squats?|(?:kb[- ])?(?:single[- ])?rack[- ]squats?)\b/gi,
  },
  { family: "frontsquat", re: /\bfront[- ]squats?\b/gi },
  { family: "squat", re: /\bsquats?\b/gi },
  { family: "run", re: /\b(?:shuttle[- ]runs?|runs?|running|jog(?:ging)?|sprints?)\b/gi },
  { family: "rope", re: /\b(?:double|single)[- ]unders?\b|\bjump(?:ing)?[- ]rope\b|\bskipping rope\b/gi },
  { family: "jacks", re: /\bjumping[- ]jacks?\b|\bhigh[- ]knees\b/gi },
];

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const customCache = new WeakMap();

// Rules for the user's own movements that load the knees (squat, lunge or jump patterns),
// matched by name. Built-in rules win where they already cover the name.
function customRules(custom) {
  if (!Array.isArray(custom) || !custom.length) return [];
  if (customCache.has(custom)) return customCache.get(custom);
  const rules = [];
  custom.forEach((rec) => {
    if (!rec || typeof rec.name !== "string" || !rec.name.trim()) return;
    const family = kneeFamilyOf({ custom: true, patterns: Array.isArray(rec.patterns) ? rec.patterns : [] });
    if (!family) return;
    const body = rec.name
      .trim()
      .split(/[\s-]+/)
      .map(escapeRe)
      .join("[\\s-]+");
    rules.push({ family, re: new RegExp(`\\b${body}s?\\b`, "gi") });
  });
  customCache.set(custom, rules);
  return rules;
}

// Every knee-stressing movement a line of workout text names, one entry per family.
export function findKneeMoves(text, { custom } = {}) {
  const str = String(text || "");
  if (!str) return [];
  const claimed = [];
  const found = [];
  const segmentAround = (idx) => {
    const start = str.lastIndexOf("·", idx) + 1;
    const end = str.indexOf("·", idx);
    return str.slice(start, end === -1 ? str.length : end);
  };
  [...RULES, ...customRules(custom)].forEach((rule) => {
    rule.re.lastIndex = 0;
    let match = rule.re.exec(str);
    while (match) {
      const from = match.index;
      const to = from + match[0].length;
      const overlaps = claimed.some(([a, b]) => from < b && to > a);
      const skipped = rule.skip && rule.skip.test(segmentAround(from));
      if (!overlaps && !skipped) {
        claimed.push([from, to]);
        if (!found.includes(rule.family)) found.push(rule.family);
      }
      if (match[0].length === 0) rule.re.lastIndex++;
      match = rule.re.exec(str);
    }
  });
  return found.map((family) => ({ family, label: KNEE_FAMILY_INFO[family].label }));
}

// [{ family, label, sub }] for one line; empty when nothing in it bothers the knee.
export function kneeSubsForText(text, { equipment = null, custom } = {}) {
  return findKneeMoves(text, { custom })
    .map((f) => ({ ...f, sub: kneeSubstitute(f.family, equipment) }))
    .filter((f) => f.sub);
}

// Lines of a section that can name a movement: warm-up and cooldown items, lift names and
// accessory items, MetCon lines.
export function sectionLines(sec) {
  if (!sec) return [];
  if (sec.kind === "list") return sec.items || [];
  if (sec.kind === "wod") return sec.lines || [];
  if (sec.kind === "lifts") return (sec.lifts || []).flatMap((l) => [l.name, ...(l.items || [])]).filter(Boolean);
  return [];
}

// How many lines in these sections have a knee-friendly swap.
export function countKneeSwaps(sections, opts = {}) {
  return (sections || []).reduce((n, sec) => n + sectionLines(sec).filter((t) => kneeSubsForText(t, opts).length).length, 0);
}
