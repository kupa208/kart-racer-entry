// The Lantern Kart GP circuit: a sunset river-town loop built from road
// segments. Each segment carries its curve, height and roadside scenery.
// Scenery is placed once with a seeded generator, so every load is identical.

import {
  SEG_LEN, RUMBLE, easeIn, easeInOut, makeRng,
} from './config.js';

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    sprites: [],
    itemRow: -1,      // index into track.itemRows, or -1
    gate: null,       // { offset, cooldown } golden lantern gate
    checkered: n < 2, // start/finish line paint
    gridPaint: false, // painted grid slots just before the line
    p1: { world: { x: 0, y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
  });
}

// One road piece: ease the curve in, hold it, ease it out, while the height
// glides from the current level to `hill` segment-heights above or below.
function addRoad(segments, enter, hold, leave, curve, hill) {
  const startY = lastY(segments);
  const endY = startY + hill * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, easeIn(0, curve, n / enter), easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, easeIn(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
}

function addStraight(segments, length, hill = 0) {
  addRoad(segments, length, length, length, 0, hill);
}

// The course, in driving order from the start line. Positive curve bends
// right, negative bends left; hill is the height change in segment units.
function buildSegments() {
  const segments = [];
  addStraight(segments, 12);                    // start straight under the arch
  addRoad(segments, 25, 25, 25, 2.5, 8);        // riverside right sweeper
  addRoad(segments, 10, 10, 10, 0, -8);         // dip toward the water
  addRoad(segments, 30, 30, 30, -3, 14);        // lantern hill hairpin, left
  addStraight(segments, 8);                     // short chute
  addRoad(segments, 25, 30, 25, 3, -20);        // fast right, dropping down
  addRoad(segments, 20, 20, 20, -2, 6);         // S-bend, first half
  addRoad(segments, 20, 20, 20, 3, -6);         // S-bend, second half
  addStraight(segments, 14);                    // market straight, item rows
  addRoad(segments, 25, 25, 25, -2, 18);        // climb past the old town
  addRoad(segments, 25, 25, 25, 4.5, -10);      // sharp right at the pier
  addStraight(segments, 7);                     // breather
  addRoad(segments, 20, 20, 20, -1.5, -8);      // gentle left home
  addStraight(segments, 16);                    // run to the finish line
  // Flatten any leftover height so the loop joins the start seamlessly.
  const rest = lastY(segments);
  if (rest !== 0) addRoad(segments, 12, 12, 12, 0, -rest / SEG_LEN);
  return segments;
}

// Roadside dressing: lantern poles line both edges, houses and trees sit
// further back, wooden signs mark the sharper bends.
function dressRoadside(segments) {
  const rng = makeRng(20261223);
  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (i % 6 === 0) {
      const side = (i / 6) % 2 === 0 ? -1 : 1;
      seg.sprites.push({ type: 'lantern', offset: side * 1.5, worldW: 300 });
    }
    if (i % 6 === 3) {
      const side = ((i - 3) / 6) % 2 === 0 ? 1 : -1;
      seg.sprites.push({ type: 'lantern', offset: side * 1.5, worldW: 300 });
    }
    if (i > 12 && i % 13 === 5) {
      const side = rng() < 0.5 ? -1 : 1;
      seg.sprites.push({
        type: 'house', offset: side * (3.2 + rng() * 1.4), worldW: 1900 + rng() * 520,
        variant: Math.floor(rng() * 3),
      });
    }
    if (i % 9 === 4) {
      const side = rng() < 0.5 ? -1 : 1;
      seg.sprites.push({ type: 'tree', offset: side * (2.1 + rng() * 0.8), worldW: 1050 });
    }
    if (Math.abs(seg.curve) >= 3 && i % 17 === 8) {
      seg.sprites.push({ type: 'sign', offset: (seg.curve > 0 ? -1 : 1) * 1.65, worldW: 520 });
    }
  }
  // The start arch spans the road just past the line.
  segments[6].sprites.push({ type: 'arch', offset: 0, worldW: 4300 });
  // Painted grid slots on the final approach to the line.
  for (let i = segments.length - 20; i < segments.length; i++) {
    segments[i].gridPaint = i % 4 === 0;
  }
}

// Item rows: three glowing lantern boxes across the road, roughly every
// ninety segments, so a comeback item is never far away.
function placeItemRows(segments) {
  const rows = [];
  for (let i = 55; i < segments.length - 25; i += 88) {
    segments[i].itemRow = rows.length;
    rows.push({ segment: i, cooldown: 0 });
  }
  return rows;
}

// Golden lantern gates sit on the inside of four bends. Thread one for a
// short boost: the racing line is worth learning.
function placeGates(segments) {
  const gates = [];
  const wanted = [0.16, 0.38, 0.62, 0.84];
  for (const frac of wanted) {
    let best = -1;
    let bestCurve = 0;
    const centre = Math.floor(segments.length * frac);
    for (let i = centre - 45; i < centre + 45; i++) {
      const seg = segments[(i + segments.length) % segments.length];
      if (Math.abs(seg.curve) > Math.abs(bestCurve)) {
        bestCurve = seg.curve;
        best = seg.index;
      }
    }
    if (best >= 0 && !segments[best].gate) {
      const gate = { segment: best, offset: bestCurve > 0 ? -0.55 : 0.55, cooldown: 0 };
      segments[best].gate = gate;
      gates.push(gate);
    }
  }
  return gates;
}

export function buildTrack() {
  const segments = buildSegments();
  dressRoadside(segments);
  const itemRows = placeItemRows(segments);
  const gates = placeGates(segments);
  return {
    segments,
    itemRows,
    gates,
    length: segments.length * SEG_LEN,
    segmentCount: segments.length,
  };
}

export function segmentAt(track, progress) {
  const wrapped = ((progress % track.length) + track.length) % track.length;
  return track.segments[Math.floor(wrapped / SEG_LEN) % track.segmentCount];
}

export function curveAhead(track, progress, distance) {
  return segmentAt(track, progress + distance).curve;
}

// A hand-drawn circuit outline for the minimap, as fractions of its box.
export const MINIMAP_POINTS = [
  [0.18, 0.82], [0.30, 0.86], [0.48, 0.84], [0.66, 0.88], [0.82, 0.80],
  [0.90, 0.64], [0.84, 0.48], [0.90, 0.34], [0.80, 0.20], [0.62, 0.16],
  [0.50, 0.26], [0.38, 0.18], [0.24, 0.22], [0.14, 0.36], [0.20, 0.52],
  [0.12, 0.66], [0.18, 0.82],
];

// Position along the minimap outline for a race-progress fraction 0..1.
export function minimapPoint(fraction) {
  const pts = MINIMAP_POINTS;
  const lengths = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1][0] - pts[i][0];
    const dy = pts[i + 1][1] - pts[i][1];
    const len = Math.hypot(dx, dy);
    lengths.push(len);
    total += len;
  }
  let want = (((fraction % 1) + 1) % 1) * total;
  for (let i = 0; i < lengths.length; i++) {
    if (want <= lengths[i]) {
      const t = lengths[i] === 0 ? 0 : want / lengths[i];
      return [
        pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t,
        pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t,
      ];
    }
    want -= lengths[i];
  }
  return pts[0];
}

export function bandOf(segmentIndex) {
  return Math.floor(segmentIndex / RUMBLE) % 2 === 0;
}
