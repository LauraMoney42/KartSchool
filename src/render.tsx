// Skia drawing for the town and its inhabitants.
// WorldStatic never changes, so it's memoized once and reconciliation is free;
// only lights, cars, pedestrians and the checkpoint re-render per frame.
import React from 'react';
import {
  Circle,
  DashPathEffect,
  Group,
  Line,
  Path,
  Rect,
  RoundedRect,
  Text as SkText,
  matchFont,
  vec,
} from '@shopify/react-native-skia';
import { COLORS, TILE, WORLD, ROAD_BANDS, SCHOOL_ZONE } from './constants';
import {
  BUILDINGS,
  CROSSWALKS,
  DMV,
  INTERSECTIONS,
  PARK,
  SCHOOL,
  TREES,
  lightFor,
} from './map';
import { AICar, CarState, Checkpoint, Pedestrian } from './types';

// System font for in-world labels; falls back to undefined gracefully.
function tryFont(size: number, bold = false) {
  try {
    return matchFont({
      fontFamily: 'Helvetica',
      fontSize: size,
      fontWeight: bold ? 'bold' : 'normal',
    });
  } catch {
    return null;
  }
}
const labelFont = tryFont(26, true);
const smallFont = tryFont(15, true);

function octagonPath(cx: number, cy: number, r: number): string {
  let d = '';
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 8) * (2 * i + 1);
    const x = cx + r * Math.cos(a);
    const y = cy + r * Math.sin(a);
    d += (i === 0 ? 'M' : 'L') + x.toFixed(1) + ' ' + y.toFixed(1);
  }
  return d + 'Z';
}

const StopSign = ({ x, y }: { x: number; y: number }) => (
  <Group>
    <Path path={octagonPath(x, y, 13)} color="#D7263D" />
    <Path path={octagonPath(x, y, 13)} color="white" style="stroke" strokeWidth={2.5} />
    {smallFont ? (
      <SkText x={x - 14} y={y + 5} text="STOP" font={smallFont} color="white" />
    ) : null}
  </Group>
);

export const WorldStatic = React.memo(function WorldStatic() {
  const dashes: string[] = [];
  for (const [c0] of ROAD_BANDS) {
    const x = (c0 + 1) * TILE;
    dashes.push(`M ${x} 0 L ${x} ${WORLD}`);
  }
  for (const [r0] of ROAD_BANDS) {
    const y = (r0 + 1) * TILE;
    dashes.push(`M 0 ${y} L ${WORLD} ${y}`);
  }

  return (
    <Group>
      {/* grass */}
      <Rect x={-400} y={-400} width={WORLD + 800} height={WORLD + 800} color={COLORS.grassDark} />
      <Rect x={0} y={0} width={WORLD} height={WORLD} color={COLORS.grass} />

      {/* sidewalks hugging each road band */}
      {ROAD_BANDS.map(([c0], i) => (
        <Rect
          key={`swv${i}`}
          x={c0 * TILE - 14}
          y={0}
          width={2 * TILE + 28}
          height={WORLD}
          color={COLORS.sidewalk}
        />
      ))}
      {ROAD_BANDS.map(([r0], i) => (
        <Rect
          key={`swh${i}`}
          x={0}
          y={r0 * TILE - 14}
          width={WORLD}
          height={2 * TILE + 28}
          color={COLORS.sidewalk}
        />
      ))}

      {/* asphalt */}
      {ROAD_BANDS.map(([c0], i) => (
        <Rect key={`rv${i}`} x={c0 * TILE} y={0} width={2 * TILE} height={WORLD} color={COLORS.road} />
      ))}
      {ROAD_BANDS.map(([r0], i) => (
        <Rect key={`rh${i}`} x={0} y={r0 * TILE} width={WORLD} height={2 * TILE} color={COLORS.road} />
      ))}

      {/* school zone tint */}
      <Rect
        x={SCHOOL_ZONE.x}
        y={SCHOOL_ZONE.y}
        width={SCHOOL_ZONE.w}
        height={SCHOOL_ZONE.h}
        color="rgba(255, 209, 102, 0.18)"
      />

      {/* yellow center dashes */}
      {dashes.map((d, i) => (
        <Path key={`d${i}`} path={d} color={COLORS.laneDash} style="stroke" strokeWidth={5}>
          <DashPathEffect intervals={[26, 30]} />
        </Path>
      ))}

      {/* intersection boxes cover the dashes */}
      {INTERSECTIONS.map((it) => (
        <Rect key={`ib${it.id}`} x={it.x} y={it.y} width={it.size} height={it.size} color={COLORS.road} />
      ))}

      {/* crosswalk zebra stripes */}
      {CROSSWALKS.map((cw, i) => {
        const horiz = cw.w > cw.h;
        const stripes = [];
        const n = 6;
        for (let s = 0; s < n; s++) {
          if (horiz) {
            const sw = cw.w / (n * 2 - 1);
            stripes.push(
              <Rect key={s} x={cw.x + s * sw * 2} y={cw.y + 2} width={sw} height={cw.h - 4} color={COLORS.crosswalk} />
            );
          } else {
            const sh = cw.h / (n * 2 - 1);
            stripes.push(
              <Rect key={s} x={cw.x + 2} y={cw.y + s * sh * 2} width={cw.w - 4} height={sh} color={COLORS.crosswalk} />
            );
          }
        }
        return <Group key={`cw${i}`}>{stripes}</Group>;
      })}

      {/* stop lines on every approach */}
      {INTERSECTIONS.map((it) => (
        <Group key={`sl${it.id}`}>
          <Rect x={it.x + TILE + 6} y={it.y + it.size + 24} width={TILE - 12} height={9} color={COLORS.stopLine} />
          <Rect x={it.x + 6} y={it.y - 33} width={TILE - 12} height={9} color={COLORS.stopLine} />
          <Rect x={it.x - 33} y={it.y + TILE + 6} width={9} height={TILE - 12} color={COLORS.stopLine} />
          <Rect x={it.x + it.size + 24} y={it.y + 6} width={9} height={TILE - 12} color={COLORS.stopLine} />
        </Group>
      ))}

      {/* stop signs at 4-way-stop corners */}
      {INTERSECTIONS.filter((i) => i.control === 'stop').map((it) => (
        <Group key={`ss${it.id}`}>
          <StopSign x={it.x - 26} y={it.y + it.size + 26} />
          <StopSign x={it.x + it.size + 26} y={it.y - 26} />
          <StopSign x={it.x - 26} y={it.y - 26} />
          <StopSign x={it.x + it.size + 26} y={it.y + it.size + 26} />
        </Group>
      ))}

      {/* park with pond */}
      <RoundedRect x={PARK.x} y={PARK.y} width={PARK.w} height={PARK.h} r={26} color={COLORS.park} />
      <Circle cx={PARK.x + PARK.w * 0.55} cy={PARK.y + PARK.h * 0.5} r={62} color={COLORS.pond} />
      <Circle cx={PARK.x + PARK.w * 0.55} cy={PARK.y + PARK.h * 0.5} r={62} color="#5FB6DB" style="stroke" strokeWidth={5} />

      {/* buildings */}
      {BUILDINGS.map((b, i) => (
        <Group key={`b${i}`}>
          <RoundedRect x={b.x + 5} y={b.y + 7} width={b.w} height={b.h} r={10} color="rgba(0,0,0,0.12)" />
          <RoundedRect x={b.x} y={b.y} width={b.w} height={b.h} r={10} color={b.color} />
          <RoundedRect x={b.x + 6} y={b.y + 6} width={b.w - 12} height={b.h * 0.42} r={7} color={b.roof} />
        </Group>
      ))}

      {/* landmark labels */}
      {labelFont ? (
        <>
          <SkText x={SCHOOL.x + 4} y={SCHOOL.y + SCHOOL.h - 14} text="SCHOOL" font={labelFont} color="#7A4E12" />
          <SkText x={DMV.x + 40} y={DMV.y + DMV.h - 16} text="DMV" font={labelFont} color="#274D7F" />
          <SkText x={PARK.x + PARK.w / 2 - 42} y={PARK.y + 40} text="PARK" font={labelFont} color="#2F7A3D" />
        </>
      ) : null}

      {/* trees */}
      {TREES.map((t, i) => (
        <Group key={`t${i}`}>
          <Circle cx={t.x + 2} cy={t.y + 3} r={t.r} color="rgba(0,0,0,0.10)" />
          <Circle cx={t.x} cy={t.y} r={t.r} color={COLORS.tree} />
          <Circle cx={t.x - t.r * 0.3} cy={t.y - t.r * 0.3} r={t.r * 0.45} color={COLORS.treeDark} />
        </Group>
      ))}
    </Group>
  );
});

/** Per-frame traffic-light indicators (4 corner posts per intersection). */
export function TrafficLights({ time }: { time: number }) {
  const cMap = { green: '#43D17C', yellow: '#FFD23F', red: '#FF4949' } as const;
  return (
    <Group>
      {INTERSECTIONS.filter((i) => i.control === 'light').map((it) => {
        const ns = cMap[lightFor(it, 'N', time)];
        const ew = cMap[lightFor(it, 'E', time)];
        const posts: { x: number; y: number; col: string }[] = [
          // NS-facing lights sit on the corners NS traffic looks at
          { x: it.x + it.size + 24, y: it.y + it.size + 24, col: ns },
          { x: it.x - 24, y: it.y - 24, col: ns },
          // EW-facing lights
          { x: it.x + it.size + 24, y: it.y - 24, col: ew },
          { x: it.x - 24, y: it.y + it.size + 24, col: ew },
        ];
        return (
          <Group key={`tl${it.id}`}>
            {posts.map((p, i) => (
              <Group key={i}>
                <RoundedRect x={p.x - 9} y={p.y - 9} width={18} height={18} r={5} color="#2B2F33" />
                <Circle cx={p.x} cy={p.y} r={5.5} color={p.col} />
              </Group>
            ))}
          </Group>
        );
      })}
    </Group>
  );
}

/** Cute top-down car. Heading 0 = pointing east (+x). */
export function CarSprite({
  x,
  y,
  heading,
  color,
  roof,
  signal,
  blinkOn,
}: {
  x: number;
  y: number;
  heading: number;
  color: string;
  roof: string;
  signal?: 'none' | 'left' | 'right';
  blinkOn?: boolean;
}) {
  return (
    <Group transform={[{ translateX: x }, { translateY: y }, { rotate: heading }]}>
      {/* wheels */}
      <RoundedRect x={-18} y={-16} width={11} height={6} r={2} color="#23272B" />
      <RoundedRect x={7} y={-16} width={11} height={6} r={2} color="#23272B" />
      <RoundedRect x={-18} y={10} width={11} height={6} r={2} color="#23272B" />
      <RoundedRect x={7} y={10} width={11} height={6} r={2} color="#23272B" />
      {/* body */}
      <RoundedRect x={-22} y={-13} width={44} height={26} r={9} color={color} />
      {/* windshield + rear window */}
      <RoundedRect x={2} y={-9} width={10} height={18} r={4} color={COLORS.window} />
      <RoundedRect x={-14} y={-9} width={8} height={18} r={4} color={COLORS.window} />
      {/* roof stripe */}
      <RoundedRect x={-8} y={-9} width={9} height={18} r={3} color={roof} />
      {/* headlights */}
      <Circle cx={20} cy={-8} r={3} color="#FFF3B0" />
      <Circle cx={20} cy={8} r={3} color="#FFF3B0" />
      {/* turn signals (blink!) */}
      {signal === 'left' && blinkOn ? (
        <>
          <Circle cx={18} cy={-12} r={4.5} color="#FFB703" />
          <Circle cx={-20} cy={-12} r={4.5} color="#FFB703" />
        </>
      ) : null}
      {signal === 'right' && blinkOn ? (
        <>
          <Circle cx={18} cy={12} r={4.5} color="#FFB703" />
          <Circle cx={-20} cy={12} r={4.5} color="#FFB703" />
        </>
      ) : null}
    </Group>
  );
}

export function PlayerCar({ car, blinkOn }: { car: CarState; blinkOn: boolean }) {
  return (
    <CarSprite
      x={car.x}
      y={car.y}
      heading={car.heading}
      color={COLORS.playerCar}
      roof={COLORS.playerRoof}
      signal={car.signal}
      blinkOn={blinkOn}
    />
  );
}

export function Traffic({ cars }: { cars: AICar[] }) {
  return (
    <Group>
      {cars.map((c, i) => (
        <CarSprite key={i} x={c.x} y={c.y} heading={c.heading} color={c.color} roof="rgba(0,0,0,0.18)" />
      ))}
    </Group>
  );
}

export function Pedestrians({ peds }: { peds: Pedestrian[] }) {
  return (
    <Group>
      {peds.map((p, i) => (
        <Group key={i}>
          <Circle cx={p.x} cy={p.y} r={9} color="#FF8FAB" />
          <Circle cx={p.x} cy={p.y} r={5} color="#F4C9A3" />
        </Group>
      ))}
    </Group>
  );
}

export function CheckpointMarker({ cp, pulse }: { cp: Checkpoint; pulse: number }) {
  const r = 38 + pulse * 14;
  return (
    <Group>
      <Circle cx={cp.x} cy={cp.y} r={r} color="rgba(91, 192, 235, 0.25)" />
      <Circle cx={cp.x} cy={cp.y} r={r} color="#5BC0EB" style="stroke" strokeWidth={5} />
      <Circle cx={cp.x} cy={cp.y} r={10} color="#5BC0EB" />
      <Line p1={vec(cp.x, cp.y - 10)} p2={vec(cp.x, cp.y - 44)} color="#3A86A8" strokeWidth={5} />
      <Path
        path={`M ${cp.x} ${cp.y - 44} L ${cp.x + 26} ${cp.y - 36} L ${cp.x} ${cp.y - 28} Z`}
        color="#FFB703"
      />
    </Group>
  );
}
