// Shared types for KartSchool

export interface Vec {
  x: number;
  y: number;
}

export type Dir = 'N' | 'S' | 'E' | 'W';

export type ControlType = 'light' | 'stop';

export interface Intersection {
  id: number;
  /** world-space rect of the 2x2-tile intersection box */
  x: number;
  y: number;
  size: number;
  control: ControlType;
  /** phase offset (seconds) so lights aren't all synchronized */
  phaseOffset: number;
}

export type LightColor = 'green' | 'yellow' | 'red';

export interface Building {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
  roof: string;
  kind: 'house' | 'shop' | 'school' | 'park' | 'dmv';
}

export interface Tree {
  x: number;
  y: number;
  r: number;
}

export interface Checkpoint {
  x: number;
  y: number;
  name: string;
}

export interface Mission {
  id: string;
  title: string;
  emoji: string;
  subtitle: string;
  /** scored missions deduct points for violations; free drive only shows tips */
  scored: boolean;
  /** is this the official DMV test (pass/fail + license)? */
  isTest: boolean;
  route: Checkpoint[];
  start: { x: number; y: number; heading: number };
  tips: string[];
}

export type SignalState = 'none' | 'left' | 'right';

export interface CarState {
  x: number;
  y: number;
  heading: number; // radians, 0 = east, PI/2 = south (y is down)
  speed: number; // world units / second, negative = reversing
  signal: SignalState;
}

export interface AICar {
  waypoints: Vec[];
  target: number; // index of waypoint being driven toward
  x: number;
  y: number;
  heading: number;
  speed: number;
  color: string;
  stopped: boolean;
  /** seconds spent waiting at the current stop sign */
  stopTimer: number;
  /** intersection id whose stop sign has been satisfied (don't re-stop) */
  clearedStopId: number | null;
}

export interface Pedestrian {
  /** crosswalk path endpoints */
  from: Vec;
  to: Vec;
  t: number; // 0..1 progress
  walkTime: number; // seconds to cross
  intersectionId: number;
  x: number;
  y: number;
}

export type ViolationKind =
  | 'speeding'
  | 'ranRed'
  | 'rolledStop'
  | 'noSignal'
  | 'wrongLane'
  | 'offRoad'
  | 'noYield'
  | 'collision';

export interface Violation {
  kind: ViolationKind;
  label: string;
  points: number;
  critical: boolean;
  time: number;
}

export interface GameResult {
  missionId: string;
  score: number;
  violations: Violation[];
  completed: boolean;
  passed: boolean;
  elapsed: number;
  checkpointsHit: number;
  totalCheckpoints: number;
}
