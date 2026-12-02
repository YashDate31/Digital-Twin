import { useCallback, useEffect, useRef, useState } from 'react';
import puneFob from '../data/pune_fob.json';
import TwinCanvas from '../components/TwinCanvas';
import TelemetryBar from '../components/TelemetryBar';
import ChaosControlPanel from '../components/ChaosControlPanel';

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString([], {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function CommandCenter() {
  const [mode, setMode] = useState('STRESS_TEST');
  const [inflowRate, setInflowRate] = useState(8);
  const [trainSurge, setTrainSurge] = useState(false);
  const [heavyRain, setHeavyRain] = useState(false);
  const [autoReroute, setAutoReroute] = useState(false);

  const initialGatesOpen = Object.fromEntries(puneFob.gates.map((g) => [g.id, g.open]));
  const [gatesOpen, setGatesOpen] = useState(initialGatesOpen);

  const [telemetry, setTelemetry] = useState({
    fps: 60,
    agentCount: 0,
    peakDensity: 0,
    avgSpeed: 0,
    ttcSeconds: null,
    workerMs: 0,
  });

  const [events, setEvents] = useState([
    {
      id: 1,
      level: 'info',
      time: formatTime(Date.now()),
      message: 'Digital Twin initialized (Pune Station FOB #2, 40m × 24m)',
    },
  ]);

  // Non-React-state live simulation buffers for 60 FPS Canvas rendering
  const simStateRef = useRef({
    agentCount: 0,
    agents: null,
    densityGrid: null,
    gridCols: 20,
    gridRows: 12,
    gatesOpen: { ...initialGatesOpen },
  });

  const latestMetricsRef = useRef({
    fps: 60,
    agentCount: 0,
    peakDensity: 0,
    avgSpeed: 0,
    ttcSeconds: null,
    workerMs: 0,
  });

  const workerRef = useRef(null);
  const criticalAlertLoggedRef = useRef(false);

  const pushEvent = useCallback((level, message, timestamp = Date.now()) => {
    setEvents((prev) => [
      { id: `${timestamp}-${Math.random()}`, level, time: formatTime(timestamp), message },
      ...prev.slice(0, 24),
    ]);
  }, []);

  useEffect(() => {
    const worker = new Worker(new URL('../workers/physics.worker.js', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    worker.postMessage({ type: 'INIT', venue: puneFob });

    worker.onmessage = (e) => {
      const msg = e.data;
      if (msg.type === 'FRAME') {
        simStateRef.current.agentCount = msg.agentCount;
        simStateRef.current.agents = msg.agents;
        simStateRef.current.densityGrid = msg.densityGrid;
        simStateRef.current.gridCols = msg.gridCols;
        simStateRef.current.gridRows = msg.gridRows;

        latestMetricsRef.current.agentCount = msg.agentCount;
        latestMetricsRef.current.peakDensity = msg.peakDensity;
        latestMetricsRef.current.avgSpeed = msg.avgSpeed;
        latestMetricsRef.current.ttcSeconds = msg.ttcSeconds;
        latestMetricsRef.current.workerMs = msg.workerMs;

        if (msg.peakDensity >= 4.0 && !criticalAlertLoggedRef.current) {
          criticalAlertLoggedRef.current = true;
          pushEvent(
            'critical',
            `CRUSH ALERT: Peak density reached ${msg.peakDensity.toFixed(2)} p/m² (> 4.0 threshold)`
          );
        } else if (msg.peakDensity < 3.4) {
          criticalAlertLoggedRef.current = false;
        }
      } else if (msg.type === 'GATE_SYNC') {
        const nextMap = {};
        for (const g of msg.gates) nextMap[g.id] = g.open;
        simStateRef.current.gatesOpen = nextMap;
        setGatesOpen(nextMap);
      } else if (msg.type === 'EVENT') {
        pushEvent(msg.level, msg.message, msg.timestamp);
      }
    };

    // Throttle React HUD telemetry updates to 250ms (<= 4 Hz per GEMINI.md)
    const hudTimer = setInterval(() => {
      setTelemetry({ ...latestMetricsRef.current });
    }, 250);

    return () => {
      clearInterval(hudTimer);
      worker.terminate();
    };
  }, [pushEvent]);

  // Sync simulation parameters to worker
  useEffect(() => {
    workerRef.current?.postMessage({
      type: 'SET_PARAMS',
      inflowRate,
      trainSurge,
      heavyRain,
      autoReroute,
    });
  }, [inflowRate, trainSurge, heavyRain, autoReroute]);

  const handleFpsSample = useCallback((fps) => {
    latestMetricsRef.current.fps = fps;
  }, []);

  const handleToggleGate = useCallback((gateId) => {
    workerRef.current?.postMessage({ type: 'TOGGLE_GATE', gateId });
  }, []);

  const handleReset = useCallback(() => {
    setTrainSurge(false);
    setHeavyRain(false);
    setAutoReroute(false);
    setInflowRate(8);
    criticalAlertLoggedRef.current = false;
    workerRef.current?.postMessage({ type: 'RESET', seedCount: 180 });
  }, []);

  const handleSelectMode = useCallback(
    (nextMode) => {
      setMode(nextMode);
      if (nextMode !== 'STRESS_TEST') {
        pushEvent('info', `${nextMode} mode placeholder selected — Vision Engine connects in Stage 5`);
      }
    },
    [pushEvent]
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#090D16] text-slate-100">
      <TelemetryBar telemetry={telemetry} mode={mode} onSelectMode={handleSelectMode} />

      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 p-4 lg:flex-row">
        {/* Left/Center Hero Map (75%) */}
        <section className="relative flex flex-1 flex-col lg:w-3/4">
          {mode !== 'STRESS_TEST' && (
            <div className="mb-3 flex items-center justify-between rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2 text-xs text-sky-200">
              <span>
                <strong>{mode === 'CCTV_REPLAY' ? 'CCTV Replay' : 'Live Cam'}</strong> stream
                endpoints (<code className="text-sky-300">ws://localhost:8000/ws/vision</code>) will
                connect in Stage 5. Simulation remains live below.
              </span>
              <button
                type="button"
                onClick={() => setMode('STRESS_TEST')}
                className="rounded-md bg-sky-500 px-2.5 py-1 font-semibold text-slate-950"
              >
                Back to Stress-Test
              </button>
            </div>
          )}

          <div className="flex-1 min-h-[500px]">
            <TwinCanvas
              venue={puneFob}
              simStateRef={simStateRef}
              onToggleGate={handleToggleGate}
              onFpsSample={handleFpsSample}
            />
          </div>
        </section>

        {/* Right Chaos Control Dock (25%) */}
        <section className="w-full lg:w-[360px] shrink-0">
          <ChaosControlPanel
            inflowRate={inflowRate}
            onInflowChange={setInflowRate}
            trainSurge={trainSurge}
            onToggleTrainSurge={() => {
              setTrainSurge((v) => {
                const next = !v;
                pushEvent(next ? 'warn' : 'info', `Express Train Surge ${next ? 'ACTIVATED (2.6×)' : 'deactivated'}`);
                return next;
              });
            }}
            heavyRain={heavyRain}
            onToggleHeavyRain={() => {
              setHeavyRain((v) => {
                const next = !v;
                pushEvent(next ? 'warn' : 'info', `Heavy Rain ${next ? 'ON (slow walk 0.85 m/s)' : 'OFF'}`);
                return next;
              });
            }}
            autoReroute={autoReroute}
            onToggleAutoReroute={() => {
              setAutoReroute((v) => {
                const next = !v;
                pushEvent(next ? 'reroute' : 'info', `Auto-Reroute Brain ${next ? 'ARMED' : 'disabled'}`);
                return next;
              });
            }}
            gates={puneFob.gates}
            gatesOpen={gatesOpen}
            onToggleGate={handleToggleGate}
            onReset={handleReset}
            events={events}
          />
        </section>
      </main>
    </div>
  );
}
