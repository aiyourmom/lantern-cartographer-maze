// Lantern Cartographer wiring: owns the run, the smooth held-key movement,
// the HUD, the overlays, and the buttons. Maze rules live in game-state.js,
// drawing in renderer.js and minimap.js.

import {
  createRun, tryMove, useFlare, toggleChalk, tickRun,
  runTimeMs, formatClock, starRating, exploredShare,
} from './game-state.js';
import { pathBetween, tileIndex } from './maze-generator.js';
import { drawScene, canvasTileAt } from './renderer.js';
import { drawMinimap } from './minimap.js';
import { attachInput, attachChalkClicks } from './input.js';
import { createSoundBank } from './audio.js';

const STEP_INTERVAL_MS = 118;
const params = new URLSearchParams(window.location.search);
const startLevel = Math.max(1, Number(params.get('level')) || 1);
const startSeed = Math.max(1, Number(params.get('seed')) || 1207);

const mazeCanvas = document.getElementById('maze-canvas');
const minimapCanvas = document.getElementById('minimap-canvas');
const mazeCtx = mazeCanvas.getContext('2d');
const minimapCtx = minimapCanvas.getContext('2d');
const sounds = createSoundBank();

let state = createRun(startLevel, startSeed);
let renderPos = { x: state.player.x, y: state.player.y };
let lastStepAtMs = 0;
let lastFrameMs = performance.now();

const hud = {
  time: document.getElementById('hud-time'),
  steps: document.getElementById('hud-steps'),
  level: document.getElementById('hud-level'),
  seed: document.getElementById('hud-seed'),
  score: document.getElementById('hud-score'),
  key: document.getElementById('hud-key'),
  flares: document.getElementById('hud-flares'),
  message: document.getElementById('message'),
  mapShare: document.getElementById('map-share'),
  startOverlay: document.getElementById('start-overlay'),
  winOverlay: document.getElementById('win-overlay'),
  winStars: document.getElementById('win-stars'),
  winSummary: document.getElementById('win-summary'),
  winDetail: document.getElementById('win-detail'),
};

function refreshHud() {
  hud.time.textContent = formatClock(runTimeMs(state));
  hud.steps.textContent = String(state.steps);
  hud.level.textContent = String(state.level);
  hud.seed.textContent = String(state.seed);
  hud.score.textContent = String(state.score);
  hud.key.textContent = state.hasKey ? '🗝️ YES' : (state.gateOpen ? 'OPEN' : '—');
  hud.flares.textContent = String(state.flares);
  hud.message.textContent = state.message;
  hud.mapShare.textContent = 'Mapped ' + Math.round(exploredShare(state) * 100)
    + '% · ' + state.maze.recipe.name;
}

function showWin() {
  const stars = starRating(state);
  hud.winStars.textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  hud.winSummary.textContent = 'Time ' + formatClock(runTimeMs(state))
    + ' · Steps ' + state.steps + ' · Score ' + state.score;
  hud.winDetail.textContent = 'Level ' + state.level + ' seed ' + state.seed
    + ' · best route ' + state.maze.optimalSteps + ' steps · mapped '
    + Math.round(exploredShare(state) * 100) + '%. Next maze: bigger, darker, thornier.';
  hud.winOverlay.classList.remove('hidden');
}

function beginRun(level, seed) {
  state = createRun(level, seed);
  renderPos = { x: state.player.x, y: state.player.y };
  input.clearHeld();
  hud.winOverlay.classList.add('hidden');
  hud.startOverlay.classList.add('hidden');
  refreshHud();
}

function stepOnce(direction) {
  const event = tryMove(state, direction);
  sounds.play(event);
  if (event === 'win') showWin();
  refreshHud();
  return event;
}

const input = attachInput({
  onDirection(direction) {
    sounds.unlock();
    if (state.phase === 'ready') hud.startOverlay.classList.add('hidden');
    lastStepAtMs = performance.now();
    stepOnce(direction);
  },
  onFlare() {
    sounds.unlock();
    if (useFlare(state)) {
      hud.startOverlay.classList.add('hidden');
      sounds.play('flare');
      refreshHud();
    }
  },
  onRestart() {
    beginRun(state.level, state.seed);
  },
  onConfirm() {
    sounds.unlock();
    if (state.phase === 'ready') {
      state.phase = 'playing';
      hud.startOverlay.classList.add('hidden');
      refreshHud();
    } else if (state.phase === 'won') {
      beginRun(state.level + 1, state.seed + 1);
    }
  },
});

attachChalkClicks(
  mazeCanvas,
  (clientX, clientY) => canvasTileAt(mazeCanvas, state.maze, clientX, clientY),
  (x, y) => {
    sounds.unlock();
    if (toggleChalk(state, x, y)) {
      sounds.play('chalk');
      state.message = 'Chalk X marked. Click it again to rub it out.';
      refreshHud();
    }
  },
);

document.getElementById('start-button').addEventListener('click', () => {
  sounds.unlock();
  state.phase = 'playing';
  hud.startOverlay.classList.add('hidden');
  refreshHud();
});
document.getElementById('next-button').addEventListener('click', () => {
  beginRun(state.level + 1, state.seed + 1);
});
document.getElementById('again-button').addEventListener('click', () => {
  beginRun(state.level, state.seed);
});
document.getElementById('restart-button').addEventListener('click', () => {
  beginRun(state.level, state.seed);
});
document.getElementById('new-seed-button').addEventListener('click', () => {
  beginRun(state.level, state.seed + 101);
});
document.getElementById('flare-button').addEventListener('click', () => {
  sounds.unlock();
  if (useFlare(state)) {
    hud.startOverlay.classList.add('hidden');
    sounds.play('flare');
    refreshHud();
  }
});

function frame(nowMs) {
  const deltaMs = Math.min(80, nowMs - lastFrameMs);
  lastFrameMs = nowMs;
  tickRun(state, deltaMs);

  const held = input.heldDirection();
  if (held && state.phase !== 'won' && nowMs - lastStepAtMs >= STEP_INTERVAL_MS) {
    lastStepAtMs = nowMs;
    stepOnce(held);
  }

  // Smooth glide toward the logical tile, so held movement feels continuous.
  const glide = Math.min(1, deltaMs / 90);
  renderPos.x += (state.player.x - renderPos.x) * glide;
  renderPos.y += (state.player.y - renderPos.y) * glide;

  drawScene(mazeCtx, mazeCanvas, state, renderPos);
  drawMinimap(minimapCtx, minimapCanvas, state);
  if (state.phase === 'playing') refreshHud();
  requestAnimationFrame(frame);
}

refreshHud();
requestAnimationFrame(frame);

// A small handle for play-testing: current state plus the fair route
// (key first, then the gate, then the exit) as tile coordinates.
window.LanternCartographer = {
  get state() { return state; },
  fairRoute() {
    const gateIndex = tileIndex(state.maze, state.maze.gate.x, state.maze.gate.y);
    const toKey = state.keyTaken
      ? [state.player]
      : pathBetween(state.maze, state.player, state.maze.key, gateIndex);
    const from = state.keyTaken ? state.player : state.maze.key;
    const toExit = pathBetween(state.maze, from, state.maze.exit);
    if (!toKey || !toExit) return null;
    return toKey.concat(toExit.slice(1));
  },
};
