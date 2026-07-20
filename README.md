# Reverse Tower Defense

A browser game where **you plan and launch monster invasions** instead of defending. The city fights back with an adaptive AI that explains every rebuild and upgrade.

## Play

```bash
npm install
npm run dev
```

Open the local URL Vite prints. On the planning screen:

1. **Draw up to 3 routes** on the procedurally generated city grid  
2. **Pick creatures** from the fixed roster and **drag-and-drop** a formation (max 50)  
3. Tune **mutation sliders** (±20–100% on base stats)  
4. Set **wave intervals** (10–60s) and launch  

After each wave the defending city analyzes your attack, adapts, and prints a short explanation of every change. When the battle ends, scrub the **1 Hz replay** of unit positions and AI decisions.

## Stack

- Vite + React + TypeScript  
- Pure TS simulation core (fixed timestep physics, A* pathfinding, procgen, AI, replay)  
- Vitest for unit + balance tests  

## Balance gate

No single scripted strategy may exceed **60% win rate across 10 seeded runs**.

```bash
npm test
```

Strategies exercised: pure rush, pure tank, triple-route split, extreme mutation glass cannon, slow siege. Tune knobs in `src/game/constants.ts` (`BALANCE`) if the harness fails after gameplay changes.

## Project layout

See `src/game/` for simulation systems and `src/ui/` for the strategic planning / battle UI. Product requirements live in `prd/reverse-tower-defense.md`.
