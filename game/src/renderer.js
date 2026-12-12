// Canvas renderer: a parchment maze lit by a lantern. Unexplored corridors
// stay readable as a faint sketch, explored ground glows warm, and the EXIT
// label is drawn last so the player dot can never cover it.

import { isFloorTile, tileIndex } from './maze-generator.js';

const PALETTE = {
  sketchWall: '#1b2a3d',
  sketchFloor: '#27394f',
  litWall: '#155e63',
  litWallTop: '#2a9d8f',
  litFloor: '#f2d492',
  litFloorAlt: '#eac987',
  ink: '#10202e',
  exit: '#22c55e',
  exitGold: '#facc15',
  gate: '#a855f7',
  key: '#f59e0b',
  thorn: '#e11d48',
  flare: '#f97316',
  player: '#fff7ed',
  playerCoat: '#dc2626',
};

export function tileSizeFor(canvas, maze) {
  return Math.floor(Math.min(canvas.width, canvas.height) / maze.size);
}

function drawTileBase(ctx, state, x, y, tile, originX, originY) {
  const { maze } = state;
  const px = originX + x * tile;
  const py = originY + y * tile;
  const explored = state.explored.has(tileIndex(maze, x, y));
  const floor = isFloorTile(maze, x, y);
  if (!floor) {
    ctx.fillStyle = explored ? PALETTE.litWall : PALETTE.sketchWall;
    ctx.fillRect(px, py, tile, tile);
    if (explored) {
      ctx.fillStyle = PALETTE.litWallTop;
      ctx.fillRect(px, py, tile, Math.max(2, tile * 0.22));
    }
    return;
  }
  if (explored) {
    ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.litFloor : PALETTE.litFloorAlt;
  } else {
    ctx.fillStyle = PALETTE.sketchFloor;
  }
  ctx.fillRect(px, py, tile, tile);
}

function drawExit(ctx, state, tile, originX, originY) {
  const { exit } = state.maze;
  const px = originX + exit.x * tile;
  const py = originY + exit.y * tile;
  const pulse = 0.5 + 0.5 * Math.sin(state.elapsedMs / 260);
  ctx.fillStyle = PALETTE.exit;
  ctx.fillRect(px - 1, py - 1, tile + 2, tile + 2);
  ctx.strokeStyle = PALETTE.exitGold;
  ctx.lineWidth = 3;
  ctx.strokeRect(px + 1.5, py + 1.5, tile - 3, tile - 3);
  ctx.fillStyle = 'rgba(250, 204, 21, ' + (0.25 + pulse * 0.35).toFixed(3) + ')';
  ctx.beginPath();
  ctx.arc(px + tile / 2, py + tile / 2, tile * (0.9 + pulse * 0.35), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#052e16';
  ctx.font = '900 ' + Math.max(11, tile * 0.62) + 'px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('★', px + tile / 2, py + tile / 2 + 1);
}

function drawExitLabel(ctx, state, tile, originX, originY, canvas) {
  // A big pill label, clamped inside the canvas and drawn after the player,
  // so the way out reads at a glance even in a small screenshot.
  const { exit } = state.maze;
  const labelW = 86;
  const labelH = 30;
  let lx = originX + exit.x * tile + tile / 2 - labelW / 2;
  let ly = originY + exit.y * tile - labelH - 8;
  lx = Math.max(6, Math.min(canvas.width - labelW - 6, lx));
  if (ly < 6) ly = originY + exit.y * tile + tile + 8;
  ctx.fillStyle = '#14532d';
  ctx.strokeStyle = PALETTE.exitGold;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(lx, ly, labelW, labelH, 9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#fef9c3';
  ctx.font = '900 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('EXIT', lx + labelW / 2, ly + labelH / 2 + 1);
}

function drawKey(ctx, state, tile, originX, originY) {
  if (state.keyTaken) return;
  const { key } = state.maze;
  const cx = originX + key.x * tile + tile / 2;
  const cy = originY + key.y * tile + tile / 2;
  ctx.strokeStyle = '#92400e';
  ctx.fillStyle = PALETTE.key;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx - tile * 0.16, cy, tile * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + tile * 0.36, cy);
  ctx.lineTo(cx + tile * 0.36, cy + tile * 0.2);
  ctx.moveTo(cx + tile * 0.2, cy);
  ctx.lineTo(cx + tile * 0.2, cy + tile * 0.16);
  ctx.stroke();
}

function drawGate(ctx, state, tile, originX, originY) {
  const { gate } = state.maze;
  const px = originX + gate.x * tile;
  const py = originY + gate.y * tile;
  if (state.gateOpen) {
    ctx.fillStyle = 'rgba(168, 85, 247, 0.35)';
    ctx.fillRect(px, py, tile, tile);
    return;
  }
  ctx.fillStyle = PALETTE.gate;
  ctx.fillRect(px, py, tile, tile);
  ctx.strokeStyle = '#581c87';
  ctx.lineWidth = 2;
  for (let i = 1; i <= 3; i += 1) {
    ctx.beginPath();
    ctx.moveTo(px + (tile / 4) * i, py + 2);
    ctx.lineTo(px + (tile / 4) * i, py + tile - 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(px + tile / 2, py + tile / 2, tile * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#581c87';
  ctx.beginPath();
  ctx.arc(px + tile / 2, py + tile / 2, tile * 0.08, 0, Math.PI * 2);
  ctx.fill();
}

function drawThornsAndPickups(ctx, state, tile, originX, originY) {
  const { maze } = state;
  for (const i of maze.thorns) {
    const x = i % maze.size;
    const y = Math.floor(i / maze.size);
    if (!state.explored.has(i) && !state.thornsHit.has(i)) continue;
    const px = originX + x * tile;
    const py = originY + y * tile;
    ctx.strokeStyle = state.thornsHit.has(i) ? '#881337' : PALETTE.thorn;
    ctx.lineWidth = 2.4;
    for (let s = 0; s < 3; s += 1) {
      const bx = px + tile * (0.24 + s * 0.26);
      ctx.beginPath();
      ctx.moveTo(bx, py + tile * 0.84);
      ctx.lineTo(bx + tile * 0.1, py + tile * 0.2);
      ctx.lineTo(bx + tile * 0.2, py + tile * 0.84);
      ctx.stroke();
    }
  }
  if (!state.flarePickupTaken && maze.flarePickup) {
    const { x, y } = maze.flarePickup;
    const cx = originX + x * tile + tile / 2;
    const cy = originY + y * tile + tile / 2;
    ctx.fillStyle = PALETTE.flare;
    ctx.beginPath();
    ctx.arc(cx, cy, tile * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff7ed';
    ctx.font = '900 ' + Math.max(10, tile * 0.5) + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('F', cx, cy + 1);
  }
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  for (const i of state.chalk) {
    const x = i % maze.size;
    const y = Math.floor(i / maze.size);
    const px = originX + x * tile;
    const py = originY + y * tile;
    ctx.beginPath();
    ctx.moveTo(px + tile * 0.24, py + tile * 0.24);
    ctx.lineTo(px + tile * 0.76, py + tile * 0.76);
    ctx.moveTo(px + tile * 0.76, py + tile * 0.24);
    ctx.lineTo(px + tile * 0.24, py + tile * 0.76);
    ctx.stroke();
  }
}

function drawPlayer(ctx, state, tile, originX, originY, renderPos) {
  const cx = originX + renderPos.x * tile + tile / 2;
  const cy = originY + renderPos.y * tile + tile / 2;
  const flareLit = state.elapsedMs < state.flareUntilMs;
  const glowRadius = tile * (flareLit ? 5.2 : 3.4);
  const glow = ctx.createRadialGradient(cx, cy, tile * 0.4, cx, cy, glowRadius);
  glow.addColorStop(0, 'rgba(251, 191, 36, 0.42)');
  glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
  ctx.fill();
  // A small cartographer: red coat, pale face, lantern held toward facing.
  const face = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] }[state.facing];
  ctx.fillStyle = PALETTE.playerCoat;
  ctx.beginPath();
  ctx.arc(cx, cy + tile * 0.08, tile * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(cx, cy - tile * 0.14, tile * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.strokeStyle = '#92400e';
  ctx.lineWidth = 2;
  const lx = cx + face[0] * tile * 0.42;
  const ly = cy + face[1] * tile * 0.42;
  ctx.beginPath();
  ctx.arc(lx, ly, tile * 0.16, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}

export function drawScene(ctx, canvas, state, renderPos) {
  const { maze } = state;
  const tile = tileSizeFor(canvas, maze);
  const originX = Math.floor((canvas.width - tile * maze.size) / 2);
  const originY = Math.floor((canvas.height - tile * maze.size) / 2);
  ctx.fillStyle = '#0b1724';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const bumpAge = state.elapsedMs - state.bumpAtMs;
  ctx.save();
  if (bumpAge >= 0 && bumpAge < 160) {
    const shake = Math.sin(bumpAge / 22) * 3 * (1 - bumpAge / 160);
    ctx.translate(shake, 0);
  }
  for (let y = 0; y < maze.size; y += 1) {
    for (let x = 0; x < maze.size; x += 1) {
      drawTileBase(ctx, state, x, y, tile, originX, originY);
    }
  }
  drawThornsAndPickups(ctx, state, tile, originX, originY);
  drawGate(ctx, state, tile, originX, originY);
  drawKey(ctx, state, tile, originX, originY);
  drawExit(ctx, state, tile, originX, originY);
  drawPlayer(ctx, state, tile, originX, originY, renderPos);

  for (const p of state.particles) {
    const age = (state.elapsedMs - p.bornMs) / 900;
    ctx.globalAlpha = Math.max(0, 1 - age);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(originX + p.x * tile + tile / 2, originY + p.y * tile + tile / 2, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  drawExitLabel(ctx, state, tile, originX, originY, canvas);
  ctx.restore();

  const flashAge = state.elapsedMs - state.flashAtMs;
  if (flashAge >= 0 && flashAge < 320) {
    ctx.fillStyle = 'rgba(225, 29, 72, ' + (0.22 * (1 - flashAge / 320)).toFixed(3) + ')';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  return { tile, originX, originY };
}

export function canvasTileAt(canvas, maze, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const tile = tileSizeFor(canvas, maze);
  const originX = Math.floor((canvas.width - tile * maze.size) / 2);
  const originY = Math.floor((canvas.height - tile * maze.size) / 2);
  const x = Math.floor(((clientX - rect.left) * scaleX - originX) / tile);
  const y = Math.floor(((clientY - rect.top) * scaleY - originY) / tile);
  if (x < 0 || y < 0 || x >= maze.size || y >= maze.size) return null;
  return { x, y };
}
