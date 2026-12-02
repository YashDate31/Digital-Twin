import { CloudRain, Cpu, DoorClosed, DoorOpen, RotateCcw, TrainFront, Zap } from 'lucide-react';

export default function ChaosControlPanel({
  inflowRate,
  onInflowChange,
  trainSurge,
  onToggleTrainSurge,
  heavyRain,
  onToggleHeavyRain,
  autoReroute,
  onToggleAutoReroute,
  gates,
  gatesOpen,
  onToggleGate,
  onReset,
  events,
}) {
  return (
    <aside className="flex h-full flex-col gap-3 rounded-xl border border-white/10 bg-[#0B0F19]/90 p-4 backdrop-blur-md">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 pb-3">
        <div>
          <h2 className="text-sm font-semibold text-white">Chaos & Intervention Controls</h2>
          <p className="text-xs text-slate-400">Trigger congestion & test Auto-Reroute</p>
        </div>
        <button
          type="button"
          onClick={onReset}
          className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-slate-700"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      {/* Crowd Inflow Slider */}
      <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="font-medium text-slate-300">Base Crowd Inflow</span>
          <span className="font-mono font-semibold text-sky-400 tabular-nums">
            {inflowRate} / sec
            {trainSurge ? ` → ${(inflowRate * 2.6).toFixed(1)}/s` : ''}
          </span>
        </div>
        <input
          type="range"
          min={2}
          max={18}
          step={1}
          value={inflowRate}
          onChange={(e) => onInflowChange(Number(e.target.value))}
          aria-label="Crowd Inflow Rate"
          className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-700 accent-sky-400"
        />
        <div className="mt-1 flex justify-between text-[10px] text-slate-500">
          <span>2 / sec (Calm)</span>
          <span>10 / sec (Rush)</span>
          <span>18 / sec (Peak)</span>
        </div>
      </div>

      {/* Chaos & AI Toggles */}
      <div className="flex flex-col gap-2">
        <ToggleButton
          active={trainSurge}
          onClick={onToggleTrainSurge}
          icon={TrainFront}
          title="Express Train Surge (2.6×)"
          subtitle="Simulates 2 express trains unloading simultaneously"
          activeStyle="border-rose-500/60 bg-rose-500/15 text-rose-200"
          badge={trainSurge ? 'ACTIVE 2.6×' : 'OFF'}
        />

        <ToggleButton
          active={heavyRain}
          onClick={onToggleHeavyRain}
          icon={CloudRain}
          title="Heavy Rain (Slow Walk)"
          subtitle="Drops walking speed to ~0.85 m/s"
          activeStyle="border-amber-500/60 bg-amber-500/15 text-amber-200"
          badge={heavyRain ? 'RAIN ON' : 'OFF'}
        />

        <ToggleButton
          active={autoReroute}
          onClick={onToggleAutoReroute}
          icon={Cpu}
          title="Auto-Reroute Brain"
          subtitle="Opens Gate 3 & diverts 65% flow when > 3.2 p/m²"
          activeStyle="border-emerald-500/60 bg-emerald-500/15 text-emerald-200"
          badge={autoReroute ? 'ARMED' : 'OFF'}
        />
      </div>

      {/* Manual Gate Controls */}
      <div className="rounded-xl border border-white/10 bg-slate-900/70 p-3">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Gate Control (Or Click Canvas)
          </span>
          <Zap className="h-3.5 w-3.5 text-slate-500" />
        </div>
        <div className="flex flex-col gap-1.5">
          {gates.map((gate) => {
            const isOpen = gatesOpen[gate.id] ?? gate.open;
            return (
              <button
                key={gate.id}
                type="button"
                onClick={() => onToggleGate(gate.id)}
                className={`flex items-center justify-between rounded-lg border px-3 py-2 text-xs font-medium transition ${
                  isOpen
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                    : 'border-rose-500/40 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20'
                }`}
              >
                <span className="flex items-center gap-2">
                  {isOpen ? (
                    <DoorOpen className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <DoorClosed className="h-3.5 w-3.5 text-rose-400" />
                  )}
                  <span>{gate.name}</span>
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    isOpen ? 'bg-emerald-500/25 text-emerald-300' : 'bg-rose-500/25 text-rose-300'
                  }`}
                >
                  {isOpen ? 'OPEN' : 'BLOCKED'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Event Log */}
      <div className="flex min-h-[120px] flex-1 flex-col rounded-xl border border-white/10 bg-slate-950/60 p-3">
        <span className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
          Live Event Log
        </span>
        <div className="flex-1 space-y-1.5 overflow-y-auto pr-1 text-[11px]">
          {events.length === 0 ? (
            <p className="text-slate-500">Awaiting simulation events…</p>
          ) : (
            events.map((ev) => (
              <div
                key={ev.id}
                className={`rounded-md border px-2 py-1.5 ${
                  ev.level === 'critical'
                    ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                    : ev.level === 'reroute'
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                      : ev.level === 'warn'
                        ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                        : 'border-white/5 bg-slate-900/70 text-slate-300'
                }`}
              >
                <span className="mr-1.5 font-mono text-[10px] opacity-65">{ev.time}</span>
                <span>{ev.message}</span>
              </div>
            ))
          )}
        </div>
      </div>
    </aside>
  );
}

function ToggleButton({ active, onClick, icon: Icon, title, subtitle, activeStyle, badge }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
        active
          ? activeStyle
          : 'border-white/10 bg-slate-900/70 text-slate-200 hover:border-white/20 hover:bg-slate-800/70'
      }`}
    >
      <div className="flex items-center gap-2.5">
        <Icon className="h-4 w-4 shrink-0" />
        <div>
          <div className="text-xs font-semibold">{title}</div>
          <div className="text-[11px] opacity-75">{subtitle}</div>
        </div>
      </div>
      <span
        className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
          active ? 'bg-white/15' : 'bg-slate-800 text-slate-400'
        }`}
      >
        {badge}
      </span>
    </button>
  );
}
