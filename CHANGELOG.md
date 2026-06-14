# Changelog

## 2026-06-10 18:25
- AI cars are now model citizens: full 1-second stops at stop signs (per-car
  stop tracking so they don't re-stop mid-crossing) and they yield to
  pedestrians ahead of them.
- Player top speed raised to ~125 mph (accel/brake retuned to match); camera
  now zooms out with speed so fast driving is survivable — barely. Speed
  control is the player's job, as requested.
- Verified in simulator: AI car observed fully stopped at a stop-sign line.
- Files affected: src/ai.ts, src/types.ts, src/constants.ts,
  src/GameScreen.tsx

## 2026-06-10 18:20
- Fixed runtime crash: Skia 2.x requires react-native-reanimated (+ worklets);
  installed via `npx expo install`. Replaced removed RN 0.85
  `StyleSheet.absoluteFillObject` with explicit positioning.
- Verified in iPhone 16e simulator (Expo Go 56): menu renders, car drives,
  checkpoints advance, traffic lights cycle, AI cars + pedestrians active,
  rules engine deducts points (red light + speeding observed → score 70).
- Files affected: package.json, src/GameScreen.tsx

## 2026-06-10 17:48
- Initial build of KartSchool: cute top-down drivers-ed game (Expo SDK 56 +
  Skia). City map with stop signs, traffic lights, school zone, crosswalks;
  car physics; rules engine (speeding, stops, red lights, signals, lanes,
  yielding, collisions); AI traffic + pedestrians; 4 lessons + DMV test with
  license reward; landscape iPhone/iPad layout.
- Files affected: App.tsx, app.json (landscape), src/constants.ts,
  src/types.ts, src/map.ts, src/physics.ts, src/rules.ts, src/ai.ts,
  src/missions.ts, src/render.tsx, src/GameScreen.tsx, src/MenuScreen.tsx,
  src/ResultsScreen.tsx, PROJECT_OVERVIEW.md
