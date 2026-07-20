import type {
  CreatureId,
  Mutation,
  PatternFeatures,
  WaveTelemetry,
} from '../types';
import { WAVE_INTERVAL_MAX, WAVE_INTERVAL_MIN } from '../constants';

export function emptyPattern(): PatternFeatures {
  return {
    routeBias: [0, 0, 0],
    mutationAggression: 0,
    timingCadence: 0.5,
    swarmAffinity: 0,
    tankAffinity: 0,
    flyerAffinity: 0,
    confidence: 0,
  };
}

function mutationAggression(mutations: Mutation[]): number {
  if (!mutations.length) return 0;
  const avg = mutations.reduce((s, m) => s + Math.abs(m.delta), 0) / mutations.length;
  return Math.min(1, avg);
}

export function updatePattern(
  prev: PatternFeatures,
  telemetry: WaveTelemetry,
  waveInterval: number,
  composition: Partial<Record<CreatureId, number>>,
): PatternFeatures {
  const alpha = 0.45;
  const routeBias = [...prev.routeBias];
  const routeDamage = telemetry.damageByRoute;
  const totalDmg =
    Object.values(routeDamage).reduce((a, b) => a + b, 0) || 1;
  for (let i = 0; i < 3; i++) {
    const share = (routeDamage[i] ?? 0) / totalDmg;
    routeBias[i] = routeBias[i] * (1 - alpha) + share * alpha;
  }

  const totalUnits =
    Object.values(composition).reduce((a, b) => a + (b ?? 0), 0) || 1;
  const swarm = (composition.swarm ?? 0) / totalUnits;
  const tank = ((composition.tank ?? 0) + (composition.siege ?? 0)) / totalUnits;
  const flyer = (composition.flyer ?? 0) / totalUnits;

  const timingNorm =
    (waveInterval - WAVE_INTERVAL_MIN) /
    (WAVE_INTERVAL_MAX - WAVE_INTERVAL_MIN);

  const mutAgg = mutationAggression(telemetry.mutationExtremes);

  const next: PatternFeatures = {
    routeBias,
    mutationAggression: prev.mutationAggression * (1 - alpha) + mutAgg * alpha,
    timingCadence: prev.timingCadence * (1 - alpha) + timingNorm * alpha,
    swarmAffinity: prev.swarmAffinity * (1 - alpha) + swarm * alpha,
    tankAffinity: prev.tankAffinity * (1 - alpha) + tank * alpha,
    flyerAffinity: prev.flyerAffinity * (1 - alpha) + flyer * alpha,
    confidence: 0,
  };

  // Confidence rises as patterns stabilize across waves
  const drift =
    Math.abs(next.swarmAffinity - prev.swarmAffinity) +
    Math.abs(next.tankAffinity - prev.tankAffinity) +
    Math.abs(next.flyerAffinity - prev.flyerAffinity) +
    Math.abs(next.mutationAggression - prev.mutationAggression);
  next.confidence = Math.min(
    1,
    prev.confidence * 0.7 + (1 - Math.min(1, drift * 2)) * 0.35 + 0.1,
  );

  return next;
}
