import { MUTATION_PCT_MAX, MUTATION_PCT_MIN } from '../constants';
import { getCreature } from '../roster';
import type { CreatureId, Mutation, StatKey, UnitStats } from '../types';

/** Clamp a signed mutation delta into ±[20%, 100%]. Zero is rejected (returns min +20%). */
export function clampMutationDelta(delta: number): number {
  const sign = delta < 0 ? -1 : 1;
  const mag = Math.abs(delta);
  const clamped = Math.min(MUTATION_PCT_MAX, Math.max(MUTATION_PCT_MIN, mag || MUTATION_PCT_MIN));
  return sign * clamped;
}

export function normalizeMutations(mutations: Mutation[]): Mutation[] {
  const byStat = new Map<StatKey, Mutation>();
  for (const m of mutations) {
    byStat.set(m.stat, { stat: m.stat, delta: clampMutationDelta(m.delta) });
  }
  return [...byStat.values()];
}

export function applyMutationsToBase(
  creatureId: CreatureId,
  mutations: Mutation[],
): UnitStats {
  const base = getCreature(creatureId).base;
  const mods: Partial<Record<StatKey, number>> = {};
  for (const m of normalizeMutations(mutations)) {
    mods[m.stat] = m.delta;
  }

  const hp = base.hp * (1 + (mods.hp ?? 0));
  const speed = base.speed * (1 + (mods.speed ?? 0));
  const armor = Math.max(0, base.armor * (1 + (mods.armor ?? 0)));
  const damage = base.damage * (1 + (mods.damage ?? 0));

  return {
    hp,
    maxHp: hp,
    speed: Math.max(0.2, speed),
    armor,
    damage: Math.max(0.5, damage),
  };
}

export function mutationLabel(m: Mutation): string {
  const pct = Math.round(Math.abs(m.delta) * 100);
  const sign = m.delta >= 0 ? '+' : '−';
  return `${m.stat} ${sign}${pct}%`;
}
