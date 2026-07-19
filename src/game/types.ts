export type CreatureId =
  | 'swarm'
  | 'tank'
  | 'flyer'
  | 'rusher'
  | 'siege'
  | 'disruptor';

export type StatKey = 'hp' | 'speed' | 'armor' | 'damage';

export interface CreatureDef {
  id: CreatureId;
  name: string;
  description: string;
  color: string;
  flying: boolean;
  base: Record<StatKey, number>;
}

/** Signed mutation: magnitude must be in [0.2, 1.0]; sign chooses buff/debuff. */
export interface Mutation {
  stat: StatKey;
  /** Signed fraction in [-1, -0.2] U [0.2, 1]. */
  delta: number;
}

export interface GridPos {
  x: number;
  y: number;
}

export type CellType = 'wall' | 'road' | 'spawn' | 'core' | 'tower' | 'empty';

export type ZoneRole =
  | 'gate'
  | 'courtyard'
  | 'choke'
  | 'plaza'
  | 'wall'
  | 'keep'
  | 'bastion'
  | 'barracks'
  | 'market'
  | 'watchtower';

export interface Zone {
  id: number;
  role: ZoneRole;
  x: number;
  y: number;
  w: number;
  h: number;
  towerSlots: GridPos[];
}

export interface CityMap {
  width: number;
  height: number;
  cells: CellType[][];
  zones: Zone[];
  spawns: GridPos[];
  core: GridPos;
  seed: number;
}

export interface Route {
  id: number;
  /** Ordered waypoints in grid cells (player-drawn). */
  cells: GridPos[];
}

export interface FormationSlot {
  creatureId: CreatureId;
  /** Offset in formation grid (relative, not world). */
  ox: number;
  oy: number;
  routeId: number;
}

export interface BattlePlan {
  routes: Route[];
  formation: FormationSlot[];
  mutations: Mutation[];
  /** Seconds between wave launches, clamped 10–60. */
  waveInterval: number;
  /** Number of waves to launch this session. */
  waveCount: number;
}

export interface UnitStats {
  hp: number;
  maxHp: number;
  speed: number;
  armor: number;
  damage: number;
}

export interface SimUnit {
  id: number;
  creatureId: CreatureId;
  flying: boolean;
  routeId: number;
  path: GridPos[];
  pathIndex: number;
  x: number;
  y: number;
  stats: UnitStats;
  alive: boolean;
  color: string;
}

export type TowerKind = 'arrow' | 'splash' | 'antiAir' | 'slow';

export interface SimTower {
  id: number;
  x: number;
  y: number;
  zoneId: number;
  kind: TowerKind;
  level: number;
  hp: number;
  maxHp: number;
  range: number;
  dps: number;
  cooldown: number;
  targetId: number | null;
  destroyed: boolean;
}

export interface Projectile {
  id: number;
  x: number;
  y: number;
  tx: number;
  ty: number;
  speed: number;
  damage: number;
  splash: number;
  targetId: number;
  alive: boolean;
}

export interface AiDecision {
  t: number;
  action: string;
  explanation: string;
}

export interface WaveTelemetry {
  waveIndex: number;
  damageByRoute: Record<number, number>;
  killsByCreature: Partial<Record<CreatureId, number>>;
  unitsSpawned: number;
  unitsKilled: number;
  coreDamage: number;
  mutationExtremes: Mutation[];
  preferredRoutes: number[];
}

export interface PatternFeatures {
  routeBias: number[]; // length 3
  mutationAggression: number; // 0..1
  timingCadence: number; // normalized interval
  swarmAffinity: number;
  tankAffinity: number;
  flyerAffinity: number;
  confidence: number; // 0..1
}

export interface ReplayUnitSnap {
  id: number;
  x: number;
  y: number;
  hp: number;
  creatureId: CreatureId;
  alive: boolean;
}

export interface ReplayTowerSnap {
  id: number;
  x: number;
  y: number;
  kind: TowerKind;
  level: number;
  hp: number;
  targetId: number | null;
  destroyed: boolean;
}

export interface ReplayFrame {
  t: number;
  units: ReplayUnitSnap[];
  towers: ReplayTowerSnap[];
  decisions: AiDecision[];
  coreHp: number;
}

export type GamePhase = 'plan' | 'battle' | 'aftermath';

export type BattleOutcome = 'invasion_won' | 'city_held' | 'ongoing';
