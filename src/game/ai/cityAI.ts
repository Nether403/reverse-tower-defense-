import { BALANCE } from '../constants';
import type {
  AiDecision,
  PatternFeatures,
  SimTower,
  TowerKind,
  WaveTelemetry,
  Zone,
} from '../types';

export interface CityAiState {
  budgetSpent: number;
  explanations: string[];
  decisions: AiDecision[];
}

export function createCityAiState(): CityAiState {
  return { budgetSpent: 0, explanations: [], decisions: [] };
}

function zoneName(zones: Zone[], zoneId: number): string {
  const z = zones.find((z) => z.id === zoneId);
  return z ? `${z.role} (zone ${z.id})` : `zone ${zoneId}`;
}

function counterKind(pattern: PatternFeatures): TowerKind {
  if (pattern.flyerAffinity > 0.35) return 'antiAir';
  if (pattern.swarmAffinity > 0.4) return 'splash';
  if (pattern.tankAffinity > 0.35) return 'slow';
  return 'arrow';
}

function hottestRoute(telemetry: WaveTelemetry): number {
  let best = 0;
  let bestD = -1;
  for (const [k, v] of Object.entries(telemetry.damageByRoute)) {
    if (v > bestD) {
      bestD = v;
      best = Number(k);
    }
  }
  return best;
}

/**
 * After each wave: rebuild/upgrade based on telemetry + adaptive pattern difficulty.
 * Every structural change emits a concise textual explanation.
 */
export function applyCityAiWaveResponse(args: {
  t: number;
  towers: SimTower[];
  zones: Zone[];
  pattern: PatternFeatures;
  telemetry: WaveTelemetry;
  state: CityAiState;
}): { towers: SimTower[]; state: CityAiState; decisions: AiDecision[] } {
  const { t, zones, pattern, telemetry } = args;
  const towers = args.towers.map((tw) => ({ ...tw }));
  const state: CityAiState = {
    budgetSpent: args.state.budgetSpent,
    explanations: [...args.state.explanations],
    decisions: [...args.state.decisions],
  };
  const decisions: AiDecision[] = [];

  const budget = Math.floor(
    BALANCE.baseAiBudget + pattern.confidence * BALANCE.aiBudgetPerPattern,
  );
  let spend = 0;

  const explain = (action: string, explanation: string) => {
    const d: AiDecision = { t, action, explanation };
    decisions.push(d);
    state.decisions.push(d);
    state.explanations.push(explanation);
  };

  // 1) Rebuild destroyed towers near hottest pressure
  const hotRoute = hottestRoute(telemetry);
  const destroyed = towers.filter((tw) => tw.destroyed);
  destroyed.sort((a, b) => {
    // Prefer towers closer to left (spawn) when route 0 hot, etc. — simple: by zone id proximity to route
    const aScore = Math.abs(a.zoneId - hotRoute);
    const bScore = Math.abs(b.zoneId - hotRoute);
    return aScore - bScore;
  });

  for (const tw of destroyed) {
    if (spend + BALANCE.rebuildCost > budget) break;
    tw.destroyed = false;
    tw.hp = tw.maxHp;
    tw.level = Math.max(1, tw.level);
    spend += BALANCE.rebuildCost;
    explain(
      'rebuild',
      `Rebuilt ${tw.kind} tower in ${zoneName(zones, tw.zoneId)} after losses on route ${hotRoute}.`,
    );
  }

  // 2) Retype / upgrade toward counters
  const kind = counterKind(pattern);
  const living = towers.filter((tw) => !tw.destroyed);
  living.sort((a, b) => a.level - b.level);

  for (const tw of living) {
    if (spend + BALANCE.upgradeCost > budget) break;
    const needsRetype = tw.kind !== kind && pattern.confidence > 0.25;
    if (needsRetype) {
      const prev = tw.kind;
      tw.kind = kind;
      tw.level += 1;
      tw.dps *= 1.15;
      tw.range += 0.2;
      tw.maxHp += 20;
      tw.hp = tw.maxHp;
      spend += BALANCE.upgradeCost;
      explain(
        'retype',
        `Converted ${prev} → ${kind} in ${zoneName(zones, tw.zoneId)} to counter observed ${kind === 'splash' ? 'swarm' : kind === 'antiAir' ? 'flyer' : kind === 'slow' ? 'tank' : 'mixed'} pressure.`,
      );
    } else if (tw.level < 5) {
      tw.level += 1;
      tw.dps *= 1.12;
      tw.maxHp += 15;
      tw.hp = Math.min(tw.maxHp, tw.hp + 15);
      spend += BALANCE.upgradeCost;
      explain(
        'upgrade',
        `Upgraded ${tw.kind} to Lv${tw.level} in ${zoneName(zones, tw.zoneId)} (pattern confidence ${(pattern.confidence * 100).toFixed(0)}%).`,
      );
    }
  }

  // 3) Reinforce hottest zone if budget remains
  if (spend < budget && living.length) {
    const target = living[hotRoute % living.length];
    target.dps *= 1.08;
    target.range += 0.15;
    spend += 1;
    explain(
      'reinforce',
      `Reinforced defenses covering route ${hotRoute} after ${telemetry.coreDamage.toFixed(0)} core damage this wave.`,
    );
  }

  // Always emit at least one explanation summarizing analysis if somehow nothing spent
  if (decisions.length === 0) {
    explain(
      'hold',
      `Held fortifications steady; telemetry showed limited breach progress (core dmg ${telemetry.coreDamage.toFixed(0)}).`,
    );
  }

  state.budgetSpent += spend;
  return { towers, state, decisions };
}
