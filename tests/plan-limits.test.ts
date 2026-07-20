import { describe, expect, it } from 'vitest';
import {
  MAX_FORMATION_UNITS,
  MAX_ROUTES,
  WAVE_INTERVAL_MAX,
  WAVE_INTERVAL_MIN,
} from '../src/game/constants';
import { validatePlan } from '../src/game/waves/scheduler';
import type { BattlePlan } from '../src/game/types';

describe('plan limits', () => {
  it('clamps routes, formation size, and wave interval', () => {
    const plan: BattlePlan = {
      routes: [
        { id: 0, cells: [{ x: 1, y: 1 }] },
        { id: 1, cells: [{ x: 2, y: 2 }] },
        { id: 2, cells: [{ x: 3, y: 3 }] },
        { id: 3, cells: [{ x: 4, y: 4 }] },
      ],
      formation: Array.from({ length: 80 }, (_, i) => ({
        creatureId: 'swarm' as const,
        ox: i,
        oy: 0,
        routeId: 0,
      })),
      mutations: [{ stat: 'hp', delta: 0.2 }],
      waveInterval: 3,
      waveCount: 2,
    };
    const v = validatePlan(plan);
    expect(v.routes.length).toBe(MAX_ROUTES);
    expect(v.formation.length).toBe(MAX_FORMATION_UNITS);
    expect(v.waveInterval).toBe(WAVE_INTERVAL_MIN);

    const hi = validatePlan({ ...plan, waveInterval: 999 });
    expect(hi.waveInterval).toBe(WAVE_INTERVAL_MAX);
  });
});
