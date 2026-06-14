// Friendly traffic: AI cars loop city blocks in the correct lanes and obey
// the lights; pedestrians stroll across crosswalks now and then.
import { COLORS, TILE } from './constants';
import {
  dirOfHeading,
  intersectionAt,
  laneCenterH,
  laneCenterV,
  lightFor,
  CROSSWALKS,
  INTERSECTIONS,
} from './map';
import { AICar, CarState, Pedestrian, Vec } from './types';

// Clockwise, lane-correct loops around city blocks.
// (Eastbound = south row of a band, northbound = east column, etc.)
function blockLoop(colA: number, colB: number, rowA: number, rowB: number): Vec[] {
  const top = laneCenterH(rowA, 'E');
  const right = laneCenterV(colB, 'S');
  const bottom = laneCenterH(rowB, 'W');
  const left = laneCenterV(colA, 'N');
  return [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ];
}

export function makeTraffic(): AICar[] {
  const loops = [
    blockLoop(0, 1, 0, 1), // northwest block
    blockLoop(1, 2, 1, 2), // southeast block
    blockLoop(0, 2, 0, 2), // big outer loop
    blockLoop(1, 2, 0, 1), // northeast block
  ];
  return loops.map((wps, i) => {
    const start = wps[i % wps.length];
    return {
      waypoints: wps,
      target: (i % wps.length) + 1 > wps.length - 1 ? 0 : (i % wps.length) + 1,
      x: start.x,
      y: start.y,
      heading: 0,
      speed: 0,
      color: COLORS.aiCarColors[i % COLORS.aiCarColors.length],
      stopped: false,
      stopTimer: 0,
      clearedStopId: null,
    };
  });
}

const AI_SPEED = 62;

export function stepTraffic(
  cars: AICar[],
  player: CarState,
  peds: Pedestrian[],
  time: number,
  dt: number
) {
  for (const car of cars) {
    const wp = car.waypoints[car.target];
    const dx = wp.x - car.x;
    const dy = wp.y - car.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 8) {
      car.target = (car.target + 1) % car.waypoints.length;
      continue;
    }
    car.heading = Math.atan2(dy, dx);
    const dir = dirOfHeading(car.heading);

    // Stop for red/yellow lights just before the intersection box
    let wantStop = false;
    const lookAhead = 55;
    const aheadX = car.x + Math.cos(car.heading) * lookAhead;
    const aheadY = car.y + Math.sin(car.heading) * lookAhead;
    const interAhead = intersectionAt(aheadX, aheadY);
    const interHere = intersectionAt(car.x, car.y);
    if (interAhead && !interHere && interAhead.control === 'light') {
      const color = lightFor(interAhead, dir, time);
      if (color !== 'green') wantStop = true;
    }
    // Full stop at stop signs (model citizens!): wait a beat at the line,
    // then mark the sign satisfied so we don't re-stop while crossing.
    if (interAhead && !interHere && interAhead.control === 'stop') {
      if (car.clearedStopId !== interAhead.id) {
        wantStop = true;
        if (car.speed < 3) {
          car.stopTimer += dt;
          if (car.stopTimer > 1.0) {
            car.clearedStopId = interAhead.id;
            car.stopTimer = 0;
            wantStop = false;
          }
        }
      }
    } else if (!interAhead && !interHere) {
      // fully past the intersection — ready for the next stop sign
      car.clearedStopId = null;
      car.stopTimer = 0;
    }

    // Yield to pedestrians crossing ahead
    for (const ped of peds) {
      const pdx = ped.x - car.x;
      const pdy = ped.y - car.y;
      const pd = Math.hypot(pdx, pdy);
      if (pd > 110) continue;
      let rel = Math.atan2(pdy, pdx) - car.heading;
      while (rel > Math.PI) rel -= 2 * Math.PI;
      while (rel < -Math.PI) rel += 2 * Math.PI;
      if (Math.abs(rel) < 0.8) {
        wantStop = true;
        break;
      }
    }

    // Don't rear-end (or plow through) the player
    const pdx = player.x - car.x;
    const pdy = player.y - car.y;
    const pDist = Math.hypot(pdx, pdy);
    if (pDist < 95) {
      const angTo = Math.atan2(pdy, pdx);
      let rel = angTo - car.heading;
      while (rel > Math.PI) rel -= 2 * Math.PI;
      while (rel < -Math.PI) rel += 2 * Math.PI;
      if (Math.abs(rel) < 0.9) wantStop = true;
    }

    const targetSpeed = wantStop ? 0 : AI_SPEED;
    car.speed += (targetSpeed - car.speed) * Math.min(1, 3.5 * dt);
    car.stopped = wantStop;
    const step = Math.min(car.speed * dt, dist);
    car.x += (dx / dist) * step;
    car.y += (dy / dist) * step;
  }
}

/** Returns true if the player is touching any AI car (a crash). */
export function playerHitsTraffic(cars: AICar[], player: CarState): boolean {
  for (const car of cars) {
    const d = Math.hypot(car.x - player.x, car.y - player.y);
    if (d < 30) return true;
  }
  return false;
}

// --- Pedestrians ---------------------------------------------------------

let pedSeed = 99;
const pedRnd = () => {
  pedSeed = (pedSeed * 1103515245 + 12345) % 2147483647;
  return (pedSeed % 1000) / 1000;
};

export function maybeSpawnPedestrian(peds: Pedestrian[], time: number): void {
  if (peds.length >= 3) return;
  // Pick a random crosswalk on a light intersection
  const lights = INTERSECTIONS.filter((i) => i.control === 'light');
  const inter = lights[Math.floor(pedRnd() * lights.length)];
  const cws = CROSSWALKS.filter((c) => c.intersectionId === inter.id);
  const cw = cws[Math.floor(pedRnd() * cws.length)];
  const horizontalWalk = cw.w > cw.h; // N/S crosswalks cross the vertical road
  const midX = cw.x + cw.w / 2;
  const midY = cw.y + cw.h / 2;
  const from: Vec = horizontalWalk
    ? { x: cw.x - 14, y: midY }
    : { x: midX, y: cw.y - 14 };
  const to: Vec = horizontalWalk
    ? { x: cw.x + cw.w + 14, y: midY }
    : { x: midX, y: cw.y + cw.h + 14 };
  if (pedRnd() > 0.5) {
    peds.push({ from: to, to: from, t: 0, walkTime: 5 + pedRnd() * 3, intersectionId: inter.id, x: to.x, y: to.y });
  } else {
    peds.push({ from, to, t: 0, walkTime: 5 + pedRnd() * 3, intersectionId: inter.id, x: from.x, y: from.y });
  }
}

export function stepPedestrians(peds: Pedestrian[], dt: number) {
  for (let i = peds.length - 1; i >= 0; i--) {
    const p = peds[i];
    p.t += dt / p.walkTime;
    if (p.t >= 1) {
      peds.splice(i, 1);
      continue;
    }
    p.x = p.from.x + (p.to.x - p.from.x) * p.t;
    p.y = p.from.y + (p.to.y - p.from.y) * p.t;
  }
}

export function playerHitsPedestrian(peds: Pedestrian[], player: CarState): boolean {
  return peds.some((p) => Math.hypot(p.x - player.x, p.y - player.y) < 22);
}
