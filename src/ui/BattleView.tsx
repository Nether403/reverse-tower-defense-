import { useEffect, useRef } from 'react';
import { BALANCE } from '../game/constants';
import type {
  CityMap,
  Projectile,
  ReplayFrame,
  Route,
  SimTower,
  SimUnit,
} from '../game/types';
import { drawCityMap, mapPixelSize } from './mapRender';

interface Props {
  map: CityMap;
  routes?: Route[];
  units?: SimUnit[];
  towers?: SimTower[];
  projectiles?: Projectile[];
  coreHp?: number;
  /** Forces canvas redraw each simulation tick. */
  tick?: number;
  /** When set, render from replay frame instead of live units. */
  frame?: ReplayFrame | null;
}

export function BattleView({
  map,
  routes,
  units,
  towers,
  projectiles,
  coreHp,
  tick,
  frame,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { w, h } = mapPixelSize(map);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    if (frame) {
      const fakeUnits: SimUnit[] = frame.units.map((u) => ({
        id: u.id,
        creatureId: u.creatureId,
        flying: u.creatureId === 'flyer',
        routeId: 0,
        path: [],
        pathIndex: 0,
        x: u.x,
        y: u.y,
        stats: { hp: u.hp, maxHp: Math.max(u.hp, 1), speed: 0, armor: 0, damage: 0 },
        alive: u.alive,
        color:
          u.creatureId === 'swarm'
            ? '#6b8f3c'
            : u.creatureId === 'tank'
              ? '#5a6a7a'
              : u.creatureId === 'flyer'
                ? '#3d7ea6'
                : u.creatureId === 'rusher'
                  ? '#b33a3a'
                  : u.creatureId === 'siege'
                    ? '#8a6b3d'
                    : '#2f8f7a',
      }));
      const fakeTowers: SimTower[] = frame.towers.map((t) => ({
        ...t,
        zoneId: 0,
        range: 0,
        dps: 0,
        cooldown: 0,
        maxHp: Math.max(t.hp, 1),
      }));
      drawCityMap(ctx, map, {
        routes,
        units: fakeUnits,
        towers: fakeTowers,
        coreHp: frame.coreHp,
        coreMax: BALANCE.coreHp,
      });
    } else {
      drawCityMap(ctx, map, {
        routes,
        units,
        towers,
        projectiles,
        coreHp,
        coreMax: BALANCE.coreHp,
      });
    }
  }, [map, routes, units, towers, projectiles, coreHp, frame, tick]);

  return (
    <div className="map-stage">
      <canvas ref={canvasRef} />
    </div>
  );
}
