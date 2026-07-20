import type {
  CityMap,
  GridPos,
  Projectile,
  Route,
  SimTower,
  SimUnit,
  TowerKind,
} from '../game/types';

const CELL = 16;

function towerKindLabel(kind: TowerKind): string {
  switch (kind) {
    case 'splash':
      return 'S';
    case 'antiAir':
      return 'AA';
    case 'slow':
      return 'Sl';
    default:
      return 'A';
  }
}

export function mapPixelSize(map: CityMap): { w: number; h: number } {
  return { w: map.width * CELL, h: map.height * CELL };
}

export function cellFromEvent(
  canvas: HTMLCanvasElement,
  map: CityMap,
  clientX: number,
  clientY: number,
): GridPos | null {
  const rect = canvas.getBoundingClientRect();
  const sx = canvas.width / rect.width;
  const sy = canvas.height / rect.height;
  const x = Math.floor(((clientX - rect.left) * sx) / CELL);
  const y = Math.floor(((clientY - rect.top) * sy) / CELL);
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return null;
  return { x, y };
}

export function drawCityMap(
  ctx: CanvasRenderingContext2D,
  map: CityMap,
  opts: {
    routes?: Route[];
    activeRouteId?: number;
    units?: SimUnit[];
    towers?: SimTower[];
    projectiles?: Projectile[];
    coreHp?: number;
    coreMax?: number;
  } = {},
): void {
  const { w, h } = mapPixelSize(map);
  ctx.clearRect(0, 0, w, h);

  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const cell = map.cells[y][x];
      switch (cell) {
        case 'wall':
          ctx.fillStyle = '#4a554c';
          break;
        case 'road':
          ctx.fillStyle = '#cfc5b0';
          break;
        case 'spawn':
          ctx.fillStyle = '#9a4a2e';
          break;
        case 'core':
          ctx.fillStyle = '#c4a35a';
          break;
        case 'tower':
          ctx.fillStyle = '#7a8a7c';
          break;
        default:
          ctx.fillStyle = '#8a9286';
      }
      ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    }
  }

  // Zone outlines
  ctx.lineWidth = 1.5;
  for (const z of map.zones) {
    ctx.strokeStyle = 'rgba(28,36,32,0.35)';
    ctx.strokeRect(z.x * CELL + 1, z.y * CELL + 1, z.w * CELL - 2, z.h * CELL - 2);
    ctx.fillStyle = 'rgba(28,36,32,0.55)';
    ctx.font = '10px IBM Plex Mono, monospace';
    ctx.fillText(z.role, z.x * CELL + 3, z.y * CELL + 11);
  }

  // Routes
  if (opts.routes) {
    const colors = ['#9a4a2e', '#2f6b4f', '#3a4550'];
    for (const r of opts.routes) {
      if (!r.cells.length) continue;
      ctx.strokeStyle = colors[r.id % colors.length];
      ctx.lineWidth = opts.activeRouteId === r.id ? 3.5 : 2;
      ctx.globalAlpha = opts.activeRouteId === r.id || opts.activeRouteId === undefined ? 0.95 : 0.45;
      ctx.beginPath();
      r.cells.forEach((c, i) => {
        const px = c.x * CELL + CELL / 2;
        const py = c.y * CELL + CELL / 2;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.globalAlpha = 1;
      for (const c of r.cells) {
        ctx.fillStyle = colors[r.id % colors.length];
        ctx.beginPath();
        ctx.arc(c.x * CELL + CELL / 2, c.y * CELL + CELL / 2, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  if (opts.towers) {
    for (const tw of opts.towers) {
      const half = 4 + Math.min(5, tw.level);
      if (tw.destroyed) {
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
      } else {
        ctx.fillStyle =
          tw.kind === 'splash'
            ? '#b33a3a'
            : tw.kind === 'antiAir'
              ? '#3d7ea6'
              : tw.kind === 'slow'
                ? '#2f8f7a'
                : '#1c2420';
      }
      ctx.fillRect(tw.x * CELL - half, tw.y * CELL - half, half * 2, half * 2);
      if (!tw.destroyed) {
        ctx.fillStyle = '#f2efe6';
        ctx.font = '8px IBM Plex Mono, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          `${towerKindLabel(tw.kind)}${tw.level}`,
          tw.x * CELL,
          tw.y * CELL,
        );
        ctx.textAlign = 'start';
        ctx.textBaseline = 'alphabetic';
      }
    }
  }

  if (opts.projectiles) {
    for (const p of opts.projectiles) {
      if (!p.alive) continue;
      const x0 = p.x * CELL;
      const y0 = p.y * CELL;
      const x1 = p.tx * CELL;
      const y1 = p.ty * CELL;
      ctx.strokeStyle = p.splash > 0 ? 'rgba(179,58,58,0.85)' : 'rgba(28,36,32,0.8)';
      ctx.lineWidth = p.splash > 0 ? 2 : 1.25;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      ctx.fillStyle = p.splash > 0 ? '#b33a3a' : '#1c2420';
      ctx.beginPath();
      ctx.arc(x0, y0, p.splash > 0 ? 2.5 : 1.75, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (opts.units) {
    for (const u of opts.units) {
      if (!u.alive) continue;
      ctx.fillStyle = u.color;
      ctx.beginPath();
      ctx.arc(u.x * CELL, u.y * CELL, u.flying ? 4.5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      // hp pip
      const pct = u.stats.hp / u.stats.maxHp;
      ctx.fillStyle = '#1c2420';
      ctx.fillRect(u.x * CELL - 5, u.y * CELL - 8, 10, 2);
      ctx.fillStyle = pct > 0.4 ? '#2f6b4f' : '#8b2e2e';
      ctx.fillRect(u.x * CELL - 5, u.y * CELL - 8, 10 * pct, 2);
    }
  }

  // Core HP
  if (opts.coreHp !== undefined && opts.coreMax) {
    const cx = map.core.x * CELL;
    const cy = map.core.y * CELL;
    const pct = Math.max(0, opts.coreHp / opts.coreMax);
    ctx.fillStyle = 'rgba(28,36,32,0.7)';
    ctx.fillRect(cx - 10, cy - 14, 20, 3);
    ctx.fillStyle = '#c4a35a';
    ctx.fillRect(cx - 10, cy - 14, 20 * pct, 3);
  }
}
