import type { InteractableState, RoomId, Vec2 } from './types';

export const TILE_SIZE = 2.0;
export const GRID_COLS = 17;
export const GRID_ROWS = 16;

/**
 * '#' = Solid wall
 * '.' = Open floor
 * 'D' = Interior hinged doorway
 * 'E' = Front Exit Door (barred with planks, padlock, master lock)
 */
export const MANSION_LAYOUT: readonly string[] = [
  '#################', // r=0 North outer wall
  '#.....#...#.....#', // r=1 Bedroom | North Hall | Library
  '#...............#', // r=2 Open 2-tile doorway (c=6, c=10)
  '#...............#', // r=3 Open 2-tile doorway (c=6, c=10)
  '#.....#...#.....#', // r=4
  '###..##...##..###', // r=5 Loop corridors (c=3..4 and c=12..13)
  '#.....#...#.....#', // r=6 Parlor | Central Hall | Kitchen
  '#.....D...D.....#', // r=7 Hinged doorways (c=6, c=10)
  '#...............#', // r=8 Open doorway lane
  '#.....#...#.....#', // r=9
  '###..##...##..###', // r=10 Loop corridors (c=3..4 and c=12..13)
  '#.....#...#.....#', // r=11 Spider Cellar | South Foyer | Workshop
  '#...............#', // r=12 Open doorway lane
  '#...............#', // r=13 Open doorway lane
  '#.....#...#.....#', // r=14
  '########E########', // r=15 South outer wall with Exit Door at c=8
];

export interface Aabb2D {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export function gridToWorld(col: number, row: number): Vec2 {
  return {
    x: (col - (GRID_COLS - 1) / 2) * TILE_SIZE,
    z: (row - (GRID_ROWS - 1) / 2) * TILE_SIZE,
  };
}

export function worldToGrid(x: number, z: number): { col: number; row: number } {
  return {
    col: Math.round(x / TILE_SIZE + (GRID_COLS - 1) / 2),
    row: Math.round(z / TILE_SIZE + (GRID_ROWS - 1) / 2),
  };
}

export function getCell(col: number, row: number): string {
  if (row < 0 || row >= GRID_ROWS || col < 0 || col >= GRID_COLS) {
    return '#';
  }
  return MANSION_LAYOUT[row][col];
}

export function isWallCell(col: number, row: number): boolean {
  const cell = getCell(col, row);
  return cell === '#' || cell === 'E';
}

export function isWalkableCell(col: number, row: number): boolean {
  const cell = getCell(col, row);
  return cell === '.' || cell === 'D';
}

export function getRoomAtWorld(x: number, z: number): RoomId {
  const { col, row } = worldToGrid(x, z);
  if (col >= 7 && col <= 9) return 'hallway';
  if (row <= 4) {
    return col <= 5 ? 'bedroom' : 'library';
  }
  if (row <= 9) {
    return col <= 5 ? 'parlor' : 'kitchen';
  }
  return col <= 5 ? 'cellar' : 'workshop';
}

export function buildWallColliders(): Aabb2D[] {
  const colliders: Aabb2D[] = [];
  const half = TILE_SIZE * 0.5;
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const cell = MANSION_LAYOUT[r][c];
      if (cell === '#' || cell === 'E') {
        const center = gridToWorld(c, r);
        colliders.push({
          minX: center.x - half,
          maxX: center.x + half,
          minZ: center.z - half,
          maxZ: center.z + half,
        });
      }
    }
  }
  return colliders;
}

export const WALL_COLLIDERS: readonly Aabb2D[] = buildWallColliders();

export const PLAYER_SPAWN: Vec2 = gridToWorld(2.5, 2.5);
export const PLAYER_SPAWN_YAW = -Math.PI / 2; // Facing +X (East) toward doorway and hallway

export const GRANNY_SPAWN: Vec2 = gridToWorld(8, 12);
export const GRANDPA_SPAWN: Vec2 = gridToWorld(13, 3.5);
export const SPIDER_SPAWN: Vec2 = gridToWorld(2.5, 13);

export const PATROL_WAYPOINTS: readonly Vec2[] = [
  gridToWorld(8, 13), // South Exit Foyer
  gridToWorld(8, 8),  // Central Hall
  gridToWorld(13, 8), // Kitchen
  gridToWorld(13, 2.5), // Library
  gridToWorld(8, 2.5),  // North Hall
  gridToWorld(3, 8),  // Fireplace Parlor
  gridToWorld(3, 13), // Spider Cellar
  gridToWorld(13, 13), // Workshop
];

export const GRANDPA_PATROL_WAYPOINTS: readonly Vec2[] = [
  gridToWorld(13, 2.5), // Library
  gridToWorld(8, 2.5),  // North Hall
  gridToWorld(8, 8),    // Central Hall
  gridToWorld(3, 8),    // Parlor
  gridToWorld(8, 12.5), // South Foyer
  gridToWorld(13, 8),   // Kitchen
];

export function createInitialInteractables(): InteractableState[] {
  const exitPos = gridToWorld(8, 14.55);
  return [
    // Key escape items (3 core items + 2 distraction/stun tools)
    {
      id: 'item_hammer',
      kind: 'item',
      label: 'Rusty Hammer',
      ...gridToWorld(13.8, 13.6), // Workshop table
      room: 'workshop',
      itemId: 'hammer',
      collected: false,
    },
    {
      id: 'item_padlock_key',
      kind: 'item',
      label: 'Padlock Key',
      ...gridToWorld(1.8, 13.6), // Guarded inside Spider Cellar
      room: 'cellar',
      itemId: 'padlock_key',
      collected: false,
    },
    {
      id: 'item_pepper_kitchen',
      kind: 'item',
      label: 'Pepper Jar',
      ...gridToWorld(13.5, 8.2), // Kitchen counter
      room: 'kitchen',
      itemId: 'stun_pepper',
      collected: false,
    },
    {
      id: 'drawer_library',
      kind: 'drawer',
      label: 'Antique Desk Drawer',
      ...gridToWorld(14.3, 1.8),
      room: 'library',
      opened: false,
      containedItem: 'master_key',
    },
    {
      id: 'drawer_parlor',
      kind: 'drawer',
      label: 'Oak Sideboard',
      ...gridToWorld(1.7, 6.8),
      room: 'parlor',
      opened: false,
      containedItem: 'vase',
    },
    {
      id: 'item_vase_bedroom',
      kind: 'item',
      label: 'Cracked Urn',
      ...gridToWorld(4.3, 1.6),
      room: 'bedroom',
      itemId: 'vase',
      collected: false,
    },
    // Hiding spots (Wardrobes / Beds)
    {
      id: 'hide_bedroom',
      kind: 'hiding',
      label: 'Oak Wardrobe',
      ...gridToWorld(1.6, 1.5),
      room: 'bedroom',
    },
    {
      id: 'hide_kitchen',
      kind: 'hiding',
      label: 'Pantry Closet',
      ...gridToWorld(14.4, 6.6),
      room: 'kitchen',
    },
    {
      id: 'hide_workshop',
      kind: 'hiding',
      label: 'Storage Locker',
      ...gridToWorld(14.4, 11.6),
      room: 'workshop',
    },
    // Locked Front Exit Door
    {
      id: 'front_exit_door',
      kind: 'exit_door',
      label: 'Front Exit Door',
      x: exitPos.x,
      z: exitPos.z,
      room: 'hallway',
    },
  ];
}

/**
 * Resolves circle vs AABB collisions against walls and closed exit door.
 * Uses iterative push-out so sliding along walls is smooth.
 */
export function resolveCircleWallCollision(
  x: number,
  z: number,
  radius: number,
  colliders: readonly Aabb2D[] = WALL_COLLIDERS,
): Vec2 {
  let outX = x;
  let outZ = z;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < colliders.length; i++) {
      const box = colliders[i];
      const closestX = Math.max(box.minX, Math.min(outX, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(outZ, box.maxZ));
      const dx = outX - closestX;
      const dz = outZ - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        const dist = Math.sqrt(distSq);
        if (dist > 1e-6) {
          const push = radius - dist;
          outX += (dx / dist) * push;
          outZ += (dz / dist) * push;
        } else {
          // Center inside AABB: push out along shallowest axis
          const left = outX - box.minX;
          const right = box.maxX - outX;
          const top = outZ - box.minZ;
          const bottom = box.maxZ - outZ;
          const minPen = Math.min(left, right, top, bottom);
          if (minPen === left) outX = box.minX - radius;
          else if (minPen === right) outX = box.maxX + radius;
          else if (minPen === top) outZ = box.minZ - radius;
          else outZ = box.maxZ + radius;
        }
      }
    }
  }

  return { x: outX, z: outZ };
}

/**
 * DDA / step raymarch across grid cells to verify unobstructed line of sight.
 */
export function hasLineOfSight(a: Vec2, b: Vec2, maxDist = 20): boolean {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dz);
  if (dist > maxDist) return false;
  if (dist < 0.25) return true;

  const steps = Math.ceil(dist / 0.35);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const sx = a.x + dx * t;
    const sz = a.z + dz * t;
    const { col, row } = worldToGrid(sx, sz);
    if (isWallCell(col, row)) {
      return false;
    }
  }
  return true;
}

/**
 * BFS pathfinding on walkable grid cells from start world pos to target world pos.
 * Returns the next world-space waypoint center toward the target.
 */
export function findNextPathPoint(from: Vec2, to: Vec2): Vec2 {
  const start = worldToGrid(from.x, from.z);
  const goal = worldToGrid(to.x, to.z);

  if (start.col === goal.col && start.row === goal.row) {
    return to;
  }

  const key = (c: number, r: number) => r * GRID_COLS + c;
  const startKey = key(start.col, start.row);
  const goalKey = key(goal.col, goal.row);

  const visited = new Uint8Array(GRID_COLS * GRID_ROWS);
  const parent = new Int16Array(GRID_COLS * GRID_ROWS).fill(-1);
  const queue: number[] = [startKey];
  visited[startKey] = 1;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  let found = false;
  let head = 0;
  while (head < queue.length) {
    const curr = queue[head++];
    if (curr === goalKey) {
      found = true;
      break;
    }
    const cc = curr % GRID_COLS;
    const cr = Math.floor(curr / GRID_COLS);

    for (let d = 0; d < 4; d++) {
      const nc = cc + dirs[d][0];
      const nr = cr + dirs[d][1];
      if (nc < 0 || nc >= GRID_COLS || nr < 0 || nr >= GRID_ROWS) continue;
      if (!isWalkableCell(nc, nr)) continue;
      const nk = key(nc, nr);
      if (visited[nk]) continue;
      visited[nk] = 1;
      parent[nk] = curr;
      queue.push(nk);
    }
  }

  if (!found) {
    return to;
  }

  // Trace back to first step after start
  let step = goalKey;
  while (parent[step] !== -1 && parent[step] !== startKey) {
    step = parent[step];
  }

  const sc = step % GRID_COLS;
  const sr = Math.floor(step / GRID_COLS);
  return gridToWorld(sc, sr);
}
