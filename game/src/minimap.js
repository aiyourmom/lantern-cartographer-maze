// The cartographer's minimap: it fills in only where the lantern has been,
// so the map itself is the record of the run. Exit, key and gate appear once
// their ground has been explored; the player is a bright red dot.

import { isFloorTile, tileIndex } from './maze-generator.js';

export function drawMinimap(ctx, canvas, state) {
  const { maze } = state;
  const tile = Math.floor(Math.min(canvas.width, canvas.height) / maze.size);
  const originX = Math.floor((canvas.width - tile * maze.size) / 2);
  const originY = Math.floor((canvas.height - tile * maze.size) / 2);
  ctx.fillStyle = '#0b1724';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < maze.size; y += 1) {
    for (let x = 0; x < maze.size; x += 1) {
      const explored = state.explored.has(tileIndex(maze, x, y));
      const px = originX + x * tile;
      const py = originY + y * tile;
      if (!explored) {
        ctx.fillStyle = '#132233';
        ctx.fillRect(px, py, tile, tile);
      } else if (isFloorTile(maze, x, y)) {
        ctx.fillStyle = '#f2d492';
        ctx.fillRect(px, py, tile, tile);
      } else {
        ctx.fillStyle = '#155e63';
        ctx.fillRect(px, py, tile, tile);
      }
    }
  }

  const marker = (pos, colour, radiusScale) => {
    if (!state.explored.has(tileIndex(maze, pos.x, pos.y))) return;
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(
      originX + pos.x * tile + tile / 2,
      originY + pos.y * tile + tile / 2,
      Math.max(3, tile * radiusScale),
      0,
      Math.PI * 2,
    );
    ctx.fill();
  };

  if (!state.keyTaken) marker(maze.key, '#f59e0b', 0.42);
  if (!state.gateOpen) marker(maze.gate, '#a855f7', 0.46);
  marker(maze.exit, '#22c55e', 0.55);

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  for (const i of state.chalk) {
    const x = i % maze.size;
    const y = Math.floor(i / maze.size);
    const px = originX + x * tile;
    const py = originY + y * tile;
    ctx.beginPath();
    ctx.moveTo(px + 2, py + 2);
    ctx.lineTo(px + tile - 2, py + tile - 2);
    ctx.moveTo(px + tile - 2, py + 2);
    ctx.lineTo(px + 2, py + tile - 2);
    ctx.stroke();
  }

  const px = originX + state.player.x * tile + tile / 2;
  const py = originY + state.player.y * tile + tile / 2;
  ctx.fillStyle = '#dc2626';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(px, py, Math.max(4.5, tile * 0.5), 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
}
