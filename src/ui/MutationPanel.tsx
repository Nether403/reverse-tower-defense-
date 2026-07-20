import { MUTATION_PCT_MAX, MUTATION_PCT_MIN } from '../game/constants';
import { clampMutationDelta, mutationLabel } from '../game/mutations/apply';
import type { Mutation, StatKey } from '../game/types';

const STATS: StatKey[] = ['hp', 'speed', 'armor', 'damage'];

interface Props {
  mutations: Mutation[];
  onChange: (next: Mutation[]) => void;
}

function deltaFor(mutations: Mutation[], stat: StatKey): number {
  return mutations.find((m) => m.stat === stat)?.delta ?? 0.2;
}

export function MutationPanel({ mutations, onChange }: Props) {
  const setStat = (stat: StatKey, delta: number) => {
    const clamped = clampMutationDelta(delta);
    const rest = mutations.filter((m) => m.stat !== stat);
    onChange([...rest, { stat, delta: clamped }]);
  };

  const toggleSign = (stat: StatKey) => {
    const cur = deltaFor(mutations, stat);
    setStat(stat, -cur);
  };

  return (
    <div className="panel">
      <h2>Mutations</h2>
      <p className="hint">
        Each applied mutation shifts a base stat by ±{MUTATION_PCT_MIN * 100}–{MUTATION_PCT_MAX * 100}%.
        At least one mutation is always active.
      </p>
      {STATS.map((stat) => {
        const d = deltaFor(mutations, stat);
        const mag = Math.abs(d);
        const active = mutations.some((m) => m.stat === stat);
        return (
          <div key={stat} className="slider-row">
            <button
              type="button"
              className="secondary"
              style={{ padding: '0.25rem 0.4rem', fontSize: '0.75rem' }}
              onClick={() => {
                if (active && mutations.length > 1) {
                  onChange(mutations.filter((m) => m.stat !== stat));
                } else {
                  setStat(stat, d);
                }
              }}
            >
              {stat}
            </button>
            <input
              type="range"
              min={MUTATION_PCT_MIN}
              max={MUTATION_PCT_MAX}
              step={0.05}
              value={mag}
              disabled={!active && mutations.length >= 1 && !mutations.some((m) => m.stat === stat)}
              onChange={(e) => {
                const sign = d < 0 ? -1 : 1;
                setStat(stat, sign * Number(e.target.value));
              }}
            />
            <button
              type="button"
              className="secondary"
              style={{ padding: '0.25rem', fontSize: '0.7rem' }}
              onClick={() => toggleSign(stat)}
              title="Flip buff/debuff"
            >
              {active ? mutationLabel({ stat, delta: d }) : 'off'}
            </button>
          </div>
        );
      })}
    </div>
  );
}
