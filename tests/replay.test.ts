import { describe, expect, it } from 'vitest';
import { REPLAY_INTERVAL } from '../src/game/constants';
import { runSimulation } from '../src/game/sim/engine';
import type { BattlePlan } from '../src/game/types';

function samplePlan(): BattlePlan {
  return {
    routes: [
      {
        id: 0,
        cells: Array.from({ length: 12 }, (_, i) => ({ x: 2 + i * 2, y: 14 })),
      },
    ],
    formation: Array.from({ length: 12 }, (_, i) => ({
      creatureId: i % 2 === 0 ? 'swarm' : 'rusher',
      ox: (i % 6) - 3,
      oy: 0,
      routeId: 0,
    })),
    mutations: [{ stat: 'speed', delta: 0.3 }],
    waveInterval: 15,
    waveCount: 2,
  };
}

describe('replay recorder', () => {
  it('records frames at one-second intervals with unit positions', () => {
    const result = runSimulation(samplePlan(), 88, { maxTime: 50 });
    expect(result.frames.length).toBeGreaterThan(2);
    expect(result.frames[0].t).toBe(0);
    for (let i = 1; i < result.frames.length; i++) {
      const dt = result.frames[i].t - result.frames[i - 1].t;
      // Allow final partial only at end; intermediate should be ~1s
      if (i < result.frames.length - 1) {
        expect(dt).toBeGreaterThanOrEqual(REPLAY_INTERVAL - 0.05);
        expect(dt).toBeLessThanOrEqual(REPLAY_INTERVAL + 0.05);
      }
    }
    const withUnits = result.frames.find((f) => f.units.length > 0);
    expect(withUnits).toBeTruthy();
    expect(withUnits!.units[0]).toHaveProperty('x');
    expect(withUnits!.units[0]).toHaveProperty('y');
  });
});
