import { describe, expect, it } from 'vitest';
import {
  MAX_FORMATION_UNITS,
  MAX_ROUTES,
  WAVE_INTERVAL_MAX,
  WAVE_INTERVAL_MIN,
} from '../src/game/constants';
import { validatePlan } from '../src/game/waves/scheduler';
import { moveOrSwapFormation } from '../src/ui/FormationEditor';
import type { BattlePlan, FormationSlot } from '../src/game/types';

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

  it('remaps formation routeIds when routes are renumbered', () => {
    const plan: BattlePlan = {
      routes: [
        { id: 2, cells: [{ x: 1, y: 1 }] },
        { id: 5, cells: [{ x: 2, y: 2 }] },
      ],
      formation: [
        { creatureId: 'swarm', ox: 0, oy: 0, routeId: 2 },
        { creatureId: 'rusher', ox: 1, oy: 0, routeId: 5 },
        { creatureId: 'tank', ox: 2, oy: 0, routeId: 9 },
      ],
      mutations: [{ stat: 'hp', delta: 0.2 }],
      waveInterval: 20,
      waveCount: 2,
    };
    const v = validatePlan(plan);
    expect(v.routes.map((r) => r.id)).toEqual([0, 1]);
    expect(v.formation[0].routeId).toBe(0); // was 2
    expect(v.formation[1].routeId).toBe(1); // was 5
    expect(v.formation[2].routeId).toBe(0); // stale → 0
  });
});

describe('formation swap', () => {
  it('swaps occupied cells without deleting either unit', () => {
    const formation: FormationSlot[] = [
      { creatureId: 'swarm', ox: 0, oy: 0, routeId: 0 },
      { creatureId: 'rusher', ox: 1, oy: 0, routeId: 1 },
    ];
    const next = moveOrSwapFormation(formation, 0, 0, 1, 0);
    expect(next).toHaveLength(2);
    const a = next.find((s) => s.ox === 1 && s.oy === 0);
    const b = next.find((s) => s.ox === 0 && s.oy === 0);
    expect(a?.creatureId).toBe('swarm');
    expect(a?.routeId).toBe(0);
    expect(b?.creatureId).toBe('rusher');
    expect(b?.routeId).toBe(1);
  });

  it('moves onto empty cells', () => {
    const formation: FormationSlot[] = [
      { creatureId: 'swarm', ox: 0, oy: 0, routeId: 2 },
    ];
    const next = moveOrSwapFormation(formation, 0, 0, 3, 1);
    expect(next).toEqual([{ creatureId: 'swarm', ox: 3, oy: 1, routeId: 2 }]);
  });
});
