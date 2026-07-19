import { useEffect, useRef } from 'react';
import { MAX_ROUTES } from '../game/constants';
import type { CityMap, Route } from '../game/types';
import { cellFromEvent, drawCityMap, mapPixelSize } from './mapRender';

interface Props {
  map: CityMap;
  routes: Route[];
  activeRouteId: number;
  onActiveRoute: (id: number) => void;
  onRoutes: (routes: Route[]) => void;
}

export function RouteDrawer({
  map,
  routes,
  activeRouteId,
  onActiveRoute,
  onRoutes,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { w, h } = mapPixelSize(map);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    drawCityMap(ctx, map, { routes, activeRouteId });
  }, [map, routes, activeRouteId]);

  const ensureRoute = (id: number): Route[] => {
    const copy = routes.map((r) => ({ ...r, cells: [...r.cells] }));
    if (!copy.find((r) => r.id === id)) {
      if (copy.length >= MAX_ROUTES) return copy;
      copy.push({ id, cells: [] });
    }
    return copy;
  };

  const paint = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const cell = cellFromEvent(canvas, map, clientX, clientY);
    if (!cell) return;
    const next = ensureRoute(activeRouteId);
    const route = next.find((r) => r.id === activeRouteId)!;
    const last = route.cells[route.cells.length - 1];
    if (last && last.x === cell.x && last.y === cell.y) return;
    route.cells.push(cell);
    onRoutes(next);
  };

  return (
    <div className="map-stage">
      <div className="route-tabs" style={{ padding: '0.6rem' }}>
        {Array.from({ length: MAX_ROUTES }, (_, i) => (
          <button
            key={i}
            type="button"
            className={activeRouteId === i ? 'active' : 'secondary'}
            onClick={() => onActiveRoute(i)}
          >
            Route {i}
          </button>
        ))}
        <button
          type="button"
          className="secondary"
          onClick={() => {
            onRoutes(
              routes.map((r) =>
                r.id === activeRouteId ? { ...r, cells: [] } : r,
              ),
            );
          }}
        >
          Clear route
        </button>
      </div>
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          drawing.current = true;
          (e.target as HTMLCanvasElement).setPointerCapture(e.pointerId);
          paint(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (!drawing.current) return;
          paint(e.clientX, e.clientY);
        }}
        onPointerUp={() => {
          drawing.current = false;
        }}
      />
    </div>
  );
}
