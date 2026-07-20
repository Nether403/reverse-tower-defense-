import { useEffect, useMemo, useRef, useState } from 'react';
import { BALANCE, MAX_ROUTES } from './game/constants';
import { generateCity } from './game/map/procgen';
import { CREATURE_ROSTER } from './game/roster';
import { LiveBattle } from './game/sim/engine';
import type {
  BattlePlan,
  CreatureId,
  FormationSlot,
  GamePhase,
  Mutation,
  Route,
} from './game/types';
import { defaultMutations, validatePlan } from './game/waves/scheduler';
import { AiExplanationFeed } from './ui/AiExplanationFeed';
import { BattleView } from './ui/BattleView';
import { FormationEditor } from './ui/FormationEditor';
import { MutationPanel } from './ui/MutationPanel';
import { ReplayControls } from './ui/ReplayControls';
import { RouteDrawer } from './ui/RouteDrawer';
import { WaveTimingPanel } from './ui/WaveTimingPanel';

function defaultRoutes(): Route[] {
  return Array.from({ length: MAX_ROUTES }, (_, id) => ({ id, cells: [] }));
}

function defaultFormation(): FormationSlot[] {
  const slots: FormationSlot[] = [];
  for (let i = 0; i < 20; i++) {
    slots.push({
      creatureId: i < 12 ? 'swarm' : 'rusher',
      ox: (i % 10) - 5,
      oy: Math.floor(i / 10) - 1,
      routeId: i < 12 ? 0 : 1,
    });
  }
  return slots;
}

export default function App() {
  const [seed] = useState(() => Math.floor(Math.random() * 1_000_000));
  const map = useMemo(() => generateCity(seed), [seed]);

  const [phase, setPhase] = useState<GamePhase>('plan');
  const [routes, setRoutes] = useState<Route[]>(defaultRoutes);
  const [activeRouteId, setActiveRouteId] = useState(0);
  const [formation, setFormation] = useState<FormationSlot[]>(defaultFormation);
  const [selectedCreature, setSelectedCreature] = useState<CreatureId>('swarm');
  const [mutations, setMutations] = useState<Mutation[]>(defaultMutations);
  const [waveInterval, setWaveInterval] = useState(20);
  const [waveCount, setWaveCount] = useState(3);

  const battleRef = useRef<LiveBattle | null>(null);
  const [tick, setTick] = useState(0);
  const [replayIndex, setReplayIndex] = useState(0);
  const [replayPlaying, setReplayPlaying] = useState(false);
  const [showReplay, setShowReplay] = useState(false);

  const plan: BattlePlan = validatePlan({
    routes: routes.filter((r) => r.cells.length > 0).length
      ? routes.filter((r) => r.cells.length > 0)
      : [{ id: 0, cells: map.spawns.map((s) => ({ ...s })) }],
    formation,
    mutations: mutations.length ? mutations : defaultMutations(),
    waveInterval,
    waveCount,
  });

  const launch = () => {
    battleRef.current = new LiveBattle(plan, seed);
    setPhase('battle');
    setShowReplay(false);
    setReplayIndex(0);
    setTick(0);
  };

  useEffect(() => {
    if (phase !== 'battle' || showReplay) return;
    let raf = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const battle = battleRef.current;
      if (battle) {
        battle.step(dt);
        setTick((t) => t + 1);
        if (battle.outcome !== 'ongoing') {
          setPhase('aftermath');
          return;
        }
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [phase, showReplay]);

  useEffect(() => {
    if (!showReplay || !replayPlaying) return;
    const id = window.setInterval(() => {
      setReplayIndex((i) => {
        const frames = battleRef.current?.replay.frames ?? [];
        if (i >= frames.length - 1) {
          setReplayPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [showReplay, replayPlaying]);

  const battle = battleRef.current;
  void tick;

  return (
    <div className="app-shell">
      <header className="brand-bar">
        <div>
          <h1>Reverse Tower Defense</h1>
          <p>
            Plan the siege. Draw routes, mutate your horde, and overwhelm a city
            that learns from every wave.
          </p>
        </div>
        <div className="phase-tag">{phase}</div>
      </header>

      {phase === 'plan' && (
        <div className="plan-layout">
          <div>
            <RouteDrawer
              map={map}
              routes={routes}
              activeRouteId={activeRouteId}
              onActiveRoute={setActiveRouteId}
              onRoutes={setRoutes}
            />
            <p className="hint" style={{ marginTop: '0.75rem' }}>
              Session seed {seed} · {map.zones.length} defensive zones · draw up to{' '}
              {MAX_ROUTES} routes on the grid.
            </p>
          </div>
          <div className="side-panel">
            <div className="panel">
              <h2>Roster</h2>
              <p className="hint">Fixed creature roster — select, then paint the formation.</p>
              <div className="roster-grid">
                {CREATURE_ROSTER.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={`roster-item${selectedCreature === c.id ? ' active' : ''}`}
                    onClick={() => setSelectedCreature(c.id)}
                  >
                    <strong style={{ color: c.color }}>{c.name}</strong>
                    <span>{c.description}</span>
                  </button>
                ))}
              </div>
            </div>
            <FormationEditor
              formation={formation}
              selectedCreature={selectedCreature}
              activeRouteId={activeRouteId}
              onChange={setFormation}
            />
            <MutationPanel mutations={mutations} onChange={setMutations} />
            <WaveTimingPanel
              interval={waveInterval}
              waveCount={waveCount}
              onInterval={setWaveInterval}
              onWaveCount={setWaveCount}
            />
            <div className="cta-row">
              <button type="button" onClick={launch} disabled={formation.length === 0}>
                Launch Invasion
              </button>
            </div>
          </div>
        </div>
      )}

      {(phase === 'battle' || (phase === 'aftermath' && !showReplay)) && battle && (
        <div className="battle-layout">
          <div>
            <BattleView
              map={battle.map}
              routes={battle.plan.routes}
              units={battle.world.units}
              towers={battle.world.towers}
              projectiles={battle.world.projectiles}
              coreHp={battle.world.coreHp}
              tick={tick}
            />
            <div className="stat-line">
              <span>t = {battle.world.t.toFixed(1)}s</span>
              <span>
                Core {Math.max(0, battle.world.coreHp).toFixed(0)}/{BALANCE.coreHp}
              </span>
              <span>
                Units {battle.world.units.filter((u) => u.alive).length}/
                {battle.world.unitsSpawned}
              </span>
            </div>
          </div>
          <AiExplanationFeed
            decisions={battle.ai.decisions}
            confidence={battle.pattern.confidence}
            tick={tick}
          />
        </div>
      )}

      {phase === 'aftermath' && battle && (
        <div className="aftermath">
          <h2>
            {battle.outcome === 'invasion_won' ? 'The city falls' : 'The city holds'}
          </h2>
          <p>
            Core HP remaining: {Math.max(0, battle.world.coreHp).toFixed(0)}. Pattern
            confidence {(battle.pattern.confidence * 100).toFixed(0)}%. Replay frames:{' '}
            {battle.replay.frames.length}.
          </p>
          <div className="cta-row">
            <button
              type="button"
              onClick={() => {
                setShowReplay(true);
                setReplayIndex(0);
                setReplayPlaying(true);
              }}
            >
              Watch Replay
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                battleRef.current = null;
                setPhase('plan');
                setShowReplay(false);
              }}
            >
              Plan Another Siege
            </button>
          </div>
          <AiExplanationFeed
            decisions={battle.ai.decisions}
            confidence={battle.pattern.confidence}
          />
        </div>
      )}

      {showReplay && battle && (
        <div className="battle-layout">
          <BattleView
            map={battle.map}
            routes={battle.plan.routes}
            frame={battle.replay.frames[replayIndex] ?? null}
            tick={replayIndex}
          />
          <ReplayControls
            frames={battle.replay.frames}
            index={replayIndex}
            playing={replayPlaying}
            onIndex={setReplayIndex}
            onPlaying={setReplayPlaying}
          />
        </div>
      )}
    </div>
  );
}
