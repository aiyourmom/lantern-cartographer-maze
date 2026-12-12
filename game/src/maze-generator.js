// Seeded maze generation for Lantern Cartographer.
// Every maze is carved from a numeric seed, so a run is reproducible:
// the same seed and level always build the same walls, key, gate and thorns.

export function createSeededRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

export function levelRecipe(level) {
  const recipes = [
    { cells: 13, loops: 9, thorns: 6, fogRadius: 3.6, flares: 3, name: 'First Lantern' },
    { cells: 15, loops: 13, thorns: 10, fogRadius: 3.3, flares: 3, name: 'Violet Gate' },
    { cells: 17, loops: 17, thorns: 14, fogRadius: 3.0, flares: 4, name: 'Thorn Atlas' },
    { cells: 19, loops: 22, thorns: 18, fogRadius: 2.8, flares: 4, name: 'Deep Cartographer' },
  ];
  return recipes[Math.min(level - 1, recipes.length - 1)];
}

export function tileIndex(maze, x, y) {
  return y * maze.size + x;
}

export function isFloorTile(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.size || y >= maze.size) return false;
  return maze.tiles[tileIndex(maze, x, y)] === 1;
}

// Breadth-first distances over floor tiles. blockedKey optionally treats one
// tile (the locked gate) as a wall, which is how key placement is proven fair.
export function bfsDistances(maze, start, blockedKey = -1) {
  const dist = new Int32Array(maze.size * maze.size).fill(-1);
  const prev = new Int32Array(maze.size * maze.size).fill(-1);
  const queue = [tileIndex(maze, start.x, start.y)];
  dist[queue[0]] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const cur = queue[head];
    const cx = cur % maze.size;
    const cy = Math.floor(cur / maze.size);
    const neighbours = [[cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]];
    for (const [nx, ny] of neighbours) {
      if (!isFloorTile(maze, nx, ny)) continue;
      const ni = tileIndex(maze, nx, ny);
      if (ni === blockedKey || dist[ni] !== -1) continue;
      dist[ni] = dist[cur] + 1;
      prev[ni] = cur;
      queue.push(ni);
    }
  }
  return { dist, prev };
}

export function pathBetween(maze, start, goal, blockedKey = -1) {
  const { dist, prev } = bfsDistances(maze, start, blockedKey);
  const goalIndex = tileIndex(maze, goal.x, goal.y);
  if (dist[goalIndex] === -1) return null;
  const path = [];
  for (let cur = goalIndex; cur !== -1; cur = prev[cur]) {
    path.push({ x: cur % maze.size, y: Math.floor(cur / maze.size) });
  }
  return path.reverse();
}

function carvePerfectMaze(cells, random) {
  const size = cells * 2 + 1;
  const tiles = new Uint8Array(size * size);
  const visited = new Uint8Array(cells * cells);
  const stack = [{ cx: 0, cy: 0 }];
  visited[0] = 1;
  tiles[1 * size + 1] = 1;
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = dirs
      .map(([dx, dy]) => ({ cx: cell.cx + dx, cy: cell.cy + dy, dx, dy }))
      .filter((n) => n.cx >= 0 && n.cy >= 0 && n.cx < cells && n.cy < cells && !visited[n.cy * cells + n.cx]);
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const next = options[Math.floor(random() * options.length)];
    tiles[(cell.cy * 2 + 1 + next.dy) * size + (cell.cx * 2 + 1 + next.dx)] = 1;
    tiles[(next.cy * 2 + 1) * size + (next.cx * 2 + 1)] = 1;
    visited[next.cy * cells + next.cx] = 1;
    stack.push({ cx: next.cx, cy: next.cy });
  }
  return { size, tiles };
}

function openLoops(maze, count, random, keepLoop) {
  // Knocking a few walls through creates loops, so a wrong turn can be
  // recovered from. keepLoop vetoes any opening that would let the player
  // slip around the locked gate: loops help recovery, never bypass the key.
  let opened = 0;
  let guard = 0;
  while (opened < count && guard < count * 80) {
    guard += 1;
    const x = 1 + Math.floor(random() * (maze.size - 2));
    const y = 1 + Math.floor(random() * (maze.size - 2));
    if (maze.tiles[y * maze.size + x] !== 0) continue;
    const horizontal = isFloorTile(maze, x - 1, y) && isFloorTile(maze, x + 1, y);
    const vertical = isFloorTile(maze, x, y - 1) && isFloorTile(maze, x, y + 1);
    if (horizontal === vertical) continue;
    maze.tiles[y * maze.size + x] = 1;
    if (keepLoop && !keepLoop()) {
      maze.tiles[y * maze.size + x] = 0;
      continue;
    }
    opened += 1;
  }
}

function floorNeighbours(maze, x, y) {
  return [[x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]
    .filter(([nx, ny]) => isFloorTile(maze, nx, ny)).length;
}

export function generateMaze(level, seed) {
  const recipe = levelRecipe(level);
  const random = createSeededRandom(seed * 2654435761 + level * 97);
  const maze = carvePerfectMaze(recipe.cells, random);
  maze.seed = seed;
  maze.level = level;
  maze.recipe = recipe;
  maze.start = { x: 1, y: 1 };

  const fromStart = bfsDistances(maze, maze.start);
  let exit = { x: maze.size - 2, y: maze.size - 2 };
  let bestExitScore = -1;
  for (let y = 1; y < maze.size - 1; y += 1) {
    for (let x = 1; x < maze.size - 1; x += 1) {
      if (!isFloorTile(maze, x, y)) continue;
      const d = fromStart.dist[tileIndex(maze, x, y)];
      const cornerBonus = (x + y) * 0.35;
      if (d + cornerBonus > bestExitScore) {
        bestExitScore = d + cornerBonus;
        exit = { x, y };
      }
    }
  }
  maze.exit = exit;
  maze.solution = pathBetween(maze, maze.start, exit);
  maze.optimalSteps = maze.solution.length - 1;

  // The violet gate sits on the solution route, about two thirds of the way,
  // on a tile that truly cuts the maze: with the gate locked the exit is
  // unreachable, so the key detour is mandatory, never a bypassable ornament.
  const idealGateAt = Math.floor(maze.solution.length * 0.66);
  const gateCandidates = maze.solution
    .map((pos, at) => ({ pos, at }))
    .filter(({ at }) => at > maze.solution.length * 0.35 && at < maze.solution.length * 0.9)
    .sort((a, b) => Math.abs(a.at - idealGateAt) - Math.abs(b.at - idealGateAt));
  let gateAt = maze.solution[idealGateAt];
  for (const candidate of gateCandidates) {
    const blocked = bfsDistances(maze, maze.start, tileIndex(maze, candidate.pos.x, candidate.pos.y));
    if (blocked.dist[tileIndex(maze, exit.x, exit.y)] === -1) {
      gateAt = candidate.pos;
      break;
    }
  }
  maze.gate = { x: gateAt.x, y: gateAt.y };
  const gateIndex = tileIndex(maze, maze.gate.x, maze.gate.y);

  // Loops open only where they cannot bypass the locked gate, then the
  // solution is measured again on the final walls.
  openLoops(maze, recipe.loops, random, () => {
    const blocked = bfsDistances(maze, maze.start, gateIndex);
    return blocked.dist[tileIndex(maze, exit.x, exit.y)] === -1;
  });
  maze.solution = pathBetween(maze, maze.start, exit);
  maze.optimalSteps = maze.solution.length - 1;
  const refreshedFromStart = bfsDistances(maze, maze.start);

  // The brass key hides in a dead end reachable WITHOUT passing the gate, so
  // the detour is always fair and always changes the route you take.
  const beforeGate = bfsDistances(maze, maze.start, gateIndex);
  const onSolution = new Set(maze.solution.map((p) => tileIndex(maze, p.x, p.y)));
  let key = null;
  let bestKeyScore = -1;
  for (let y = 1; y < maze.size - 1; y += 1) {
    for (let x = 1; x < maze.size - 1; x += 1) {
      if (!isFloorTile(maze, x, y)) continue;
      const i = tileIndex(maze, x, y);
      const d = beforeGate.dist[i];
      if (d < 12 || i === gateIndex) continue;
      const deadEndBonus = floorNeighbours(maze, x, y) === 1 ? 60 : 0;
      const branchBonus = onSolution.has(i) ? 0 : 35;
      const score = d + deadEndBonus + branchBonus + random() * 4;
      if (score > bestKeyScore) {
        bestKeyScore = score;
        key = { x, y };
      }
    }
  }
  maze.key = key || { x: 1, y: maze.size - 2 };

  // A spare flare waits down another side branch.
  let flarePickup = null;
  let bestFlareScore = -1;
  for (let y = 1; y < maze.size - 1; y += 1) {
    for (let x = 1; x < maze.size - 1; x += 1) {
      if (!isFloorTile(maze, x, y)) continue;
      const i = tileIndex(maze, x, y);
      const d = refreshedFromStart.dist[i];
      if (d < 16 || onSolution.has(i)) continue;
      if (x === maze.key.x && y === maze.key.y) continue;
      const score = d + (floorNeighbours(maze, x, y) === 1 ? 40 : 0) + random() * 4;
      if (score > bestFlareScore) {
        bestFlareScore = score;
        flarePickup = { x, y };
      }
    }
  }
  maze.flarePickup = flarePickup;

  // Thorns punish wrong turns: they grow in dead ends and side corridors,
  // never on the solution route, so a clean run is always possible.
  const thornCandidates = [];
  for (let y = 1; y < maze.size - 1; y += 1) {
    for (let x = 1; x < maze.size - 1; x += 1) {
      if (!isFloorTile(maze, x, y)) continue;
      const i = tileIndex(maze, x, y);
      if (onSolution.has(i) || i === gateIndex) continue;
      if ((x === maze.key.x && y === maze.key.y) || (x === exit.x && y === exit.y)) continue;
      if (flarePickup && x === flarePickup.x && y === flarePickup.y) continue;
      if (refreshedFromStart.dist[i] < 8) continue;
      const deadEnd = floorNeighbours(maze, x, y) === 1;
      thornCandidates.push({ x, y, weight: (deadEnd ? 3 : 1) + random() * 2 });
    }
  }
  thornCandidates.sort((a, b) => b.weight - a.weight);
  maze.thorns = new Set(
    thornCandidates.slice(0, recipe.thorns).map((t) => tileIndex(maze, t.x, t.y)),
  );
  return maze;
}

export function mazeIsSolvable(maze) {
  const gateIndex = tileIndex(maze, maze.gate.x, maze.gate.y);
  const keyPath = pathBetween(maze, maze.start, maze.key, gateIndex);
  const exitPath = pathBetween(maze, maze.start, maze.exit);
  return Boolean(keyPath && exitPath);
}
