import { describe, expect, it } from 'vitest';
import {
  applyCityAiWaveResponse,
  createCityAiState,
  targetRoute,
} from '../src/game/ai/cityAI';
import { emptyPattern } from '../src/game/ai/patternTracker';
import { generateCity } from '../src/game/map/procgen';
import { createInitialTowers, resetIds } from '../src/game/physics/world';
import type { PatternFeatures, SimTower, WaveTelemetry } from '../src/game/types';

function baseTelemetry(over: Partial<WaveTelemetry> = {}): WaveTelemetry {
  return {
    waveIndex: 0,
    damageByRoute: { 0: 40, 1: 10 },
    killsByCreature: { swarm: 5 },
    unitsSpawned: 20,
    unitsKilled: 10,
    coreDamage: 30,
    mutationExtremes: [{ stat: 'hp', delta: 0.5 }],
    preferredRoutes: [0],
    ...over,
  };
}

function runAi(
  towers: SimTower[],
  zones: ReturnType<typeof generateCity>['zones'],
  pattern: PatternFeatures,
  telemetry: WaveTelemetry,
) {
  return applyCityAiWaveResponse({
    t: 20,
    towers: towers.map((tw) => ({ ...tw })),
    zones,
    pattern,
    telemetry,
    state: createCityAiState(),
  });
}

describe('city AI', () => {
  it('emits a textual explanation for every strategic change', () => {
    resetIds(1);
    const map = generateCity(50);
    const towers = createInitialTowers(map);
    if (towers[0]) {
      towers[0].destroyed = true;
      towers[0].hp = 0;
    }
    const telemetry = baseTelemetry();
    const pattern = {
      ...emptyPattern(),
      swarmAffinity: 0.6,
      confidence: 0.7,
    };
    const res = runAi(towers, map.zones, pattern, telemetry);
    expect(res.decisions.length).toBeGreaterThanOrEqual(1);
    for (const d of res.decisions) {
      expect(d.explanation.trim().length).toBeGreaterThan(10);
    }
    expect(res.state.explanations.length).toBe(res.decisions.length);
  });

  it('uses route bias for targeting once confidence is established', () => {
    const pattern = {
      ...emptyPattern(),
      routeBias: [0.1, 0.1, 0.8],
      confidence: 0.6,
    };
    const telemetry = baseTelemetry({
      damageByRoute: { 0: 90, 1: 5, 2: 5 },
      preferredRoutes: [0],
    });
    expect(targetRoute(pattern, telemetry)).toBe(2);

    const lowConf = { ...pattern, confidence: 0.2 };
    expect(targetRoute(lowConf, telemetry)).toBe(0);
  });

  it('produces different decision sequences for different attack patterns', () => {
    resetIds(1);
    const map = generateCity(50);
    const towers = createInitialTowers(map);
    // Destroy several towers so rebuild competes with upgrade for budget
    for (let i = 0; i < Math.min(4, towers.length); i++) {
      towers[i].destroyed = true;
      towers[i].hp = 0;
    }

    const route2Pattern: PatternFeatures = {
      ...emptyPattern(),
      routeBias: [0.05, 0.1, 0.85],
      confidence: 0.7,
      swarmAffinity: 0.2,
      tankAffinity: 0.2,
      mutationAggression: 0.3,
      timingCadence: 0.5,
    };
    const route2Telem = baseTelemetry({
      damageByRoute: { 0: 5, 1: 10, 2: 80 },
      preferredRoutes: [2],
      coreDamage: 40,
    });
    const route2 = runAi(towers, map.zones, route2Pattern, route2Telem);

    const route0Pattern: PatternFeatures = {
      ...emptyPattern(),
      routeBias: [0.9, 0.05, 0.05],
      confidence: 0.7,
      swarmAffinity: 0.2,
      tankAffinity: 0.2,
      mutationAggression: 0.3,
      timingCadence: 0.5,
    };
    const route0Telem = baseTelemetry({
      damageByRoute: { 0: 80, 1: 10, 2: 5 },
      preferredRoutes: [0],
      coreDamage: 40,
    });
    const route0 = runAi(towers, map.zones, route0Pattern, route0Telem);

    expect(route2.decisions.some((d) => d.explanation.includes('route 2'))).toBe(
      true,
    );
    expect(route0.decisions.some((d) => d.explanation.includes('route 0'))).toBe(
      true,
    );

    // Fast swarm vs slow tank: different kinds and action ordering
    const fastSwarm: PatternFeatures = {
      ...emptyPattern(),
      routeBias: [0.5, 0.3, 0.2],
      confidence: 0.8,
      swarmAffinity: 0.7,
      tankAffinity: 0.1,
      mutationAggression: 0.4,
      timingCadence: 0.1, // fast
    };
    const slowTank: PatternFeatures = {
      ...emptyPattern(),
      routeBias: [0.5, 0.3, 0.2],
      confidence: 0.8,
      swarmAffinity: 0.1,
      tankAffinity: 0.7,
      mutationAggression: 0.4,
      timingCadence: 0.9, // slow
    };
    const midTelem = baseTelemetry({ coreDamage: 25 });
    const fastRes = runAi(towers, map.zones, fastSwarm, midTelem);
    const slowRes = runAi(towers, map.zones, slowTank, midTelem);

    const fastSeq = fastRes.decisions.map((d) => d.action).join('>');
    const slowSeq = slowRes.decisions.map((d) => d.action).join('>');
    expect(fastSeq).not.toBe(slowSeq);

    // Fast cadence: rebuild before upgrade/retype
    const firstUpgradeishFast = fastRes.decisions.findIndex(
      (d) => d.action === 'upgrade' || d.action === 'retype',
    );
    const firstRebuildFast = fastRes.decisions.findIndex((d) => d.action === 'rebuild');
    if (firstRebuildFast >= 0 && firstUpgradeishFast >= 0) {
      expect(firstRebuildFast).toBeLessThan(firstUpgradeishFast);
    }

    // Slow cadence: upgrade/retype before rebuild
    const firstUpgradeishSlow = slowRes.decisions.findIndex(
      (d) => d.action === 'upgrade' || d.action === 'retype',
    );
    const firstRebuildSlow = slowRes.decisions.findIndex((d) => d.action === 'rebuild');
    if (firstRebuildSlow >= 0 && firstUpgradeishSlow >= 0) {
      expect(firstUpgradeishSlow).toBeLessThan(firstRebuildSlow);
    }

    expect(fastRes.decisions.some((d) => /splash|swarm/.test(d.explanation))).toBe(
      true,
    );
    expect(slowRes.decisions.some((d) => /slow|tank/.test(d.explanation))).toBe(
      true,
    );

    // High vs low mutation aggression → different spend intensity
    const highAgg: PatternFeatures = {
      ...emptyPattern(),
      routeBias: [0.6, 0.2, 0.2],
      confidence: 0.6,
      swarmAffinity: 0.3,
      mutationAggression: 0.9,
      timingCadence: 0.5,
    };
    const lowAgg: PatternFeatures = {
      ...emptyPattern(),
      routeBias: [0.6, 0.2, 0.2],
      confidence: 0.6,
      swarmAffinity: 0.3,
      mutationAggression: 0.1,
      timingCadence: 0.5,
    };
    const highTelem = baseTelemetry({ coreDamage: 2 });
    const lowTelem = baseTelemetry({ coreDamage: 2 });
    const highRes = runAi(towers, map.zones, highAgg, highTelem);
    const lowRes = runAi(towers, map.zones, lowAgg, lowTelem);

    expect(highRes.decisions.length).toBeGreaterThan(lowRes.decisions.length);
    expect(highRes.decisions.some((d) => d.action === 'reinforce')).toBe(true);
    expect(highRes.state.budgetSpent).toBeGreaterThan(lowRes.state.budgetSpent);

    // At least two patterns produce distinct action sequences
    const sequences = [route2, route0, fastRes, slowRes, highRes, lowRes].map((r) =>
      r.decisions.map((d) => d.action).join('>'),
    );
    const unique = new Set(sequences);
    expect(unique.size).toBeGreaterThanOrEqual(2);
  });
});
