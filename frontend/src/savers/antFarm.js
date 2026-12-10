/**
 * Classic Ant Farm screensaver.
 * Simulates an underground ant colony excavating tunnels and chambers inside a
 * retro tabletop glass-and-plastic sand habitat, hauling sand grains to surface
 * mounds, foraging crumbs into a pantry, and tending a queen's brood chamber.
 */

export const CELL_AIR = 0;
export const CELL_SAND = 1;
export const CELL_TUNNEL = 2;
export const CELL_MOUND = 3;
export const CELL_FOOD = 4;
export const CELL_BROOD = 5;

export const HABITAT_THEMES = {
  classic_green: {
    name: 'Classic 1956 Green',
    backdropTop: '#0d1512',
    backdropBottom: '#070b09',
    deskColor: '#1a1510',
    frameOuter: '#1c7c45',
    frameInner: '#28a35c',
    frameHighlight: '#52d689',
    frameShadow: '#0f4727',
    lidColor: '#229150',
    skyTop: '#cbe9f5',
    skyBottom: '#f2f7ea',
    sandPalette: ['#e6c78c', '#ddb978', '#d2ab68', '#c69d5c', '#b98f50'],
    moundColor: '#edd39e',
    tunnelBack: '#4c3823',
    tunnelWall: '#6b4f31',
    pebbleLight: '#f6e4bc',
    pebbleDark: '#9a743d',
    antBody: '#2b160d',
    antAccent: '#612d16',
    queenBody: '#3d190b',
    foodColor: '#e8b931',
    broodColor: '#f7f3e3',
    gelGlow: false,
    scenery: 'farm'
  },
  amber_sand: {
    name: 'Desert Sandstone',
    backdropTop: '#19110c',
    backdropBottom: '#0c0805',
    deskColor: '#1f1610',
    frameOuter: '#9a431c',
    frameInner: '#c25928',
    frameHighlight: '#eb8752',
    frameShadow: '#5e250d',
    lidColor: '#ad4d20',
    skyTop: '#f5d2a4',
    skyBottom: '#fce8c5',
    sandPalette: ['#e3a76f', '#d9935a', '#cc7e47', '#bd6c3a', '#a85a2e'],
    moundColor: '#f0be89',
    tunnelBack: '#4a2413',
    tunnelWall: '#6d371e',
    pebbleLight: '#f7cfa3',
    pebbleDark: '#82401f',
    antBody: '#240f08',
    antAccent: '#592312',
    queenBody: '#3b1509',
    foodColor: '#d9d34c',
    broodColor: '#fbf5e6',
    gelGlow: false,
    scenery: 'desert'
  },
  midnight_gel: {
    name: 'Space Nutrient Gel',
    backdropTop: '#050b16',
    backdropBottom: '#02050a',
    deskColor: '#0c121d',
    frameOuter: '#1c3554',
    frameInner: '#294d78',
    frameHighlight: '#5aa5e8',
    frameShadow: '#0d1b2e',
    lidColor: '#224166',
    skyTop: '#0d2238',
    skyBottom: '#14385c',
    sandPalette: ['#15659c', '#135a8c', '#104f7d', '#0d456e', '#0a3a5e'],
    moundColor: '#369be0',
    tunnelBack: '#061a2e',
    tunnelWall: '#2587c9',
    pebbleLight: '#4cb8ff',
    pebbleDark: '#092e4d',
    antBody: '#140c08',
    antAccent: '#3d2215',
    queenBody: '#261209',
    foodColor: '#7df59b',
    broodColor: '#d8f6ff',
    gelGlow: true,
    scenery: 'space'
  },
  woodland_oak: {
    name: 'Woodland Oak',
    backdropTop: '#12100d',
    backdropBottom: '#080705',
    deskColor: '#1b1611',
    frameOuter: '#614126',
    frameInner: '#7d5634',
    frameHighlight: '#b08156',
    frameShadow: '#382413',
    lidColor: '#6e4b2c',
    skyTop: '#c4dfd1',
    skyBottom: '#e5efe4',
    sandPalette: ['#9e7b56', '#8d6b47', '#7b5c3c', '#6a4d31', '#5a4028'],
    moundColor: '#b38f68',
    tunnelBack: '#2b1e12',
    tunnelWall: '#45311e',
    pebbleLight: '#c4a682',
    pebbleDark: '#422e1c',
    antBody: '#1e100a',
    antAccent: '#4f2715',
    queenBody: '#33160a',
    foodColor: '#f0c84b',
    broodColor: '#f5efe0',
    gelGlow: false,
    scenery: 'woodland'
  }
};

const DIRS_8 = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [-1, 1],
  [1, -1],
  [-1, -1]
];

function hash2D(x, y, seed = 1337) {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) * 1274126177;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function idxOf(cols, x, y) {
  return y * cols + x;
}

function inBounds(cols, rows, x, y) {
  return x >= 0 && x < cols && y >= 0 && y < rows;
}

function carveDisc(grid, cols, rows, cx, cy, rx, ry, surfaceY) {
  const x0 = Math.max(2, Math.floor(cx - rx));
  const x1 = Math.min(cols - 3, Math.ceil(cx + rx));
  const y0 = Math.max(surfaceY, Math.floor(cy - ry));
  const y1 = Math.min(rows - 3, Math.ceil(cy + ry));
  let carved = 0;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const dx = (x - cx) / Math.max(0.5, rx);
      const dy = (y - cy) / Math.max(0.5, ry);
      if (dx * dx + dy * dy <= 1.0) {
        const i = idxOf(cols, x, y);
        if (grid[i] === CELL_SAND) {
          grid[i] = CELL_TUNNEL;
          carved++;
        }
      }
    }
  }
  return carved;
}

function carveLine(grid, cols, rows, x0, y0, x1, y1, radius, surfaceY) {
  const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.5));
  let carved = 0;
  for (let s = 0; s <= steps; s++) {
    const t = s / steps;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    carved += carveDisc(grid, cols, rows, x, y, radius, radius, surfaceY);
  }
  return carved;
}

/**
 * Drops a sand grain onto the surface at column `x`, settling into a natural mound.
 */
export function depositSurfaceMound(state, dropX) {
  const { cols, rows, grid, surfaceRow } = state;
  let x = clamp(Math.round(dropX), 3, cols - 4);
  let y = Math.max(2, surfaceRow - 10);

  // Drop vertically until hitting a non-air cell
  while (y + 1 < rows && grid[idxOf(cols, x, y + 1)] === CELL_AIR) {
    y++;
  }

  // Settle down sand-pile slope so realistic conical mounds form
  for (let slide = 0; slide < 8; slide++) {
    if (y + 1 >= rows) break;
    const below = grid[idxOf(cols, x, y + 1)];
    if (below === CELL_AIR) {
      y++;
      continue;
    }
    const dir = ((x + y + state.grainsHauled) & 1) === 0 ? 1 : -1;
    const nx1 = x + dir;
    const nx2 = x - dir;
    if (nx1 >= 3 && nx1 <= cols - 4 && grid[idxOf(cols, nx1, y + 1)] === CELL_AIR) {
      x = nx1;
      y++;
    } else if (nx2 >= 3 && nx2 <= cols - 4 && grid[idxOf(cols, nx2, y + 1)] === CELL_AIR) {
      x = nx2;
      y++;
    } else {
      break;
    }
  }

  if (y >= 2 && y <= surfaceRow + 2 && grid[idxOf(cols, x, y)] === CELL_AIR) {
    grid[idxOf(cols, x, y)] = CELL_MOUND;
    state.grainsHauled++;
    state.sandDirty = true;
    return true;
  }
  return false;
}

/**
 * Spawns a food crumb on the surface for foragers to collect.
 */
export function spawnSurfaceFood(state, preferredX) {
  const { cols, rows, grid, surfaceRow } = state;
  const x = clamp(
    preferredX !== undefined ? Math.round(preferredX) : 8 + Math.floor(Math.random() * (cols - 16)),
    4,
    cols - 5
  );
  let y = 2;
  while (y + 1 < rows && grid[idxOf(cols, x, y + 1)] === CELL_AIR) {
    y++;
  }
  if (y >= 2 && y <= surfaceRow + 2 && grid[idxOf(cols, x, y)] === CELL_AIR) {
    grid[idxOf(cols, x, y)] = CELL_FOOD;
    state.surfaceFood.push({ x, y });
    state.sandDirty = true;
    return true;
  }
  return false;
}

/**
 * Creates a fresh Ant Farm simulation state.
 */
export function createAntFarmState(params = {}) {
  const cols = params.cols || 136;
  const rows = params.rows || 80;
  const surfaceRow = Math.floor(rows * 0.24);
  const grid = new Uint8Array(cols * rows);
  const seed = Math.floor(Math.random() * 100000);

  let initialSand = 0;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      // Gentle natural wave along the top soil line
      const wave = Math.round(Math.sin(x * 0.08 + seed) * 1.1 + Math.cos(x * 0.03) * 0.8);
      if (y >= surfaceRow + wave) {
        grid[idxOf(cols, x, y)] = CELL_SAND;
        initialSand++;
      } else {
        grid[idxOf(cols, x, y)] = CELL_AIR;
      }
    }
  }

  // Key landmarks
  const entranceX = Math.floor(cols * 0.52);
  const entrance2X = Math.floor(cols * 0.28);
  const junctionX = Math.floor(cols * 0.50);
  const junctionY = Math.floor(rows * 0.44);
  const queenChamber = { x: Math.floor(cols * 0.34), y: Math.floor(rows * 0.68) };
  const pantryChamber = { x: Math.floor(cols * 0.69), y: Math.floor(rows * 0.56) };

  let excavated = 0;
  // Main entrance shaft + secondary vent shaft
  excavated += carveLine(grid, cols, rows, entranceX, surfaceRow - 1, junctionX, junctionY, 1.35, surfaceRow - 1);
  excavated += carveLine(grid, cols, rows, entrance2X, surfaceRow - 1, Math.floor(cols * 0.36), Math.floor(rows * 0.46), 1.15, surfaceRow - 1);
  excavated += carveLine(grid, cols, rows, Math.floor(cols * 0.36), Math.floor(rows * 0.46), junctionX, junctionY, 1.15, surfaceRow);

  // Branch to Queen's royal brood chamber
  excavated += carveLine(grid, cols, rows, junctionX, junctionY, queenChamber.x, queenChamber.y, 1.25, surfaceRow);
  excavated += carveDisc(grid, cols, rows, queenChamber.x, queenChamber.y, 6.2, 3.6, surfaceRow);

  // Branch to Food Pantry chamber
  excavated += carveLine(grid, cols, rows, junctionX, junctionY, pantryChamber.x, pantryChamber.y, 1.2, surfaceRow);
  excavated += carveDisc(grid, cols, rows, pantryChamber.x, pantryChamber.y, 5.0, 3.0, surfaceRow);

  // A couple of starter digging spurs so diggers fan out right away
  excavated += carveLine(grid, cols, rows, pantryChamber.x, pantryChamber.y, Math.floor(cols * 0.80), Math.floor(rows * 0.72), 1.1, surfaceRow);
  excavated += carveLine(grid, cols, rows, queenChamber.x, queenChamber.y, Math.floor(cols * 0.19), Math.floor(rows * 0.78), 1.1, surfaceRow);

  // Seed brood eggs in Queen chamber
  let broodCount = 0;
  for (let dy = 1; dy <= 2; dy++) {
    for (let dx = -3; dx <= 3; dx += 2) {
      const bx = queenChamber.x + dx;
      const by = queenChamber.y + dy;
      if (inBounds(cols, rows, bx, by) && grid[idxOf(cols, bx, by)] === CELL_TUNNEL) {
        grid[idxOf(cols, bx, by)] = CELL_BROOD;
        broodCount++;
      }
    }
  }

  // Seed initial stored food in pantry
  let foodStored = 0;
  for (let dx = -2; dx <= 2; dx += 2) {
    const fx = pantryChamber.x + dx;
    const fy = pantryChamber.y + 1;
    if (inBounds(cols, rows, fx, fy) && grid[idxOf(cols, fx, fy)] === CELL_TUNNEL) {
      grid[idxOf(cols, fx, fy)] = CELL_FOOD;
      foodStored++;
    }
  }

  const colonySize = clamp(Math.round(params.colonySize || 42), 12, 90);
  const ants = [];

  // 1 Queen in the brood chamber
  ants.push({
    id: 0,
    role: 'queen',
    x: queenChamber.x,
    y: queenChamber.y - 0.3,
    angle: 0,
    speed: 1.8,
    legPhase: 0,
    state: 'idle',
    carrying: null,
    targetX: queenChamber.x + 2,
    targetY: queenChamber.y,
    timer: 0,
    digHeadingX: 1,
    digHeadingY: 0.4
  });

  // Spawn workers distributed across tunnels and surface
  const spawnPoints = [
    { x: entranceX, y: surfaceRow + 2 },
    { x: entrance2X, y: surfaceRow + 2 },
    { x: junctionX, y: junctionY },
    { x: queenChamber.x, y: queenChamber.y },
    { x: pantryChamber.x, y: pantryChamber.y },
    { x: Math.floor(cols * 0.80), y: Math.floor(rows * 0.72) },
    { x: Math.floor(cols * 0.19), y: Math.floor(rows * 0.78) }
  ];

  for (let i = 1; i < colonySize; i++) {
    const r = i / colonySize;
    const role = r < 0.56 ? 'digger' : r < 0.82 ? 'forager' : 'nurse';
    const sp = spawnPoints[i % spawnPoints.length];
    const digDir = (i % 2 === 0 ? 1 : -1) * (0.6 + Math.random() * 0.5);
    ants.push({
      id: i,
      role,
      x: sp.x + (Math.random() - 0.5) * 2,
      y: sp.y + (Math.random() - 0.5) * 1.5,
      angle: Math.random() * Math.PI * 2,
      speed: 6.5 + Math.random() * 3.5,
      legPhase: Math.random() * Math.PI * 2,
      state: role === 'forager' ? 'seek_food' : role === 'nurse' ? 'tend_brood' : 'seek_dig',
      carrying: null,
      targetX: sp.x,
      targetY: sp.y,
      timer: Math.random() * 2,
      digHeadingX: digDir,
      digHeadingY: 0.25 + Math.random() * 0.55
    });
  }

  const state = {
    cols,
    rows,
    surfaceRow,
    grid,
    seed,
    initialSand: Math.max(1, initialSand),
    excavated,
    grainsHauled: 0,
    foodStored,
    broodCount,
    chambers: 2,
    entrances: [entranceX, entrance2X],
    junction: { x: junctionX, y: junctionY },
    queenChamber,
    pantryChamber,
    surfaceFood: [],
    ants,
    time: 0,
    foodSpawnTimer: 0,
    windmillAngle: 0,
    sandDirty: true,
    resetFade: 0
  };

  // Seed small starter anthill mounds near both entrances
  for (let i = 0; i < 10; i++) {
    depositSurfaceMound(state, entranceX + (i % 2 === 0 ? 3 : -3));
  }
  for (let i = 0; i < 6; i++) {
    depositSurfaceMound(state, entrance2X + (i % 2 === 0 ? 2 : -2));
  }

  // Drop a few starter surface food crumbs
  for (let i = 0; i < 5; i++) {
    spawnSurfaceFood(state);
  }

  return state;
}

function isWalkable(cell) {
  return cell === CELL_TUNNEL || cell === CELL_AIR || cell === CELL_BROOD || cell === CELL_FOOD;
}

function moveAntToward(ant, tx, ty, stepDist, state) {
  const { cols, rows, grid, surfaceRow } = state;
  const dx = tx - ant.x;
  const dy = ty - ant.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.001) return true;

  const move = Math.min(stepDist, dist);
  const nx = ant.x + (dx / dist) * move;
  const ny = ant.y + (dy / dist) * move;
  const gx = clamp(Math.round(nx), 1, cols - 2);
  const gy = clamp(Math.round(ny), 2, rows - 2);

  // Prevent ants from flying high into the air above the ground
  const cell = grid[idxOf(cols, gx, gy)];
  if (gy < surfaceRow - 4) {
    ant.y = Math.max(ant.y, surfaceRow - 2);
    return false;
  }

  if (isWalkable(cell) || gy <= surfaceRow) {
    ant.x = clamp(nx, 2, cols - 3);
    ant.y = clamp(ny, surfaceRow - 3, rows - 3);
    ant.angle = Math.atan2(dy, dx);
    ant.legPhase += move * 3.8;
    return dist <= stepDist * 1.25;
  }

  // Try sliding along a nearby walkable tunnel cell
  let best = null;
  let bestScore = Infinity;
  const cx = clamp(Math.round(ant.x), 1, cols - 2);
  const cy = clamp(Math.round(ant.y), 2, rows - 2);
  for (let i = 0; i < DIRS_8.length; i++) {
    const sx = cx + DIRS_8[i][0];
    const sy = cy + DIRS_8[i][1];
    if (!inBounds(cols, rows, sx, sy) || sy < surfaceRow - 3) continue;
    const sc = grid[idxOf(cols, sx, sy)];
    if (isWalkable(sc)) {
      const score = Math.hypot(tx - sx, ty - sy);
      if (score < bestScore) {
        bestScore = score;
        best = { x: sx, y: sy };
      }
    }
  }

  if (best) {
    const sdx = best.x - ant.x;
    const sdy = best.y - ant.y;
    const sdist = Math.max(0.001, Math.hypot(sdx, sdy));
    ant.x = clamp(ant.x + (sdx / sdist) * move, 2, cols - 3);
    ant.y = clamp(ant.y + (sdy / sdist) * move, surfaceRow - 3, rows - 3);
    ant.angle = Math.atan2(sdy, sdx);
    ant.legPhase += move * 3.8;
  } else {
    // Nudge toward nearest tunnel cell if trapped
    ant.x += (Math.random() - 0.5) * 0.5;
    ant.y += (Math.random() - 0.5) * 0.5;
  }
  return false;
}

function findNearestSandNeighbor(state, gx, gy, headingX, headingY) {
  const { cols, rows, grid, surfaceRow } = state;
  let best = null;
  let bestScore = -Infinity;

  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = gx + dx;
      const ny = gy + dy;
      if (nx < 4 || nx >= cols - 4 || ny < surfaceRow + 4 || ny >= rows - 4) continue;
      if (grid[idxOf(cols, nx, ny)] !== CELL_SAND) continue;

      // Prefer sand aligned with the ant's dig heading so tunnels branch cleanly
      const len = Math.hypot(dx, dy);
      const dot = (dx * headingX + dy * headingY) / len;
      const score = dot * 1.4 - len * 0.35 + (Math.random() - 0.5) * 0.45;
      if (score > bestScore) {
        bestScore = score;
        best = { x: nx, y: ny };
      }
    }
  }
  return best;
}

function findSurfaceY(state, x) {
  const { cols, rows, grid, surfaceRow } = state;
  const cx = clamp(Math.round(x), 2, cols - 3);
  for (let y = Math.max(2, surfaceRow - 8); y < Math.min(rows - 2, surfaceRow + 5); y++) {
    const c = grid[idxOf(cols, cx, y)];
    if (c === CELL_SAND || c === CELL_MOUND) {
      return Math.max(2, y - 1);
    }
  }
  return surfaceRow - 1;
}

/**
 * Advances the Ant Farm colony simulation by `dt` seconds.
 */
export function stepAntFarm(state, dt, params = {}) {
  const safeDt = clamp(dt || 0.016, 0.001, 0.08);
  const digSpeed = clamp(params.digSpeed ?? 1.0, 0.3, 3.0);
  const targetColony = clamp(Math.round(params.colonySize || 42), 12, 90);

  state.time += safeDt;
  state.windmillAngle += safeDt * 1.15;

  // Dynamically resize worker count if user adjusts slider
  while (state.ants.length < targetColony) {
    const i = state.ants.length;
    const role = i % 3 === 0 ? 'forager' : i % 5 === 0 ? 'nurse' : 'digger';
    state.ants.push({
      id: i,
      role,
      x: state.entrances[0],
      y: state.surfaceRow + 1,
      angle: Math.PI / 2,
      speed: 6.5 + Math.random() * 3.5,
      legPhase: Math.random() * Math.PI * 2,
      state: role === 'forager' ? 'seek_food' : role === 'nurse' ? 'tend_brood' : 'seek_dig',
      carrying: null,
      targetX: state.junction.x,
      targetY: state.junction.y,
      timer: 0,
      digHeadingX: (Math.random() - 0.5) * 1.8,
      digHeadingY: 0.3 + Math.random() * 0.5
    });
  }
  if (state.ants.length > targetColony) {
    state.ants.length = targetColony;
  }

  // Periodically drop fresh food crumbs onto the surface
  state.foodSpawnTimer += safeDt;
  if (state.foodSpawnTimer > 5.5 && state.surfaceFood.length < 10) {
    state.foodSpawnTimer = 0;
    spawnSurfaceFood(state);
  }

  const { cols, rows, grid, surfaceRow, entrances, queenChamber, pantryChamber } = state;

  for (let i = 0; i < state.ants.length; i++) {
    const ant = state.ants[i];
    const stepDist = ant.speed * digSpeed * safeDt;
    ant.timer -= safeDt;

    if (ant.role === 'queen') {
      if (ant.timer <= 0) {
        ant.targetX = queenChamber.x + (Math.random() - 0.5) * 7;
        ant.targetY = queenChamber.y + (Math.random() - 0.5) * 2.5;
        ant.timer = 2.5 + Math.random() * 3.0;
        if (state.broodCount < 14 && Math.random() < 0.35) {
          const bx = clamp(Math.round(ant.x + (Math.random() - 0.5) * 2), 3, cols - 4);
          const by = clamp(Math.round(ant.y + 1), surfaceRow + 4, rows - 4);
          if (grid[idxOf(cols, bx, by)] === CELL_TUNNEL) {
            grid[idxOf(cols, bx, by)] = CELL_BROOD;
            state.broodCount++;
            state.sandDirty = true;
          }
        }
      }
      moveAntToward(ant, ant.targetX, ant.targetY, stepDist, state);
      continue;
    }

    if (ant.role === 'nurse') {
      if (ant.timer <= 0) {
        const patrolPantry = Math.random() < 0.25;
        const hub = patrolPantry ? pantryChamber : queenChamber;
        ant.targetX = hub.x + (Math.random() - 0.5) * 8;
        ant.targetY = hub.y + (Math.random() - 0.5) * 4;
        ant.timer = 1.6 + Math.random() * 2.4;
      }
      moveAntToward(ant, ant.targetX, ant.targetY, stepDist, state);
      continue;
    }

    if (ant.role === 'forager') {
      if (ant.state === 'seek_food') {
        if (state.surfaceFood.length > 0) {
          const crumb = state.surfaceFood[ant.id % state.surfaceFood.length];
          // Walk up through nearest entrance if underground
          if (ant.y > surfaceRow + 2) {
            const ex = Math.abs(ant.x - entrances[0]) < Math.abs(ant.x - entrances[1]) ? entrances[0] : entrances[1];
            moveAntToward(ant, ex, surfaceRow - 1, stepDist, state);
          } else {
            const arrived = moveAntToward(ant, crumb.x, findSurfaceY(state, crumb.x), stepDist, state);
            if (arrived) {
              const ci = idxOf(cols, crumb.x, crumb.y);
              if (grid[ci] === CELL_FOOD) {
                grid[ci] = CELL_AIR;
                state.sandDirty = true;
              }
              const idx = state.surfaceFood.indexOf(crumb);
              if (idx >= 0) state.surfaceFood.splice(idx, 1);
              ant.carrying = 'food';
              ant.state = 'haul_food';
            }
          }
        } else {
          // Patrol the surface waiting for crumbs
          if (ant.timer <= 0) {
            ant.targetX = 8 + Math.random() * (cols - 16);
            ant.targetY = findSurfaceY(state, ant.targetX);
            ant.timer = 2.0 + Math.random() * 2.5;
          }
          moveAntToward(ant, ant.targetX, ant.targetY, stepDist, state);
        }
      } else if (ant.state === 'haul_food') {
        if (ant.y < surfaceRow + 1) {
          const ex = entrances[0];
          const atEnt = moveAntToward(ant, ex, surfaceRow + 2, stepDist, state);
          if (atEnt) ant.y = surfaceRow + 2;
        } else {
          const arrived = moveAntToward(ant, pantryChamber.x, pantryChamber.y, stepDist, state);
          if (arrived) {
            // Deposit food crumb in pantry
            const fx = clamp(Math.round(pantryChamber.x + (Math.random() - 0.5) * 6), 4, cols - 5);
            const fy = clamp(Math.round(pantryChamber.y + 1), surfaceRow + 4, rows - 4);
            if (grid[idxOf(cols, fx, fy)] === CELL_TUNNEL) {
              grid[idxOf(cols, fx, fy)] = CELL_FOOD;
              state.sandDirty = true;
            }
            state.foodStored++;
            ant.carrying = null;
            ant.state = 'seek_food';
          }
        }
      }
      continue;
    }

    // Digger worker state machine
    if (ant.state === 'seek_dig') {
      const gx = clamp(Math.round(ant.x), 3, cols - 4);
      const gy = clamp(Math.round(ant.y), 3, rows - 4);

      if (gy < surfaceRow + 5) {
        // Head underground via one of the entrances
        const ex = (ant.id & 1) === 0 ? entrances[0] : entrances[1];
        moveAntToward(ant, ex, surfaceRow + 12, stepDist, state);
        continue;
      }

      const sandCell = findNearestSandNeighbor(state, gx, gy, ant.digHeadingX, ant.digHeadingY);
      if (sandCell) {
        // Excavate this sand cell and widen slightly so tunnels look natural
        const si = idxOf(cols, sandCell.x, sandCell.y);
        if (grid[si] === CELL_SAND) {
          grid[si] = CELL_TUNNEL;
          state.excavated++;
          state.sandDirty = true;

          // Occasionally carve a small rounded side-pocket chamber
          if (Math.random() < 0.032) {
            state.excavated += carveDisc(grid, cols, rows, sandCell.x, sandCell.y, 3.2, 2.1, surfaceRow + 3);
            state.chambers++;
          } else if (Math.random() < 0.45) {
            // Slight tunnel widening for smooth 2-3 cell wide galleries
            const wx = clamp(sandCell.x + (Math.random() < 0.5 ? 1 : -1), 4, cols - 5);
            const wi = idxOf(cols, wx, sandCell.y);
            if (grid[wi] === CELL_SAND) {
              grid[wi] = CELL_TUNNEL;
              state.excavated++;
            }
          }

          ant.x = sandCell.x;
          ant.y = sandCell.y;
          ant.carrying = 'sand';
          ant.state = 'haul_sand';

          // Drift digging heading slightly so tunnels curve organically
          ant.digHeadingX = clamp(ant.digHeadingX + (Math.random() - 0.5) * 0.45, -1.2, 1.2);
          ant.digHeadingY = clamp(ant.digHeadingY + (Math.random() - 0.45) * 0.35, -0.35, 0.95);
          if (ant.y > rows - 10) ant.digHeadingY = -0.3;
          if (ant.x < 12) ant.digHeadingX = Math.abs(ant.digHeadingX) + 0.4;
          if (ant.x > cols - 12) ant.digHeadingX = -Math.abs(ant.digHeadingX) - 0.4;
        }
      } else {
        // Wander deeper along existing tunnels looking for a sand face
        if (ant.timer <= 0) {
          ant.targetX = clamp(ant.x + ant.digHeadingX * 14 + (Math.random() - 0.5) * 10, 6, cols - 7);
          ant.targetY = clamp(ant.y + ant.digHeadingY * 10 + (Math.random() - 0.5) * 6, surfaceRow + 6, rows - 6);
          ant.timer = 1.4 + Math.random() * 1.5;
        }
        moveAntToward(ant, ant.targetX, ant.targetY, stepDist, state);
      }
    } else if (ant.state === 'haul_sand') {
      const ex = Math.abs(ant.x - entrances[0]) < Math.abs(ant.x - entrances[1]) ? entrances[0] : entrances[1];
      const dropX = ex + (ant.id % 2 === 0 ? 3 + (ant.id % 5) : -(3 + (ant.id % 5)));
      const targetY = ant.y > surfaceRow + 2 ? surfaceRow - 1 : findSurfaceY(state, dropX);
      const targetX = ant.y > surfaceRow + 2 ? ex : dropX;
      const arrived = moveAntToward(ant, targetX, targetY, stepDist * 1.05, state);
      if (arrived && ant.y <= surfaceRow + 1) {
        depositSurfaceMound(state, ant.x);
        ant.carrying = null;
        ant.state = 'seek_dig';
        // Pick a fresh deep target so the worker goes right back to work
        ant.targetX = clamp(ant.x + (Math.random() - 0.5) * 34, 8, cols - 9);
        ant.targetY = clamp(surfaceRow + 12 + Math.random() * (rows - surfaceRow - 18), surfaceRow + 8, rows - 6);
        ant.timer = 2.0;
      }
    }
  }

  // Auto-refresh colony once over 52% of the sand has been excavated
  const excavatedPct = state.excavated / state.initialSand;
  if (excavatedPct > 0.52) {
    const fresh = createAntFarmState(params);
    Object.assign(state, fresh);
  }
}

function drawScenery(ctx, theme, tankX, tankY, tankW, surfacePxY, windmillAngle) {
  const baseY = surfacePxY;
  ctx.save();

  if (theme.scenery === 'farm') {
    // Classic Uncle Milton's molded red barn, silo, spinning windmill, white fence & apple tree
    const barnW = Math.max(38, tankW * 0.095);
    const barnH = barnW * 0.72;
    const barnX = tankX + tankW * 0.11;
    const barnY = baseY - barnH;

    // Silo next to barn
    const siloW = barnW * 0.34;
    const siloH = barnH * 1.28;
    const siloX = barnX - siloW * 0.85;
    const siloY = baseY - siloH;
    ctx.fillStyle = '#d9d4c7';
    ctx.fillRect(siloX, siloY + siloW * 0.45, siloW, siloH - siloW * 0.45);
    ctx.fillStyle = '#a33529';
    ctx.beginPath();
    ctx.arc(siloX + siloW / 2, siloY + siloW * 0.45, siloW / 2, Math.PI, 0);
    ctx.fill();

    // Barn body
    ctx.fillStyle = '#b83227';
    ctx.fillRect(barnX, barnY + barnH * 0.32, barnW, barnH * 0.68);
    // Barn gambrel roof
    ctx.fillStyle = '#752019';
    ctx.beginPath();
    ctx.moveTo(barnX - 4, barnY + barnH * 0.35);
    ctx.lineTo(barnX + barnW * 0.2, barnY + barnH * 0.08);
    ctx.lineTo(barnX + barnW * 0.5, barnY);
    ctx.lineTo(barnX + barnW * 0.8, barnY + barnH * 0.08);
    ctx.lineTo(barnX + barnW + 4, barnY + barnH * 0.35);
    ctx.closePath();
    ctx.fill();
    // White barn door with X brace
    const doorW = barnW * 0.34;
    const doorH = barnH * 0.46;
    const doorX = barnX + (barnW - doorW) / 2;
    const doorY = baseY - doorH;
    ctx.strokeStyle = '#f5f2e6';
    ctx.lineWidth = Math.max(1.2, barnW * 0.03);
    ctx.strokeRect(doorX, doorY, doorW, doorH);
    ctx.beginPath();
    ctx.moveTo(doorX, doorY);
    ctx.lineTo(doorX + doorW, doorY + doorH);
    ctx.moveTo(doorX + doorW, doorY);
    ctx.lineTo(doorX, doorY + doorH);
    ctx.stroke();

    // White picket fence between barn and windmill
    const fenceStart = barnX + barnW + 10;
    const fenceEnd = tankX + tankW * 0.43;
    const fenceH = Math.max(10, barnH * 0.28);
    ctx.strokeStyle = 'rgba(248, 246, 236, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(fenceStart, baseY - fenceH * 0.7);
    ctx.lineTo(fenceEnd, baseY - fenceH * 0.7);
    ctx.moveTo(fenceStart, baseY - fenceH * 0.3);
    ctx.lineTo(fenceEnd, baseY - fenceH * 0.3);
    for (let fx = fenceStart; fx <= fenceEnd; fx += 9) {
      ctx.moveTo(fx, baseY);
      ctx.lineTo(fx, baseY - fenceH);
    }
    ctx.stroke();

    // Windmill on right side
    const wmX = tankX + tankW * 0.79;
    const wmH = barnH * 1.45;
    ctx.strokeStyle = '#7a8a80';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wmX - 10, baseY);
    ctx.lineTo(wmX - 2, baseY - wmH);
    ctx.moveTo(wmX + 10, baseY);
    ctx.lineTo(wmX + 2, baseY - wmH);
    ctx.moveTo(wmX - 8, baseY - wmH * 0.35);
    ctx.lineTo(wmX + 8, baseY - wmH * 0.35);
    ctx.moveTo(wmX - 5, baseY - wmH * 0.68);
    ctx.lineTo(wmX + 5, baseY - wmH * 0.68);
    ctx.stroke();

    // Spinning windmill blades
    const hubY = baseY - wmH;
    const bladeR = Math.max(14, barnW * 0.35);
    ctx.save();
    ctx.translate(wmX, hubY);
    ctx.rotate(windmillAngle);
    ctx.fillStyle = '#c8d4cc';
    for (let b = 0; b < 6; b++) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(bladeR, -3);
      ctx.lineTo(bladeR, 3);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Leafy tree on far right
    const treeX = tankX + tankW * 0.90;
    const treeH = barnH * 1.05;
    ctx.fillStyle = '#6b472a';
    ctx.fillRect(treeX - 3, baseY - treeH * 0.55, 6, treeH * 0.55);
    ctx.fillStyle = '#2e8b47';
    ctx.beginPath();
    ctx.arc(treeX, baseY - treeH * 0.75, treeH * 0.34, 0, Math.PI * 2);
    ctx.arc(treeX - treeH * 0.22, baseY - treeH * 0.58, treeH * 0.24, 0, Math.PI * 2);
    ctx.arc(treeX + treeH * 0.22, baseY - treeH * 0.58, treeH * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else if (theme.scenery === 'desert') {
    // Saguaro cacti and desert mesa silhouette
    ctx.fillStyle = 'rgba(176, 98, 52, 0.45)';
    ctx.beginPath();
    ctx.moveTo(tankX + tankW * 0.08, baseY);
    ctx.lineTo(tankX + tankW * 0.14, baseY - 38);
    ctx.lineTo(tankX + tankW * 0.29, baseY - 38);
    ctx.lineTo(tankX + tankW * 0.35, baseY);
    ctx.closePath();
    ctx.fill();

    const cacti = [0.16, 0.78, 0.88];
    ctx.strokeStyle = '#3d7a47';
    ctx.lineCap = 'round';
    cacti.forEach((frac, idx) => {
      const cx = tankX + tankW * frac;
      const ch = 26 + (idx % 2) * 14;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(cx, baseY);
      ctx.lineTo(cx, baseY - ch);
      ctx.moveTo(cx, baseY - ch * 0.55);
      ctx.lineTo(cx - 9, baseY - ch * 0.55);
      ctx.lineTo(cx - 9, baseY - ch * 0.82);
      ctx.moveTo(cx, baseY - ch * 0.42);
      ctx.lineTo(cx + 9, baseY - ch * 0.42);
      ctx.lineTo(cx + 9, baseY - ch * 0.72);
      ctx.stroke();
    });
  } else if (theme.scenery === 'space') {
    // Starfield and subtle orbital grid lines in the upper air chamber
    ctx.fillStyle = 'rgba(155, 220, 255, 0.65)';
    for (let s = 0; s < 26; s++) {
      const sx = tankX + hash2D(s, 11, 77) * tankW;
      const sy = tankY + 8 + hash2D(s, 29, 77) * Math.max(10, surfacePxY - tankY - 14);
      const r = 0.8 + hash2D(s, 43, 77) * 1.4;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme.scenery === 'woodland') {
    // Pine trees along the forest floor
    const pines = [0.1, 0.17, 0.77, 0.85, 0.92];
    pines.forEach((frac, idx) => {
      const px = tankX + tankW * frac;
      const ph = 32 + (idx % 3) * 12;
      ctx.fillStyle = '#4e331e';
      ctx.fillRect(px - 2.5, baseY - 10, 5, 10);
      ctx.fillStyle = idx % 2 === 0 ? '#275938' : '#316e45';
      for (let tier = 0; tier < 3; tier++) {
        const ty = baseY - 8 - tier * (ph * 0.26);
        const tw = (16 - tier * 3.5);
        ctx.beginPath();
        ctx.moveTo(px - tw, ty);
        ctx.lineTo(px, ty - ph * 0.38);
        ctx.lineTo(px + tw, ty);
        ctx.closePath();
        ctx.fill();
      }
    });
  }

  ctx.restore();
}

function drawAnt(ctx, ant, theme, tankX, tankY, cellW, cellH) {
  const px = tankX + (ant.x + 0.5) * cellW;
  const py = tankY + (ant.y + 0.5) * cellH;
  const isQueen = ant.role === 'queen';
  const scale = Math.max(0.7, Math.min(cellW, cellH) * (isQueen ? 0.24 : 0.145));

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(ant.angle);

  // Subtle shadow behind ant on the glass/sand
  ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
  ctx.beginPath();
  ctx.ellipse(0, scale * 1.2, scale * 4.2, scale * 1.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Animated 6 legs (tripod gait)
  const stride = Math.sin(ant.legPhase) * scale * 1.3;
  ctx.strokeStyle = theme.antBody;
  ctx.lineWidth = Math.max(0.9, scale * 0.42);
  ctx.beginPath();
  const legOffsets = [-1.2, 0.2, 1.5];
  for (let l = 0; l < 3; l++) {
    const ox = legOffsets[l] * scale;
    const swing = l === 1 ? -stride : stride;
    // Upper side leg
    ctx.moveTo(ox, 0);
    ctx.lineTo(ox + swing * 0.5, -scale * 2.5);
    ctx.lineTo(ox + swing, -scale * 3.6);
    // Lower side leg
    ctx.moveTo(ox, 0);
    ctx.lineTo(ox - swing * 0.5, scale * 2.5);
    ctx.lineTo(ox - swing, scale * 3.6);
  }
  ctx.stroke();

  // Abdomen (gaster)
  ctx.fillStyle = isQueen ? theme.queenBody : theme.antBody;
  ctx.beginPath();
  ctx.ellipse(-scale * 2.7, 0, scale * (isQueen ? 2.4 : 1.7), scale * (isQueen ? 1.45 : 1.05), 0, 0, Math.PI * 2);
  ctx.fill();

  // Thorax
  ctx.fillStyle = theme.antAccent;
  ctx.beginPath();
  ctx.ellipse(0, 0, scale * 1.25, scale * 0.85, 0, 0, Math.PI * 2);
  ctx.fill();

  // Head
  ctx.fillStyle = theme.antBody;
  ctx.beginPath();
  ctx.ellipse(scale * 2.1, 0, scale * 1.05, scale * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Antennae
  const twitch = Math.sin(ant.legPhase * 0.7) * scale * 0.4;
  ctx.strokeStyle = theme.antBody;
  ctx.lineWidth = Math.max(0.7, scale * 0.3);
  ctx.beginPath();
  ctx.moveTo(scale * 2.8, -scale * 0.4);
  ctx.quadraticCurveTo(scale * 4.0, -scale * 1.6 + twitch, scale * 4.8, -scale * 1.3 + twitch);
  ctx.moveTo(scale * 2.8, scale * 0.4);
  ctx.quadraticCurveTo(scale * 4.0, scale * 1.6 - twitch, scale * 4.8, scale * 1.3 - twitch);
  ctx.stroke();

  // Carried cargo (sand grain or food crumb in mandibles)
  if (ant.carrying === 'sand') {
    ctx.fillStyle = theme.moundColor;
    ctx.beginPath();
    ctx.arc(scale * 3.6, 0, scale * 0.95, 0, Math.PI * 2);
    ctx.fill();
  } else if (ant.carrying === 'food') {
    ctx.fillStyle = theme.foodColor;
    ctx.beginPath();
    ctx.arc(scale * 3.6, 0, scale * 1.05, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Creates the Ant Farm screensaver instance conforming to WScreenSavers' native saver contract.
 */
export function createAntFarm(canvas, getParams) {
  const ctx = canvas.getContext('2d');
  let width = canvas.width || 1280;
  let height = canvas.height || 720;

  let state = createAntFarmState(getParams ? getParams() : {});
  let lastThemeKey = (getParams && getParams().habitatTheme) || 'classic_green';

  // Offscreen buffer for the sand/tunnel grid so we only repaint cells when modified
  let sandBuffer = null;
  let sandCtx = null;
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    try {
      sandBuffer = document.createElement('canvas');
      sandBuffer.width = state.cols * 4;
      sandBuffer.height = state.rows * 4;
      sandCtx = sandBuffer.getContext('2d');
    } catch {
      sandBuffer = null;
      sandCtx = null;
    }
  }

  function renderSandLayer(targetCtx, ox, oy, cellW, cellH, theme) {
    const { cols, rows, grid, seed, surfaceRow } = state;
    const strataCount = theme.sandPalette.length;

    for (let y = 0; y < rows; y++) {
      const depthFrac = clamp((y - surfaceRow) / Math.max(1, rows - surfaceRow), 0, 0.999);
      const strataIdx = Math.floor(depthFrac * strataCount);
      const baseSand = theme.sandPalette[strataIdx];

      for (let x = 0; x < cols; x++) {
        const cell = grid[idxOf(cols, x, y)];
        if (cell === CELL_AIR) continue;

        const px = ox + x * cellW;
        const py = oy + y * cellH;

        if (cell === CELL_SAND) {
          const n = hash2D(x, y, seed);
          if (n > 0.93) {
            targetCtx.fillStyle = theme.pebbleLight;
          } else if (n < 0.07) {
            targetCtx.fillStyle = theme.pebbleDark;
          } else {
            targetCtx.fillStyle = baseSand;
          }
          targetCtx.fillRect(px, py, cellW + 0.4, cellH + 0.4);
        } else if (cell === CELL_MOUND) {
          targetCtx.fillStyle = hash2D(x, y, seed + 5) > 0.5 ? theme.moundColor : theme.pebbleLight;
          targetCtx.fillRect(px, py, cellW + 0.4, cellH + 0.4);
        } else if (cell === CELL_TUNNEL) {
          // Check if adjacent to intact sand for subtle inner tunnel rim shading
          const edge =
            (x > 0 && grid[idxOf(cols, x - 1, y)] === CELL_SAND) ||
            (x < cols - 1 && grid[idxOf(cols, x + 1, y)] === CELL_SAND) ||
            (y > 0 && grid[idxOf(cols, x, y - 1)] === CELL_SAND) ||
            (y < rows - 1 && grid[idxOf(cols, x, y + 1)] === CELL_SAND);
          targetCtx.fillStyle = edge ? theme.tunnelWall : theme.tunnelBack;
          targetCtx.fillRect(px, py, cellW + 0.4, cellH + 0.4);
        } else if (cell === CELL_FOOD) {
          targetCtx.fillStyle = y > surfaceRow ? theme.tunnelBack : 'rgba(0,0,0,0)';
          if (y > surfaceRow) targetCtx.fillRect(px, py, cellW + 0.4, cellH + 0.4);
          targetCtx.fillStyle = theme.foodColor;
          targetCtx.beginPath();
          targetCtx.arc(px + cellW * 0.5, py + cellH * 0.5, Math.max(1.2, Math.min(cellW, cellH) * 0.45), 0, Math.PI * 2);
          targetCtx.fill();
        } else if (cell === CELL_BROOD) {
          targetCtx.fillStyle = theme.tunnelBack;
          targetCtx.fillRect(px, py, cellW + 0.4, cellH + 0.4);
          targetCtx.fillStyle = theme.broodColor;
          targetCtx.beginPath();
          targetCtx.ellipse(
            px + cellW * 0.5,
            py + cellH * 0.5,
            Math.max(1.4, cellW * 0.44),
            Math.max(1.0, cellH * 0.32),
            0.3,
            0,
            Math.PI * 2
          );
          targetCtx.fill();
        }
      }
    }
  }

  function resize(newW, newH) {
    width = newW || canvas.width || 1280;
    height = newH || canvas.height || 720;
    state.sandDirty = true;
  }

  function render(dt) {
    if (!ctx) return;
    const params = getParams ? getParams() : {};
    const themeKey = params.habitatTheme || 'classic_green';
    const theme = HABITAT_THEMES[themeKey] || HABITAT_THEMES.classic_green;
    const showFarmhouse = params.showFarmhouse !== false;
    const showHud = params.showHud !== false;

    if (themeKey !== lastThemeKey) {
      lastThemeKey = themeKey;
      state.sandDirty = true;
    }

    stepAntFarm(state, dt, params);

    // 1. Ambient room backdrop & tabletop desk
    const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
    bgGrad.addColorStop(0, theme.backdropTop);
    bgGrad.addColorStop(1, theme.backdropBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, width, height);

    // Habitat dimensions (centered classic wide tabletop proportion)
    const padX = Math.max(24, width * 0.055);
    const padY = Math.max(24, height * 0.065);
    const maxW = width - padX * 2;
    const maxH = height - padY * 2;
    const aspect = 1.68;
    let frameW = maxW;
    let frameH = frameW / aspect;
    if (frameH > maxH) {
      frameH = maxH;
      frameW = frameH * aspect;
    }
    const frameX = (width - frameW) / 2;
    const frameY = (height - frameH) / 2;
    const border = Math.max(12, Math.min(26, frameW * 0.02));
    const lidH = Math.max(18, border * 1.45);

    // Desk surface underneath habitat
    ctx.fillStyle = theme.deskColor;
    ctx.fillRect(0, frameY + frameH - 6, width, height - (frameY + frameH - 6));

    // Soft drop shadow on desk
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(frameX - 10, frameY + frameH - 2, frameW + 20, 12);

    // 2. Classic molded plastic/wood outer habitat frame
    ctx.fillStyle = theme.frameShadow;
    ctx.fillRect(frameX - 3, frameY - 3, frameW + 6, frameH + 6);
    ctx.fillStyle = theme.frameOuter;
    ctx.fillRect(frameX, frameY, frameW, frameH);
    ctx.fillStyle = theme.frameInner;
    ctx.fillRect(frameX + 4, frameY + 4, frameW - 8, frameH - 8);

    // Top vented lid & retro nameplate
    ctx.fillStyle = theme.lidColor;
    ctx.fillRect(frameX - 4, frameY - 4, frameW + 8, lidH + 4);
    ctx.fillStyle = theme.frameHighlight;
    ctx.fillRect(frameX - 4, frameY - 4, frameW + 8, 3);

    // Air vent slots along top lid
    ctx.fillStyle = theme.frameShadow;
    const ventCount = 12;
    for (let v = 0; v < ventCount; v++) {
      const vx = frameX + frameW * 0.08 + (v / (ventCount - 1)) * (frameW * 0.28);
      ctx.fillRect(vx, frameY + lidH * 0.32, 6, 4);
      const vx2 = frameX + frameW * 0.64 + (v / (ventCount - 1)) * (frameW * 0.28);
      ctx.fillRect(vx2, frameY + lidH * 0.32, 6, 4);
    }

    // Embossed center nameplate
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.font = `bold ${Math.max(10, Math.round(lidH * 0.48))}px monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ANT FARM', frameX + frameW / 2, frameY + lidH * 0.48);

    // Inner glass viewing window coordinates
    const tankX = frameX + border;
    const tankY = frameY + lidH + 2;
    const tankW = frameW - border * 2;
    const tankH = frameH - lidH - border - 2;
    const cellW = tankW / state.cols;
    const cellH = tankH / state.rows;
    const surfacePxY = tankY + state.surfaceRow * cellH;

    // 3. Tank sky / upper air chamber backdrop
    ctx.save();
    ctx.beginPath();
    ctx.rect(tankX, tankY, tankW, tankH);
    ctx.clip();

    const skyGrad = ctx.createLinearGradient(0, tankY, 0, surfacePxY + 20);
    skyGrad.addColorStop(0, theme.skyTop);
    skyGrad.addColorStop(1, theme.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(tankX, tankY, tankW, tankH);

    // 4. Miniature surface scenery (barn, silo, windmill, fence, trees)
    if (showFarmhouse) {
      drawScenery(ctx, theme, tankX, tankY, tankW, surfacePxY, state.windmillAngle);
    }

    // 5. Stratified sand, tunnels, surface mounds, food & brood
    if (sandCtx && sandBuffer) {
      if (state.sandDirty) {
        sandCtx.clearRect(0, 0, sandBuffer.width, sandBuffer.height);
        renderSandLayer(sandCtx, 0, 0, sandBuffer.width / state.cols, sandBuffer.height / state.rows, theme);
        state.sandDirty = false;
      }
      ctx.drawImage(sandBuffer, tankX, tankY, tankW, tankH);
    } else {
      renderSandLayer(ctx, tankX, tankY, cellW, cellH, theme);
      state.sandDirty = false;
    }

    // Optional soft glow for Space Nutrient Gel theme
    if (theme.gelGlow) {
      const glow = ctx.createRadialGradient(
        tankX + tankW * 0.5,
        tankY + tankH * 0.6,
        tankW * 0.08,
        tankX + tankW * 0.5,
        tankY + tankH * 0.6,
        tankW * 0.65
      );
      glow.addColorStop(0, 'rgba(60, 185, 255, 0.14)');
      glow.addColorStop(1, 'rgba(0, 20, 45, 0.25)');
      ctx.fillStyle = glow;
      ctx.fillRect(tankX, tankY, tankW, tankH);
    }

    // 6. Animated ants (workers + queen)
    for (let i = 0; i < state.ants.length; i++) {
      drawAnt(ctx, state.ants[i], theme, tankX, tankY, cellW, cellH);
    }

    // 7. Acrylic glass reflection sheen & inner vignette
    const sheen = ctx.createLinearGradient(tankX, tankY, tankX + tankW, tankY + tankH);
    sheen.addColorStop(0.0, 'rgba(255, 255, 255, 0.10)');
    sheen.addColorStop(0.18, 'rgba(255, 255, 255, 0.02)');
    sheen.addColorStop(0.24, 'rgba(255, 255, 255, 0.08)');
    sheen.addColorStop(0.30, 'rgba(255, 255, 255, 0.00)');
    sheen.addColorStop(1.0, 'rgba(0, 0, 0, 0.14)');
    ctx.fillStyle = sheen;
    ctx.fillRect(tankX, tankY, tankW, tankH);

    // Inner glass frame shadow
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.lineWidth = 4;
    ctx.strokeRect(tankX, tankY, tankW, tankH);

    ctx.restore();

    // 8. Optional subtle colony telemetry HUD
    if (showHud) {
      const pct = Math.min(100, Math.round((state.excavated / state.initialSand) * 100));
      const hudX = frameX + border + 10;
      const hudY = frameY + frameH - border - 40;
      const hudText = `${theme.name}  |  Colony: ${state.ants.length}  |  Excavated: ${pct}%  |  Grains: ${state.grainsHauled}  |  Food: ${state.foodStored}`;
      ctx.save();
      ctx.font = '12px monospace';
      const tw = Math.min(tankW - 20, ctx.measureText(hudText).width + 20);
      ctx.fillStyle = 'rgba(8, 12, 10, 0.68)';
      ctx.fillRect(hudX, hudY, tw, 28);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1;
      ctx.strokeRect(hudX, hudY, tw, 28);
      ctx.fillStyle = 'rgba(235, 245, 238, 0.9)';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(hudText, hudX + 10, hudY + 14);
      ctx.restore();
    }
  }

  function destroy() {
    sandBuffer = null;
    sandCtx = null;
  }

  return { resize, destroy, render };
}
