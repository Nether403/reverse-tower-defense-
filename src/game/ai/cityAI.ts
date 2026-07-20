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

function biasedRoute(pattern: PatternFeatures): number {
  let best = 0;
  let bestShare = -1;
  for (let i = 0; i < pattern.routeBias.length; i++) {
    if (pattern.routeBias[i] > bestShare) {
      bestShare = pattern.routeBias[i];
      best = i;
    }
  }
  return best;
}

/** Prefer EWMA route bias once confidence is established; else raw telemetry. */
export function targetRoute(pattern: PatternFeatures, telemetry: WaveTelemetry): number {
  if (pattern.confidence >= 0.35) return biasedRoute(pattern);
  return hottestRoute(telemetry);
}

function routeProximity(zoneId: number, route: number): number {
  return Math.abs(zoneId - route);
}

type CadenceBand = 'fast' | 'mid' | 'slow';

function cadenceBand(timingCadence: number): CadenceBand {
  if (timingCadence < 0.35) return 'fast';
  if (timingCadence > 0.65) return 'slow';
  return 'mid';
}

function adaptiveBudget(pattern: PatternFeatures): number {
  return Math.floor(
    BALANCE.baseAiBudget +
      pattern.confidence * BALANCE.aiBudgetPerPattern +
      pattern.mutationAggression * 4 +
      (1 - pattern.timingCadence) * 3,
  );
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

  const budget = adaptiveBudget(pattern);
  let spend = 0;

  const explain = (action: string, explanation: string) => {
    const d: AiDecision = { t, action, explanation };
    decisions.push(d);
    state.decisions.push(d);
    state.explanations.push(explanation);
  };

  const hotRoute = targetRoute(pattern, telemetry);
  const band = cadenceBand(pattern.timingCadence);
  const highAggression = pattern.mutationAggression > 0.55;
  const retypeThreshold = highAggression ? 0.15 : 0.25;
  const kind = counterKind(pattern);

  const cadenceNote =
    band === 'fast' ? 'fast cadence' : band === 'slow' ? 'slow cadence' : 'steady cadence';
  const aggressionNote = highAggression ? ' under high mutation aggression' : '';
  const biasNote =
    pattern.confidence >= 0.35
      ? `biased route ${hotRoute}`
      : `route ${hotRoute}`;

  const doRebuild = () => {
    const destroyed = towers
      .filter((tw) => tw.destroyed)
      .sort(
        (a, b) =>
          routeProximity(a.zoneId, hotRoute) - routeProximity(b.zoneId, hotRoute),
      );

    for (const tw of destroyed) {
      if (spend + BALANCE.rebuildCost > budget) break;
      tw.destroyed = false;
      tw.hp = tw.maxHp;
      tw.level = Math.max(1, tw.level);
      spend += BALANCE.rebuildCost;
      explain(
        'rebuild',
        `Rebuilt ${tw.kind} tower in ${zoneName(zones, tw.zoneId)} covering ${biasNote} (${cadenceNote})${aggressionNote}.`,
      );
    }
  };

  const doUpgradeRetype = () => {
    const living = towers
      .filter((tw) => !tw.destroyed)
      .sort((a, b) => {
        const levelDiff = a.level - b.level;
        if (levelDiff !== 0) return levelDiff;
        return routeProximity(a.zoneId, hotRoute) - routeProximity(b.zoneId, hotRoute);
      });

    for (const tw of living) {
      if (spend + BALANCE.upgradeCost > budget) break;
      const needsRetype = tw.kind !== kind && pattern.confidence > retypeThreshold;
      if (needsRetype) {
        const prev = tw.kind;
        tw.kind = kind;
        tw.level += 1;
        tw.dps *= 1.15;
        tw.range += 0.2;
        tw.maxHp += 20;
        tw.hp = tw.maxHp;
        spend += BALANCE.upgradeCost;
        const pressure =
          kind === 'splash'
            ? 'swarm'
            : kind === 'antiAir'
              ? 'flyer'
              : kind === 'slow'
                ? 'tank'
                : 'mixed';
        explain(
          'retype',
          `Converted ${prev} → ${kind} in ${zoneName(zones, tw.zoneId)} to counter ${pressure} on ${biasNote} (${cadenceNote})${aggressionNote}.`,
        );
      } else if (tw.level < 5) {
        tw.level += 1;
        tw.dps *= 1.12;
        tw.maxHp += 15;
        tw.hp = Math.min(tw.maxHp, tw.hp + 15);
        spend += BALANCE.upgradeCost;
        explain(
          'upgrade',
          `Upgraded ${tw.kind} to Lv${tw.level} in ${zoneName(zones, tw.zoneId)} (${cadenceNote}, confidence ${(pattern.confidence * 100).toFixed(0)}%)${aggressionNote}.`,
        );
      }
    }
  };

  const doReinforce = () => {
    const living = towers
      .filter((tw) => !tw.destroyed)
      .sort(
        (a, b) =>
          routeProximity(a.zoneId, hotRoute) - routeProximity(b.zoneId, hotRoute),
      );
    if (!living.length) return;

    // Low aggression + low core damage: skip reinforce (favor hold/upgrade).
    if (!highAggression && telemetry.coreDamage < 5 && spend > 0) return;

    const remaining = budget - spend;
    if (remaining < 1) return;

    const target = living[0];
    const dpsMul = highAggression ? 1.12 : 1.08;
    const rangeAdd = highAggression ? 0.25 : 0.15;
    target.dps *= dpsMul;
    target.range += rangeAdd;
    spend += 1;
    explain(
      'reinforce',
      `Reinforced ${target.kind} covering ${biasNote} after ${telemetry.coreDamage.toFixed(0)} core damage (${cadenceNote})${aggressionNote}.`,
    );
  };

  // Cadence-driven spend priority
  if (band === 'fast') {
    doRebuild();
    doReinforce();
    doUpgradeRetype();
  } else if (band === 'slow') {
    doUpgradeRetype();
    doRebuild();
    doReinforce();
  } else {
    // mid: rebuild → upgrade → reinforce (legacy order)
    doRebuild();
    doUpgradeRetype();
    doReinforce();
  }

  // High aggression: prefer an extra reinforce after upgrades if budget remains
  if (highAggression && spend < budget) {
    doReinforce();
  }

  if (decisions.length === 0) {
    explain(
      'hold',
      `Held fortifications steady; telemetry showed limited breach progress (core dmg ${telemetry.coreDamage.toFixed(0)}, ${cadenceNote}).`,
    );
  }

  state.budgetSpent += spend;
  return { towers, state, decisions };
}
