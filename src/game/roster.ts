import type { CreatureDef, CreatureId } from './types';

export const CREATURE_ROSTER: CreatureDef[] = [
  {
    id: 'swarm',
    name: 'Swarmlings',
    description: 'Cheap mass infantry. Dies fast, overwhelms weak chokes.',
    color: '#6b8f3c',
    flying: false,
    base: { hp: 28, speed: 2.4, armor: 0, damage: 4 },
  },
  {
    id: 'tank',
    name: 'Ironhide',
    description: 'Slow armored brute that soaks tower fire.',
    color: '#5a6a7a',
    flying: false,
    base: { hp: 160, speed: 1.1, armor: 8, damage: 10 },
  },
  {
    id: 'flyer',
    name: 'Skyrend',
    description: 'Air unit that ignores ground walls and road costs.',
    color: '#3d7ea6',
    flying: true,
    base: { hp: 45, speed: 2.8, armor: 1, damage: 6 },
  },
  {
    id: 'rusher',
    name: 'Bloodbolt',
    description: 'Glass-cannon sprinter aimed at the keep.',
    color: '#b33a3a',
    flying: false,
    base: { hp: 36, speed: 3.6, armor: 0, damage: 8 },
  },
  {
    id: 'siege',
    name: 'War Tortoise',
    description: 'Heavy siege beast that shreds structures.',
    color: '#8a6b3d',
    flying: false,
    base: { hp: 110, speed: 0.85, armor: 4, damage: 18 },
  },
  {
    id: 'disruptor',
    name: 'Hex Wisp',
    description: 'Fragile caster that softens tower armor on hit.',
    color: '#2f8f7a',
    flying: false,
    base: { hp: 40, speed: 2.0, armor: 1, damage: 12 },
  },
];

const byId = new Map(CREATURE_ROSTER.map((c) => [c.id, c]));

export function getCreature(id: CreatureId): CreatureDef {
  const c = byId.get(id);
  if (!c) throw new Error(`Unknown creature: ${id}`);
  return c;
}
