import { describe, expect, it } from 'vitest';
import { generateCity } from '../src/game/map/procgen';
import { ZONE_COUNT_MAX, ZONE_COUNT_MIN } from '../src/game/constants';
import { findPath } from '../src/game/pathfinding/astar';

const SEED_MATRIX = [
  1, 7, 42, 99, 123, 256, 777, 999, 1234, 2020, 3141, 4096, 5555, 7777, 8888, 9999,
  10001, 12345, 42424, 99999,
];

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

  it('gives every zone tower slots and every spawn a path to core across seeds', () => {
    for (const seed of SEED_MATRIX) {
      const map = generateCity(seed);
      expect(map.zones.length).toBeGreaterThanOrEqual(ZONE_COUNT_MIN);

      for (const z of map.zones) {
        expect(z.towerSlots.length).toBeGreaterThanOrEqual(1);
        for (const s of z.towerSlots) {
          expect(s.x).toBeGreaterThanOrEqual(0);
          expect(s.y).toBeGreaterThanOrEqual(0);
          expect(s.x).toBeLessThan(map.width);
          expect(s.y).toBeLessThan(map.height);
          expect(map.cells[s.y][s.x]).toBe('tower');
        }
      }

      expect(map.spawns.length).toBeGreaterThan(0);
      for (const spawn of map.spawns) {
        const path = findPath(map, spawn, map.core);
        expect(path.length).toBeGreaterThan(1);
        expect(path[0]).toEqual(spawn);
        expect(path[path.length - 1]).toEqual(map.core);
      }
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
    expect(path.length).toBeLessThanOrEqual(1);
  });
});
