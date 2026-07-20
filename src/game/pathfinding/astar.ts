import type { CellType, CityMap, GridPos } from '../types';

export interface PathOptions {
  flying?: boolean;
}

function key(p: GridPos): string {
  return `${p.x},${p.y}`;
}

function inBounds(map: CityMap, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < map.width && y < map.height;
}

function walkable(cell: CellType, flying: boolean): boolean {
  if (flying) return cell !== 'empty'; // flyers can cross walls/roads/tower/core/spawn
  return cell === 'road' || cell === 'spawn' || cell === 'core' || cell === 'tower';
}

function heuristic(a: GridPos, b: GridPos): number {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
}

const NEIGHBORS: GridPos[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

/**
 * Grid A* from start to goal. Returns empty array if unreachable.
 */
export function findPath(
  map: CityMap,
  start: GridPos,
  goal: GridPos,
  options: PathOptions = {},
): GridPos[] {
  const flying = options.flying ?? false;
  if (!inBounds(map, start.x, start.y) || !inBounds(map, goal.x, goal.y)) return [];
  if (!walkable(map.cells[start.y][start.x], flying)) return [];

  const open: GridPos[] = [start];
  const came = new Map<string, string>();
  const gScore = new Map<string, number>([[key(start), 0]]);
  const fScore = new Map<string, number>([[key(start), heuristic(start, goal)]]);
  const closed = new Set<string>();

  while (open.length > 0) {
    let bestI = 0;
    let bestF = Infinity;
    for (let i = 0; i < open.length; i++) {
      const f = fScore.get(key(open[i])) ?? Infinity;
      if (f < bestF) {
        bestF = f;
        bestI = i;
      }
    }
    const current = open.splice(bestI, 1)[0];
    const ck = key(current);
    if (current.x === goal.x && current.y === goal.y) {
      return reconstruct(came, current);
    }
    closed.add(ck);

    for (const d of NEIGHBORS) {
      const nx = current.x + d.x;
      const ny = current.y + d.y;
      if (!inBounds(map, nx, ny)) continue;
      const cell = map.cells[ny][nx];
      if (!walkable(cell, flying)) continue;
      const nk = `${nx},${ny}`;
      if (closed.has(nk)) continue;

      // Prefer roads; towers slightly costlier; walls costly for flyers only when empty skipped
      let step = 1;
      if (!flying) {
        if (cell === 'tower') step = 1.4;
        if (cell === 'core') step = 1;
      } else {
        if (cell === 'wall') step = 1.2;
      }

      const tentative = (gScore.get(ck) ?? Infinity) + step;
      if (tentative < (gScore.get(nk) ?? Infinity)) {
        came.set(nk, ck);
        gScore.set(nk, tentative);
        fScore.set(nk, tentative + heuristic({ x: nx, y: ny }, goal));
        if (!open.some((p) => p.x === nx && p.y === ny)) {
          open.push({ x: nx, y: ny });
        }
      }
    }
  }
  return [];
}

function reconstruct(came: Map<string, string>, current: GridPos): GridPos[] {
  const path = [current];
  let k = key(current);
  while (came.has(k)) {
    const prev = came.get(k)!;
    const [x, y] = prev.split(',').map(Number);
    path.push({ x, y });
    k = prev;
  }
  path.reverse();
  return path;
}

/** Snap player-drawn route cells to a continuous walkable path toward the core. */
export function routeToPath(
  map: CityMap,
  routeCells: GridPos[],
  flying: boolean,
): GridPos[] {
  if (routeCells.length === 0) {
    const spawn = map.spawns[0] ?? { x: 0, y: Math.floor(map.height / 2) };
    return findPath(map, spawn, map.core, { flying });
  }

  const start = routeCells[0];
  const segments: GridPos[] = [];
  let cursor = start;

  // Path from nearest spawn to first waypoint
  let bestSpawn = map.spawns[0];
  let bestDist = Infinity;
  for (const s of map.spawns) {
    const d = Math.abs(s.x - start.x) + Math.abs(s.y - start.y);
    if (d < bestDist) {
      bestDist = d;
      bestSpawn = s;
    }
  }
  if (bestSpawn) {
    const toFirst = findPath(map, bestSpawn, start, { flying });
    if (toFirst.length) segments.push(...toFirst.slice(0, -1));
  }

  for (let i = 0; i < routeCells.length; i++) {
    const target = routeCells[i];
    const leg = findPath(map, cursor, target, { flying });
    if (leg.length === 0) continue;
    if (segments.length) segments.push(...leg.slice(1));
    else segments.push(...leg);
    cursor = target;
  }

  const toCore = findPath(map, cursor, map.core, { flying });
  if (toCore.length) {
    if (segments.length) segments.push(...toCore.slice(1));
    else segments.push(...toCore);
  }

  return segments.length ? segments : findPath(map, bestSpawn ?? start, map.core, { flying });
}
