import { useEffect, useRef, useState } from 'react';
import { History, Pause, Play, Radio } from 'lucide-react';
import { getServiceEndpoints } from '../config/endpoints';

export default function ReplayScrubber({
  sessionId,
  simStateRef,
  isReplayMode,
  onEnterReplay,
  onScrubSnapshot,
  onExitReplay,
}) {
  const [frames, setFrames] = useState([]);
  const [scrubIndex, setScrubIndex] = useState(0);
  const tickRef = useRef(0);

  // Record 1 Hz lightweight snapshots while live simulation is running
  useEffect(() => {
    if (isReplayMode) return;

    const timer = setInterval(() => {
      const sim = simStateRef.current;
      if (!sim.densityGrid) return;

      tickRef.current += 1;
      const tickSec = tickRef.current;

      // Compute peak density directly from current grid
      let peak = 0;
      const compactGrid = new Array(sim.densityGrid.length);
      for (let i = 0; i < sim.densityGrid.length; i++) {
        const val = Math.round(sim.densityGrid[i] * 100) / 100;
        compactGrid[i] = val;
        if (val > peak) peak = val;
      }

      const snapshot = {
        session_id: sessionId,
        venue_id: 'pune_fob_01',
        tick_sec: tickSec,
        agent_count: sim.agentCount || 0,
        peak_density: peak,
        panic_index: 0.0,
        gatesOpen: { ...sim.gatesOpen },
        densityGrid: compactGrid,
        timestamp: Date.now(),
      };

      setFrames((prev) => {
        const next = [...prev, snapshot];
        return next.length > 240 ? next.slice(next.length - 240) : next;
      });

      const { opsHttp } = getServiceEndpoints();
      fetch(`${opsHttp}/api/replays/snapshot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          session_id: sessionId,
          venue_id: 'pune_fob_01',
          tick_sec: tickSec,
          agent_count: snapshot.agent_count,
          peak_density: snapshot.peak_density,
          panic_index: snapshot.panic_index,
          compressed_grid_json: {
            gridCols: sim.gridCols,
            gridRows: sim.gridRows,
            gatesOpen: snapshot.gatesOpen,
            densityGrid: compactGrid,
          },
        }),
      }).catch(() => {
        // Offline / backend not running: local ring buffer still preserves scrubbing
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isReplayMode, sessionId, simStateRef]);

  const handleToggleReplay = () => {
    if (isReplayMode) {
      onExitReplay();
      return;
    }
    if (frames.length === 0) return;
    const latestIdx = frames.length - 1;
    setScrubIndex(latestIdx);
    onEnterReplay(frames[latestIdx]);
  };

  const handleScrub = (idx) => {
    setScrubIndex(idx);
    if (frames[idx]) {
      onScrubSnapshot(frames[idx]);
    }
  };

  const activeFrame = isReplayMode ? frames[scrubIndex] : frames[frames.length - 1];

  return (
    <div className="flex flex-col gap-2.5 rounded-xl border border-white/[0.08] bg-slate-950/70 p-3 text-xs">
      <div className="flex items-center justify-between gap-2">
        <span
          className={`flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-bold ${
            isReplayMode
              ? 'border-amber-500/40 bg-amber-500/15 text-amber-300'
              : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
          }`}
        >
          {isReplayMode ? <History className="h-3 w-3" /> : <Radio className="h-3 w-3" />}
          {isReplayMode ? 'REPLAY MODE' : 'REC 1 Hz'}
        </span>

        <span className="font-mono text-[11px] text-slate-400 tabular-nums">
          {frames.length}s
          {activeFrame ? ` · T+${activeFrame.tick_sec}s · ${activeFrame.peak_density.toFixed(2)} p/m²` : ''}
        </span>
      </div>

      <input
        type="range"
        min={0}
        max={Math.max(0, frames.length - 1)}
        value={isReplayMode ? scrubIndex : Math.max(0, frames.length - 1)}
        disabled={frames.length < 2}
        onChange={(e) => {
          const idx = Number(e.target.value);
          if (!isReplayMode) {
            setScrubIndex(idx);
            onEnterReplay(frames[idx]);
          } else {
            handleScrub(idx);
          }
        }}
        aria-label="Black-Box Replay Timeline"
        className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-700 accent-amber-400 disabled:opacity-40"
      />

      <button
        type="button"
        disabled={frames.length === 0}
        onClick={handleToggleReplay}
        className={`flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition disabled:opacity-40 ${
          isReplayMode
            ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
            : 'border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
        }`}
      >
        {isReplayMode ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
        {isReplayMode ? 'Resume Live Simulation' : 'Pause & Scrub Timeline'}
      </button>
    </div>
  );
}
