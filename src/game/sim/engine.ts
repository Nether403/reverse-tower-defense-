import { applyCityAiWaveResponse, createCityAiState, type CityAiState } from '../ai/cityAI';
import { emptyPattern, updatePattern } from '../ai/patternTracker';
import { SIM_DT } from '../constants';
import { generateCity } from '../map/procgen';
import {
  allSpawnsDone,
  createWorld,
  livingUnits,
  stepWorld,
  type WorldState,
} from '../physics/world';
import { ReplayRecorder } from '../replay/recorder';
import type {
  AiDecision,
  BattleOutcome,
  BattlePlan,
  CityMap,
  PatternFeatures,
  ReplayFrame,
  WaveTelemetry,
} from '../types';
import { validatePlan } from '../waves/scheduler';

export interface SimResult {
  outcome: BattleOutcome;
  coreHp: number;
  t: number;
  explanations: string[];
  decisions: AiDecision[];
  frames: ReplayFrame[];
  pattern: PatternFeatures;
  map: CityMap;
}

export interface SimHooks {
  onFrame?: (world: WorldState, explanations: string[]) => void;
  maxTime?: number;
}

function compositionFromPlan(plan: BattlePlan): Partial<Record<string, number>> {
  const c: Partial<Record<string, number>> = {};
  for (const s of plan.formation) {
    c[s.creatureId] = (c[s.creatureId] ?? 0) + 1;
  }
  return c;
}

function waveBoundaryTimes(plan: BattlePlan): number[] {
  const times: number[] = [];
  for (let w = 0; w < plan.waveCount; w++) {
    // End of wave ≈ start of next wave (or after last units die — we trigger at interval boundaries)
    times.push((w + 1) * plan.waveInterval);
  }
  return times;
}

/**
 * Headless (or hookable) simulation of a full invasion plan.
 */
export function runSimulation(
  planInput: BattlePlan,
  seed: number,
  hooks: SimHooks = {},
): SimResult {
  const plan = validatePlan(planInput);
  const map = generateCity(seed);
  const world = createWorld(map, plan);
  const replay = new ReplayRecorder();
  let pattern = emptyPattern();
  let ai = createCityAiState();
  const waveEnds = waveBoundaryTimes(plan);
  let waveIdx = 0;
  const maxTime = hooks.maxTime ?? plan.waveCount * plan.waveInterval + 90;

  replay.maybeCapture(world.t, world.units, world.towers, world.coreHp);

  while (world.t < maxTime) {
    stepWorld(world, SIM_DT);
    replay.maybeCapture(world.t, world.units, world.towers, world.coreHp);
    hooks.onFrame?.(world, ai.explanations);

    // Wave AI response at interval boundaries
    while (waveIdx < waveEnds.length && world.t >= waveEnds[waveIdx] - 1e-9) {
      const telemetry: WaveTelemetry = {
        waveIndex: waveIdx,
        damageByRoute: { ...world.damageByRoute },
        killsByCreature: { ...world.killsByCreature },
        unitsSpawned: world.unitsSpawned,
        unitsKilled: world.unitsKilled,
        coreDamage: world.coreDamageThisWave,
        mutationExtremes: plan.mutations,
        preferredRoutes: Object.entries(world.damageByRoute)
          .sort((a, b) => b[1] - a[1])
          .map(([k]) => Number(k)),
      };
      pattern = updatePattern(
        pattern,
        telemetry,
        plan.waveInterval,
        compositionFromPlan(plan),
      );
      const res = applyCityAiWaveResponse({
        t: world.t,
        towers: world.towers,
        zones: map.zones,
        pattern,
        telemetry,
        state: ai,
      });
      world.towers = res.towers;
      ai = res.state;
      for (const d of res.decisions) replay.noteDecision(d);
      world.coreDamageThisWave = 0;
      waveIdx++;
    }

    if (world.coreHp <= 0) {
      replay.finalize(world.t, world.units, world.towers, 0);
      return {
        outcome: 'invasion_won',
        coreHp: 0,
        t: world.t,
        explanations: ai.explanations,
        decisions: ai.decisions,
        frames: replay.frames,
        pattern,
        map,
      };
    }

    if (allSpawnsDone(world) && livingUnits(world) === 0 && waveIdx >= waveEnds.length) {
      break;
    }
  }

  // Final AI pass if waves remain unprocessed
  if (waveIdx < plan.waveCount) {
    const telemetry: WaveTelemetry = {
      waveIndex: waveIdx,
      damageByRoute: { ...world.damageByRoute },
      killsByCreature: { ...world.killsByCreature },
      unitsSpawned: world.unitsSpawned,
      unitsKilled: world.unitsKilled,
      coreDamage: world.coreDamageThisWave,
      mutationExtremes: plan.mutations,
      preferredRoutes: [],
    };
    pattern = updatePattern(pattern, telemetry, plan.waveInterval, compositionFromPlan(plan));
    const res = applyCityAiWaveResponse({
      t: world.t,
      towers: world.towers,
      zones: map.zones,
      pattern,
      telemetry,
      state: ai,
    });
    world.towers = res.towers;
    ai = res.state;
  }

  replay.finalize(world.t, world.units, world.towers, world.coreHp);

  return {
    outcome: world.coreHp <= 0 ? 'invasion_won' : 'city_held',
    coreHp: Math.max(0, world.coreHp),
    t: world.t,
    explanations: ai.explanations,
    decisions: ai.decisions,
    frames: replay.frames,
    pattern,
    map,
  };
}

/** Live battle controller for the UI — steps in real time. */
export class LiveBattle {
  world: WorldState;
  map: CityMap;
  plan: BattlePlan;
  pattern: PatternFeatures = emptyPattern();
  ai: CityAiState = createCityAiState();
  replay = new ReplayRecorder();
  waveIdx = 0;
  waveEnds: number[];
  outcome: BattleOutcome = 'ongoing';
  latestDecisions: AiDecision[] = [];

  constructor(planInput: BattlePlan, seed: number) {
    this.plan = validatePlan(planInput);
    this.map = generateCity(seed);
    this.world = createWorld(this.map, this.plan);
    this.waveEnds = waveBoundaryTimes(this.plan);
    this.replay.maybeCapture(0, this.world.units, this.world.towers, this.world.coreHp);
  }

  step(dt: number): void {
    if (this.outcome !== 'ongoing') return;
    const steps = Math.max(1, Math.round(dt / SIM_DT));
    for (let i = 0; i < steps; i++) {
      stepWorld(this.world, SIM_DT);
      this.replay.maybeCapture(
        this.world.t,
        this.world.units,
        this.world.towers,
        this.world.coreHp,
      );
      this.checkWaveAi();
      if (this.world.coreHp <= 0) {
        this.outcome = 'invasion_won';
        this.replay.finalize(
          this.world.t,
          this.world.units,
          this.world.towers,
          0,
        );
        return;
      }
    }
    if (
      allSpawnsDone(this.world) &&
      livingUnits(this.world) === 0 &&
      this.waveIdx >= this.waveEnds.length
    ) {
      this.outcome = 'city_held';
      this.replay.finalize(
        this.world.t,
        this.world.units,
        this.world.towers,
        this.world.coreHp,
      );
    }
  }

  private checkWaveAi(): void {
    while (
      this.waveIdx < this.waveEnds.length &&
      this.world.t >= this.waveEnds[this.waveIdx] - 1e-9
    ) {
      const telemetry: WaveTelemetry = {
        waveIndex: this.waveIdx,
        damageByRoute: { ...this.world.damageByRoute },
        killsByCreature: { ...this.world.killsByCreature },
        unitsSpawned: this.world.unitsSpawned,
        unitsKilled: this.world.unitsKilled,
        coreDamage: this.world.coreDamageThisWave,
        mutationExtremes: this.plan.mutations,
        preferredRoutes: Object.entries(this.world.damageByRoute)
          .sort((a, b) => b[1] - a[1])
          .map(([k]) => Number(k)),
      };
      this.pattern = updatePattern(
        this.pattern,
        telemetry,
        this.plan.waveInterval,
        compositionFromPlan(this.plan),
      );
      const res = applyCityAiWaveResponse({
        t: this.world.t,
        towers: this.world.towers,
        zones: this.map.zones,
        pattern: this.pattern,
        telemetry,
        state: this.ai,
      });
      this.world.towers = res.towers;
      this.ai = res.state;
      this.latestDecisions = res.decisions;
      for (const d of res.decisions) this.replay.noteDecision(d);
      this.world.coreDamageThisWave = 0;
      this.waveIdx++;
    }
  }
}
