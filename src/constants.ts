// World geometry + tuning knobs.
// The map is a 24x24 tile grid. Roads are 2-tile bands (one lane each way,
// right-hand traffic) at three columns and three rows, forming 9 intersections.

export const TILE = 70;
export const GRID = 24;
export const WORLD = TILE * GRID; // 1680

// Tile indices of the two-tile road bands.
export const ROAD_BANDS: [number, number][] = [
  [3, 4],
  [11, 12],
  [19, 20],
];

// 1 world-unit/sec shown as this many mph. Tuned so cruising feels like 25-45.
export const MPH_PER_UNIT = 0.35;

export const SPEED_LIMIT_MPH = 35;
export const SCHOOL_ZONE_MPH = 25;

// School zone: the western vertical road, northern stretch (beside the school).
export const SCHOOL_ZONE = {
  x: ROAD_BANDS[0][0] * TILE,
  y: 0,
  w: 2 * TILE,
  h: ROAD_BANDS[1][0] * TILE,
};

// Car physics
export const CAR = {
  accel: 170, // gas, units/s^2 (must outpace drag*maxSpeed to hit top speed)
  brake: 260,
  reverseMax: -45,
  maxSpeed: 357, // ~125 mph — plenty of rope; learning to NOT use it is the lesson
  drag: 0.45, // proportional drag per second
  steerRate: 2.6, // rad/s at full steering, scaled by speed
  radius: 17, // collision circle
  length: 44,
  width: 26,
};

// Scoring
export const PASS_SCORE = 80;

export const VIOLATION_DEFS = {
  speeding: { label: 'Speeding!', points: 5, critical: false },
  ranRed: { label: 'Ran a red light!', points: 25, critical: true },
  rolledStop: { label: 'Rolled through a stop sign!', points: 10, critical: false },
  noSignal: { label: 'Forgot your turn signal!', points: 5, critical: false },
  wrongLane: { label: 'Wrong side of the road!', points: 10, critical: false },
  offRoad: { label: 'Off the road!', points: 5, critical: false },
  noYield: { label: 'Yield to pedestrians!', points: 15, critical: false },
  collision: { label: 'Crash! Be careful!', points: 30, critical: true },
} as const;

// Cute pastel palette
export const COLORS = {
  grass: '#A8DC8C',
  grassDark: '#94CD7B',
  road: '#5B6770',
  roadEdge: '#4A545C',
  laneDash: '#FFD75E',
  stopLine: '#F4F6F8',
  crosswalk: '#E9EDF0',
  sidewalk: '#CDD6DC',
  playerCar: '#FF5D5D',
  playerRoof: '#D94040',
  window: '#BCE6FF',
  tree: '#5FAE5A',
  treeDark: '#4C9B49',
  trunk: '#8B6B4A',
  school: '#FFD166',
  schoolRoof: '#F4A259',
  dmv: '#9AC2F5',
  park: '#8ED081',
  pond: '#7EC8E3',
  buildingColors: ['#F9A1BC', '#A0C4FF', '#FFE599', '#B9FBC0', '#FFC09F', '#CDB4DB'],
  roofColors: ['#E76F8E', '#7BA3E8', '#EFCB68', '#8FE3A2', '#F49E6D', '#B392C9'],
  aiCarColors: ['#5D9CFF', '#7ED957', '#C77DFF', '#FFB55E'],
};

// Traffic light cycle (seconds)
export const LIGHT_CYCLE = { green: 7, yellow: 2.2 };
export const LIGHT_TOTAL = (LIGHT_CYCLE.green + LIGHT_CYCLE.yellow) * 2;
