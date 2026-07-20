/** Hard caps and balance knobs locked to the product brief. */

export const MAX_ROUTES = 3;
export const MAX_FORMATION_UNITS = 50;

export const MUTATION_MIN = 0.2; // -80% floor relative to “full cut”… actually ±20–100% means multipliers
export const MUTATION_MAX = 2.0; // +100%
/** Absolute percentage delta range for mutation sliders (0.2..1.0 → ±20%..±100%). */
export const MUTATION_PCT_MIN = 0.2;
export const MUTATION_PCT_MAX = 1.0;

export const WAVE_INTERVAL_MIN = 10;
export const WAVE_INTERVAL_MAX = 60;

export const MAP_WIDTH = 40;
export const MAP_HEIGHT = 30;
export const ZONE_COUNT_MIN = 5;
export const ZONE_COUNT_MAX = 10;

export const SIM_HZ = 30;
export const SIM_DT = 1 / SIM_HZ;
export const REPLAY_INTERVAL = 1.0; // seconds

export const MAX_STRATEGY_WIN_RATE = 0.6;
export const BALANCE_RUNS = 10;

/** Tower / AI balance — tuned so no scripted strategy exceeds 60% over 10 runs. */
export const BALANCE = {
  towerBaseDps: 18,
  towerRange: 5,
  towerHp: 140,
  projectileSpeed: 14,
  rebuildCost: 1,
  upgradeCost: 2,
  baseAiBudget: 6,
  /** Extra budget per pattern-confidence point (0..1). */
  aiBudgetPerPattern: 8,
  coreHp: 620,
  unitSeparation: 0.35,
  spawnStagger: 0.35,
};
