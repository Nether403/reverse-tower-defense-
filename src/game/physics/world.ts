import { BALANCE, SIM_DT } from '../constants';
import { applyMutationsToBase } from '../mutations/apply';
import { routeToPath } from '../pathfinding/astar';
import { getCreature } from '../roster';
import type {
  BattlePlan,
  CityMap,
  Projectile,
  SimTower,
  SimUnit,
} from '../types';
import { buildSpawnSchedule } from '../waves/scheduler';

let nextId = 1;
function id(): number {
  return nextId++;
}

export function resetIds(n = 1): void {
  nextId = n;
}

export function createInitialTowers(map: CityMap): SimTower[] {
  const towers: SimTower[] = [];
  for (const z of map.zones) {
    for (const slot of z.towerSlots) {
      towers.push({
        id: id(),
        x: slot.x + 0.5,
        y: slot.y + 0.5,
        zoneId: z.id,
        kind: 'arrow',
        level: 1,
        hp: BALANCE.towerHp,
        maxHp: BALANCE.towerHp,
        range: BALANCE.towerRange,
        dps: BALANCE.towerBaseDps,
        cooldown: 0,
        targetId: null,
        destroyed: false,
      });
    }
  }
  return towers;
}

export interface WorldState {
  map: CityMap;
  plan: BattlePlan;
  units: SimUnit[];
  towers: SimTower[];
  projectiles: Projectile[];
  coreHp: number;
  t: number;
  spawnIndex: number;
  schedule: ReturnType<typeof buildSpawnSchedule>;
  damageByRoute: Record<number, number>;
  killsByCreature: Partial<Record<string, number>>;
  coreDamageThisWave: number;
  unitsSpawned: number;
  unitsKilled: number;
  currentWave: number;
  waveEndedFlags: Set<number>;
}

export function createWorld(map: CityMap, plan: BattlePlan): WorldState {
  resetIds(1);
  return {
    map,
    plan,
    units: [],
    towers: createInitialTowers(map),
    projectiles: [],
    coreHp: BALANCE.coreHp,
    t: 0,
    spawnIndex: 0,
    schedule: buildSpawnSchedule(plan, BALANCE.spawnStagger),
    damageByRoute: {},
    killsByCreature: {},
    coreDamageThisWave: 0,
    unitsSpawned: 0,
    unitsKilled: 0,
    currentWave: 0,
    waveEndedFlags: new Set(),
  };
}

function spawnUnit(world: WorldState, slotIndex: number): void {
  const entry = world.schedule[slotIndex];
  if (!entry) return;
  const { slot, waveIndex } = entry;
  const def = getCreature(slot.creatureId);
  const route = world.plan.routes.find((r) => r.id === slot.routeId) ?? world.plan.routes[0];
  const path = routeToPath(world.map, route?.cells ?? [], def.flying);
  if (path.length === 0) return;

  const stats = applyMutationsToBase(slot.creatureId, world.plan.mutations);
  const start = path[0];
  world.units.push({
    id: id(),
    creatureId: slot.creatureId,
    flying: def.flying,
    routeId: slot.routeId,
    path,
    pathIndex: 0,
    x: start.x + 0.5 + slot.ox * 0.15,
    y: start.y + 0.5 + slot.oy * 0.15,
    stats,
    alive: true,
    color: def.color,
  });
  world.unitsSpawned++;
  world.currentWave = Math.max(world.currentWave, waveIndex);
}

function moveUnits(world: WorldState, dt: number): void {
  const alive = world.units.filter((u) => u.alive);

  for (const u of alive) {
    if (u.pathIndex >= u.path.length - 1) {
      // At core
      const dmg = Math.max(1, u.stats.damage - 0);
      world.coreHp -= dmg;
      world.coreDamageThisWave += dmg;
      world.damageByRoute[u.routeId] = (world.damageByRoute[u.routeId] ?? 0) + dmg;
      u.alive = false;
      continue;
    }

    const target = u.path[u.pathIndex + 1];
    const tx = target.x + 0.5;
    const ty = target.y + 0.5;
    let dx = tx - u.x;
    let dy = ty - u.y;

    // Separation
    for (const o of alive) {
      if (o.id === u.id) continue;
      const ox = u.x - o.x;
      const oy = u.y - o.y;
      const dist = Math.hypot(ox, oy) || 0.001;
      if (dist < BALANCE.unitSeparation) {
        dx += (ox / dist) * 0.5;
        dy += (oy / dist) * 0.5;
      }
    }

    const len = Math.hypot(dx, dy) || 1;
    const step = u.stats.speed * dt;
    u.x += (dx / len) * step;
    u.y += (dy / len) * step;

    if (Math.hypot(tx - u.x, ty - u.y) < 0.2) {
      u.pathIndex++;
    }

    // Melee towers in range
    for (const tw of world.towers) {
      if (tw.destroyed) continue;
      const d = Math.hypot(tw.x - u.x, tw.y - u.y);
      if (d < 0.55) {
        tw.hp -= u.stats.damage * dt;
        if (u.creatureId === 'disruptor') {
          tw.dps = Math.max(4, tw.dps * (1 - 0.02 * dt));
        }
        if (tw.hp <= 0) {
          tw.destroyed = true;
          tw.hp = 0;
          tw.targetId = null;
        }
      }
    }
  }
}

function towerFire(world: WorldState, dt: number): void {
  const alive = world.units.filter((u) => u.alive);
  for (const tw of world.towers) {
    if (tw.destroyed) continue;
    tw.cooldown = Math.max(0, tw.cooldown - dt);
    let target = alive.find((u) => u.id === tw.targetId && u.alive) ?? null;
    if (!target) {
      let best: SimUnit | null = null;
      let bestD = Infinity;
      for (const u of alive) {
        if (tw.kind === 'antiAir' && !u.flying) continue;
        if (tw.kind !== 'antiAir' && u.flying && tw.kind === 'arrow') {
          // arrows weak vs flyers — still can target but prefer ground
        }
        const d = Math.hypot(u.x - tw.x, u.y - tw.y);
        if (d <= tw.range && d < bestD) {
          bestD = d;
          best = u;
        }
      }
      target = best;
      tw.targetId = target?.id ?? null;
    } else {
      const d = Math.hypot(target.x - tw.x, target.y - tw.y);
      if (d > tw.range) {
        tw.targetId = null;
        target = null;
      }
    }

    if (target && tw.cooldown <= 0) {
      const vsTank =
        (target.creatureId === 'tank' || target.creatureId === 'siege') &&
        (tw.kind === 'slow' || tw.level >= 2)
          ? 1.25
          : 1;
      const shotDamage =
        tw.dps *
        vsTank *
        (tw.kind === 'antiAir' && target.flying
          ? 1.4
          : tw.kind === 'arrow' && target.flying
            ? 0.45
            : tw.kind === 'slow'
              ? 1.15
              : 1);
      world.projectiles.push({
        id: id(),
        x: tw.x,
        y: tw.y,
        tx: target.x,
        ty: target.y,
        speed: BALANCE.projectileSpeed,
        damage: shotDamage,
        splash: tw.kind === 'splash' ? 1.2 : 0,
        targetId: target.id,
        alive: true,
      });
      tw.cooldown = tw.kind === 'splash' ? 0.9 : tw.kind === 'slow' ? 0.7 : 0.55;
    }
  }
}

function stepProjectiles(world: WorldState, dt: number): void {
  for (const p of world.projectiles) {
    if (!p.alive) continue;
    const target = world.units.find((u) => u.id === p.targetId);
    if (target?.alive) {
      p.tx = target.x;
      p.ty = target.y;
    }
    const dx = p.tx - p.x;
    const dy = p.ty - p.y;
    const dist = Math.hypot(dx, dy) || 1;
    const step = p.speed * dt;
    if (step >= dist) {
      p.x = p.tx;
      p.y = p.ty;
      applyHit(world, p);
      p.alive = false;
    } else {
      p.x += (dx / dist) * step;
      p.y += (dy / dist) * step;
    }
  }
  world.projectiles = world.projectiles.filter((p) => p.alive);
}

function applyHit(world: WorldState, p: Projectile): void {
  const hit = (u: SimUnit, raw: number) => {
    if (!u.alive) return;
    const mitigated = Math.max(0.5, raw - u.stats.armor * 0.35);
    u.stats.hp -= mitigated;
    // slow towers
    const tw = world.towers.find((t) => !t.destroyed && t.targetId === u.id && t.kind === 'slow');
    if (tw) u.stats.speed = Math.max(0.3, u.stats.speed * 0.92);

    if (u.stats.hp <= 0) {
      u.alive = false;
      world.unitsKilled++;
      world.killsByCreature[u.creatureId] =
        (world.killsByCreature[u.creatureId] ?? 0) + 1;
    }
  };

  if (p.splash > 0) {
    for (const u of world.units) {
      if (!u.alive) continue;
      const d = Math.hypot(u.x - p.x, u.y - p.y);
      if (d <= p.splash) hit(u, p.damage * (1 - d / p.splash) * 0.85);
    }
  } else {
    const u = world.units.find((x) => x.id === p.targetId);
    if (u) hit(u, p.damage);
  }
}

export function stepWorld(world: WorldState, dt = SIM_DT): void {
  world.t += dt;

  while (
    world.spawnIndex < world.schedule.length &&
    world.schedule[world.spawnIndex].t <= world.t
  ) {
    spawnUnit(world, world.spawnIndex);
    world.spawnIndex++;
  }

  moveUnits(world, dt);
  towerFire(world, dt);
  stepProjectiles(world, dt);
}

export function allSpawnsDone(world: WorldState): boolean {
  return world.spawnIndex >= world.schedule.length;
}

export function livingUnits(world: WorldState): number {
  return world.units.filter((u) => u.alive).length;
}
