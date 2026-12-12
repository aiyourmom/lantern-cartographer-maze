// Run state for Lantern Cartographer: the cartographer, the lantern fog,
// the timed and counted run, and every tool that changes the route.

import { generateMaze, isFloorTile, tileIndex } from './maze-generator.js';

export const DIRECTIONS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

export function createRun(level, seed) {
  const maze = generateMaze(level, seed);
  const state = {
    maze,
    level,
    seed,
    player: { x: maze.start.x, y: maze.start.y },
    facing: 'right',
    steps: 0,
    elapsedMs: 0,
    penaltyMs: 0,
    score: 1000,
    hasKey: false,
    gateOpen: false,
    keyTaken: false,
    flarePickupTaken: false,
    flares: maze.recipe.flares,
    flareUntilMs: 0,
    chalk: new Set(),
    explored: new Set(),
    thornsHit: new Set(),
    phase: 'ready', // ready -> playing -> won
    message: 'Find the brass key. The violet gate guards the short way out.',
    lastEvent: 'ready',
    bumpAtMs: -9999,
    flashAtMs: -9999,
    particles: [],
  };
  revealAround(state, maze.recipe.fogRadius);
  return state;
}

export function revealAround(state, radius) {
  const { maze, player } = state;
  const reach = Math.ceil(radius);
  for (let y = player.y - reach; y <= player.y + reach; y += 1) {
    for (let x = player.x - reach; x <= player.x + reach; x += 1) {
      if (x < 0 || y < 0 || x >= maze.size || y >= maze.size) continue;
      const dx = x - player.x;
      const dy = y - player.y;
      if (Math.sqrt(dx * dx + dy * dy) <= radius) {
        state.explored.add(tileIndex(maze, x, y));
      }
    }
  }
}

export function exploredShare(state) {
  const total = state.maze.size * state.maze.size;
  return state.explored.size / total;
}

function burst(state, x, y, colour, count) {
  for (let i = 0; i < count; i += 1) {
    const angle = (i / count) * Math.PI * 2;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * 0.035,
      vy: Math.sin(angle) * 0.035 - 0.012,
      bornMs: state.elapsedMs,
      colour,
    });
  }
}

// One tile step. Returns the event name so sound and messages can react:
// move, bump, locked, key, gate, thorn, flare-pickup or win.
export function tryMove(state, directionName) {
  if (state.phase === 'won') return 'won';
  if (state.phase === 'ready') state.phase = 'playing';
  const dir = DIRECTIONS[directionName];
  state.facing = directionName;
  const nx = state.player.x + dir.x;
  const ny = state.player.y + dir.y;
  const { maze } = state;

  if (!isFloorTile(maze, nx, ny)) {
    state.bumpAtMs = state.elapsedMs;
    state.lastEvent = 'bump';
    return 'bump';
  }
  const targetIndex = tileIndex(maze, nx, ny);
  const isGate = nx === maze.gate.x && ny === maze.gate.y;
  if (isGate && !state.gateOpen) {
    if (!state.hasKey) {
      state.bumpAtMs = state.elapsedMs;
      state.message = 'Locked. The violet gate needs the brass key.';
      state.lastEvent = 'locked';
      return 'locked';
    }
    state.gateOpen = true;
    state.hasKey = false;
    state.score += 120;
    state.message = 'The brass key turns. The violet gate swings open.';
    burst(state, nx, ny, '#c084fc', 14);
    state.lastEvent = 'gate';
  }

  state.player = { x: nx, y: ny };
  state.steps += 1;
  state.score = Math.max(0, state.score - 1);
  revealAround(state, maze.recipe.fogRadius);
  let event = state.lastEvent === 'gate' ? 'gate' : 'move';

  if (!state.keyTaken && nx === maze.key.x && ny === maze.key.y) {
    state.keyTaken = true;
    state.hasKey = true;
    state.score += 150;
    state.message = 'Brass key found. Now open the violet gate.';
    burst(state, nx, ny, '#fbbf24', 16);
    event = 'key';
  }
  if (!state.flarePickupTaken && maze.flarePickup
      && nx === maze.flarePickup.x && ny === maze.flarePickup.y) {
    state.flarePickupTaken = true;
    state.flares += 1;
    state.message = 'Spare flare picked up. Press F to burn one.';
    burst(state, nx, ny, '#fb923c', 12);
    event = 'flare-pickup';
  }
  if (maze.thorns.has(targetIndex) && !state.thornsHit.has(targetIndex)) {
    state.thornsHit.add(targetIndex);
    state.penaltyMs += 5000;
    state.score = Math.max(0, state.score - 75);
    state.flashAtMs = state.elapsedMs;
    state.message = 'Thorns! A wrong turn costs 5 seconds and 75 points.';
    burst(state, nx, ny, '#f43f5e', 12);
    event = 'thorn';
  }
  if (nx === maze.exit.x && ny === maze.exit.y) {
    state.phase = 'won';
    const timeBonus = Math.max(0, 600 - Math.floor(runTimeMs(state) / 1000) * 2);
    state.score += 300 + timeBonus;
    state.message = 'Out. The map is yours, cartographer.';
    burst(state, nx, ny, '#4ade80', 26);
    burst(state, nx, ny, '#facc15', 18);
    event = 'win';
  }
  state.lastEvent = event;
  return event;
}

export function useFlare(state) {
  if (state.phase === 'won' || state.flares <= 0) return false;
  if (state.phase === 'ready') state.phase = 'playing';
  state.flares -= 1;
  state.flareUntilMs = state.elapsedMs + 4500;
  revealAround(state, state.maze.recipe.fogRadius + 4.2);
  state.message = 'Flare lit. The map fills around you for a few seconds.';
  burst(state, state.player.x, state.player.y, '#fb923c', 18);
  state.lastEvent = 'flare';
  return true;
}

export function toggleChalk(state, x, y) {
  if (!isFloorTile(state.maze, x, y)) return false;
  const i = tileIndex(state.maze, x, y);
  if (state.chalk.has(i)) state.chalk.delete(i);
  else state.chalk.add(i);
  state.lastEvent = 'chalk';
  return true;
}

export function runTimeMs(state) {
  return state.elapsedMs + state.penaltyMs;
}

export function formatClock(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return minutes + ':' + String(seconds).padStart(2, '0');
}

export function starRating(state) {
  const stepRatio = state.steps / Math.max(1, state.maze.optimalSteps);
  if (stepRatio <= 1.45 && state.thornsHit.size === 0) return 3;
  if (stepRatio <= 2.1) return 2;
  return 1;
}

export function tickRun(state, deltaMs) {
  if (state.phase === 'playing') state.elapsedMs += deltaMs;
  state.particles = state.particles.filter(
    (p) => state.elapsedMs - p.bornMs < 900,
  );
  for (const p of state.particles) {
    p.x += p.vx * (deltaMs / 16.7);
    p.y += p.vy * (deltaMs / 16.7);
  }
}
