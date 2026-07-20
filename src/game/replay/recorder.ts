import { REPLAY_INTERVAL } from '../constants';
import type {
  AiDecision,
  ReplayFrame,
  SimTower,
  SimUnit,
} from '../types';

export class ReplayRecorder {
  frames: ReplayFrame[] = [];
  private lastCapture = -Infinity;
  private pendingDecisions: AiDecision[] = [];

  reset(): void {
    this.frames = [];
    this.lastCapture = -Infinity;
    this.pendingDecisions = [];
  }

  noteDecision(d: AiDecision): void {
    this.pendingDecisions.push(d);
  }

  /**
   * Capture a frame every REPLAY_INTERVAL seconds of sim time.
   */
  maybeCapture(
    t: number,
    units: SimUnit[],
    towers: SimTower[],
    coreHp: number,
  ): void {
    if (t - this.lastCapture < REPLAY_INTERVAL && this.frames.length > 0) return;
    // Align to whole seconds
    const snapped = Math.floor(t + 1e-9);
    if (this.frames.length > 0 && this.frames[this.frames.length - 1].t === snapped) {
      return;
    }
    if (this.frames.length > 0 && t - this.lastCapture < REPLAY_INTERVAL - 1e-6) return;

    this.frames.push({
      t: this.frames.length === 0 ? 0 : snapped || Math.round(t),
      units: units.map((u) => ({
        id: u.id,
        x: u.x,
        y: u.y,
        hp: u.stats.hp,
        creatureId: u.creatureId,
        alive: u.alive,
      })),
      towers: towers.map((tw) => ({
        id: tw.id,
        x: tw.x,
        y: tw.y,
        kind: tw.kind,
        level: tw.level,
        hp: tw.hp,
        targetId: tw.targetId,
        destroyed: tw.destroyed,
      })),
      decisions: this.pendingDecisions.splice(0),
      coreHp,
    });
    this.lastCapture = t;
  }

  /** Force a final frame at end of battle. */
  finalize(t: number, units: SimUnit[], towers: SimTower[], coreHp: number): void {
    if (this.frames.length === 0 || this.frames[this.frames.length - 1].t < Math.floor(t)) {
      this.lastCapture = -Infinity;
      this.maybeCapture(t, units, towers, coreHp);
    }
  }
}

export function frameSpacingOk(frames: ReplayFrame[], expected = REPLAY_INTERVAL): boolean {
  if (frames.length < 2) return true;
  for (let i = 1; i < frames.length; i++) {
    const dt = frames[i].t - frames[i - 1].t;
    if (dt < expected - 0.05 || dt > expected + 0.05) {
      // allow larger gap only for final short remainder — require mostly 1s
      if (i < frames.length - 1) return false;
    }
  }
  return true;
}
