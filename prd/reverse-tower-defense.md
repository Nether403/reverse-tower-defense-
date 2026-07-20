# PRD: Reverse Tower Defense

## Vision

A browser game where the player plans and launches monster invasions instead of defending. The city fights back with an adaptive AI that explains every rebuild and upgrade.

## Core Mechanics (acceptance)

1. **Creature roster** — Player selects creature types from a fixed roster.
2. **Route planning** — Define up to three simultaneous routes on a grid map.
3. **Formations** — Arrange formations of at most 50 units via drag-and-drop.
4. **Mutations** — Apply one or more mutations that modify base stats by ±20–100%.
5. **Wave timing** — Set wave launch timings with intervals of 10–60 seconds.
6. **Adaptive city AI** — After each wave the defending city analyzes attack data, rebuilds or upgrades structures, and outputs a concise textual explanation of every strategic change.
7. **Difficulty scaling** — Opponent AI difficulty scales with observed player patterns.
8. **Balance gate** — No single strategy may exceed 60% win rate across ten seeded test runs.
9. **Procgen cities** — Procedurally generated layouts contain 5–10 distinct defensive zones per session.
10. **Replay** — Record every unit position and decision at one-second intervals; scrub after battle.

## Simulation requirements

- Real-time physics and pathfinding (fixed timestep, A*)
- Pure TypeScript simulation core (engine, AI, procgen, mutations, waves, replay)
- Strategic UI: route drawing, formation editor, mutation sliders, wave timing, AI explanation feed, battle view, replay controls

## Tech stack

- Vite + React + TypeScript
- Vitest for unit and balance tests

## Win / Lose

Determined by invasion vs. city defense outcomes across waves; balance harness validates no scripted strategy dominates.

## Project layout

- `src/game/` — simulation systems
- `src/ui/` — strategic planning and battle UI
- `tests/` — unit and balance coverage
- `idea` — original design brief
