// Rendering for Lantern Kart GP: sunset sky with parallax mountains and
// rooftops, the pseudo-3D road, scenery, karts, HUD and menu screens.
// Buttons are drawn here and registered in G.uiButtons for click handling.

import {
  VIEW_W, VIEW_H, SEG_LEN, ROAD_W, CAM_H, CAM_DEPTH, PLAYER_Z, DRAW_DIST,
  FOG_DENSITY, PALETTE, RACERS, ITEMS, TOTAL_LAPS, MAX_SPEED,
  clamp, lerp, formatTime, ordinal,
} from './config.js';
import { segmentAt, minimapPoint, MINIMAP_POINTS, bandOf } from './track.js';
import { drawKart, drawScenery, drawItemIcon, drawLantern, roundRect } from './kart-art.js';
import { displayedItem } from './race.js';

const W = VIEW_W;
const H = VIEW_H;

// ---------- sky and backdrop ----------

function ridge(ctx, baseY, amp, offset, color, seed) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  const step = 64;
  for (let x = 0; x <= W + step; x += step) {
    const i = Math.floor((x + offset) / step);
    const h1 = Math.abs(Math.sin(i * 12.9898 + seed) * 43758.5453) % 1;
    const h2 = Math.abs(Math.sin((i + 1) * 12.9898 + seed) * 43758.5453) % 1;
    const frac = ((x + offset) % step) / step;
    const y = baseY - amp * (0.35 + 0.65 * lerp(h1, h2, frac));
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, baseY);
  ctx.closePath();
  ctx.fill();
}

function rooftops(ctx, baseY, offset, color) {
  ctx.fillStyle = color;
  const unit = 92;
  const start = -((offset % unit) + unit) % unit;
  for (let x = start - unit; x < W + unit; x += unit) {
    const i = Math.round((x + offset) / unit);
    const hgt = 34 + (Math.abs(Math.sin(i * 78.233) * 12543.2) % 1) * 58;
    ctx.fillRect(x, baseY - hgt, unit * 0.92, hgt);
    ctx.beginPath();
    ctx.moveTo(x - 6, baseY - hgt);
    ctx.quadraticCurveTo(x + unit * 0.46, baseY - hgt - 26, x + unit * 0.98, baseY - hgt);
    ctx.quadraticCurveTo(x + unit * 0.46, baseY - hgt - 8, x - 6, baseY - hgt);
    ctx.fill();
    // A few lit windows and a rooftop lantern
    ctx.fillStyle = 'rgba(255, 217, 122, 0.85)';
    for (let k = 0; k < 3; k++) {
      const wx = x + 12 + ((i * 37 + k * 29) % 60);
      const wy = baseY - hgt + 14 + ((i * 17 + k * 23) % Math.max(10, hgt - 26));
      ctx.fillRect(wx, wy, 7, 9);
    }
    ctx.fillStyle = color;
  }
}

function drawSky(ctx, G) {
  const horizon = H * 0.52;
  const grad = ctx.createLinearGradient(0, 0, 0, horizon * 1.15);
  grad.addColorStop(0, PALETTE.skyTop);
  grad.addColorStop(0.45, PALETTE.skyMid);
  grad.addColorStop(0.8, PALETTE.skyLow);
  grad.addColorStop(1, PALETTE.skyGlow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, horizon + 2);

  // Stars fading in at the top
  ctx.fillStyle = 'rgba(255, 248, 234, 0.8)';
  for (let i = 0; i < 70; i++) {
    const x = ((i * 173.3 - G.skyOff * 0.4) % W + W) % W;
    const y = (i * 97.7) % (horizon * 0.42);
    const r = 0.8 + (i % 3) * 0.5;
    ctx.globalAlpha = 0.25 + 0.55 * (1 - y / (horizon * 0.42));
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Low sun with a halo, drifting slowly against the bends
  const sunX = W * 0.68 - (G.skyOff % 400) * 0.35;
  const sunY = horizon - 66;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 240);
  halo.addColorStop(0, 'rgba(255, 205, 110, 0.85)');
  halo.addColorStop(1, 'rgba(255, 150, 80, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 240, sunY - 240, 480, 480);
  ctx.fillStyle = PALETTE.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 248, 220, 0.9)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 42, 0, Math.PI * 2);
  ctx.fill();

  // Clouds as soft dark bands
  ctx.fillStyle = 'rgba(58, 30, 74, 0.55)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 331 - G.skyOff * 1.6 - G.wallTime * 4) % (W + 360) + W + 360) % (W + 360) - 180;
    const cy = 52 + i * 34;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 130, 15, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 70, cy + 8, 90, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ridge(ctx, horizon + 4, 120, G.hillOff, PALETTE.mountainFar, 3.7);
  ridge(ctx, horizon + 6, 74, G.hillOff * 1.7, PALETTE.mountainNear, 9.1);
  rooftops(ctx, horizon + 8, G.townOff, PALETTE.town);

  // Ground base under the road strips
  ctx.fillStyle = PALETTE.groundB;
  ctx.fillRect(0, horizon, W, H - horizon);
}

// ---------- road projection ----------

function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + (p.screen.scale * p.camera.x * W) / 2);
  p.screen.y = Math.round(H / 2 - (p.screen.scale * p.camera.y * H) / 2);
  p.screen.w = Math.round((p.screen.scale * ROAD_W * W) / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.lineTo(x3, y3);
  ctx.lineTo(x4, y4);
  ctx.closePath();
  ctx.fill();
}

function drawSegment(ctx, seg, view) {
  const band = bandOf(seg.index);
  const p1 = seg.p1.screen;
  const p2 = seg.p2.screen;
  const r1 = p1.w * 1.14;
  const r2 = p2.w * 1.14;
  const l1 = p1.w / 32;
  const l2 = p2.w / 32;

  // Riverbank ground, with a river sheen on the right every other band run
  ctx.fillStyle = band ? PALETTE.groundA : PALETTE.groundB;
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  const riverPhase = Math.floor(seg.index / 90) % 2 === 0;
  if (riverPhase) {
    polygon(ctx,
      p1.x + r1 * 1.5, p1.y, p1.x + r1 * 4.4, p1.y,
      p2.x + r2 * 4.4, p2.y, p2.x + r2 * 1.5, p2.y,
      band ? PALETTE.riverA : PALETTE.riverB);
  }

  // Rumble strips and asphalt
  polygon(ctx, p1.x - r1, p1.y, p1.x + r1, p1.y, p2.x + r2, p2.y, p2.x - r2, p2.y,
    band ? PALETTE.rumbleA : PALETTE.rumbleB);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
    band ? PALETTE.roadA : PALETTE.roadB);

  if (seg.checkered) {
    // Start/finish checkerboard across the full road width
    const cols = 8;
    for (let c = 0; c < cols; c++) {
      const fx1 = p1.x - p1.w + (2 * p1.w * c) / cols;
      const fx2 = p1.x - p1.w + (2 * p1.w * (c + 1)) / cols;
      const tx1 = p2.x - p2.w + (2 * p2.w * c) / cols;
      const tx2 = p2.x - p2.w + (2 * p2.w * (c + 1)) / cols;
      polygon(ctx, fx1, p1.y, fx2, p1.y, tx2, p2.y, tx1, p2.y,
        (c + seg.index) % 2 === 0 ? '#fff8ea' : '#241636');
    }
  } else {
    if (band) {
      // Lane dashes at thirds
      for (const laneX of [-1 / 3, 1 / 3]) {
        polygon(ctx,
          p1.x + laneX * p1.w - l1, p1.y, p1.x + laneX * p1.w + l1, p1.y,
          p2.x + laneX * p2.w + l2, p2.y, p2.x + laneX * p2.w - l2, p2.y,
          PALETTE.lane);
      }
    }
    if (seg.gridPaint) {
      polygon(ctx,
        p1.x - p1.w * 0.92, p1.y, p1.x + p1.w * 0.92, p1.y,
        p2.x + p2.w * 0.92, p2.y, p2.x - p2.w * 0.92, p2.y,
        'rgba(245, 240, 226, 0.28)');
    }
  }

  if (view.fog > 0.02) {
    ctx.fillStyle = `rgba(${PALETTE.fog}, ${view.fog.toFixed(3)})`;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  }
}

// Project the visible stretch of road and paint it near to far with the
// classic horizon clip. Returns per-segment view data for sprites/karts.
function drawRoad(ctx, G) {
  const track = G.track;
  const camZ = G.camProgress;
  const baseSeg = segmentAt(track, camZ);
  const basePct = (((camZ % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
  const playerSeg = segmentAt(track, G.player.progress);
  const playerPct = (((G.player.progress % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
  const playerY = lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPct);
  // On the title grid the camera floats behind the whole field.
  const camY = G.mode === 'title' || G.mode === 'countdown'
    ? lerp(baseSeg.p1.world.y, baseSeg.p2.world.y, basePct) + CAM_H
    : playerY + CAM_H;

  const views = [];
  let maxY = H;
  let x = 0;
  let dx = -(baseSeg.curve * basePct);
  // Camera progress grows past one lap and starts negative on the grid, so
  // projection works in wrapped track coordinates; segments past the line
  // are shifted one lap ahead.
  const camZWrapped = ((camZ % track.length) + track.length) % track.length;
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = track.segments[(baseSeg.index + n) % track.segmentCount];
    const looped = seg.index < baseSeg.index;
    const fog = 1 - Math.exp(-FOG_DENSITY * Math.pow(n / DRAW_DIST, 2) * 1.15);
    const view = { seg, fog: clamp(fog, 0, 0.92), clip: maxY, looped };
    project(seg.p1, G.camOffset * ROAD_W - x, camY, camZWrapped - (looped ? track.length : 0));
    project(seg.p2, G.camOffset * ROAD_W - x - dx, camY, camZWrapped - (looped ? track.length : 0));
    x += dx;
    dx += seg.curve;
    views.push(view);
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y
        || seg.p2.screen.y >= maxY) {
      view.hidden = true;
      continue;
    }
    drawSegment(ctx, seg, view);
    maxY = seg.p1.screen.y;
    // view.clip stays at the nearer crest height, so sprites and karts on
    // this segment are cut where a hill in front would hide them.
  }
  return views;
}

// Screen position for anything sitting on the road at a given progress.
function roadPoint(G, views, progress, offset) {
  const track = G.track;
  const seg = segmentAt(track, progress);
  const view = views.find((v) => v.seg === seg && !v.hidden);
  if (!view) return null;
  const pct = (((progress % SEG_LEN) + SEG_LEN) % SEG_LEN) / SEG_LEN;
  const s1 = seg.p1.screen;
  const s2 = seg.p2.screen;
  const scale = lerp(s1.scale, s2.scale, pct);
  return {
    x: lerp(s1.x, s2.x, pct) + (scale * offset * ROAD_W * W) / 2,
    y: lerp(s1.y, s2.y, pct),
    scale,
    clip: view.clip,
    fog: view.fog,
  };
}

function drawWorldObjects(ctx, G, views) {
  const time = G.wallTime;
  // Group dynamic objects by segment so painter order stays far to near.
  const bySegment = new Map();
  const add = (progress, draw) => {
    const seg = segmentAt(G.track, progress);
    if (!bySegment.has(seg.index)) bySegment.set(seg.index, []);
    bySegment.get(seg.index).push(draw);
  };
  for (const slick of G.slicks) {
    add(slick.progress, () => {
      const pt = roadPoint(G, views, slick.progress, slick.offset);
      if (pt) drawScenery(ctx, 'ink', pt.x, pt.y, pt.scale * 820 * (W / 2), time);
    });
  }
  for (const racer of G.racers) {
    const isPlayerKart = racer.index === 0;
    const drawAsWorld = !isPlayerKart || G.mode === 'title' || G.mode === 'countdown';
    if (!drawAsWorld) continue;
    add(racer.progress, () => {
      const pt = roadPoint(G, views, racer.progress, racer.offset);
      if (!pt) return;
      const w = pt.scale * 640 * (W / 2);
      if (w < 6) return;
      drawKart(ctx, pt.x, pt.y, w, RACERS[racer.index], {
        lean: racer.lean,
        boost: racer.boostT > 0,
        shield: racer.shieldT > 0,
        spin: racer.spinT > 0 ? (1.05 - racer.spinT) * 6.2 : 0,
        number: racer.index + 1,
        name: isPlayerKart ? null : racer.name,
        flamePhase: time,
        bounce: Math.abs(Math.sin(time * 9 + racer.index * 2)) * w * 0.012
          * clamp(racer.speed / MAX_SPEED, 0, 1),
      });
    });
  }

  for (let n = views.length - 1; n >= 0; n--) {
    const view = views[n];
    if (view.hidden) continue;
    const seg = view.seg;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, view.clip);
    ctx.clip();
    const sprites = seg.sprites.slice().sort((a, b) => Math.abs(b.offset) - Math.abs(a.offset));
    for (const sprite of sprites) {
      const pt = roadPoint(G, views, seg.index * SEG_LEN, sprite.offset);
      if (!pt) continue;
      const w = pt.scale * sprite.worldW * (W / 2);
      if (w < 3) continue;
      drawScenery(ctx, sprite.type, pt.x, pt.y, w, time, sprite.variant || 0);
    }
    // Item row: three boxes across the road while the row is live.
    if (seg.itemRow >= 0 && G.track.itemRows[seg.itemRow].cooldown <= 0) {
      for (const off of [-0.55, 0, 0.55]) {
        const pt = roadPoint(G, views, seg.index * SEG_LEN + SEG_LEN / 2, off);
        if (!pt) continue;
        const w = pt.scale * 560 * (W / 2);
        if (w >= 4) drawScenery(ctx, 'item', pt.x, pt.y, w, time);
      }
    }
    if (seg.gate && seg.gate.cooldown <= 0) {
      const pt = roadPoint(G, views, seg.index * SEG_LEN + SEG_LEN / 2, seg.gate.offset);
      if (pt) {
        const w = pt.scale * 3300 * (W / 2);
        if (w >= 10) drawScenery(ctx, 'gate', pt.x, pt.y, w, time);
      }
    }
    const dynamic = bySegment.get(seg.index);
    if (dynamic) for (const draw of dynamic) draw();
    ctx.restore();
  }
}

function drawPlayerKart(ctx, G) {
  if (G.mode === 'title' || G.mode === 'countdown') return;
  const p = G.player;
  const speedPct = p.speed / MAX_SPEED;
  const shakeX = G.shake > 0 ? (Math.sin(G.wallTime * 71) * G.shake * 9) : 0;
  const shakeY = G.shake > 0 ? (Math.cos(G.wallTime * 83) * G.shake * 6) : 0;
  const cx = W / 2 + p.lean * 46 + shakeX;
  const baseY = H - 16 + shakeY;
  const w = 302;
  // Speed streaks while boosting
  if (p.boostT > 0) {
    ctx.strokeStyle = 'rgba(255, 210, 130, 0.5)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 12; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const y = 180 + ((i * 97 + G.wallTime * 900) % 460);
      const x = W / 2 + side * (300 + (i % 4) * 90);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + side * 26, y + 64);
      ctx.stroke();
    }
  }
  drawKart(ctx, cx, baseY, w, RACERS[0], {
    lean: p.lean,
    boost: p.boostT > 0,
    shield: p.shieldT > 0,
    spin: p.spinT > 0 ? (1.05 - p.spinT) * 6.2 : 0,
    number: 1,
    flamePhase: G.wallTime,
    bounce: Math.abs(Math.sin(G.wallTime * 11)) * 3.2 * clamp(speedPct, 0, 1),
  });
  // Magnet rings reaching for nearby rivals
  if (p.magnetT > 0) {
    ctx.strokeStyle = 'rgba(255, 107, 94, 0.75)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      const r = 120 + ((G.wallTime * 260 + i * 90) % 270);
      ctx.globalAlpha = clamp(1 - r / 420, 0, 1);
      ctx.beginPath();
      ctx.ellipse(cx, baseY - 150, r * 1.25, r * 0.62, 0, Math.PI, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
}

function drawParticles(ctx, G) {
  for (const p of G.particles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.spin * p.t);
    ctx.globalAlpha = clamp(1 - p.t / p.life, 0, 1);
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

// ---------- HUD ----------

function panel(ctx, x, y, w, h, alpha = 0.62) {
  ctx.fillStyle = `rgba(24, 12, 36, ${alpha})`;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 217, 122, 0.35)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
}

function drawMinimap(ctx, G, x, y, w, h) {
  panel(ctx, x, y, w, h, 0.55);
  ctx.strokeStyle = 'rgba(247, 234, 208, 0.85)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  MINIMAP_POINTS.forEach(([fx, fy], i) => {
    const px = x + 12 + fx * (w - 24);
    const py = y + 10 + fy * (h - 20);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  // Start tick
  const [sx, sy] = minimapPoint(0);
  ctx.fillStyle = '#fff8ea';
  ctx.fillRect(x + 12 + sx * (w - 24) - 2, y + 10 + sy * (h - 20) - 7, 4, 14);
  for (const racer of G.racers) {
    const frac = (((racer.progress % G.track.length) + G.track.length) % G.track.length)
      / G.track.length;
    const [fx, fy] = minimapPoint(frac);
    const px = x + 12 + fx * (w - 24);
    const py = y + 10 + fy * (h - 20);
    ctx.fillStyle = RACERS[racer.index].color;
    ctx.beginPath();
    ctx.arc(px, py, racer.index === 0 ? 7 : 5, 0, Math.PI * 2);
    ctx.fill();
    if (racer.index === 0) {
      ctx.strokeStyle = '#fff8ea';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }
}

function drawButton(ctx, G, id, x, y, w, h, label, opts = {}) {
  const hover = G.mouse.x >= x && G.mouse.x <= x + w && G.mouse.y >= y && G.mouse.y <= y + h;
  ctx.fillStyle = opts.primary
    ? (hover ? '#ff8c3a' : '#e2603f')
    : (hover ? 'rgba(90, 54, 110, 0.92)' : 'rgba(44, 28, 66, 0.88)');
  roundRect(ctx, x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = opts.primary ? '#ffd97a' : 'rgba(255, 217, 122, 0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14);
  ctx.stroke();
  ctx.fillStyle = '#fff8ea';
  ctx.font = `bold ${opts.fontSize || 22}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  G.uiButtons.push({ id, x, y, w, h });
}

function drawHud(ctx, G) {
  const p = G.player;
  // Position and lap, top left
  panel(ctx, 22, 20, 196, 104);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText(`${G.playerRank}`, 40, 78);
  ctx.fillStyle = 'rgba(255, 248, 234, 0.85)';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('/ 8', 40 + ctx.measureText(`${G.playerRank}`).width + 34, 78);
  ctx.fillStyle = '#fff8ea';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`LAP ${p.lap} / ${TOTAL_LAPS}`, 40, 112);
  // Lap pips
  for (let i = 0; i < TOTAL_LAPS; i++) {
    ctx.fillStyle = i < p.lap ? '#ffb347' : 'rgba(255, 248, 234, 0.25)';
    ctx.beginPath();
    ctx.arc(168 + i * 20, 104, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Race clock, top centre
  panel(ctx, W / 2 - 104, 20, 208, 58);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff8ea';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(formatTime(G.time), W / 2, 62);
  if (p.lapTimes.length > 0) {
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255, 217, 122, 0.9)';
    ctx.fillText(`last lap ${formatTime(p.lapTimes[p.lapTimes.length - 1])}`, W / 2, 96);
  }

  // Minimap, top right
  drawMinimap(ctx, G, W - 232, 20, 210, 148);

  if (G.mode === 'finished') {
    drawButton(ctx, G, 'pause', W - 232, 178, 100, 40, 'II PAUSE', { fontSize: 15 });
    drawButton(ctx, G, 'mute', W - 122, 178, 100, 40, G.muted ? 'SOUND OFF' : 'SOUND ON', { fontSize: 15 });
    return;
  }
  // Item slot, bottom left (clickable)
  const slotX = 22;
  const slotY = H - 148;
  panel(ctx, slotX, slotY, 196, 126, 0.68);
  const item = displayedItem(G);
  ctx.textAlign = 'center';
  if (item) {
    drawItemIcon(ctx, item, slotX + 98, slotY + 46, 66);
    ctx.fillStyle = '#ffd97a';
    ctx.font = 'bold 17px system-ui, sans-serif';
    ctx.fillText(p.itemRollT > 0 ? 'ROLLING...' : ITEMS[item].label, slotX + 98, slotY + 104);
    ctx.fillStyle = 'rgba(255, 248, 234, 0.75)';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText(p.itemRollT > 0 ? 'get ready' : 'SPACE or click to use', slotX + 98, slotY + 122);
  } else {
    ctx.strokeStyle = 'rgba(255, 248, 234, 0.3)';
    ctx.lineWidth = 2;
    ctx.setLineDash([7, 7]);
    roundRect(ctx, slotX + 58, slotY + 16, 80, 72, 12);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255, 248, 234, 0.65)';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('NO ITEM', slotX + 98, slotY + 104);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('grab a lantern box', slotX + 98, slotY + 122);
  }
  G.uiButtons.push({ id: 'item', x: slotX, y: slotY, w: 196, h: 126 });

  // Speed, bottom right
  const kmh = Math.round((p.speed / MAX_SPEED) * 138);
  panel(ctx, W - 218, H - 148, 196, 126, 0.68);
  ctx.textAlign = 'center';
  ctx.fillStyle = p.boostT > 0 ? '#ffd23f' : '#fff8ea';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(`${kmh}`, W - 128, H - 74);
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 248, 234, 0.8)';
  ctx.fillText('km/h', W - 128, H - 48);
  // Speed bar
  const barW = 156;
  ctx.fillStyle = 'rgba(255, 248, 234, 0.18)';
  roundRect(ctx, W - 128 - barW / 2, H - 40, barW, 10, 5);
  ctx.fill();
  ctx.fillStyle = p.boostT > 0 ? '#ff6b3a' : '#ffb347';
  const fill = clamp(p.speed / (MAX_SPEED * 1.52), 0, 1) * barW;
  if (fill > 4) {
    roundRect(ctx, W - 128 - barW / 2, H - 40, fill, 10, 5);
    ctx.fill();
  }

  // Active effect chips above the item slot
  let chipY = slotY - 42;
  const chips = [];
  if (p.boostT > 0) chips.push(['BOOST', '#ff6b3a', p.boostT]);
  if (p.shieldT > 0) chips.push(['SHIELD', '#8ce6ff', p.shieldT]);
  if (p.magnetT > 0) chips.push(['MAGNET', '#ff6b5e', p.magnetT]);
  for (const [label, color, t] of chips) {
    ctx.fillStyle = 'rgba(24, 12, 36, 0.7)';
    roundRect(ctx, slotX, chipY, 150, 32, 16);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(slotX + 18, chipY + 16, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8ea';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${label} ${t.toFixed(1)}s`, slotX + 34, chipY + 21);
    chipY -= 40;
  }

  // Pause and mute buttons under the minimap
  drawButton(ctx, G, 'pause', W - 232, 178, 100, 40, 'II PAUSE', { fontSize: 15 });
  drawButton(ctx, G, 'mute', W - 122, 178, 100, 40, G.muted ? 'SOUND OFF' : 'SOUND ON', { fontSize: 15 });
}

// ---------- screens ----------

function drawBanner(ctx, G) {
  if (!G.banner) return;
  const { text, sub, t, dur } = G.banner;
  const scale = t < 0.22 ? 0.6 + (t / 0.22) * 0.4 : 1;
  const alpha = t > dur - 0.4 ? clamp((dur - t) / 0.4, 0, 1) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(W / 2, 218);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.font = 'bold 76px system-ui, sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(36, 16, 48, 0.85)';
  ctx.strokeText(text, 0, 0);
  const grad = ctx.createLinearGradient(0, -60, 0, 10);
  grad.addColorStop(0, '#fff3d6');
  grad.addColorStop(1, '#ffb347');
  ctx.fillStyle = grad;
  ctx.fillText(text, 0, 0);
  if (sub) {
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeText(sub, 0, 42);
    ctx.fillStyle = '#fff8ea';
    ctx.fillText(sub, 0, 42);
  }
  ctx.restore();
}

function drawToast(ctx, G) {
  if (!G.toast) return;
  const alpha = G.toast.t > 1.25 ? clamp((1.7 - G.toast.t) / 0.45, 0, 1) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 26px system-ui, sans-serif';
  const tw = ctx.measureText(G.toast.text).width + 44;
  panel(ctx, W / 2 - tw / 2, H - 196, tw, 46, 0.72);
  ctx.fillStyle = '#ffd97a';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(G.toast.text, W / 2, H - 172);
  ctx.restore();
}

function drawTitle(ctx, G) {
  // Title banner across the top, grid of karts visible beneath it
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'bold 88px system-ui, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(36, 16, 48, 0.88)';
  ctx.strokeText('LANTERN KART GP', W / 2, 108);
  const grad = ctx.createLinearGradient(0, 30, 0, 112);
  grad.addColorStop(0, '#fff3d6');
  grad.addColorStop(0.6, '#ffb347');
  grad.addColorStop(1, '#ff6b3a');
  ctx.fillStyle = grad;
  ctx.fillText('LANTERN KART GP', W / 2, 108);
  ctx.font = 'bold 25px system-ui, sans-serif';
  ctx.lineWidth = 7;
  const sub = 'Sunset river-town circuit - 8 lantern karts - 3 laps';
  ctx.strokeText(sub, W / 2, 148);
  ctx.fillStyle = '#fff8ea';
  ctx.fillText(sub, W / 2, 148);
  ctx.restore();

  // Bottom panel: controls, item legend and the start button
  panel(ctx, W / 2 - 470, H - 178, 940, 158, 0.9);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('HOW TO RACE', W / 2 - 440, H - 140);
  ctx.fillStyle = '#fff8ea';
  ctx.font = '18px system-ui, sans-serif';
  const lines = [
    'WASD / Arrow keys - drive and steer',
    'SPACE or click the item slot - use item',
    'Golden lantern gates give boost',
    'Drift bends, release for boost',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2 - 440, H - 110 + i * 26));

  const legend = ['chili', 'shield', 'ink', 'magnet'];
  legend.forEach((key, i) => {
    const lx = W / 2 - 96 + i * 104;
    drawItemIcon(ctx, key, lx, H - 122, 52);
    ctx.fillStyle = '#fff8ea';
    ctx.font = 'bold 12.5px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const words = ITEMS[key].label.split(' ');
    ctx.fillText(words[0], lx, H - 80);
    ctx.fillText(words.slice(1).join(' '), lx, H - 64);
    ctx.textAlign = 'left';
  });

  drawButton(ctx, G, 'start', W / 2 + 300, H - 140, 200, 64, 'START RACE', { primary: true, fontSize: 24 });
  ctx.fillStyle = 'rgba(255, 248, 234, 0.75)';
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('or press ENTER', W / 2 + 400, H - 52);
  drawButton(ctx, G, 'mute', W - 142, 20, 120, 40, G.muted ? 'SOUND OFF' : 'SOUND ON', { fontSize: 15 });
}

function drawCountdown(ctx, G) {
  const n = G.countShown;
  // Start lights
  const lit = n >= 3 ? 1 : n === 2 ? 2 : n === 1 ? 3 : 0;
  panel(ctx, W / 2 - 118, 84, 236, 76, 0.72);
  for (let i = 0; i < 3; i++) {
    const cx = W / 2 - 68 + i * 68;
    const cy = 122;
    const on = i < lit;
    ctx.fillStyle = on ? '#e63b2e' : 'rgba(255, 248, 234, 0.16)';
    ctx.beginPath();
    ctx.arc(cx, cy, 25, 0, Math.PI * 2);
    ctx.fill();
    if (on) {
      ctx.fillStyle = 'rgba(255, 120, 100, 0.5)';
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (n >= 1 && n <= 3) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 150px system-ui, sans-serif';
    ctx.lineWidth = 16;
    ctx.strokeStyle = 'rgba(36, 16, 48, 0.88)';
    ctx.strokeText(String(n), W / 2, 330);
    ctx.fillStyle = '#fff3d6';
    ctx.fillText(String(n), W / 2, 330);
    ctx.restore();
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255, 248, 234, 0.92)';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Hold W or UP to rev - you start 5th of 8', W / 2, H - 44);
}

function drawPodium(ctx, G) {
  const x = W - 392;
  const y = 226;
  const w = 360;
  const h = 436;
  panel(ctx, x, y, w, h, 0.84);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('RACE RESULTS', x + w / 2, y + 42);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 248, 234, 0.8)';
  ctx.fillText(`Your time ${formatTime(G.player.finishTime ?? G.time)}`, x + w / 2, y + 68);

  G.standings.forEach((racer, i) => {
    const ry = y + 92 + i * 34;
    const isPlayer = racer.index === 0;
    if (isPlayer) {
      ctx.fillStyle = 'rgba(255, 179, 71, 0.22)';
      roundRect(ctx, x + 14, ry - 23, w - 28, 32, 9);
      ctx.fill();
    }
    ctx.textAlign = 'left';
    ctx.fillStyle = i === 0 ? '#ffd23f' : '#fff8ea';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(`${i + 1}.`, x + 28, ry);
    ctx.fillStyle = RACERS[racer.index].color;
    ctx.beginPath();
    ctx.arc(x + 74, ry - 6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff8ea';
    ctx.fillText(isPlayer ? 'YOU' : racer.name, x + 94, ry);
    ctx.textAlign = 'right';
    ctx.font = '18px system-ui, sans-serif';
    let right;
    if (racer.finishTime !== null) right = formatTime(racer.finishTime);
    else {
      const behind = (TOTAL_LAPS * G.track.length - racer.progress) / MAX_SPEED;
      right = `+${behind.toFixed(1)}s`;
    }
    ctx.fillText(right, x + w - 26, ry);
  });

  if (G.player.lapTimes.length > 0) {
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255, 217, 122, 0.92)';
    ctx.font = '16px system-ui, sans-serif';
    const laps = G.player.lapTimes.map((t, i) => `L${i + 1} ${formatTime(t)}`).join('   ');
    ctx.fillText(laps, x + w / 2, y + h - 58);
  }
  drawButton(ctx, G, 'restart', x + w / 2 - 110, y + h - 48, 220, 40, 'RACE AGAIN (R)', { primary: true, fontSize: 18 });
}

function drawPause(ctx, G) {
  ctx.fillStyle = 'rgba(20, 10, 32, 0.55)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, W / 2 - 230, H / 2 - 190, 460, 380, 0.9);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd97a';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', W / 2, H / 2 - 118);
  ctx.fillStyle = '#fff8ea';
  ctx.font = '19px system-ui, sans-serif';
  const lines = [
    'WASD / Arrows - drive',
    'SPACE / click slot - use item',
    'Golden gates and drifts give boost',
    'Ink spins you once - shield blocks it',
  ];
  lines.forEach((line, i) => ctx.fillText(line, W / 2, H / 2 - 66 + i * 32));
  drawButton(ctx, G, 'resume', W / 2 - 130, H / 2 + 78, 260, 54, 'RESUME', { primary: true, fontSize: 22 });
  drawButton(ctx, G, 'restart', W / 2 - 130, H / 2 + 144, 260, 46, 'RESTART RACE', { fontSize: 19 });
}

// ---------- frame ----------

export function renderFrame(ctx, G) {
  G.uiButtons = [];
  drawSky(ctx, G);
  const views = drawRoad(ctx, G);
  drawWorldObjects(ctx, G, views);
  drawPlayerKart(ctx, G);
  drawParticles(ctx, G);

  if (G.mode === 'title') {
    drawTitle(ctx, G);
  } else if (G.mode === 'countdown') {
    drawHud(ctx, G);
    drawCountdown(ctx, G);
  } else {
    drawHud(ctx, G);
    if (G.mode === 'finished') drawPodium(ctx, G);
    if (G.mode === 'paused') drawPause(ctx, G);
  }
  drawBanner(ctx, G);
  drawToast(ctx, G);
  // Vignette to seat the scene
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.55, W / 2, H / 2, H * 1.05);
  vig.addColorStop(0, 'rgba(20, 8, 28, 0)');
  vig.addColorStop(1, 'rgba(20, 8, 28, 0.34)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

export { drawLantern };
