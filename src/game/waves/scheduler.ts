import {
  MAX_FORMATION_UNITS,
  MAX_ROUTES,
  WAVE_INTERVAL_MAX,
  WAVE_INTERVAL_MIN,
} from '../constants';
import type { BattlePlan, FormationSlot, Mutation, Route } from '../types';

export function clampWaveInterval(seconds: number): number {
  return Math.min(WAVE_INTERVAL_MAX, Math.max(WAVE_INTERVAL_MIN, Math.round(seconds)));
}

export function clampRoutes(routes: Route[]): Route[] {
  return routes.slice(0, MAX_ROUTES).map((r, i) => ({
    id: i,
    cells: r.cells.map((c) => ({ x: c.x, y: c.y })),
  }));
}

export function clampFormation(formation: FormationSlot[]): FormationSlot[] {
  return formation.slice(0, MAX_FORMATION_UNITS);
}

/**
 * Renumber routes to 0..n-1 and remap formation routeIds via the same old→new map.
 * Unknown / stale route ids clamp to 0.
 */
export function validatePlan(plan: BattlePlan): BattlePlan {
  const sliced = plan.routes.slice(0, MAX_ROUTES);
  const idMap = new Map<number, number>();
  sliced.forEach((r, i) => {
    idMap.set(r.id, i);
  });
  const routes = sliced.map((r, i) => ({
    id: i,
    cells: r.cells.map((c) => ({ x: c.x, y: c.y })),
  }));
  const formation = clampFormation(plan.formation).map((slot) => ({
    ...slot,
    routeId: idMap.has(slot.routeId) ? idMap.get(slot.routeId)! : 0,
  }));
  return {
    routes,
    formation,
    mutations: plan.mutations,
    waveInterval: clampWaveInterval(plan.waveInterval),
    waveCount: Math.max(1, Math.min(8, plan.waveCount)),
  };
}

export interface ScheduledSpawn {
  t: number;
  slot: FormationSlot;
  waveIndex: number;
}

/**
 * Build an absolute timeline of unit spawns from the battle plan.
 * Waves launch every `waveInterval` seconds; units within a wave are staggered.
 */
export function buildSpawnSchedule(
  plan: BattlePlan,
  stagger = 0.35,
): ScheduledSpawn[] {
  const p = validatePlan(plan);
  const schedule: ScheduledSpawn[] = [];
  for (let w = 0; w < p.waveCount; w++) {
    const waveStart = w * p.waveInterval;
    p.formation.forEach((slot, i) => {
      schedule.push({
        t: waveStart + i * stagger,
        slot,
        waveIndex: w,
      });
    });
  }
  schedule.sort((a, b) => a.t - b.t);
  return schedule;
}

export function defaultMutations(): Mutation[] {
  return [{ stat: 'hp', delta: 0.2 }];
}
