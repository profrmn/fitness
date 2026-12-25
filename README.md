# Training Plan v2 (Expo / React Native)

The 8-week CrossFit-style plan (3 main sessions plus an optional cardio day) with a
new dark-first design, plus an **on-device workout generator**: make a fresh session
or a whole multi-week plan whenever you want. No account, no API key; it works offline.
All data stays on the phone.

| Train | Generator | Generated workout | Check-in |
| --- | --- | --- | --- |
| ![Train](docs/screenshots/01-train.png) | ![Generator](docs/screenshots/04-generator.png) | ![Generated workout](docs/screenshots/06-generated-workout.png) | ![Check-in](docs/screenshots/11-checkin.png) |

More: [WOD card](docs/screenshots/03-train-wod-card.png) ·
[rerolled MetCon](docs/screenshots/08-generated-metcon-rerolled.png) ·
[logging a saved workout](docs/screenshots/09-saved-workout-logging.png) ·
[plan generator](docs/screenshots/13-plan-generator.png) ·
[light mode](docs/screenshots/16-train-light-mode.png)

| My movements | Add / edit movement | Built-in list | Generated with a custom movement |
| --- | --- | --- | --- |
| ![My movements](docs/screenshots/20-my-movements.png) | ![Add movement](docs/screenshots/18-movement-form-add.png) | ![Built-in movements](docs/screenshots/21-builtin-movements.png) | ![Generated MetCon with a custom movement](docs/screenshots/25-generated-custom-block.png) |

More: [name validation](docs/screenshots/17-movement-form-validation.png) ·
[pace, load and notes](docs/screenshots/19-movement-form-load-pace.png) ·
[hidden built-ins](docs/screenshots/22-builtin-hidden.png) ·
[editing a movement](docs/screenshots/26-movement-form-edit.png)

**Travelling or training at home?** The Generate tab opens with one-tap presets: **Travel / Hotel**
(no gear, nothing that needs room to run or land hard), **Home** (bodyweight), **Home + KB**
(bodyweight and a kettlebell) and **Full Gym** (all equipment back on). Tap one and a workout is
generated right away; change duration, focus or intensity afterwards. See
[the Travel / Hotel preset](docs/screenshots/27-travel-preset.png).

## Live web preview

**<https://profrmn.github.io/fitness/>**: the app in your browser, with data saved in that browser only.

Every push to `main` redeploys it (`.github/workflows/deploy-pages.yml`). One-time setup:
in the GitHub repo, set **Settings → Pages → Source** to **GitHub Actions**, then re-run the
workflow from the Actions tab if it already failed. The `/fitness` subpath comes from
`experiments.baseUrl` in `app.json`; change it if you rename the repo or use a custom domain.

## Run it on your phone

1. Install Node 20 or newer, and the **Expo Go** app on your phone (App Store / Play Store).
   Expo Go must support SDK 58, so update it if it's old.
2. In this folder:

   ```sh
   npm install
   npx expo start
   ```

3. Scan the QR code: with the Camera app on iOS, or from inside Expo Go on Android.
   Phone and computer must be on the same Wi-Fi. If your network blocks that
   (office/guest Wi-Fi), use `npx expo start --tunnel`.

Other commands:

```sh
npm test                          # generator, plan and storage-migration unit tests
npx expo start --web              # run in a browser
npx expo export --platform web    # static web build in dist/
npx expo-doctor                   # check dependency versions against the SDK
```

Every dependency is pinned to the version Expo SDK 58 expects (`npx expo install --fix`
keeps them in line after an SDK upgrade).

## What's in the app

- **Train**: week strip (W1–W8) with per-week progress, session tiles (S1–S3 plus
  optional cardio), plan progress ring, tick-boxes with a pop and haptic, a large
  MetCon card with result and load logging, and an anchor-weight log on strength blocks.
  If you generate plans, chips at the top switch between the base plan and your
  generated plans. Each plan keeps its own progress and remembers where you were.
- **Generate**
  - *Build*: duration (30/45/60), focus (full body, upper, lower, engine, gymnastics),
    intensity (easy/moderate/hard), skill level, equipment (barbell, dumbbells,
    kettlebell, pull-up bar, rower, bike, jump rope, box, space to run, or bodyweight
    only), and cooldown on/off. **Generate** builds a session; **Shuffle all** rerolls
    it; the refresh icon on any block rerolls only that block. **Save & start** puts it
    in your library.
  - *Library*: saved workouts with tick-boxes, result and loads logging, "do it again"
    (a fresh copy for a new log) and delete.
  - *Plans*: generate a 4-, 6- or 8-week plan from the same settings. It sits beside
    the base plan; switch between plans on the Train tab.
  - *Movements* (button at the top of Generate, or **Manage** under the Build
    settings): teach the generator your own movements and hide built-ins you don't want.
    See [Custom movements](#custom-movements).
- **Check-in**: bodyweight, sleep, energy and soreness (big 1–5 buttons), notes, a
  readiness score with advice, and bodyweight and readiness trends across the weeks.
- **Rules**: progression rules, scaling reference, and the appearance setting
  (dark is the default; light and follow-system also work).

## How the generator works

All code is in `src/generator/`, pure JavaScript with no network access.

1. **Movement database** (`movements.js`): about 135 movements (58 with a
   kettlebell, covering every pattern), each tagged with movement
   patterns (squat, hinge, single leg, vertical/horizontal press and pull, Olympic,
   core, carry, jump, cardio), modality (weightlifting, gymnastics, cardio), required
   equipment, skill level (1–3), roles (strength, accessory, MetCon, skill, core), unit
   (reps, calories, metres, seconds), an estimated pace (seconds per rep) and an Rx load.
2. **Filtering**: only movements whose equipment you selected and whose skill level is
   at or below yours are eligible.
3. **Time budget**: warm-up and cooldown are fixed by duration; the rest is split between
   the main block and the MetCon (engine days skip heavy lifting and add a
   core/accessory finisher). The section minutes always add up to the chosen duration
   or a little less.
4. **Main block**: a strength lift picked by focus (barbell preferred when available)
   with sets from the time available and a scheme from the intensity (for example
   5×5 @ 65% for easy, 4×4 @ 75% for moderate, heavier triples and doubles for hard;
   RPE-based for dumbbell, kettlebell and bodyweight lifts). 60-minute sessions add an
   accessory superset. Gymnastics focus gets an EMOM skill block instead.
5. **MetCon**: the format (AMRAP, For Time, EMOM, Intervals, Chipper) is chosen with
   weights that depend on focus and time. Movements are picked so that **no primary
   pattern repeats** inside the MetCon (engine days may pair two different cardio
   machines) or repeats the strength lift's pattern, the
   modalities stay mixed, and you get at most a couple of barbell movements. Reps come
   from each movement's pace and a per-intensity work target, so the work fits the
   clock. Rounds for For Time are sized to fill 70–88% of the cap. Loads are the Rx load
   × 0.7/0.85/1.0 by intensity, rounded to real plate and kettlebell sizes.
6. **Warm-up and cooldown** are built last from the patterns used that day (drills,
   build-up sets for the lift, stretches).
7. **Seeded and deterministic**: every workout stores its seed and one seed per section.
   The same seed and settings always give the same workout. Rerolling one block changes
   only that block's seed; the warm-up and cooldown are rebuilt with their own seeds so
   they match the new movements.

**Plan generator** (`plan.js`): 3 sessions a week (lower, upper, and full body or
gymnastics) plus optional cardio. Weeks are laid out as build, deload and push blocks
(8 weeks: 3 build, 1 deload, 3 push, 1 test). Each session keeps the same main lift
through a block and adds about 5% a week. Deload weeks drop to easy intensity and less
time; the test week builds to a heavy single.

Tests in `__tests__/` use fixed seeds and cover equipment filtering (bodyweight only,
single implements, combinations), skill filtering, duration scaling (budgets, caps,
accessory work on long days), intensity scaling (same movements, heavier loads, more
volume, higher percentages), pattern balance, single-block rerolls, plan shape and
progression, and storage migration. `custom-movements-test.js` covers custom
movements: a custom movement is picked when it is the only match for the filters (MetCon,
strength block, reroll, multi-week plan), custom movements still obey equipment and
skill filters, hidden built-ins are never picked (any block, focus, duration, reroll or
plan, even when a plan tries to lock that lift), deleting a custom movement removes it
from the pool and from new workouts and rerolls, plus validation and persistence.
`kettlebell-test.js` checks the tags and real bell sizes of the built-in kettlebell
movements, their coverage of every pattern, their use by the generator, and the
Movements filters.

## Custom movements

Open **Generate → Movements**.

- **My movements → Add movement**: enter a name and pick the same tags the built-in
  database uses: equipment needed, movement pattern (one or two; the first is the main
  pattern), type (weightlifting / bodyweight / cardio, suggested for you), skill level,
  where it may be used (strength lift, MetCon, gymnastics skill, accessory, core,
  warm-up, cooldown), what it's measured in (reps, calories, metres, seconds, optionally
  per side), a pace preset, an optional Rx load (barbell, one or two dumbbells or
  kettlebells, or another implement such as a sandbag or med ball), a scaling option, a
  coaching cue, and an optional *favourite* flag that makes it come up more often.
  A live preview shows how it will read in a MetCon. Tap a movement to edit or delete it.
- **Validation**: a name is required (2–40 characters) and may not match an existing
  built-in or custom movement; the check ignores case, spaces, punctuation and plurals
  ("push ups" matches *Push-up*). At least one pattern and one use are required; loads
  must be 0–400 kg.
- **Built-in**: search the 134 built-in movements, filter by equipment (Kettlebell,
  Bodyweight, Barbell and so on) and by pattern, and switch any of them to *Hidden*. The
  filters combine with each other and with search, so Kettlebell + Core lists every
  kettlebell core movement. **Hidden only** lists what you've hidden; **Show all** restores them.

How it plugs in: custom records are stored as entered (`customMovements`) and turned
into the same shape as a built-in movement (`src/generator/custom.js`). Every
generation request builds its own movement list: built-ins minus the hidden ones
(`disabledMovements`) plus your custom movements. Generate, Shuffle all, single-block
rerolls and the plan generator all use that list, with the same equipment, skill,
pattern-balance, pace and load-scaling rules as the built-ins. Rerolling a block uses
your movement list as it is now, so a movement you deleted or hid won't come back in a
reroll. Warm-up and cooldown movements are added to those blocks (built-in warm-up
drills and stretches are fixed text, so these roles are only used by custom movements).
Workouts you already saved keep their text, even if you later delete a movement used in
them.

## Data and migration

State is saved to AsyncStorage under `forge:v2:state`. On first launch the app reads the
old `plan-v5.1:state` key and imports its week, session, ticks, logs and check-ins
unchanged (the keys `w1:S1:wod`, `w1:S1:wod:result`, `w1:bw` and so on are still the keys
the base plan uses). The old key is never modified or deleted, so you can go back to the
v5.1 app at any time. Custom movements and hidden built-ins live in the same state
object; malformed records are dropped on load instead of breaking the generator.

## Files

```
App.js                      fonts, providers, tab shell
src/screens/                Train, Generate (Build / Library / Plans), WorkoutDetail, Movements + MovementForm, Check-in, Rules
src/components/             Check (animated), WodCard, SectionCard, TabBar, progress ring/bar, chips, buttons, icons
src/generator/              movement database, custom movements, workout generator, plan generator, seeded RNG
src/state/                  store provider (AsyncStorage), migration, custom-movement state helpers
src/theme/                  dark/light palettes and fonts (Barlow Condensed + Inter)
src/data/plan.json          the base 8-week plan (8 weeks × 4 sessions)
src/data/info.js            progression rules and scaling table
scripts/build-base-plan.js  regenerates src/data/plan.json
__tests__/                  Jest tests (jest-expo preset)
```

`src/data/plan.json` was rebuilt for this version because the original wasn't
available. It has the same shape as the v5.1 file (`blocks`, `sessionNames`,
`weeks[{ week, block, sessions: { S1: [sections] } }]`, section kinds `list`, `lifts` and
`wod`), so you can drop your original `plan.json` in its place.

## Ship it as a real app

```sh
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform ios      # or android
```

Change `bundleIdentifier` / `package` in `app.json` to your own ID first. iOS builds need a
paid Apple Developer account; Android APKs can be installed without one.
