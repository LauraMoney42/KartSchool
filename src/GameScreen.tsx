// The driving screen: Skia world + chase camera, RN-view HUD and controls.
// Game state lives in refs (mutated by the rAF loop); a frame counter state
// triggers re-render, and the memoized static world keeps that cheap.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Canvas, Group } from '@shopify/react-native-skia';
import * as Haptics from 'expo-haptics';
import { PASS_SCORE } from './constants';
import {
  makeTraffic,
  maybeSpawnPedestrian,
  playerHitsPedestrian,
  playerHitsTraffic,
  stepPedestrians,
  stepTraffic,
} from './ai';
import { CHECKPOINT_RADIUS } from './missions';
import { stepCar, Input } from './physics';
import {
  CheckpointMarker,
  Pedestrians,
  PlayerCar,
  Traffic,
  TrafficLights,
  WorldStatic,
} from './render';
import { RulesEngine, speedLimitAt, toMph } from './rules';
import { AICar, CarState, GameResult, Mission, Pedestrian, Violation } from './types';

interface Props {
  mission: Mission;
  onEnd: (result: GameResult) => void;
}

interface Toast {
  text: string;
  time: number;
  critical: boolean;
  good: boolean;
}

export default function GameScreen({ mission, onEnd }: Props) {
  const { width, height } = useWindowDimensions();
  const [, setFrame] = useState(0);
  const [phase, setPhase] = useState<'intro' | 'playing' | 'paused' | 'over'>('intro');
  const phaseRef = useRef(phase);
  phaseRef.current = phase;

  const car = useRef<CarState>({
    x: mission.start.x,
    y: mission.start.y,
    heading: mission.start.heading,
    speed: 0,
    signal: 'none',
  }).current;
  const input = useRef<Input>({ gas: false, brake: false, steer: 0 }).current;
  const traffic = useRef<AICar[]>(makeTraffic()).current;
  const peds = useRef<Pedestrian[]>([]).current;
  const rules = useRef(new RulesEngine()).current;
  const toasts = useRef<Toast[]>([]).current;
  const routeIdx = useRef(0);
  const pedTimer = useRef(0);
  const crashCooldown = useRef(0);
  const endAt = useRef<number | null>(null);
  const endFailed = useRef(false);
  const ended = useRef(false);

  const addToast = (text: string, critical: boolean, good = false) => {
    toasts.push({ text, time: rules.time, critical, good });
    if (toasts.length > 4) toasts.shift();
  };

  const finish = (completed: boolean) => {
    if (ended.current) return;
    ended.current = true;
    const deducted = mission.scored
      ? rules.violations.reduce((s, v) => s + v.points, 0)
      : 0;
    const score = Math.max(0, 100 - deducted);
    const critical = rules.violations.some((v) => v.critical);
    const passed = mission.isTest
      ? completed && score >= PASS_SCORE && !critical
      : mission.scored
        ? completed && score >= 60
        : true;
    onEnd({
      missionId: mission.id,
      score,
      violations: rules.violations,
      completed,
      passed,
      elapsed: rules.time,
      checkpointsHit: routeIdx.current,
      totalCheckpoints: mission.route.length,
    });
  };

  // ---- game loop ----
  useEffect(() => {
    let raf = 0;
    let last = 0;
    const loop = (now: number) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
      last = now;
      if (phaseRef.current !== 'playing') return;

      const phys = stepCar(car, input, dt);
      stepTraffic(traffic, car, peds, rules.time, dt);
      stepPedestrians(peds, dt);
      pedTimer.current += dt;
      if (pedTimer.current > 5) {
        pedTimer.current = 0;
        maybeSpawnPedestrian(peds, rules.time);
      }

      // crash detection (buildings via physics, traffic/pedestrians here)
      crashCooldown.current = Math.max(0, crashCooldown.current - dt);
      let crashed = false;
      if (crashCooldown.current <= 0) {
        const hitTraffic = playerHitsTraffic(traffic, car);
        const hitPed = playerHitsPedestrian(peds, car);
        const hitWall = phys.hitBuilding && phys.hitSpeed > 35;
        if (hitTraffic || hitPed || hitWall) {
          crashed = true;
          crashCooldown.current = 2.5;
          if (hitTraffic || hitPed) car.speed *= -0.3;
        }
      }

      const fired = rules.update(car, peds, dt, crashed);
      for (const v of fired) {
        addToast(mission.scored ? `${v.label}  −${v.points}` : `Tip: ${v.label}`, v.critical);
        Haptics.impactAsync(
          v.critical ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Medium
        ).catch(() => {});
        // On the official test, criticals end the drive
        if (v.critical && mission.isTest && endAt.current === null) {
          endFailed.current = true;
          endAt.current = rules.time + 1.6;
          addToast('Test over — automatic fail', true);
        }
      }

      // checkpoints
      if (routeIdx.current < mission.route.length) {
        const cp = mission.route[routeIdx.current];
        if (Math.hypot(cp.x - car.x, cp.y - car.y) < CHECKPOINT_RADIUS) {
          routeIdx.current += 1;
          addToast(`✓ ${cp.name}`, false, true);
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          if (routeIdx.current >= mission.route.length && endAt.current === null) {
            endAt.current = rules.time + 1.2;
          }
        }
      }

      if (endAt.current !== null && rules.time >= endAt.current) {
        finish(!endFailed.current);
        return;
      }

      setFrame((f) => f + 1);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- camera ----
  const camY = height * 0.62;
  // Zoom out as speed climbs so there's still road to react to at 125 mph
  const zoom = Math.max(0.55, 1 - Math.abs(car.speed) / 700);
  const cameraTransform = useMemo(
    () => [
      { translateX: width / 2 },
      { translateY: camY },
      { scale: zoom },
      { rotate: -car.heading - Math.PI / 2 },
      { translateX: -car.x },
      { translateY: -car.y },
    ],
    // recompute every frame — values are read from the mutable car
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [car.x, car.y, car.heading, width, camY, zoom]
  );

  const mph = toMph(car.speed);
  const limit = speedLimitAt(car.x, car.y);
  const blinkOn = Math.floor(rules.time * 2.5) % 2 === 0;
  const pulse = (Math.sin(rules.time * 4) + 1) / 2;
  const nextCp = routeIdx.current < mission.route.length ? mission.route[routeIdx.current] : null;

  let arrowDeg = 0;
  let distFt = 0;
  if (nextCp) {
    const ang = Math.atan2(nextCp.y - car.y, nextCp.x - car.x);
    let rel = ang - car.heading;
    while (rel > Math.PI) rel -= 2 * Math.PI;
    while (rel < -Math.PI) rel += 2 * Math.PI;
    arrowDeg = (rel * 180) / Math.PI;
    distFt = Math.round((Math.hypot(nextCp.x - car.x, nextCp.y - car.y) * 0.5) / 10) * 10;
  }

  const deducted = rules.violations.reduce((s, v) => s + v.points, 0);
  const score = Math.max(0, 100 - deducted);
  const activeToasts = toasts.filter((t) => rules.time - t.time < 2.6);

  const setSteer = (v: number, on: boolean) => {
    input.steer = on ? v : input.steer === v ? 0 : input.steer;
  };

  return (
    <View style={styles.root}>
      <Canvas style={{ width, height }}>
        <Group transform={cameraTransform}>
          <WorldStatic />
          <TrafficLights time={rules.time} />
          {nextCp ? <CheckpointMarker cp={nextCp} pulse={pulse} /> : null}
          <Pedestrians peds={peds} />
          <Traffic cars={traffic} />
          <PlayerCar car={car} blinkOn={blinkOn} />
        </Group>
      </Canvas>

      {/* ---- HUD ---- */}
      <View style={styles.hud} pointerEvents="box-none">
        {/* top bar */}
        <View style={styles.topBar} pointerEvents="box-none">
          <Pressable style={styles.pauseBtn} onPress={() => setPhase('paused')}>
            <Text style={styles.pauseTxt}>II</Text>
          </Pressable>

          {nextCp ? (
            <View style={styles.objective}>
              <Text style={[styles.arrow, { transform: [{ rotate: `${arrowDeg}deg` }] }]}>➤</Text>
              <Text style={styles.objectiveTxt}>
                {nextCp.name} · {distFt} ft
              </Text>
            </View>
          ) : (
            <View style={styles.objective}>
              <Text style={styles.objectiveTxt}>
                {mission.route.length ? 'Route complete!' : 'Free cruise — tap II to finish'}
              </Text>
            </View>
          )}

          <View style={styles.topRight}>
            {mission.scored ? (
              <View style={styles.scorePill}>
                <Text style={styles.scoreTxt}>⭐ {score}</Text>
              </View>
            ) : null}
            <View style={styles.limitSign}>
              <Text style={styles.limitLabel}>SPEED{'\n'}LIMIT</Text>
              <Text style={styles.limitNum}>{limit}</Text>
            </View>
          </View>
        </View>

        {/* toasts */}
        <View style={styles.toastWrap} pointerEvents="none">
          {activeToasts.map((t, i) => (
            <View
              key={i}
              style={[
                styles.toast,
                t.good ? styles.toastGood : t.critical ? styles.toastCritical : styles.toastBad,
              ]}
            >
              <Text style={styles.toastTxt}>{t.text}</Text>
            </View>
          ))}
        </View>

        {/* speedometer */}
        <View style={styles.speedo} pointerEvents="none">
          <Text style={[styles.speedNum, mph > limit + 4 && styles.speedHot]}>{mph}</Text>
          <Text style={styles.speedUnit}>{car.speed < -1 ? 'mph · R' : 'mph'}</Text>
        </View>

        {/* left cluster: signals above steering */}
        <View style={styles.leftCluster} pointerEvents="box-none">
          <View style={styles.signalRow}>
            <Pressable
              style={[styles.signalBtn, car.signal === 'left' && blinkOn && styles.signalOn]}
              onPress={() => (car.signal = car.signal === 'left' ? 'none' : 'left')}
            >
              <Text style={styles.signalTxt}>⬅</Text>
            </Pressable>
            <Text style={styles.signalLabel}>SIGNAL</Text>
            <Pressable
              style={[styles.signalBtn, car.signal === 'right' && blinkOn && styles.signalOn]}
              onPress={() => (car.signal = car.signal === 'right' ? 'none' : 'right')}
            >
              <Text style={styles.signalTxt}>➡</Text>
            </Pressable>
          </View>
          <View style={styles.steerRow}>
            <Pressable
              style={({ pressed }) => [styles.steerBtn, pressed && styles.btnPressed]}
              onPressIn={() => setSteer(-1, true)}
              onPressOut={() => setSteer(-1, false)}
            >
              <Text style={styles.steerTxt}>◀</Text>
            </Pressable>
            <Pressable
              style={({ pressed }) => [styles.steerBtn, pressed && styles.btnPressed]}
              onPressIn={() => setSteer(1, true)}
              onPressOut={() => setSteer(1, false)}
            >
              <Text style={styles.steerTxt}>▶</Text>
            </Pressable>
          </View>
        </View>

        {/* right cluster: pedals */}
        <View style={styles.rightCluster} pointerEvents="box-none">
          <Pressable
            style={({ pressed }) => [styles.brake, pressed && styles.btnPressed]}
            onPressIn={() => (input.brake = true)}
            onPressOut={() => (input.brake = false)}
          >
            <Text style={styles.pedalTxt}>BRAKE</Text>
          </Pressable>
          <Pressable
            style={({ pressed }) => [styles.gas, pressed && styles.btnPressed]}
            onPressIn={() => (input.gas = true)}
            onPressOut={() => (input.gas = false)}
          >
            <Text style={styles.pedalTxt}>GAS</Text>
          </Pressable>
        </View>
      </View>

      {/* ---- intro overlay ---- */}
      {phase === 'intro' ? (
        <View style={styles.overlay}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {mission.emoji} {mission.title}
            </Text>
            <Text style={styles.cardSub}>{mission.subtitle}</Text>
            {mission.tips.map((t, i) => (
              <Text key={i} style={styles.tip}>
                • {t}
              </Text>
            ))}
            <Pressable style={styles.primaryBtn} onPress={() => setPhase('playing')}>
              <Text style={styles.primaryBtnTxt}>🔑 Start Engine</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {/* ---- pause overlay ---- */}
      {phase === 'paused' ? (
        <View style={styles.overlay}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Paused</Text>
            <Pressable style={styles.primaryBtn} onPress={() => setPhase('playing')}>
              <Text style={styles.primaryBtnTxt}>▶ Keep Driving</Text>
            </Pressable>
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => finish(mission.route.length === 0 ? true : false)}
            >
              <Text style={styles.secondaryBtnTxt}>
                {mission.route.length === 0 ? '🏁 Finish Drive' : '🚪 Quit to Menu'}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#94CD7B' },
  hud: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
  topBar: {
    position: 'absolute',
    top: 12,
    left: 16,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pauseBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: 'rgba(20,30,40,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pauseTxt: { color: 'white', fontSize: 16, fontWeight: '900', letterSpacing: 2 },
  objective: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(20,30,40,0.65)',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 8,
  },
  arrow: { color: '#5BC0EB', fontSize: 20, fontWeight: '900' },
  objectiveTxt: { color: 'white', fontSize: 16, fontWeight: '800' },
  topRight: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  scorePill: {
    backgroundColor: 'rgba(20,30,40,0.65)',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  scoreTxt: { color: '#FFD75E', fontSize: 17, fontWeight: '900' },
  limitSign: {
    backgroundColor: 'white',
    borderRadius: 8,
    borderWidth: 2.5,
    borderColor: '#2B2F33',
    paddingHorizontal: 8,
    paddingVertical: 3,
    alignItems: 'center',
  },
  limitLabel: { fontSize: 8, fontWeight: '800', color: '#2B2F33', textAlign: 'center', lineHeight: 9 },
  limitNum: { fontSize: 18, fontWeight: '900', color: '#2B2F33' },
  toastWrap: { position: 'absolute', top: 70, left: 0, right: 0, alignItems: 'center', gap: 6 },
  toast: { borderRadius: 16, paddingHorizontal: 16, paddingVertical: 7 },
  toastBad: { backgroundColor: 'rgba(214, 64, 64, 0.92)' },
  toastCritical: { backgroundColor: 'rgba(150, 20, 30, 0.95)' },
  toastGood: { backgroundColor: 'rgba(67, 160, 90, 0.92)' },
  toastTxt: { color: 'white', fontSize: 16, fontWeight: '800' },
  speedo: {
    position: 'absolute',
    bottom: 18,
    alignSelf: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(20,30,40,0.65)',
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 6,
  },
  speedNum: { color: 'white', fontSize: 30, fontWeight: '900' },
  speedHot: { color: '#FF6B6B' },
  speedUnit: { color: '#B8C4CC', fontSize: 11, fontWeight: '700', marginTop: -4 },
  leftCluster: { position: 'absolute', left: 22, bottom: 20, gap: 10 },
  signalRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  signalBtn: {
    width: 46,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(20,30,40,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  signalOn: { backgroundColor: '#FFB703' },
  signalTxt: { fontSize: 18, color: 'white' },
  signalLabel: { color: 'rgba(255,255,255,0.85)', fontSize: 10, fontWeight: '800' },
  steerRow: { flexDirection: 'row', gap: 14 },
  steerBtn: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(20,30,40,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.25)',
  },
  steerTxt: { color: 'white', fontSize: 28, fontWeight: '900' },
  rightCluster: {
    position: 'absolute',
    right: 22,
    bottom: 20,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 14,
  },
  brake: {
    width: 80,
    height: 64,
    borderRadius: 16,
    backgroundColor: 'rgba(214,64,64,0.85)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  gas: {
    width: 86,
    height: 92,
    borderRadius: 18,
    backgroundColor: 'rgba(67,160,90,0.9)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.3)',
  },
  pedalTxt: { color: 'white', fontSize: 15, fontWeight: '900', letterSpacing: 1 },
  btnPressed: { transform: [{ scale: 0.93 }], opacity: 0.9 },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(15,25,35,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    backgroundColor: 'white',
    borderRadius: 24,
    padding: 24,
    width: 420,
    maxWidth: '88%',
    gap: 8,
  },
  cardTitle: { fontSize: 24, fontWeight: '900', color: '#23323E' },
  cardSub: { fontSize: 15, fontWeight: '600', color: '#5A6B77', marginBottom: 4 },
  tip: { fontSize: 14, color: '#3D4F5C', fontWeight: '600' },
  primaryBtn: {
    marginTop: 14,
    backgroundColor: '#2EA44F',
    borderRadius: 16,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnTxt: { color: 'white', fontSize: 18, fontWeight: '900' },
  secondaryBtn: {
    backgroundColor: '#E8EDF1',
    borderRadius: 16,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnTxt: { color: '#3D4F5C', fontSize: 16, fontWeight: '800' },
});
