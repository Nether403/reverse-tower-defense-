import { WAVE_INTERVAL_MAX, WAVE_INTERVAL_MIN } from '../game/constants';
import { clampWaveInterval } from '../game/waves/scheduler';

interface Props {
  interval: number;
  waveCount: number;
  onInterval: (n: number) => void;
  onWaveCount: (n: number) => void;
}

export function WaveTimingPanel({
  interval,
  waveCount,
  onInterval,
  onWaveCount,
}: Props) {
  return (
    <div className="panel">
      <h2>Wave Timing</h2>
      <p className="hint">
        Launch interval {WAVE_INTERVAL_MIN}–{WAVE_INTERVAL_MAX}s between waves.
      </p>
      <div className="slider-row">
        <span>Interval</span>
        <input
          type="range"
          min={WAVE_INTERVAL_MIN}
          max={WAVE_INTERVAL_MAX}
          step={1}
          value={interval}
          onChange={(e) => onInterval(clampWaveInterval(Number(e.target.value)))}
        />
        <span>{interval}s</span>
      </div>
      <div className="slider-row">
        <span>Waves</span>
        <input
          type="range"
          min={1}
          max={6}
          step={1}
          value={waveCount}
          onChange={(e) => onWaveCount(Number(e.target.value))}
        />
        <span>{waveCount}</span>
      </div>
    </div>
  );
}
