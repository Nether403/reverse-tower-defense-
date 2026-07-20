import { describe, expect, it } from 'vitest';
import { runBalanceHarness } from '../src/game/balance/harness';
import { BALANCE_RUNS, MAX_STRATEGY_WIN_RATE } from '../src/game/constants';

describe('balance harness', () => {
  it(
    `keeps every scripted strategy at or below ${MAX_STRATEGY_WIN_RATE * 100}% win rate over ${BALANCE_RUNS} runs`,
    () => {
      const report = runBalanceHarness(BALANCE_RUNS, 2000);
      for (const r of report.results) {
        // Surface diagnostics on failure
        expect(
          r.winRate,
          `${r.name} won ${r.wins}/${r.runs} (${(r.winRate * 100).toFixed(0)}%)`,
        ).toBeLessThanOrEqual(MAX_STRATEGY_WIN_RATE);
      }
      expect(report.pass).toBe(true);
    },
    120_000,
  );
});
