import { useEffect, useRef } from 'react';
import type { AiDecision } from '../game/types';

interface Props {
  decisions: AiDecision[];
  explanations?: string[];
  /** Pattern confidence 0..1 shown under the header during live waves. */
  confidence?: number;
  /** Bumps re-render / scroll when the battle clock advances. */
  tick?: number;
}

export function AiExplanationFeed({
  decisions,
  explanations,
  confidence,
  tick,
}: Props) {
  const feedRef = useRef<HTMLDivElement>(null);
  const items =
    decisions.length > 0
      ? decisions
      : (explanations ?? []).map((explanation, i) => ({
          t: i,
          action: 'note',
          explanation,
        }));

  useEffect(() => {
    const el = feedRef.current;
    if (!el) return;
    el.scrollTop = 0;
  }, [decisions.length, tick]);

  const latest = items.length ? items[items.length - 1] : null;

  return (
    <div className="panel">
      <h2>City AI</h2>
      <p className="hint">
        Every rebuild or upgrade is explained in plain language.
        {items.length > 0 && (
          <>
            {' '}
            · {items.length} decision{items.length === 1 ? '' : 's'}
            {latest ? ` · latest @ t=${latest.t.toFixed?.(1) ?? latest.t}s` : ''}
          </>
        )}
      </p>
      {confidence !== undefined && (
        <p className="hint">
          Pattern confidence {(confidence * 100).toFixed(0)}%
          {items.length === 0 ? ' — analyzing first wave…' : ''}
        </p>
      )}
      <div className="ai-feed" ref={feedRef}>
        {items.length === 0 && (
          <div className="ai-item">Awaiting first wave analysis…</div>
        )}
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
