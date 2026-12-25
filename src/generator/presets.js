// One-tap situation presets for the generator. A preset fixes the gear and the space
// (the two things that make a workout impossible) and suggests a duration and intensity
// the user can still change afterwards.

import { ALL_EQUIPMENT } from "./movements";

export const PRESETS = [
  {
    id: "travel",
    label: "Travel / Hotel",
    hint: "No gear · hotel-room friendly",
    icon: "plane",
    options: { equipment: [], smallSpace: true, duration: 30, intensity: 2 },
  },
  {
    id: "home",
    label: "Home",
    hint: "Bodyweight only",
    icon: "home",
    options: { equipment: [], smallSpace: false, duration: 45, intensity: 2 },
  },
  {
    id: "home-kb",
    label: "Home + KB",
    hint: "Bodyweight + kettlebell",
    icon: "dumbbell",
    options: { equipment: ["kettlebell"], smallSpace: false, duration: 45, intensity: 2 },
  },
  {
    id: "gym",
    label: "Full Gym",
    hint: "All equipment",
    icon: "bolt",
    options: { equipment: ALL_EQUIPMENT, smallSpace: false },
  },
];

export const CUSTOM_PRESET = { id: "custom", label: "Custom", hint: "Your own gear settings" };

const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));

// Equipment and space decide which preset is active; duration and intensity can be
// changed without leaving it.
export function activePreset(prefs) {
  const equipment = prefs.equipment || [];
  const hit = PRESETS.find((p) => sameSet(p.options.equipment, equipment) && p.options.smallSpace === !!prefs.smallSpace);
  return hit || CUSTOM_PRESET;
}

export function applyPreset(prefs, id) {
  const preset = PRESETS.find((p) => p.id === id);
  return preset ? { ...prefs, ...preset.options, equipment: [...preset.options.equipment] } : prefs;
}
