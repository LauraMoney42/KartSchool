// The driving-instructor brain: watches the car every frame and reports
// violations (or, in free drive, gentle tips). Each rule has its own
// cooldown so one mistake doesn't machine-gun the score.
import {
  MPH_PER_UNIT,
  SCHOOL_ZONE,
  SCHOOL_ZONE_MPH,
  SPEED_LIMIT_MPH,
  VIOLATION_DEFS,
} from './constants';
import {
  dirOfHeading,
  intersectionAt,
  isOnRoad,
  isWrongLane,
  lightFor,
  CROSSWALKS,
} from './map';
import { CarState, Dir, Pedestrian, Violation, ViolationKind } from './types';

export function speedLimitAt(x: number, y: number): number {
  const z = SCHOOL_ZONE;
  if (x >= z.x && x < z.x + z.w && y >= z.y && y < z.y + z.h) return SCHOOL_ZONE_MPH;
  return SPEED_LIMIT_MPH;
}

export const toMph = (speed: number) => Math.round(Math.abs(speed) * MPH_PER_UNIT);

interface RuleTimers {
  [key: string]: number;
}

export class RulesEngine {
  time = 0;
  private cooldowns: RuleTimers = {};
  private overSpeedFor = 0;
  private wrongLaneFor = 0;
  private offRoadFor = 0;

  // Stop-sign / red-light tracking
  private lastFullStop = { x: -9999, y: -9999, time: -999 };
  private insideIntersection: number | null = null;
  private entryHeading = 0;
  private entrySignal: 'none' | 'left' | 'right' = 'none';
  private entryDir: Dir = 'N';

  violations: Violation[] = [];

  private fire(kind: ViolationKind, cooldown: number): Violation | null {
    const last = this.cooldowns[kind] ?? -999;
    if (this.time - last < cooldown) return null;
    this.cooldowns[kind] = this.time;
    const def = VIOLATION_DEFS[kind];
    const v: Violation = { kind, ...def, time: this.time };
    this.violations.push(v);
    return v;
  }

  /** Call once per frame. Returns newly fired violations. */
  update(car: CarState, peds: Pedestrian[], dt: number, crashed: boolean): Violation[] {
    this.time += dt;
    const fired: Violation[] = [];
    const push = (v: Violation | null) => {
      if (v) fired.push(v);
    };

    const mph = toMph(car.speed);

    // Remember the most recent full stop (used by stop-sign rule)
    if (Math.abs(car.speed) < 2.5) {
      this.lastFullStop = { x: car.x, y: car.y, time: this.time };
    }

    // 1. Speeding (must exceed limit by 4+ mph for over a second)
    const limit = speedLimitAt(car.x, car.y);
    if (mph > limit + 4) {
      this.overSpeedFor += dt;
      if (this.overSpeedFor > 1.0) push(this.fire('speeding', 5));
    } else {
      this.overSpeedFor = 0;
    }

    // 2. Wrong side of the road
    if (Math.abs(car.speed) > 25 && isWrongLane(car.x, car.y, car.heading)) {
      this.wrongLaneFor += dt;
      if (this.wrongLaneFor > 1.3) push(this.fire('wrongLane', 6));
    } else {
      this.wrongLaneFor = 0;
    }

    // 3. Off road
    if (!isOnRoad(car.x, car.y) && Math.abs(car.speed) > 12) {
      this.offRoadFor += dt;
      if (this.offRoadFor > 0.6) push(this.fire('offRoad', 4));
    } else {
      this.offRoadFor = 0;
    }

    // 4. Intersections: stop signs, red lights, turn signals
    const inter = intersectionAt(car.x, car.y);
    if (inter && this.insideIntersection === null && Math.abs(car.speed) > 4) {
      // Entering
      this.insideIntersection = inter.id;
      this.entryHeading = car.heading;
      this.entrySignal = car.signal;
      this.entryDir = dirOfHeading(car.heading);

      if (inter.control === 'stop') {
        const dx = car.x - this.lastFullStop.x;
        const dy = car.y - this.lastFullStop.y;
        const stoppedNearby = dx * dx + dy * dy < 170 * 170 && this.time - this.lastFullStop.time < 8;
        if (!stoppedNearby) push(this.fire('rolledStop', 4));
      } else {
        const color = lightFor(inter, this.entryDir, this.time);
        if (color === 'red') push(this.fire('ranRed', 4));
      }
    } else if (!inter && this.insideIntersection !== null) {
      // Leaving: was a turn made, and was it signaled?
      let delta = car.heading - this.entryHeading;
      while (delta > Math.PI) delta -= 2 * Math.PI;
      while (delta < -Math.PI) delta += 2 * Math.PI;
      const deg = (delta * 180) / Math.PI;
      // y-down: negative delta = left turn, positive = right turn
      if (deg < -40 && this.entrySignal !== 'left') push(this.fire('noSignal', 3));
      if (deg > 40 && this.entrySignal !== 'right') push(this.fire('noSignal', 3));
      this.insideIntersection = null;
      if (Math.abs(deg) > 40) car.signal = 'none'; // auto-cancel after the turn
    }

    // 5. Yield to pedestrians in crosswalks
    for (const ped of peds) {
      const cw = CROSSWALKS.find(
        (c) =>
          c.intersectionId === ped.intersectionId &&
          ped.x >= c.x - 24 && ped.x <= c.x + c.w + 24 &&
          ped.y >= c.y - 24 && ped.y <= c.y + c.h + 24
      );
      if (!cw) continue;
      const m = 6;
      const carIn =
        car.x >= cw.x - m && car.x <= cw.x + cw.w + m && car.y >= cw.y - m && car.y <= cw.y + cw.h + m;
      if (carIn && Math.abs(car.speed) > 8) push(this.fire('noYield', 5));
    }

    // 6. Collisions (buildings handled by physics; AI cars / peds by caller)
    if (crashed) push(this.fire('collision', 3));

    return fired;
  }
}
