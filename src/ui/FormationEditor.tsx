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
      const moving = slotAt(formation, ox, oy);
      if (!moving) return;
      const without = formation.filter((s) => !(s.ox === ox && s.oy === oy));
      const blocked = slotAt(without, tox, toy);
      const next = blocked
        ? without.map((s) =>
            s.ox === tox && s.oy === toy ? { ...moving, ox: tox, oy: toy } : s,
          )
        : [...without, { ...moving, ox: tox, oy: toy }];
      // If we replaced, remove old at target first properly:
      const cleaned = next.filter(
        (s, i, arr) => arr.findIndex((t) => t.ox === s.ox && t.oy === s.oy) === i,
      );
      onChange(cleaned);
    } catch {
      place(tox, toy);
    }
  };

  return (
    <div className="panel">
      <h2>Formation</h2>
      <p className="hint">
        Click to place/remove. Drag to rearrange. Cap {MAX_FORMATION_UNITS} —{' '}
        {formation.length}/{MAX_FORMATION_UNITS} on route {activeRouteId}.
      </p>
      <div className="formation-board" role="grid" aria-label="Formation editor">
        {Array.from({ length: ROWS }, (_, row) =>
          Array.from({ length: COLS }, (_, col) => {
            const ox = col - Math.floor(COLS / 2);
            const oy = row - Math.floor(ROWS / 2);
            const slot = slotAt(formation, ox, oy);
            const color = slot ? getCreature(slot.creatureId).color : undefined;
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
                title={slot ? `${slot.creatureId} → route ${slot.routeId}` : 'Empty'}
              >
                {slot ? slot.creatureId.slice(0, 2) : ''}
              </div>
            );
          }),
        )}
      </div>
    </div>
  );
}
