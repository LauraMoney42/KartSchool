// Lessons + the official DMV road test. Checkpoints sit on road centerlines
// (radius is generous, either lane reaches them) and guide the student
// through stop signs, lights, the school zone, and turns.
import { TILE } from './constants';
import { Mission } from './types';

// Handy road-center coordinates (between the two lanes of each band)
const ROAD0 = 3.5 * TILE + TILE / 2; // 280  (west road / north road centers)
const ROAD1 = 11.5 * TILE + TILE / 2; // 840 (middle road centers)
const ROAD2 = 19.5 * TILE + TILE / 2; // 1400 (east road / south road centers)

const START_SOUTH_WEST = { x: 4 * TILE + TILE / 2, y: 22.3 * TILE, heading: -Math.PI / 2 };
const START_SOUTH_MID = { x: 12 * TILE + TILE / 2, y: 22.3 * TILE, heading: -Math.PI / 2 };

export const MISSIONS: Mission[] = [
  {
    id: 'free',
    title: 'Free Cruise',
    emoji: '🛼',
    subtitle: 'Explore the town. The instructor only gives friendly tips.',
    scored: false,
    isTest: false,
    route: [],
    start: START_SOUTH_WEST,
    tips: ['Gas on the right, brake next to it.', 'Hold ◀ ▶ to steer.', 'Have fun — no score here!'],
  },
  {
    id: 'stops',
    title: 'Stop Sign Basics',
    emoji: '🛑',
    subtitle: 'Come to a FULL stop at every stop sign.',
    scored: true,
    isTest: false,
    route: [
      { x: ROAD0, y: 1100, name: 'Maple St' },
      { x: ROAD0, y: 600, name: 'School' },
      { x: 600, y: ROAD0, name: 'Bakery' },
      { x: 1100, y: ROAD0, name: 'Toy Shop' },
    ],
    start: START_SOUTH_WEST,
    tips: [
      'Stop signs need a FULL stop — speed all the way to zero.',
      'Stop before the white line, look, then go.',
      'Corner intersections have stop signs.',
    ],
  },
  {
    id: 'lights',
    title: 'Lights & Signals',
    emoji: '🚦',
    subtitle: 'Obey traffic lights and signal every turn.',
    scored: true,
    isTest: false,
    route: [
      { x: ROAD1, y: 1100, name: 'Park Gate' },
      { x: ROAD1, y: 600, name: 'Fountain' },
      { x: 1100, y: ROAD0, name: 'Cinema' },
      { x: ROAD2, y: 600, name: 'Mall' },
    ],
    start: START_SOUTH_MID,
    tips: [
      'Red means stop — wait behind the crosswalk.',
      'Tap ⬅ or ➡ signal BEFORE you turn at an intersection.',
      'Yellow means slow down if you can stop safely.',
    ],
  },
  {
    id: 'school',
    title: 'School Zone Hero',
    emoji: '🏫',
    subtitle: 'Keep it under 25 mph near the school.',
    scored: true,
    isTest: false,
    route: [
      { x: ROAD0, y: 1100, name: 'Maple St' },
      { x: ROAD0, y: 490, name: 'School Zone' },
      { x: 600, y: ROAD0, name: 'Crossing' },
      { x: ROAD0, y: 1100, name: 'Back home' },
    ],
    start: START_SOUTH_WEST,
    tips: [
      'The school zone limit is 25 mph — watch the sign on your dashboard.',
      'Watch for pedestrians at crosswalks. Always yield!',
      'Smooth braking beats slamming the pedal.',
    ],
  },
  {
    id: 'test',
    title: "DMV Driver's Test",
    emoji: '📋',
    subtitle: 'The real deal. Score 80+ with no crashes or red lights to earn your license!',
    scored: true,
    isTest: true,
    route: [
      { x: ROAD0, y: 1100, name: 'Maple St' },
      { x: ROAD0, y: 490, name: 'School Zone' },
      { x: 600, y: ROAD0, name: 'Main St' },
      { x: 1100, y: ROAD0, name: 'Cinema' },
      { x: ROAD2, y: 600, name: 'Mall' },
      { x: ROAD2, y: 1100, name: 'Oak Ave' },
      { x: 1100, y: ROAD2, name: 'Home St' },
      { x: 600, y: ROAD2, name: 'DMV Finish' },
    ],
    start: START_SOUTH_WEST,
    tips: [
      'Full stops at stop signs. Wait for green lights.',
      'Signal before turns. 25 mph in the school zone.',
      'A crash or red-light run is an instant fail. Good luck!',
    ],
  },
];

export const missionById = (id: string) => MISSIONS.find((m) => m.id === id)!;
export const CHECKPOINT_RADIUS = 85;
