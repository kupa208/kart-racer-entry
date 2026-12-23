// Lantern Kart GP entry point: wires input, simulation, rendering and
// sound together and runs the fixed-step game loop. The game is eight
// paper-lantern karts racing three laps of a sunset river-town circuit,
// with chili boosts, paper shields, ink slicks and magnet lanterns.

import { VIEW_W, VIEW_H, MAX_SPEED } from './config.js';
import { createRace, updateRace, startCountdown, useItem } from './race.js';
import { renderFrame } from './render.js';
import { Input } from './input.js';
import { KartAudio } from './audio.js';
import { stageShot } from './shots.js';
import { curveAhead } from './track.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const G = createRace(7);
G.mouse = { x: -1, y: -1 };
G.muted = false;
G.uiButtons = [];

const input = new Input(canvas, VIEW_W, VIEW_H);
const audio = new KartAudio();
input.onFirstGesture = () => audio.unlock();

// Screenshot staging for the entry photos; absent in normal play.
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot && stageShot(G, shot)) {
  window.__shotReady = false;
  requestAnimationFrame(() => {
    renderFrame(ctx, G);
    window.__shotReady = true;
  });
}

function fitCanvas() {
  const scale = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  canvas.style.width = `${Math.floor(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.floor(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvas);
fitCanvas();

function beginRace() {
  audio.unlock();
  audio.click();
  startCountdown(G);
  statusEl.textContent = 'Race starting. Three laps, eight karts. You start fifth.';
}

function togglePause() {
  if (G.mode === 'race' || G.mode === 'countdown') {
    G.prevMode = G.mode;
    G.mode = 'paused';
    audio.click();
  } else if (G.mode === 'paused') {
    G.mode = G.prevMode;
    audio.click();
  }
}

function toggleMute() {
  audio.unlock();
  G.muted = audio.toggleMute();
  if (!G.muted) audio.click();
}

function handleAction(action) {
  if (action === 'start') {
    if (G.mode === 'title' || G.mode === 'finished') beginRace();
    else if (G.mode === 'paused') togglePause();
  } else if (action === 'restart') {
    if (G.mode !== 'title') beginRace();
  } else if (action === 'pause') {
    togglePause();
  } else if (action === 'mute') {
    toggleMute();
  } else if (action === 'item') {
    if (G.mode === 'race') useItem(G, G.player);
  }
}

function handleClicks() {
  for (const click of input.drainClicks()) {
    const button = G.uiButtons.find(
      (b) => click.x >= b.x && click.x <= b.x + b.w && click.y >= b.y && click.y <= b.y + b.h,
    );
    if (!button) continue;
    if (button.id === 'start' || button.id === 'restart') beginRace();
    else if (button.id === 'resume' || button.id === 'pause') togglePause();
    else if (button.id === 'mute') toggleMute();
    else if (button.id === 'item' && G.mode === 'race') {
      audio.unlock();
      useItem(G, G.player);
    }
  }
}

const EVENT_SOUNDS = {
  count: () => audio.countBeep(false),
  go: () => audio.countBeep(true),
  pickup: () => audio.pickup(),
  itemReady: () => audio.itemReady(),
  boost: () => audio.boost(),
  driftBoost: () => audio.boost(),
  gate: () => audio.gate(),
  shield: () => audio.shieldUp(),
  ink: () => audio.inkDrop(),
  magnet: () => audio.magnet(),
  spin: () => audio.spin(),
  bump: () => audio.bump(),
  blocked: () => audio.blocked(),
  lap: () => audio.lapBell(false),
  finalLap: () => audio.lapBell(true),
  win: () => audio.finishFanfare(true),
  finish: () => audio.finishFanfare(false),
};

function drainSounds() {
  for (const name of G.events) {
    const fn = EVENT_SOUNDS[name];
    if (fn) fn();
  }
  G.events = [];
}

let lastStatus = '';
function updateStatus() {
  let text = '';
  if (G.mode === 'race') {
    text = `Position ${G.playerRank} of 8, lap ${G.player.lap} of 3.`;
  } else if (G.mode === 'finished') {
    text = `Finished ${G.playerRank} of 8. Press R to race again.`;
  }
  if (text && text !== lastStatus) {
    lastStatus = text;
    statusEl.textContent = text;
  }
}

const STEP = 1 / 60;
let accumulator = 0;
let lastTime = performance.now();

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (dt > 0.25) dt = 0.25;
  accumulator += dt;

  G.mouse = input.mouse;
  for (const action of input.drainEvents()) handleAction(action);
  handleClicks();

  while (accumulator >= STEP) {
    updateRace(G, STEP, input);
    accumulator -= STEP;
  }
  drainSounds();
  audio.setEngine(
    G.player.speed / MAX_SPEED,
    G.mode === 'race' || G.mode === 'countdown' || G.mode === 'finished',
    G.player.boostT > 0,
  );
  renderFrame(ctx, G);
  updateStatus();
}
requestAnimationFrame(frame);

// Small read-only hook so automated playtests can see the race state and
// steer with real keyboard events, the same way a player would.
window.__kart = {
  get state() {
    const p = G.player;
    return {
      mode: G.mode,
      rank: G.playerRank,
      lap: p.lap,
      progress: Math.round(p.progress),
      trackLength: G.track.length,
      offset: Number(p.offset.toFixed(3)),
      speed: Math.round(p.speed),
      item: p.item,
      itemRollT: Number(p.itemRollT.toFixed(2)),
      boostT: Number(p.boostT.toFixed(2)),
      shieldT: Number(p.shieldT.toFixed(2)),
      spinT: Number(p.spinT.toFixed(2)),
      time: Number(G.time.toFixed(2)),
      curveAhead: Number(curveAhead(G.track, p.progress, 1700).toFixed(2)),
      curveNear: Number(curveAhead(G.track, p.progress, 500).toFixed(2)),
      stats: { ...G.stats },
      buttons: G.uiButtons.map((b) => ({ ...b })),
      slicksAhead: G.slicks
        .map((s) => ({ dz: Math.round(s.progress - p.progress), offset: s.offset, owner: s.owner }))
        .filter((s) => s.dz > 0 && s.dz < 4000),
      finishTime: p.finishTime,
      lapTimes: p.lapTimes.slice(),
    };
  },
};
