// Ember Ridge GP — shared constants: the world, the cars, the race.
// One file, one job: every number the rest of the game agrees on lives here.
export const VIEW = { width: 1280, height: 720 };

export const WORLD = { width: 2600, height: 1700 };

// The circuit: control points of a closed Catmull-Rom loop (x, y, world units).
// A long top straight, a sweeping right carousel, a proper 130-degree
// hairpin at the bottom, an S through the middle and a sweeper back onto
// the start straight. The start/finish line sits on the first edge.
export const TRACK_POINTS = [
  [300, 400], [900, 300], [1500, 320], [2050, 380], [2350, 600],
  [2300, 1000], [2050, 1250], [1650, 1450], [1300, 1520], [1080, 1400],
  [1120, 1120], [1450, 1000], [1500, 700], [1100, 620], [650, 650], [300, 800],
];
export const TRACK_HALF_WIDTH = 55;
export const TRACK_SAMPLES = 720;

export const RACE_LAPS = 3;
export const GRID_ROWS = 2;

export const CAR = {
  length: 36,
  width: 19,
  radius: 15,
  maxSpeed: 560, // px/s, about 202 km/h on the readout
  maxReverse: 170,
  accel: 400,
  brake: 760,
  drag: 0.55, // per second, on tarmac
  offTrackDrag: 5.0, // dirt scrubs speed hard: cutting wide costs real time
  grip: 7.5, // how fast lateral velocity is killed, per second
  driftGrip: 2.6,
  steerRate: 2.9, // rad/s at standstill, eases off with speed
  steerAtSpeed: 1.32, // rad/s at full speed: fast corners need a lift
};

// km/h shown per px/s of speed.
export const KMH_PER_PXS = 0.36;

// The four drivers. The player is Ember; the other three are AI.
export const DRIVERS = [
  { name: 'Ember', short: 'YOU', color: '#e5484d', dark: '#8f1d22', number: 7 },
  { name: 'Tide', short: 'TDE', color: '#2bb3a3', dark: '#14655d', number: 12 },
  { name: 'Solar', short: 'SOL', color: '#f5a524', dark: '#9a6206', number: 23 },
  { name: 'Violet', short: 'VIO', color: '#8b5cf6', dark: '#4c2a9e', number: 44 },
];

// AI skill: top-speed factor and how late each driver brakes for a corner.
export const AI_SKILL = [
  { topSpeed: 0.97, brakeEarly: 1.0 },
  { topSpeed: 0.94, brakeEarly: 1.12 },
  { topSpeed: 0.90, brakeEarly: 1.25 },
];

export const COUNTDOWN_SECONDS = 3;
export const STEP = 1 / 60;

export const COLORS = {
  grassLight: '#4d8f3a',
  grassDark: '#458434',
  dirt: '#7a5a38',
  asphalt: '#3a3f46',
  asphaltEdge: '#2c3036',
  kerbRed: '#d43d2a',
  kerbWhite: '#f2ede2',
  lineWhite: '#e8e6df',
  startBlack: '#141414',
  startWhite: '#f5f5f5',
  grandstand: '#5b6470',
  grandstandRoof: '#39404a',
  tree: '#2c6b2f',
  treeDark: '#1f5223',
  hudPanel: 'rgba(12, 16, 22, 0.72)',
  hudText: '#f5f2e8',
  hudAccent: '#ffc53d',
};
