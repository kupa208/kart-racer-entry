// Screenshot staging: ?shot=grid|racing|finallap|finish places the race in
// a representative moment (starting grid, mid-pack item row, final lap with
// shield and ink, crossing the line first) and holds the simulation still
// while the real renderer draws it. Normal play never passes ?shot.

import { SEG_LEN, MAX_SPEED, BOOST_SPEED, TOTAL_LAPS } from './config.js';
import { spawnConfetti } from './race.js';

function place(G, racer, progress, offset, speed) {
  racer.progress = progress;
  racer.offset = offset;
  racer.speed = speed;
}

function settle(G) {
  G.standings = G.racers.slice().sort((a, b) => {
    const af = a.finishTime !== null;
    const bf = b.finishTime !== null;
    if (af && bf) return a.finishTime - b.finishTime;
    if (af) return -1;
    if (bf) return 1;
    return b.progress - a.progress;
  });
  G.playerRank = G.standings.indexOf(G.player) + 1;
  G.camProgress = G.player.progress - 966;
  G.camOffset = G.player.offset;
  G.frozen = true;
}

export function stageShot(G, name) {
  const L = G.track.length;
  const p = G.player;
  G.wallTime = 2.4;
  G.mouse = { x: -1, y: -1 };

  if (name === 'grid') {
    G.mode = 'title';
    G.camProgress = -7200;
    G.camOffset = 0;
    G.frozen = true;
    settleTitle(G);
    return true;
  }

  if (name === 'racing') {
    // Lap 2, third place, chili boost lit, item row dead ahead.
    const rowSeg = G.track.itemRows[3].segment;
    const base = L + rowSeg * SEG_LEN - 1900;
    G.mode = 'race';
    G.time = 21.4;
    p.lap = 2;
    p.lapTimes = [17.8];
    p.item = 'chili';
    p.itemRollT = 0;
    p.boostT = 1.9;
    place(G, p, base, -0.4, BOOST_SPEED * 0.92);
    const gaps = [2400, 1500, -650, -1500, -2700, -4300, -6200];
    const offsets = [-0.45, 0.45, -0.5, 0.44, -0.2, 0.3, -0.38];
    G.racers.slice(1).forEach((r, i) => {
      r.lap = 2;
      place(G, r, base + gaps[i], offsets[i], MAX_SPEED * 0.94);
    });
    G.racers[2].shieldT = 4;
    G.toast = { text: 'CHILI BOOST!', t: 0.3 };
    settle(G);
    return true;
  }

  if (name === 'finallap') {
    // Final lap banner, paper shield up, ink slick behind the leader.
    const base = 2 * L + Math.floor(L * 0.42);
    G.mode = 'race';
    G.time = 38.2;
    p.lap = 3;
    p.lapTimes = [17.8, 17.1];
    p.item = 'magnet';
    p.itemRollT = 0;
    p.shieldT = 5.2;
    place(G, p, base, -0.18, MAX_SPEED * 0.97);
    const gaps = [1650, -850, -1900, -3200, -4800, -6800, -9000];
    const offsets = [0.3, 0.42, -0.44, 0.2, -0.3, 0.48, -0.15];
    G.racers.slice(1).forEach((r, i) => {
      r.lap = 3;
      place(G, r, base + gaps[i], offsets[i], MAX_SPEED * 0.95);
    });
    G.slicks = [{ progress: base + 1050, offset: 0.3, owner: 0, ttl: 20 }];
    G.banner = { text: 'FINAL LAP!', sub: 'One lap to the lantern arch', t: 0.55, dur: 2.4 };
    settle(G);
    return true;
  }

  if (name === 'finish') {
    // Just crossed the checkered line first; podium and lap times showing.
    const line = TOTAL_LAPS * L;
    G.mode = 'finished';
    G.time = 52.6;
    p.lap = 3;
    p.lapTimes = [17.8, 17.1, 17.7];
    p.finishTime = 52.6;
    p.boostT = 1.4;
    p.item = null;
    place(G, p, line + 300, 0.28, MAX_SPEED * 0.72);
    const gaps = [-2600, -5200, -7800, -10800, -14200, -18000, -22500];
    const offsets = [-0.4, 0.42, -0.25, 0.35, -0.48, 0.18, -0.32];
    G.racers.slice(1).forEach((r, i) => {
      r.lap = 3;
      place(G, r, line + gaps[i], offsets[i], MAX_SPEED * 0.93);
    });
    G.banner = { text: 'FINISH - 1st PLACE!', sub: 'You crossed the line first', t: 0.55, dur: 3.2 };
    spawnConfetti(G, 150);
    settle(G);
    return true;
  }

  return false;
}

function settleTitle(G) {
  G.standings = G.racers.slice().sort((a, b) => b.progress - a.progress);
  G.playerRank = G.standings.indexOf(G.player) + 1;
}
