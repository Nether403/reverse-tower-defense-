import { describe, expect, it } from 'vitest';
import {
  applyMutationsToBase,
  clampMutationDelta,
  normalizeMutations,
} from '../src/game/mutations/apply';
import { getCreature } from '../src/game/roster';

describe('mutations', () => {
  it('clamps deltas into ±20–100%', () => {
    expect(clampMutationDelta(0.05)).toBeCloseTo(0.2);
    expect(clampMutationDelta(1.5)).toBeCloseTo(1.0);
    expect(clampMutationDelta(-0.1)).toBeCloseTo(-0.2);
    expect(clampMutationDelta(-2)).toBeCloseTo(-1.0);
  });

  it('applies multipliers to base stats', () => {
    const base = getCreature('rusher').base;
    const stats = applyMutationsToBase('rusher', [
      { stat: 'speed', delta: 0.5 },
      { stat: 'hp', delta: -0.4 },
    ]);
    expect(stats.speed).toBeCloseTo(base.speed * 1.5);
    expect(stats.hp).toBeCloseTo(base.hp * 0.6);
    expect(stats.maxHp).toBeCloseTo(stats.hp);
  });

  it('dedupes by stat via normalizeMutations', () => {
    const n = normalizeMutations([
      { stat: 'damage', delta: 0.3 },
      { stat: 'damage', delta: 0.9 },
    ]);
    expect(n).toHaveLength(1);
    expect(n[0].delta).toBeCloseTo(0.9);
  });
});
