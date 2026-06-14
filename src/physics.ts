// Arcade-but-honest car physics: enough realism that "slow down to turn"
// and "brake before the stop line" become real habits.
import { CAR } from './constants';
import { SOLID_RECTS, clampToWorld, isOnRoad } from './map';
import { CarState } from './types';

export interface Input {
  gas: boolean;
  brake: boolean;
  steer: number; // -1 (left) .. 1 (right)
}

export interface PhysicsEvents {
  hitBuilding: boolean;
  hitSpeed: number;
}

export function stepCar(car: CarState, input: Input, dt: number): PhysicsEvents {
  const ev: PhysicsEvents = { hitBuilding: false, hitSpeed: 0 };

  // Throttle / brake
  if (input.gas) {
    car.speed += CAR.accel * dt;
  }
  if (input.brake) {
    if (car.speed > 1) {
      car.speed -= CAR.brake * dt;
      if (car.speed < 0) car.speed = 0;
    } else {
      // Holding brake at a standstill backs up slowly (like a reverse gear)
      car.speed -= CAR.accel * 0.5 * dt;
      if (car.speed < CAR.reverseMax) car.speed = CAR.reverseMax;
    }
  }

  // Drag + grass is slow and bumpy
  const onRoad = isOnRoad(car.x, car.y);
  const drag = onRoad ? CAR.drag : CAR.drag * 4;
  car.speed -= car.speed * drag * dt;
  if (!input.gas && !input.brake && Math.abs(car.speed) < 2) car.speed = 0;
  car.speed = Math.min(CAR.maxSpeed, car.speed);

  // Steering authority grows with speed, flips in reverse
  const speedFactor = Math.max(-1, Math.min(1, car.speed / 55));
  car.heading += input.steer * CAR.steerRate * speedFactor * dt;

  // Integrate
  const nx = car.x + Math.cos(car.heading) * car.speed * dt;
  const ny = car.y + Math.sin(car.heading) * car.speed * dt;

  // Building collisions: push out and shed speed
  let hit = false;
  let px = nx;
  let py = ny;
  for (const r of SOLID_RECTS) {
    const cx = Math.max(r.x, Math.min(px, r.x + r.w));
    const cy = Math.max(r.y, Math.min(py, r.y + r.h));
    const dx = px - cx;
    const dy = py - cy;
    const d2 = dx * dx + dy * dy;
    if (d2 < CAR.radius * CAR.radius) {
      hit = true;
      const d = Math.sqrt(d2) || 0.001;
      const push = CAR.radius - d;
      px += (dx / d) * push;
      py += (dy / d) * push;
    }
  }
  if (hit) {
    ev.hitBuilding = true;
    ev.hitSpeed = Math.abs(car.speed);
    car.speed *= -0.25; // soft bounce
  }
  car.x = px;
  car.y = py;
  clampToWorld(car);
  return ev;
}
