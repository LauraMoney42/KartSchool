// City map: road queries, intersections, buildings, decorations.
import { COLORS, GRID, LIGHT_CYCLE, LIGHT_TOTAL, ROAD_BANDS, TILE, WORLD } from './constants';
import { Building, Dir, Intersection, LightColor, Tree, Vec } from './types';

const inBand = (tileIdx: number) =>
  ROAD_BANDS.findIndex(([a, b]) => tileIdx === a || tileIdx === b);

/** Which vertical road band (column) covers tile column tx, or -1 */
export const vBandAt = (tx: number) => inBand(tx);
/** Which horizontal road band (row) covers tile row ty, or -1 */
export const hBandAt = (ty: number) => inBand(ty);

export type TileKind = 'grass' | 'roadV' | 'roadH' | 'intersection';

export function tileKindAt(x: number, y: number): TileKind {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (tx < 0 || ty < 0 || tx >= GRID || ty >= GRID) return 'grass';
  const v = vBandAt(tx) >= 0;
  const h = hBandAt(ty) >= 0;
  if (v && h) return 'intersection';
  if (v) return 'roadV';
  if (h) return 'roadH';
  return 'grass';
}

export const isOnRoad = (x: number, y: number) => tileKindAt(x, y) !== 'grass';

// --- Lane helpers (right-hand traffic) ---------------------------------
// Vertical band [c0,c1]: northbound (driving up, -y) belongs in the EAST
// column c1; southbound in the WEST column c0.
// Horizontal band [r0,r1]: eastbound belongs in the SOUTH row r1;
// westbound in the NORTH row r0.

export function laneCenterV(band: number, dir: 'N' | 'S'): number {
  const [c0, c1] = ROAD_BANDS[band];
  return (dir === 'N' ? c1 : c0) * TILE + TILE / 2;
}
export function laneCenterH(band: number, dir: 'E' | 'W'): number {
  const [r0, r1] = ROAD_BANDS[band];
  return (dir === 'E' ? r1 : r0) * TILE + TILE / 2;
}

/** True if the car is in the wrong lane for its direction of travel. */
export function isWrongLane(x: number, y: number, heading: number): boolean {
  const kind = tileKindAt(x, y);
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  if (kind === 'roadV') {
    // Only judge when actually traveling along the road axis.
    if (Math.abs(s) < 0.6) return false;
    const band = vBandAt(tx);
    const goingNorth = s < 0;
    const correctCol = ROAD_BANDS[band][goingNorth ? 1 : 0];
    return tx !== correctCol;
  }
  if (kind === 'roadH') {
    if (Math.abs(c) < 0.6) return false;
    const band = hBandAt(ty);
    const goingEast = c > 0;
    const correctRow = ROAD_BANDS[band][goingEast ? 1 : 0];
    return ty !== correctRow;
  }
  return false;
}

// --- Intersections ------------------------------------------------------
// Corner intersections get 4-way stop signs; the rest get traffic lights.
export const INTERSECTIONS: Intersection[] = (() => {
  const list: Intersection[] = [];
  let id = 0;
  for (let j = 0; j < ROAD_BANDS.length; j++) {
    for (let i = 0; i < ROAD_BANDS.length; i++) {
      const corner = (i === 0 || i === 2) && (j === 0 || j === 2);
      list.push({
        id: id++,
        x: ROAD_BANDS[i][0] * TILE,
        y: ROAD_BANDS[j][0] * TILE,
        size: 2 * TILE,
        control: corner ? 'stop' : 'light',
        phaseOffset: (i * 3.1 + j * 5.7) % LIGHT_TOTAL,
      });
    }
  }
  return list;
})();

/**
 * Light color faced by traffic approaching from direction `dir`
 * (dir = which way the CAR is traveling). NS traffic and EW traffic
 * alternate green.
 */
export function lightFor(inter: Intersection, dir: Dir, time: number): LightColor {
  const t = (time + inter.phaseOffset) % LIGHT_TOTAL;
  const g = LIGHT_CYCLE.green;
  const y = LIGHT_CYCLE.yellow;
  // 0..g: NS green | g..g+y: NS yellow | then EW green/yellow
  const ns = dir === 'N' || dir === 'S';
  if (ns) {
    if (t < g) return 'green';
    if (t < g + y) return 'yellow';
    return 'red';
  }
  if (t < g + y) return 'red';
  if (t < g + y + g) return 'green';
  return 'yellow';
}

export function intersectionAt(x: number, y: number): Intersection | null {
  for (const it of INTERSECTIONS) {
    if (x >= it.x && x < it.x + it.size && y >= it.y && y < it.y + it.size) return it;
  }
  return null;
}

/** Heading (radians) → compass direction of travel. y axis points down. */
export function dirOfHeading(heading: number): Dir {
  const c = Math.cos(heading);
  const s = Math.sin(heading);
  if (Math.abs(c) >= Math.abs(s)) return c > 0 ? 'E' : 'W';
  return s > 0 ? 'S' : 'N';
}

// --- Crosswalks ---------------------------------------------------------
// One on each side of every intersection, just outside the box.
export interface Crosswalk {
  intersectionId: number;
  side: Dir;
  x: number;
  y: number;
  w: number;
  h: number;
}

export const CROSSWALKS: Crosswalk[] = (() => {
  const out: Crosswalk[] = [];
  const D = 20; // stripe depth
  for (const it of INTERSECTIONS) {
    out.push({ intersectionId: it.id, side: 'N', x: it.x, y: it.y - D, w: it.size, h: D });
    out.push({ intersectionId: it.id, side: 'S', x: it.x, y: it.y + it.size, w: it.size, h: D });
    out.push({ intersectionId: it.id, side: 'W', x: it.x - D, y: it.y, w: D, h: it.size });
    out.push({ intersectionId: it.id, side: 'E', x: it.x + it.size, y: it.y, w: D, h: it.size });
  }
  return out;
})();

// --- Buildings & decoration ---------------------------------------------
// City blocks live between road bands. Landmarks are placed by hand; filler
// houses/shops/trees are generated deterministically so the town always
// looks the same.

export const SCHOOL: Building = {
  x: 1 * TILE + 10,
  y: 6 * TILE,
  w: 2 * TILE - 20,
  h: 2 * TILE,
  color: COLORS.school,
  roof: COLORS.schoolRoof,
  kind: 'school',
};

export const DMV: Building = {
  x: 5 * TILE + 15,
  y: 21 * TILE + 8,
  w: 2.6 * TILE,
  h: 1.8 * TILE,
  color: COLORS.dmv,
  roof: '#6E9FE0',
  kind: 'dmv',
};

export const BUILDINGS: Building[] = (() => {
  const list: Building[] = [SCHOOL, DMV];
  // Block ranges between/outside road bands (tile spans)
  const spans: [number, number][] = [
    [0, 3],
    [5, 11],
    [13, 19],
    [21, 24],
  ];
  let seed = 7;
  const rnd = () => {
    // tiny deterministic PRNG so the town is stable between runs
    seed = (seed * 1103515245 + 12345) % 2147483647;
    return (seed % 1000) / 1000;
  };
  for (let bj = 0; bj < spans.length; bj++) {
    for (let bi = 0; bi < spans.length; bi++) {
      const [x0, x1] = spans[bi];
      const [y0, y1] = spans[bj];
      // central block is the park — no buildings
      if (bi === 1 && bj === 1) continue; // school block neighborhood, sparse
      if (bi === 2 && bj === 1) continue; // park block
      const cols = Math.max(1, Math.floor((x1 - x0) / 3));
      const rows = Math.max(1, Math.floor((y1 - y0) / 3));
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          if (rnd() < 0.3) continue;
          const ci = Math.floor(rnd() * COLORS.buildingColors.length);
          const w = (1.2 + rnd() * 0.9) * TILE;
          const h = (1.1 + rnd() * 0.9) * TILE;
          const x = (x0 + 0.4) * TILE + c * 3 * TILE + rnd() * 14;
          const y = (y0 + 0.4) * TILE + r * 3 * TILE + rnd() * 14;
          if (x + w > x1 * TILE - 8 || y + h > y1 * TILE - 8) continue;
          // keep clear of landmarks
          const clash = [SCHOOL, DMV].some(
            (b) => x < b.x + b.w + 20 && x + w > b.x - 20 && y < b.y + b.h + 20 && y + h > b.y - 20
          );
          if (clash) continue;
          list.push({
            x,
            y,
            w,
            h,
            color: COLORS.buildingColors[ci],
            roof: COLORS.roofColors[ci],
            kind: rnd() > 0.5 ? 'house' : 'shop',
          });
        }
      }
    }
  }
  return list;
})();

export const PARK = {
  x: 13 * TILE + 8,
  y: 13 * TILE + 8,
  w: 6 * TILE - 16,
  h: 6 * TILE - 16,
};

export const TREES: Tree[] = (() => {
  const out: Tree[] = [];
  let seed = 42;
  const rnd = () => {
    seed = (seed * 1103515245 + 12345) % 2147483647;
    return (seed % 1000) / 1000;
  };
  for (let i = 0; i < 90; i++) {
    const x = rnd() * WORLD;
    const y = rnd() * WORLD;
    if (tileKindAt(x, y) !== 'grass') continue;
    const nearBuilding = BUILDINGS.some(
      (b) => x > b.x - 26 && x < b.x + b.w + 26 && y > b.y - 26 && y < b.y + b.h + 26
    );
    if (nearBuilding) continue;
    out.push({ x, y, r: 12 + rnd() * 10 });
  }
  // ring the park with trees
  for (let i = 0; i < 10; i++) {
    out.push({ x: PARK.x + 20 + (i % 5) * ((PARK.w - 40) / 4), y: PARK.y + (i < 5 ? 18 : PARK.h - 18), r: 14 });
  }
  return out;
})();

/** Solid obstacles the car can crash into. */
export const SOLID_RECTS: { x: number; y: number; w: number; h: number }[] = BUILDINGS.map(
  (b) => ({ x: b.x, y: b.y, w: b.w, h: b.h })
);

export function clampToWorld(p: Vec) {
  p.x = Math.max(20, Math.min(WORLD - 20, p.x));
  p.y = Math.max(20, Math.min(WORLD - 20, p.y));
}
