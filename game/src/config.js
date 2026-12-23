// Lantern Kart GP: shared constants, palette, racer roster and item definitions.
// Everything visual in the game is drawn from these values; there are no image
// or sound files, so the whole entry plays offline from static files.

export const VIEW_W = 1280;
export const VIEW_H = 720;

export const SEG_LEN = 200;          // world units per road segment
export const RUMBLE = 3;             // segments per colour band
export const ROAD_W = 2100;          // half-width of the road in world units
export const CAM_H = 1150;           // camera height above the road
export const CAM_DEPTH = 0.84;       // focal depth of the pseudo-3D projection
export const PLAYER_Z = CAM_H * CAM_DEPTH; // camera-to-kart distance
export const DRAW_DIST = 150;        // segments drawn ahead
export const FOG_DENSITY = 4.6;      // sunset haze strength
export const CENTRIFUGAL = 0.24;     // how hard curves push a kart outward

export const MAX_SPEED = 12000;      // world units per second
export const BOOST_SPEED = 18200;    // top speed under a chili or gate boost
export const ACCEL = 4600;
export const BRAKE = -11500;
export const COAST = -2600;
export const OFFROAD_LIMIT = 3400;   // riverbank grass caps your speed
export const OFFROAD_DRAG = -9800;
export const STEER_RATE = 2.35;      // lateral offset units per second

export const TOTAL_LAPS = 3;
export const RACER_COUNT = 8;

// Sunset river-town palette: plum sky, amber sun, teal banks, warm asphalt.
export const PALETTE = {
  skyTop: '#2c1e4f',
  skyMid: '#7a2e63',
  skyLow: '#e2603f',
  skyGlow: '#ffb347',
  sun: '#ffd97a',
  mountainFar: '#4a2a5e',
  mountainNear: '#35204a',
  town: '#241636',
  fog: '232, 116, 72',
  groundA: '#1d5c50',
  groundB: '#185046',
  riverA: '#1b6f7d',
  riverB: '#176272',
  roadA: '#5b4a5e',
  roadB: '#534257',
  rumbleA: '#f2e3c6',
  rumbleB: '#c93b3b',
  lane: '#f7ead0',
  gridPaint: '#f5f0e2',
};

// Eight lantern karts, distinct by colour. Index 0 is the player.
export const RACERS = [
  { name: 'YOU',  color: '#e63b2e', dark: '#9c2118', helmet: '#ffd23f', skill: 1.0 },
  { name: 'MAI',  color: '#ff8c1a', dark: '#b35a08', helmet: '#fff3d6', skill: 0.965 },
  { name: 'TUAN', color: '#1fa8a0', dark: '#0f6e68', helmet: '#e63b2e', skill: 0.955 },
  { name: 'LINH', color: '#7c4dff', dark: '#4e2bb3', helmet: '#ffd9ec', skill: 0.945 },
  { name: 'DUC',  color: '#2e9e4f', dark: '#1a6b33', helmet: '#ffffff', skill: 0.935 },
  { name: 'HOA',  color: '#ff4f9a', dark: '#b81e63', helmet: '#2c1e4f', skill: 0.925 },
  { name: 'NAM',  color: '#2f7fe0', dark: '#1a4f94', helmet: '#ffd23f', skill: 0.915 },
  { name: 'VY',   color: '#f2c618', dark: '#b38f06', helmet: '#e63b2e', skill: 0.905 },
];

// The four pickups. `blurb` is shown in the item slot and on the title screen.
export const ITEMS = {
  chili:  { label: 'CHILI BOOST', blurb: 'Flame boost for 2.4s' },
  shield: { label: 'PAPER SHIELD', blurb: 'Blocks ink and magnets' },
  ink:    { label: 'INK SLICK', blurb: 'Drop it behind you' },
  magnet: { label: 'MAGNET LANTERN', blurb: 'Pulls rivals off line' },
};
export const ITEM_KEYS = Object.keys(ITEMS);

// Grid slots: two columns, four rows, front row closest to the line.
// Progress is measured from the start line, so grid slots are negative.
export const GRID_SLOTS = [
  { progress: -700, offset: -0.48 },
  { progress: -700, offset: 0.48 },
  { progress: -1850, offset: -0.48 },
  { progress: -1850, offset: 0.48 },
  { progress: -3000, offset: -0.48 },
  { progress: -3000, offset: 0.48 },
  { progress: -4150, offset: -0.48 },
  { progress: -4150, offset: 0.48 },
];
// The player starts fifth, mid-grid, with rivals to chase and defend from.
export const PLAYER_GRID_INDEX = 4;

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function easeIn(a, b, t) {
  return a + (b - a) * t * t;
}

export function easeInOut(a, b, t) {
  return a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
}

// Deterministic pseudo-random generator so scenery is identical every load.
export function makeRng(seed) {
  let s = seed >>> 0;
  return function next() {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(1)}`;
}

export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}
