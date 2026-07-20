import type { ReplayFrame } from '../game/types';

interface Props {
  frames: ReplayFrame[];
  index: number;
  playing: boolean;
  onIndex: (i: number) => void;
  onPlaying: (p: boolean) => void;
}

export function ReplayControls({
  frames,
  index,
  playing,
  onIndex,
  onPlaying,
}: Props) {
  const frame = frames[index];
  return (
    <div className="panel">
      <h2>Replay</h2>
      <p className="hint">
        Recorded at 1-second intervals — unit positions and AI decisions.
      </p>
      <div className="replay-controls">
        <button type="button" className="secondary" onClick={() => onPlaying(!playing)}>
          {playing ? 'Pause' : 'Play'}
        </button>
        <input
          type="range"
          min={0}
          max={Math.max(0, frames.length - 1)}
          value={index}
          onChange={(e) => {
            onPlaying(false);
            onIndex(Number(e.target.value));
          }}
        />
        <span className="stat-line" style={{ margin: 0 }}>
          {frame ? `${frame.t}s` : '—'} / {frames.length} frames
        </span>
      </div>
      {frame && frame.decisions.length > 0 && (
        <div className="ai-feed" style={{ maxHeight: 120, marginTop: 8 }}>
          {frame.decisions.map((d, i) => (
            <div className="ai-item" key={i}>
              {d.explanation}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
