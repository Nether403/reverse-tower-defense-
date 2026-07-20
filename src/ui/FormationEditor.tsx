import type { DragEvent } from 'react';
import { MAX_FORMATION_UNITS } from '../game/constants';
import { getCreature } from '../game/roster';
import type { CreatureId, FormationSlot } from '../game/types';

const COLS = 10;
const ROWS = 5;

interface Props {
  formation: FormationSlot[];
  selectedCreature: CreatureId;
  activeRouteId: number;
  onChange: (next: FormationSlot[]) => void;
}

function slotAt(formation: FormationSlot[], ox: number, oy: number): FormationSlot | undefined {
  return formation.find((s) => s.ox === ox && s.oy === oy);
}

/** Move or swap a formation slot. Preserves each unit's routeId. */
export function moveOrSwapFormation(
  formation: FormationSlot[],
  fromOx: number,
  fromOy: number,
  toOx: number,
  toOy: number,
): FormationSlot[] {
  const moving = slotAt(formation, fromOx, fromOy);
  if (!moving) return formation;
  if (fromOx === toOx && fromOy === toOy) return formation;

  const without = formation.filter((s) => !(s.ox === fromOx && s.oy === fromOy));
  const blocked = slotAt(without, toOx, toOy);
  if (blocked) {
    return [
      ...without.filter((s) => !(s.ox === toOx && s.oy === toOy)),
      { ...moving, ox: toOx, oy: toOy },
      { ...blocked, ox: fromOx, oy: fromOy },
    ];
  }
  return [...without, { ...moving, ox: toOx, oy: toOy }];
}

export function FormationEditor({
  formation,
  selectedCreature,
  activeRouteId,
  onChange,
}: Props) {
  const place = (ox: number, oy: number) => {
    const existing = slotAt(formation, ox, oy);
    if (existing) {
      onChange(formation.filter((s) => !(s.ox === ox && s.oy === oy)));
      return;
    }
    if (formation.length >= MAX_FORMATION_UNITS) return;
    onChange([
      ...formation,
      { creatureId: selectedCreature, ox, oy, routeId: activeRouteId },
    ]);
  };

  const onDragStart = (e: DragEvent, ox: number, oy: number) => {
    e.dataTransfer.setData('text/plain', JSON.stringify({ ox, oy }));
  };

  const onDrop = (e: DragEvent, tox: number, toy: number) => {
    e.preventDefault();
    const raw = e.dataTransfer.getData('text/plain');
    if (!raw) {
      place(tox, toy);
      return;
    }
    try {
      const { ox, oy } = JSON.parse(raw) as { ox: number; oy: number };
      onChange(moveOrSwapFormation(formation, ox, oy, tox, toy));
    } catch {
      place(tox, toy);
    }
  };

  return (
    <div className="panel">
      <h2>Formation</h2>
      <p className="hint">
        Click to place/remove on active route {activeRouteId}. Drag to rearrange
        (swap keeps each unit&apos;s route). Cap {MAX_FORMATION_UNITS} —{' '}
        {formation.length}/{MAX_FORMATION_UNITS}.
      </p>
      <div className="formation-board" role="grid" aria-label="Formation editor">
        {Array.from({ length: ROWS }, (_, row) =>
          Array.from({ length: COLS }, (_, col) => {
            const ox = col - Math.floor(COLS / 2);
            const oy = row - Math.floor(ROWS / 2);
            const slot = slotAt(formation, ox, oy);
            const color = slot ? getCreature(slot.creatureId).color : undefined;
            const abbr = slot ? slot.creatureId.slice(0, 2) : '';
            return (
              <div
                key={`${ox},${oy}`}
                className={`formation-cell${slot ? ' filled' : ''}`}
                style={color ? { background: color } : undefined}
                draggable={!!slot}
                onDragStart={(e) => onDragStart(e, ox, oy)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => onDrop(e, ox, oy)}
                onClick={() => place(ox, oy)}
                title={
                  slot
                    ? `${slot.creatureId} → route ${slot.routeId}`
                    : `Empty — place on route ${activeRouteId}`
                }
              >
                {slot ? `${abbr}·${slot.routeId}` : ''}
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}
