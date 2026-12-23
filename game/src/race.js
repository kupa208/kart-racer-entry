// Race simulation for Lantern Kart GP: player physics, seven AI rivals,
// item pickups and effects, laps, positions and the finish. Rendering and
// sound live elsewhere; this module only moves numbers and queues events
// ('pickup', 'boost', 'spin', ...) for the main loop to sonify.

import {
  MAX_SPEED, BOOST_SPEED, ACCEL, BRAKE, COAST, OFFROAD_LIMIT, OFFROAD_DRAG,
  STEER_RATE, CENTRIFUGAL, TOTAL_LAPS, RACERS, ITEM_KEYS, GRID_SLOTS,
  PLAYER_GRID_INDEX, SEG_LEN, clamp, makeRng,
} from './config.js';
import { buildTrack, segmentAt, curveAhead } from './track.js';

function makeRacer(index) {
  const slot = GRID_SLOTS[index === 0 ? PLAYER_GRID_INDEX
    : index < PLAYER_GRID_INDEX ? index : index - 1];
  // Racers 1..7 fill the remaining grid slots in order.
  return {
    index,
    name: RACERS[index].name,
    skill: RACERS[index].skill,
    progress: slot.progress,
    offset: slot.offset,
    speed: 0,
    lap: 1,
    lapStart: 0,
    lapTimes: [],
    finishTime: null,
    item: null,
    itemRollT: 0,
    boostT: 0,
    shieldT: 0,
    spinT: 0,
    magnetT: 0,
    magnetFrom: 0,
    launchDelay: index === 0 ? 0 : 0.08 + index * 0.07,
    aiUseT: 0,
    aiLaneBias: (index % 3 - 1) * 0.28,
    aiWanderPhase: index * 1.7,
    lastItemRow: -1,
    bumpCooldown: 0,
    driftT: 0,
    lean: 0,
  };
}

export function createRace(seed = 7) {
  const track = buildTrack();
  const racers = RACERS.map((_, i) => makeRacer(i));
  // Fix grid assignment: player takes slot 4, rivals take the rest in order.
  const rivalSlots = GRID_SLOTS.filter((_, i) => i !== PLAYER_GRID_INDEX);
  racers.forEach((r, i) => {
    const slot = i === 0 ? GRID_SLOTS[PLAYER_GRID_INDEX] : rivalSlots[i - 1];
    r.progress = slot.progress;
    r.offset = slot.offset;
  });
  return {
    track,
    racers,
    player: racers[0],
    rng: makeRng(seed),
    mode: 'title', // title | countdown | race | paused | finished
    prevMode: 'race',
    countdownT: 0,
    countShown: 4,
    time: 0,        // race clock, starts at GO
    wallTime: 0,    // always-running clock for animation
    camProgress: -7200,
    camOffset: 0,
    skyOff: 0,
    hillOff: 0,
    townOff: 0,
    shake: 0,
    banner: null,   // { text, sub, t, dur }
    toast: null,    // small item message { text, t }
    slicks: [],     // { progress, offset, owner, ttl }
    particles: [],  // screen-space sparks/confetti { x,y,vx,vy,t,life,color,size,grav }
    events: [],
    standings: racers.slice(),
    playerRank: 5,
    stats: { pickups: 0, itemsUsed: 0, gates: 0, spins: 0, bumps: 0 },
    frozen: false,  // screenshot staging holds the simulation still
    finishShownT: 0,
  };
}

export function resetRace(G, seed = 7) {
  const fresh = createRace(seed);
  fresh.track = G.track; // keep the same circuit and scenery
  for (const row of fresh.track.itemRows) row.cooldown = 0;
  for (const gate of fresh.track.gates) gate.cooldown = 0;
  Object.assign(G, fresh);
  return G;
}

function emit(G, name) {
  G.events.push(name);
}

function showBanner(G, text, sub, dur = 2.2) {
  G.banner = { text, sub, t: 0, dur };
}

function showToast(G, text) {
  G.toast = { text, t: 0 };
}

export function startCountdown(G) {
  resetRace(G, 1000 + Math.floor(G.wallTime * 10));
  G.mode = 'countdown';
  G.countdownT = 3.6;
  G.countShown = 4;
  G.camProgress = -7200;
}

function grantItem(G, racer) {
  // Comeback weighting: racers at the back draw stronger items.
  const rank = G.standings.indexOf(racer) + 1;
  const roll = G.rng();
  let item;
  if (rank >= 6) item = roll < 0.45 ? 'chili' : roll < 0.75 ? 'magnet' : roll < 0.9 ? 'shield' : 'ink';
  else if (rank >= 3) item = roll < 0.3 ? 'chili' : roll < 0.55 ? 'shield' : roll < 0.8 ? 'ink' : 'magnet';
  else item = roll < 0.35 ? 'ink' : roll < 0.65 ? 'shield' : roll < 0.88 ? 'chili' : 'magnet';
  racer.item = item;
  if (racer.index === 0) {
    racer.itemRollT = 0.75;
    G.stats.pickups++;
    emit(G, 'pickup');
  }
}

export function useItem(G, racer) {
  if (!racer.item || racer.itemRollT > 0 || racer.spinT > 0) return false;
  const item = racer.item;
  racer.item = null;
  const isPlayer = racer.index === 0;
  if (isPlayer) G.stats.itemsUsed++;
  if (item === 'chili') {
    racer.boostT = Math.max(racer.boostT, 2.4);
    if (isPlayer) { emit(G, 'boost'); showToast(G, 'CHILI BOOST!'); }
  } else if (item === 'shield') {
    racer.shieldT = 7;
    if (isPlayer) { emit(G, 'shield'); showToast(G, 'PAPER SHIELD UP'); }
  } else if (item === 'ink') {
    G.slicks.push({
      progress: racer.progress - 420,
      offset: racer.offset,
      owner: racer.index,
      ttl: 26,
    });
    if (isPlayer) { emit(G, 'ink'); showToast(G, 'INK SLICK DROPPED'); }
  } else if (item === 'magnet') {
    racer.magnetT = 2.6;
    if (isPlayer) { emit(G, 'magnet'); showToast(G, 'MAGNET LANTERN!'); }
  }
  return true;
}

function spinRacer(G, racer, cause) {
  if (racer.shieldT > 0) {
    if (racer.index === 0) { emit(G, 'blocked'); showToast(G, 'SHIELD BLOCKED IT!'); }
    return;
  }
  if (racer.spinT > 0) return;
  racer.spinT = 1.05;
  racer.speed *= 0.38;
  racer.boostT = 0;
  if (racer.index === 0) {
    G.stats.spins++;
    G.shake = Math.max(G.shake, 0.55);
    emit(G, 'spin');
    showToast(G, cause === 'ink' ? 'INK! YOU SPUN OUT' : 'YOU SPUN OUT');
  }
}

function updateStandings(G) {
  G.standings = G.racers.slice().sort((a, b) => {
    const af = a.finishTime !== null;
    const bf = b.finishTime !== null;
    if (af && bf) return a.finishTime - b.finishTime;
    if (af) return -1;
    if (bf) return 1;
    return b.progress - a.progress;
  });
  G.playerRank = G.standings.indexOf(G.player) + 1;
}

function checkLapAndFinish(G, racer) {
  const total = TOTAL_LAPS * G.track.length;
  const lap = clamp(Math.floor(racer.progress / G.track.length) + 1, 1, TOTAL_LAPS);
  if (lap > racer.lap && racer.finishTime === null) {
    racer.lapTimes.push(G.time - racer.lapStart);
    racer.lapStart = G.time;
    racer.lap = lap;
    if (racer.index === 0) {
      if (lap === TOTAL_LAPS) {
        showBanner(G, 'FINAL LAP!', 'One lap to the lantern arch', 2.4);
        emit(G, 'finalLap');
      } else {
        showBanner(G, `LAP ${lap}`, `Lap time ${racer.lapTimes[racer.lapTimes.length - 1].toFixed(1)}s`, 1.8);
        emit(G, 'lap');
      }
    }
  }
  if (racer.progress >= total && racer.finishTime === null) {
    racer.finishTime = G.time;
    racer.lapTimes.push(G.time - racer.lapStart);
    if (racer.index === 0) finishRace(G);
  }
}

function finishRace(G) {
  updateStandings(G);
  G.mode = 'finished';
  G.finishShownT = 0;
  const rank = G.playerRank;
  showBanner(
    G,
    rank === 1 ? 'FINISH - 1st PLACE!' : `FINISH - ${rank}${rank === 2 ? 'nd' : rank === 3 ? 'rd' : 'th'} PLACE`,
    rank === 1 ? 'You crossed the line first' : 'The lanterns salute your run',
    3.2,
  );
  emit(G, rank === 1 ? 'win' : 'finish');
  spawnConfetti(G, rank === 1 ? 160 : 70);
}

export function spawnConfetti(G, count) {
  const colors = ['#ffb347', '#ff6b5e', '#ffd23f', '#1fa8a0', '#ff4f9a', '#fff3d6'];
  for (let i = 0; i < count; i++) {
    G.particles.push({
      x: G.rng() * 1280,
      y: -30 - G.rng() * 260,
      vx: (G.rng() - 0.5) * 90,
      vy: 130 + G.rng() * 190,
      t: 0,
      life: 3.4 + G.rng() * 1.6,
      color: colors[Math.floor(G.rng() * colors.length)],
      size: 5 + G.rng() * 7,
      grav: 55,
      spin: G.rng() * 9,
    });
  }
}

function spawnSparks(G, x, y, color, count, speed = 260) {
  for (let i = 0; i < count; i++) {
    const a = G.rng() * Math.PI * 2;
    const v = speed * (0.35 + G.rng() * 0.85);
    G.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v - 90,
      t: 0,
      life: 0.45 + G.rng() * 0.4,
      color,
      size: 3 + G.rng() * 4,
      grav: 520,
      spin: 0,
    });
  }
}

function updateParticles(G, dt) {
  for (const p of G.particles) {
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += p.grav * dt;
    p.vx *= (1 - 0.6 * dt);
  }
  G.particles = G.particles.filter((p) => p.t < p.life && p.y < 760);
}

function checkPickups(G, racer) {
  const seg = segmentAt(G.track, racer.progress);
  if (seg.itemRow >= 0 && racer.lastItemRow !== seg.itemRow) {
    const row = G.track.itemRows[seg.itemRow];
    racer.lastItemRow = seg.itemRow;
    const nearBox = [-0.55, 0, 0.55].some((o) => Math.abs(racer.offset - o) < 0.42);
    if (row.cooldown <= 0 && nearBox && !racer.item) {
      row.cooldown = 5;
      grantItem(G, racer);
      if (racer.index === 0) spawnSparks(G, 640, 520, '#ffd97a', 22);
      if (racer.index !== 0) racer.aiUseT = 1.2 + G.rng() * 3.2;
    }
  }
  if (seg.gate && seg.gate.cooldown <= 0) {
    if (Math.abs(racer.offset - seg.gate.offset) < 0.34 && racer.speed > MAX_SPEED * 0.4) {
      seg.gate.cooldown = 9;
      racer.boostT = Math.max(racer.boostT, 1.15);
      if (racer.index === 0) {
        G.stats.gates++;
        emit(G, 'gate');
        showToast(G, 'LANTERN GATE BOOST!');
        spawnSparks(G, 640, 500, '#ffd23f', 26);
      }
    }
  }
}

function checkSlicks(G, racer) {
  for (const slick of G.slicks) {
    if (slick.owner === racer.index) continue;
    const dz = racer.progress - slick.progress;
    if (dz > -60 && dz < 240 && Math.abs(racer.offset - slick.offset) < 0.34) {
      slick.ttl = 0;
      spinRacer(G, racer, 'ink');
    }
  }
}

function applyMagnet(G, source, dt) {
  for (const other of G.racers) {
    if (other === source || other.finishTime !== null) continue;
    const dz = other.progress - source.progress;
    if (Math.abs(dz) > 3200) continue;
    if (other.shieldT > 0) continue;
    const pull = clamp(1 - Math.abs(dz) / 3200, 0, 1);
    other.offset += clamp(source.offset - other.offset, -1, 1) * pull * 1.5 * dt;
    other.speed -= other.speed * 0.1 * pull * dt;
    if (other.index === 0 && pull > 0.25) {
      G.shake = Math.max(G.shake, 0.16);
    }
  }
}

function tickTimers(G, racer, dt) {
  racer.boostT = Math.max(0, racer.boostT - dt);
  racer.shieldT = Math.max(0, racer.shieldT - dt);
  racer.spinT = Math.max(0, racer.spinT - dt);
  racer.bumpCooldown = Math.max(0, racer.bumpCooldown - dt);
  if (racer.magnetT > 0) {
    racer.magnetT -= dt;
    applyMagnet(G, racer, dt);
  }
  if (racer.index === 0 && racer.itemRollT > 0) {
    racer.itemRollT -= dt;
    if (racer.itemRollT <= 0) emit(G, 'itemReady');
  }
}

function updatePlayer(G, dt, input) {
  const p = G.player;
  const seg = segmentAt(G.track, p.progress);
  const speedPct = p.speed / MAX_SPEED;
  const steer = p.spinT > 0 ? 0 : input.steer();
  p.lean += ((steer * clamp(speedPct, 0, 1)) - p.lean) * Math.min(1, dt * 7);

  const dx = dt * STEER_RATE * clamp(speedPct, 0, 1.25);
  p.offset += steer * dx;
  p.offset -= dx * speedPct * seg.curve * CENTRIFUGAL;

  // Drift: hold a steer through a bend at speed, release for a mini boost.
  if (steer !== 0 && Math.abs(seg.curve) > 1.8 && p.speed > MAX_SPEED * 0.72
      && Math.sign(steer) === Math.sign(seg.curve) && p.spinT === 0) {
    p.driftT += dt;
    if (p.driftT > 0.35 && G.rng() < 0.55) {
      spawnSparks(G, 640 + (steer > 0 ? -120 : 120), 655, '#8ce6ff', 2, 150);
    }
  } else {
    if (p.driftT > 0.95 && p.spinT === 0) {
      p.boostT = Math.max(p.boostT, 0.85);
      emit(G, 'driftBoost');
      showToast(G, 'DRIFT BOOST!');
    }
    p.driftT = 0;
  }

  const topSpeed = p.boostT > 0 ? BOOST_SPEED : MAX_SPEED;
  if (p.spinT > 0) {
    p.speed += COAST * 1.6 * dt;
  } else if (input.held.up) {
    p.speed += ACCEL * (p.boostT > 0 ? 1.5 : 1) * dt;
  } else if (input.held.down) {
    p.speed += BRAKE * dt;
  } else {
    p.speed += COAST * dt;
  }
  if (Math.abs(p.offset) > 1.08 && p.speed > OFFROAD_LIMIT && p.boostT <= 0) {
    p.speed += OFFROAD_DRAG * dt;
    G.shake = Math.max(G.shake, 0.22);
  }
  p.speed = clamp(p.speed, 0, topSpeed);
  p.offset = clamp(p.offset, -2.35, 2.35);
  p.progress += p.speed * dt;

  // Rival contact: a firm bump, once, then you are past or behind.
  for (const ai of G.racers) {
    if (ai.index === 0) continue;
    const dz = ai.progress - p.progress;
    if (Math.abs(dz) < 300 && Math.abs(ai.offset - p.offset) < 0.44
        && p.bumpCooldown <= 0 && ai.spinT <= 0) {
      p.bumpCooldown = 0.7;
      G.stats.bumps++;
      G.shake = Math.max(G.shake, 0.4);
      emit(G, 'bump');
      if (p.speed > ai.speed) {
        ai.speed = Math.min(ai.speed * 1.04 + 300, MAX_SPEED);
        p.speed = ai.speed * 0.9;
      }
      p.offset += (p.offset < ai.offset ? -1 : 1) * 0.16;
      spawnSparks(G, 640, 600, '#fff3d6', 10, 190);
    }
  }

  checkPickups(G, p);
  checkSlicks(G, p);
  checkLapAndFinish(G, p);
}

function updateAI(G, racer, dt) {
  const seg = segmentAt(G.track, racer.progress);
  const curve = curveAhead(G.track, racer.progress, 1500);
  let target = MAX_SPEED * racer.skill;
  target *= 1 - Math.min(0.34, Math.abs(curve) * 0.05);
  // Gentle rubber-banding keeps the pack honest but beatable.
  const gap = racer.progress - G.player.progress;
  target *= 1 + clamp(-gap / 90000, -0.045, 0.055);
  if (racer.boostT > 0) target = BOOST_SPEED * 0.94;
  if (racer.spinT > 0) target = MAX_SPEED * 0.16;
  if (racer.finishTime !== null) target = MAX_SPEED * 0.55;
  if (G.time < racer.launchDelay) target = 0;

  const rate = racer.speed < target ? ACCEL * 0.92 : 7200;
  racer.speed += clamp(target - racer.speed, -rate * dt, rate * dt);
  racer.speed = clamp(racer.speed, 0, BOOST_SPEED);

  // Racing line: hug the inside of the bend, with a personal lane bias.
  let wantOffset = clamp(-seg.curve * 0.13, -0.6, 0.6) + racer.aiLaneBias * 0.55
    + Math.sin(G.time * 0.45 + racer.aiWanderPhase) * 0.14;
  // Steer around ink slicks when there is time to react.
  for (const slick of G.slicks) {
    const dz = slick.progress - racer.progress;
    if (slick.owner !== racer.index && dz > 300 && dz < 1900
        && Math.abs(slick.offset - racer.offset) < 0.4) {
      wantOffset = clamp(slick.offset + (racer.offset <= slick.offset ? -0.75 : 0.75), -0.85, 0.85);
    }
  }
  const steerRate = 0.85 * clamp(racer.speed / MAX_SPEED, 0, 1);
  racer.offset += clamp(wantOffset - racer.offset, -steerRate * dt, steerRate * dt);
  racer.lean = clamp((wantOffset - racer.offset) * 1.6, -1, 1);
  racer.progress += racer.speed * dt;

  if (racer.item && racer.aiUseT > 0) {
    racer.aiUseT -= dt;
    if (racer.aiUseT <= 0) useItem(G, racer);
  }
  checkPickups(G, racer);
  checkSlicks(G, racer);
  checkLapAndFinish(G, racer);
}

export function updateRace(G, dt, input) {
  G.wallTime += dt;
  if (G.banner) {
    G.banner.t += dt;
    if (G.banner.t > G.banner.dur) G.banner = null;
  }
  if (G.toast) {
    G.toast.t += dt;
    if (G.toast.t > 1.7) G.toast = null;
  }
  G.shake = Math.max(0, G.shake - dt * 1.7);
  updateParticles(G, dt);
  if (G.frozen || G.mode === 'title' || G.mode === 'paused') return;

  if (G.mode === 'countdown') {
    G.countdownT -= dt;
    const shown = Math.ceil(G.countdownT - 0.6);
    if (shown !== G.countShown && shown >= 0) {
      G.countShown = shown;
      emit(G, shown === 0 ? 'go' : 'count');
    }
    // Camera dollies from the grid view in behind the player kart.
    const t = clamp(1 - G.countdownT / 3.6, 0, 1);
    const ease = t * t * (3 - 2 * t);
    G.camProgress = -7200 + (G.player.progress - 966 + 7200) * ease;
    G.camOffset = G.player.offset * ease;
    if (G.countdownT <= 0.6) {
      G.mode = 'race';
      G.time = 0;
      for (const r of G.racers) r.lapStart = 0;
      showBanner(G, 'GO!', 'Three laps of the river town', 1.4);
    }
    return;
  }

  if (G.mode === 'race' || G.mode === 'finished') {
    if (G.mode === 'race') G.time += dt;
    else G.finishShownT += dt;
    for (const row of G.track.itemRows) row.cooldown = Math.max(0, row.cooldown - dt);
    for (const gate of G.track.gates) gate.cooldown = Math.max(0, gate.cooldown - dt);
    for (const slick of G.slicks) slick.ttl -= dt;
    G.slicks = G.slicks.filter((s) => s.ttl > 0);

    if (G.mode === 'race') updatePlayer(G, dt, input);
    else {
      // Victory cruise: the kart rolls on under its own power.
      const p = G.player;
      p.speed += clamp(MAX_SPEED * 0.52 - p.speed, -3000 * dt, 3000 * dt);
      const seg = segmentAt(G.track, p.progress);
      p.offset += clamp(clamp(-seg.curve * 0.13, -0.55, 0.55) - p.offset, -dt, dt);
      p.progress += p.speed * dt;
    }
    for (const racer of G.racers) {
      if (racer.index !== 0) updateAI(G, racer, dt);
      tickTimers(G, racer, dt);
    }
    updateStandings(G);

    // Parallax layers drift with the bend you are in.
    const seg = segmentAt(G.track, G.player.progress);
    const speedPct = G.player.speed / MAX_SPEED;
    G.skyOff += seg.curve * speedPct * dt * 9;
    G.hillOff += seg.curve * speedPct * dt * 26;
    G.townOff += seg.curve * speedPct * dt * 58;
    G.camProgress = G.player.progress - 966;
    G.camOffset = G.player.offset;
  }
}

// Item the slot should display right now (roulette while rolling).
export function displayedItem(G) {
  const p = G.player;
  if (!p.item) return null;
  if (p.itemRollT > 0) {
    const idx = Math.floor(G.wallTime * 14) % ITEM_KEYS.length;
    return ITEM_KEYS[idx];
  }
  return p.item;
}

export { SEG_LEN };
