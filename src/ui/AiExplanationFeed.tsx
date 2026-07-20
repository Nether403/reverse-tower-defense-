import type { AiDecision } from '../game/types';

interface Props {
  decisions: AiDecision[];
  explanations?: string[];
}

export function AiExplanationFeed({ decisions, explanations }: Props) {
  const items =
    decisions.length > 0
      ? decisions
      : (explanations ?? []).map((explanation, i) => ({
          t: i,
          action: 'note',
          explanation,
        }));

  return (
    <div className="panel">
      <h2>City AI</h2>
      <p className="hint">Every rebuild or upgrade is explained in plain language.</p>
      <div className="ai-feed">
        {items.length === 0 && <div className="ai-item">Awaiting first wave analysis…</div>}
        {[...items].reverse().map((d, i) => (
          <div className="ai-item" key={`${d.t}-${i}-${d.action}`}>
            <time>
              t={d.t.toFixed?.(1) ?? d.t}s · {d.action}
            </time>
            {d.explanation}
          </div>
        ))}
      </div>
    </div>
  );
}
