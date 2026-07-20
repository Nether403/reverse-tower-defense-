import { BALANCE_RUNS, MAX_STRATEGY_WIN_RATE } from '../constants';
import { runSimulation } from '../sim/engine';
import type { BattlePlan, CreatureId, FormationSlot, Mutation, Route } from '../types';

export interface StrategyDef {
  id: string;
  name: string;
  build: (seed: number) => BattlePlan;
}

function routeLine(id: number, y: number): Route {
  const cells = [];
  for (let x = 1; x <= 28; x += 2) cells.push({ x, y });
  return { id, cells };
}

/** Deterministic y jitter from seed in [lo, hi]. */
function seededY(seed: number, salt: number, lo: number, hi: number): number {
  const span = hi - lo + 1;
  return lo + Math.abs((seed * 31 + salt * 17) % span);
}

function fillFormation(
  creatureId: CreatureId,
  count: number,
  routeId: number,
): FormationSlot[] {
  const slots: FormationSlot[] = [];
  const n = Math.min(50, count);
  for (let i = 0; i < n; i++) {
    slots.push({
      creatureId,
      ox: (i % 10) - 5,
      oy: Math.floor(i / 10) - 2,
      routeId,
    });
  }
  return slots;
}

function mixFormation(
  parts: { id: CreatureId; n: number; routeId: number }[],
): FormationSlot[] {
  const slots: FormationSlot[] = [];
  for (const p of parts) {
    for (let i = 0; i < p.n && slots.length < 50; i++) {
      slots.push({
        creatureId: p.id,
        ox: (slots.length % 10) - 5,
        oy: Math.floor(slots.length / 10) - 2,
        routeId: p.routeId,
      });
    }
  }
  return slots;
}

export const STRATEGIES: StrategyDef[] = [
  {
    id: 'pure_rush',
    name: 'Pure Rush',
    build: (seed) => ({
      routes: [routeLine(0, seededY(seed, 1, 12, 16))],
      formation: fillFormation('rusher', 40, 0),
      mutations: [{ stat: 'speed', delta: 0.8 } satisfies Mutation],
      waveInterval: 12,
      waveCount: 3,
    }),
  },
  {
    id: 'pure_tank',
    name: 'Pure Tank',
    build: (seed) => ({
      routes: [routeLine(0, seededY(seed, 2, 13, 17))],
      formation: fillFormation('tank', 24, 0),
      mutations: [{ stat: 'armor', delta: 0.6 }, { stat: 'hp', delta: 0.4 }],
      waveInterval: 25,
      waveCount: 3,
    }),
  },
  {
    id: 'triple_split',
    name: 'Triple Route Split',
    build: (seed) => {
      const y0 = seededY(seed, 3, 8, 11);
      const y1 = seededY(seed, 4, 14, 16);
      const y2 = seededY(seed, 5, 18, 22);
      return {
        routes: [routeLine(0, y0), routeLine(1, y1), routeLine(2, y2)],
        formation: mixFormation([
          { id: 'swarm', n: 18, routeId: 0 },
          { id: 'rusher', n: 16, routeId: 1 },
          { id: 'flyer', n: 16, routeId: 2 },
        ]),
        mutations: [{ stat: 'hp', delta: 0.3 }],
        waveInterval: 18,
        waveCount: 3,
      };
    },
  },
  {
    id: 'glass_cannon',
    name: 'Extreme Mutation Glass Cannon',
    build: (seed) => ({
      routes: [
        routeLine(0, seededY(seed, 6, 12, 15)),
        routeLine(1, seededY(seed, 7, 17, 20)),
      ],
      formation: mixFormation([
        { id: 'rusher', n: 25, routeId: 0 },
        { id: 'disruptor', n: 15, routeId: 1 },
      ]),
      mutations: [
        { stat: 'damage', delta: 1.0 },
        { stat: 'hp', delta: -0.6 },
        { stat: 'speed', delta: 0.5 },
      ],
      waveInterval: 15,
      waveCount: 3,
    }),
  },
  {
    id: 'slow_siege',
    name: 'Slow Siege',
    build: (seed) => ({
      routes: [routeLine(0, seededY(seed, 8, 13, 17))],
      formation: mixFormation([
        { id: 'siege', n: 16, routeId: 0 },
        { id: 'tank', n: 16, routeId: 0 },
        { id: 'swarm', n: 12, routeId: 0 },
      ]),
      mutations: [{ stat: 'damage', delta: 0.7 }, { stat: 'armor', delta: 0.4 }],
      waveInterval: 40,
      waveCount: 3,
    }),
  },
  // Adaptive-stress strategies
  {
    id: 'single_route_farm',
    name: 'Single Route Farm',
    build: (seed) => ({
      routes: [routeLine(0, seededY(seed, 9, 14, 18))],
      formation: mixFormation([
        { id: 'swarm', n: 28, routeId: 0 },
        { id: 'rusher', n: 22, routeId: 0 },
      ]),
      mutations: [{ stat: 'hp', delta: 0.4 }],
      waveInterval: 20,
      waveCount: 4,
    }),
  },
  {
    id: 'alternating_dual',
    name: 'Alternating Dual Route',
    build: (seed) => {
      const flip = seed % 2 === 0;
      return {
        routes: [
          routeLine(0, seededY(seed, 10, 10, 13)),
          routeLine(1, seededY(seed, 11, 17, 21)),
        ],
        formation: mixFormation([
          { id: flip ? 'rusher' : 'swarm', n: 22, routeId: 0 },
          { id: flip ? 'flyer' : 'tank', n: 22, routeId: 1 },
          { id: 'disruptor', n: 6, routeId: flip ? 0 : 1 },
        ]),
        mutations: [{ stat: 'speed', delta: 0.35 }, { stat: 'damage', delta: 0.3 }],
        waveInterval: 22,
        waveCount: 3,
      };
    },
  },
  {
    id: 'fast_cadence_swarm',
    name: 'Fast Cadence Swarm',
    build: (seed) => ({
      routes: [
        routeLine(0, seededY(seed, 12, 11, 14)),
        routeLine(1, seededY(seed, 13, 16, 19)),
      ],
      formation: mixFormation([
        { id: 'swarm', n: 30, routeId: 0 },
        { id: 'rusher', n: 12, routeId: 1 },
        { id: 'flyer', n: 8, routeId: 1 },
      ]),
      mutations: [{ stat: 'speed', delta: 0.5 }],
      waveInterval: 10,
      waveCount: 4,
    }),
  },
  {
    id: 'high_aggression_glass',
    name: 'High Aggression Glass',
    build: (seed) => ({
      routes: [routeLine(0, seededY(seed, 14, 13, 16))],
      formation: mixFormation([
        { id: 'rusher', n: 28, routeId: 0 },
        { id: 'disruptor', n: 12, routeId: 0 },
        { id: 'flyer', n: 10, routeId: 0 },
      ]),
      mutations: [
        { stat: 'damage', delta: 1.0 },
        { stat: 'speed', delta: 0.9 },
        { stat: 'hp', delta: -0.7 },
        { stat: 'armor', delta: -0.5 },
      ],
      waveInterval: 14,
      waveCount: 3,
    }),
  },
];

export interface StrategyResult {
  id: string;
  name: string;
  wins: number;
  runs: number;
  winRate: number;
  pass: boolean;
}

export interface BalanceReport {
  results: StrategyResult[];
  pass: boolean;
  maxWinRate: number;
}

/**
 * Run each scripted strategy `runs` times (default 10).
 * Passes if no strategy exceeds MAX_STRATEGY_WIN_RATE (60%).
 */
export function runBalanceHarness(
  runs = BALANCE_RUNS,
  baseSeed = 1000,
): BalanceReport {
  const results: StrategyResult[] = [];

  for (const strat of STRATEGIES) {
    let wins = 0;
    for (let i = 0; i < runs; i++) {
      const seed = baseSeed + i * 17 + strat.id.length * 31;
      const plan = strat.build(seed);
      const sim = runSimulation(plan, seed, { maxTime: 240 });
      if (sim.outcome === 'invasion_won') wins++;
    }
    const winRate = wins / runs;
    results.push({
      id: strat.id,
      name: strat.name,
      wins,
      runs,
      winRate,
      pass: winRate <= MAX_STRATEGY_WIN_RATE + 1e-9,
    });
  }

  const maxWinRate = Math.max(...results.map((r) => r.winRate), 0);
  return {
    results,
    pass: results.every((r) => r.pass),
    maxWinRate,
  };
}
