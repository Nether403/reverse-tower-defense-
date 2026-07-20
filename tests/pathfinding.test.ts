import { describe, expect, it } from 'vitest';
import { generateCity } from '../src/game/map/procgen';
import { ZONE_COUNT_MAX, ZONE_COUNT_MIN } from '../src/game/constants';
import { findPath } from '../src/game/pathfinding/astar';

describe('procgen + pathfinding', () => {
  it('generates 5–10 distinct zones', () => {
    for (const seed of [1, 42, 99, 1234, 9999]) {
      const map = generateCity(seed);
      expect(map.zones.length).toBeGreaterThanOrEqual(ZONE_COUNT_MIN);
      expect(map.zones.length).toBeLessThanOrEqual(ZONE_COUNT_MAX);
      const roles = new Set(map.zones.map((z) => z.id));
      expect(roles.size).toBe(map.zones.length);
    }
  });

  it('finds a path from spawn to core on open roads', () => {
    const map = generateCity(42);
    const spawn = map.spawns[0];
    const path = findPath(map, spawn, map.core);
    expect(path.length).toBeGreaterThan(1);
    expect(path[0]).toEqual(spawn);
    expect(path[path.length - 1]).toEqual(map.core);
  });

  it('blocks ground path through pure walls', () => {
    const map = generateCity(7);
    // Punch an isolated wall cell query: path from a wall cell that isn't walkable should fail
    let wall: { x: number; y: number } | null = null;
    for (let y = 0; y < map.height && !wall; y++) {
      for (let x = 0; x < map.width; x++) {
        if (map.cells[y][x] === 'wall') {
          wall = { x, y };
          break;
        }
      }
    }
    expect(wall).not.toBeNull();
    const path = findPath(map, wall!, map.core, { flying: false });
    // Starting on non-walkable: algorithm may still explore if start isn't validated — ensure empty or trivial
    // Our walkable check doesn't allow leaving wall starts via wall neighbors, so path should be empty or only start
    expect(path.length).toBeLessThanOrEqual(1);
  });
});
