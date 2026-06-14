# KartSchool 🚗💨

A cute, Mario-Kart-64-inspired top-down driving simulator for iPhone and iPad,
built to help a teen learn real rules of the road — and pass a DMV-style
driver's test — while having fun.

## What it does

You drive a little red kart around the pastel town of Sunnyville. A friendly
"instructor brain" watches every frame and calls out violations (or gentle
tips in Free Cruise). Five missions ramp up the skills:

1. **🛼 Free Cruise** — explore, no score, tips only
2. **🛑 Stop Sign Basics** — full stops at 4-way stops
3. **🚦 Lights & Signals** — obey lights, signal turns
4. **🏫 School Zone Hero** — 25 mph zones, pedestrians
5. **📋 DMV Driver's Test** — the real deal: score 80+/100 with no crash or
   red-light run to earn a (very official) Sunnyville license

### Rules enforced
- Speed limits (35 mph default, 25 mph school zone)
- Full stop at stop signs (rolling stops are caught)
- Red lights (critical — instant fail on the test)
- Turn signals before intersection turns (tap ⬅/➡, auto-cancels after turn)
- Right-hand traffic / wrong-side-of-road detection
- Staying on the road
- Yielding to pedestrians in crosswalks
- No collisions with traffic, pedestrians, or buildings (critical)

## Tech stack

- **Expo SDK 56** / React Native 0.85 / TypeScript (runs in Expo Go)
- **@shopify/react-native-skia** — the whole world renders on one canvas
- **expo-haptics** — feedback on violations and checkpoints
- No router/state libs: a 3-screen state machine in `App.tsx`

## Architecture

```
App.tsx                 screen state machine (menu → game → results)
src/
  constants.ts          tile/world geometry, physics + scoring tuning, palette
  types.ts              shared interfaces
  map.ts                road grid, lanes (right-hand traffic), 9 intersections
                        (corner = stop signs, rest = timed traffic lights),
                        crosswalks, buildings/park/school/DMV, deterministic decor
  physics.ts            arcade car model (gas/brake/reverse, drag, steering,
                        building collisions)
  rules.ts              RulesEngine — per-frame violation detection with
                        per-rule cooldowns; speed-limit lookup
  ai.ts                 AI cars on lane-correct block loops (obey lights,
                        full-stop at stop signs, yield to pedestrians,
                        don't rear-end you) + crosswalk pedestrians
  missions.ts           lesson/test definitions: routes of named checkpoints
  render.tsx            Skia sprites: memoized static town + per-frame
                        lights/cars/peds/checkpoint/player
  GameScreen.tsx        rAF game loop, rotating chase camera, HUD
                        (speedo, limit sign, score, objective arrow, toasts),
                        touch controls (steer/gas/brake/signals), overlays
  MenuScreen.tsx        title + mission cards + license badge
  ResultsScreen.tsx     report card, instructor notes, license on test pass
```

### Key design notes
- **Game state lives in refs**, mutated by a `requestAnimationFrame` loop; a
  frame-counter state triggers re-render. The static town is one `React.memo`
  component so per-frame reconciliation only touches dynamic sprites.
- **Camera**: world group gets `translate(center) → rotate(-heading − 90°) →
  translate(−car)` so the kart always points "up" (Mario Kart feel).
- **Coordinates**: y points down; heading 0 = east. North = −π/2.
- **Map**: 24×24 tiles (70 units each). Roads are 2-tile bands at columns/rows
  {3-4, 11-12, 19-20}; right-hand traffic means northbound = east column,
  eastbound = south row, etc. (`map.ts` lane helpers).
- Landscape-only (`app.json`), iPhone + iPad (`supportsTablet: true`).

## Running it

```bash
cd KartSchool
npm install
npx expo start --ios   # installs Expo Go into the booted iOS simulator
```

Note: SDK 56 Expo Go is not on the App Store; Expo CLI installs it directly
into simulators (physical iPhones need TestFlight / `eas go`).

## Tuning cheatsheet

- Difficulty/feel: `CAR` in `src/constants.ts` (accel, maxSpeed, steerRate)
- Scoring: `VIOLATION_DEFS` + `PASS_SCORE` in `src/constants.ts`
- Light timing: `LIGHT_CYCLE`
- New lessons: add to `MISSIONS` in `src/missions.ts` (route = checkpoints on
  road centerlines; see ROAD0/1/2 constants)
