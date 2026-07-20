import { describe, expect, it } from 'vitest';
import {
  applyCityAiWaveResponse,
  createCityAiState,
} from '../src/game/ai/cityAI';
import { emptyPattern } from '../src/game/ai/patternTracker';
import { generateCity } from '../src/game/map/procgen';
import { createInitialTowers, resetIds } from '../src/game/physics/world';
import type { WaveTelemetry } from '../src/game/types';

describe('city AI', () => {
  it('emits a textual explanation for every strategic change', () => {
    resetIds(1);
    const map = generateCity(50);
    const towers = createInitialTowers(map);
    // Destroy one tower to force rebuild
    if (towers[0]) {
      towers[0].destroyed = true;
      towers[0].hp = 0;
    }
    const telemetry: WaveTelemetry = {
      waveIndex: 0,
      damageByRoute: { 0: 40, 1: 10 },
      killsByCreature: { swarm: 5 },
      unitsSpawned: 20,
      unitsKilled: 10,
      coreDamage: 30,
      mutationExtremes: [{ stat: 'hp', delta: 0.5 }],
      preferredRoutes: [0],
    };
    const pattern = {
      ...emptyPattern(),
      swarmAffinity: 0.6,
      confidence: 0.7,
    };
    const res = applyCityAiWaveResponse({
      t: 20,
      towers,
      zones: map.zones,
      pattern,
      telemetry,
      state: createCityAiState(),
    });
    expect(res.decisions.length).toBeGreaterThanOrEqual(1);
    for (const d of res.decisions) {
      expect(d.explanation.trim().length).toBeGreaterThan(10);
    }
    expect(res.state.explanations.length).toBe(res.decisions.length);
  });
});
