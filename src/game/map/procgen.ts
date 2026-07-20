import {
  MAP_HEIGHT,
  MAP_WIDTH,
  ZONE_COUNT_MAX,
  ZONE_COUNT_MIN,
} from '../constants';
import type { CellType, CityMap, GridPos, Zone, ZoneRole } from '../types';
import { createRng, pick, randInt } from './rng';

const ZONE_ROLES: ZoneRole[] = [
  'gate',
  'courtyard',
  'choke',
  'plaza',
  'wall',
  'keep',
  'bastion',
  'barracks',
  'market',
  'watchtower',
];

function emptyGrid(w: number, h: number): CellType[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => 'wall' as CellType));
}

function carveRect(
  cells: CellType[][],
  x: number,
  y: number,
  w: number,
  h: number,
  type: CellType,
): void {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) {
      if (yy >= 0 && yy < cells.length && xx >= 0 && xx < cells[0].length) {
        cells[yy][xx] = type;
      }
    }
  }
}

function carveLine(cells: CellType[][], a: GridPos, b: GridPos, type: CellType): void {
  let x = a.x;
  let y = a.y;
  cells[y][x] = type;
  while (x !== b.x || y !== b.y) {
    if (x !== b.x) x += Math.sign(b.x - x);
    else if (y !== b.y) y += Math.sign(b.y - y);
    if (cells[y][x] === 'wall' || cells[y][x] === 'empty') cells[y][x] = type;
  }
}

function overlaps(a: Zone, b: Zone, pad = 1): boolean {
  return !(
    a.x + a.w + pad <= b.x ||
    b.x + b.w + pad <= a.x ||
    a.y + a.h + pad <= b.y ||
    b.y + b.h + pad <= a.y
  );
}

function placeTowerSlots(cells: CellType[][], z: Zone): void {
  z.towerSlots = [];
  const slots: GridPos[] = [
    { x: z.x, y: z.y + Math.floor(z.h / 2) },
    { x: z.x + z.w - 1, y: z.y + Math.floor(z.h / 2) },
    { x: z.x + Math.floor(z.w / 2), y: z.y },
  ];
  for (const s of slots) {
    if (cells[s.y]?.[s.x] === 'road' || cells[s.y]?.[s.x] === 'tower') {
      cells[s.y][s.x] = 'tower';
      if (!z.towerSlots.some((t) => t.x === s.x && t.y === s.y)) {
        z.towerSlots.push(s);
      }
    }
  }
  // Guarantee at least one slot: force center of zone
  if (z.towerSlots.length === 0) {
    const cx = z.x + Math.floor(z.w / 2);
    const cy = z.y + Math.floor(z.h / 2);
    if (cells[cy]?.[cx] !== undefined && cells[cy][cx] !== 'core' && cells[cy][cx] !== 'spawn') {
      cells[cy][cx] = 'tower';
      z.towerSlots.push({ x: cx, y: cy });
    }
  }
}

function carveAndArmZone(cells: CellType[][], z: Zone): void {
  carveRect(cells, z.x, z.y, z.w, z.h, 'road');
  placeTowerSlots(cells, z);
}

/**
 * Procedurally generate a city with 5–10 distinct defensive zones.
 * Every zone is carved, has ≥1 tower slot, and every spawn reaches the core.
 */
export function generateCity(seed: number): CityMap {
  const rng = createRng(seed);
  const width = MAP_WIDTH;
  const height = MAP_HEIGHT;
  const cells = emptyGrid(width, height);
  const zoneCount = randInt(rng, ZONE_COUNT_MIN, ZONE_COUNT_MAX);

  const zones: Zone[] = [];
  const roles = [...ZONE_ROLES];
  // shuffle roles
  for (let i = roles.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [roles[i], roles[j]] = [roles[j], roles[i]];
  }

  let attempts = 0;
  while (zones.length < zoneCount && attempts < 200) {
    attempts++;
    const w = randInt(rng, 4, 8);
    const h = randInt(rng, 3, 6);
    const x = randInt(rng, 2, width - w - 3);
    const y = randInt(rng, 1, height - h - 1);
    const candidate: Zone = {
      id: zones.length,
      role: roles[zones.length % roles.length],
      x,
      y,
      w,
      h,
      towerSlots: [],
    };
    if (zones.some((z) => overlaps(candidate, z))) continue;
    zones.push(candidate);
  }

  // Pad to minimum with properly placed, non-overlapping zones
  let padAttempts = 0;
  while (zones.length < ZONE_COUNT_MIN && padAttempts < 300) {
    padAttempts++;
    const w = 4;
    const h = 3;
    const x = randInt(rng, 2, width - w - 3);
    const y = randInt(rng, 1, height - h - 1);
    const candidate: Zone = {
      id: zones.length,
      role: pick(rng, ZONE_ROLES),
      x,
      y,
      w,
      h,
      towerSlots: [],
    };
    if (zones.some((z) => overlaps(candidate, z))) continue;
    zones.push(candidate);
  }

  // Last-resort linear placement if RNG still couldn't fit enough zones
  while (zones.length < ZONE_COUNT_MIN) {
    const idx = zones.length;
    const w = 4;
    const h = 3;
    const x = Math.min(width - w - 3, 2 + (idx % 6) * 5);
    const y = Math.min(height - h - 1, 2 + Math.floor(idx / 6) * 5);
    const candidate: Zone = {
      id: idx,
      role: ZONE_ROLES[idx % ZONE_ROLES.length],
      x,
      y,
      w,
      h,
      towerSlots: [],
    };
    // Allow slight overlap for last resort — still carve & arm
    zones.push(candidate);
  }

  // Ensure keep near right side (city heart)
  if (!zones.some((z) => z.role === 'keep')) {
    zones[zones.length - 1].role = 'keep';
  }
  const keep = zones.find((z) => z.role === 'keep') ?? zones[zones.length - 1];

  // Carve zones as roads / plazas and place tower slots
  for (const z of zones) {
    carveAndArmZone(cells, z);
  }

  // Connect zones with roads (MST-ish by nearest)
  const centers = zones.map((z) => ({
    x: z.x + Math.floor(z.w / 2),
    y: z.y + Math.floor(z.h / 2),
  }));
  for (let i = 1; i < centers.length; i++) {
    let bestJ = 0;
    let bestD = Infinity;
    for (let j = 0; j < i; j++) {
      const d = Math.abs(centers[i].x - centers[j].x) + Math.abs(centers[i].y - centers[j].y);
      if (d < bestD) {
        bestD = d;
        bestJ = j;
      }
    }
    carveLine(cells, centers[i], centers[bestJ], 'road');
  }

  // Left edge spawns
  const midY = Math.floor(height / 2);
  const spawns: GridPos[] = [
    { x: 0, y: Math.max(1, midY - 4) },
    { x: 0, y: midY },
    { x: 0, y: Math.min(height - 2, midY + 4) },
  ];
  for (const s of spawns) {
    cells[s.y][s.x] = 'spawn';
    const nearest = centers.reduce((a, b) =>
      Math.abs(a.x - s.x) + Math.abs(a.y - s.y) < Math.abs(b.x - s.x) + Math.abs(b.y - s.y) ? a : b,
    );
    carveLine(cells, s, nearest, 'road');
    cells[s.y][s.x] = 'spawn';
  }

  // Core in keep — avoid overwriting if we placed a tower there; prefer keep center
  const core: GridPos = {
    x: keep.x + Math.floor(keep.w / 2),
    y: keep.y + Math.floor(keep.h / 2),
  };
  // Remove tower slot that collides with core
  keep.towerSlots = keep.towerSlots.filter((s) => !(s.x === core.x && s.y === core.y));
  if (keep.towerSlots.length === 0) {
    const alt = { x: keep.x, y: keep.y + Math.floor(keep.h / 2) };
    if (!(alt.x === core.x && alt.y === core.y)) {
      cells[alt.y][alt.x] = 'tower';
      keep.towerSlots.push(alt);
    }
  }
  cells[core.y][core.x] = 'core';

  // Ensure path from each spawn — corridor fallback
  for (const s of spawns) {
    carveLine(cells, s, core, 'road');
    cells[s.y][s.x] = 'spawn';
  }
  cells[core.y][core.x] = 'core';

  // Re-assert tower cells weren't wiped by road corridors (except core/spawn)
  for (const z of zones) {
    for (const s of z.towerSlots) {
      if (cells[s.y][s.x] !== 'core' && cells[s.y][s.x] !== 'spawn') {
        cells[s.y][s.x] = 'tower';
      }
    }
    // Drop slots that landed on core/spawn
    z.towerSlots = z.towerSlots.filter(
      (s) => cells[s.y][s.x] === 'tower',
    );
    if (z.towerSlots.length === 0) {
      placeTowerSlots(cells, z);
      // If core still occupies center, try a corner
      if (z.towerSlots.length === 0) {
        for (const s of [
          { x: z.x, y: z.y },
          { x: z.x + z.w - 1, y: z.y },
          { x: z.x, y: z.y + z.h - 1 },
        ]) {
          if (cells[s.y]?.[s.x] !== 'core' && cells[s.y]?.[s.x] !== 'spawn') {
            cells[s.y][s.x] = 'tower';
            z.towerSlots.push(s);
            break;
          }
        }
      }
    }
  }

  return { width, height, cells, zones: zones.slice(0, ZONE_COUNT_MAX), spawns, core, seed };
}
