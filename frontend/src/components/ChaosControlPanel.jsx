import { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  CloudRain,
  Cpu,
  Crosshair,
  DoorClosed,
  DoorOpen,
  Megaphone,
  RotateCcw,
  ShieldAlert,
  TrainFront,
  Trash2,
} from 'lucide-react';

export default function ChaosControlPanel({
  inflowRate,
  onInflowChange,
  trainSurge,
  onToggleTrainSurge,
  heavyRain,
  onToggleHeavyRain,
  autoReroute,
  onToggleAutoReroute,
  dropPinMode,
  onToggleDropPinMode,
  hasMedicPin,
  onClearMedicPin,
  medicSummary,
  onTestPa,
  gates,
  gatesOpen,
  onToggleGate,
  onReset,
  events,
  replaySlot,
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('controls'); // 'controls' | 'replay' | 'events'

  const mainExitBlocked = gatesOpen?.GATE_1 === false;

  return (
    <aside className="flex h-full min-h-0 flex-col gap-3.5 overflow-y-auto rounded-2xl border border-white/[0.08] bg-[#0B0F19]/85 p-4 backdrop-blur-md shadow-2xl">
      {/* Dock Header */}
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
        <div>
          <h2 className="text-sm font-semibold tracking-tight text-white">Command Controls</h2>
          <p className="text-xs text-slate-400">1-click demo actions & crowd modifiers</p>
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

      {/* Section 1: Quick Demo Actions (Big 1-Click Toggles) */}
      <div className="space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Quick Demo Actions
        </div>

        <div className="grid grid-cols-2 gap-2">
          <ActionCard
            active={trainSurge}
            onClick={onToggleTrainSurge}
            icon={TrainFront}
            label="Train Surge"
            sub="2.6× Inflow"
            activeCls="border-rose-500/60 bg-rose-500/15 text-rose-200"
          />

          <ActionCard
            active={mainExitBlocked}
            onClick={() => onToggleGate('GATE_1')}
            icon={ShieldAlert}
            label="Block Main Exit"
            sub={mainExitBlocked ? 'Gate 1 Blocked' : 'Gate 1 Open'}
            activeCls="border-rose-500/60 bg-rose-500/15 text-rose-200"
          />

          <ActionCard
            active={autoReroute}
            onClick={onToggleAutoReroute}
            icon={Cpu}
            label="Auto-Reroute"
            sub={autoReroute ? 'Brain Armed' : 'Open Gate 3'}
            activeCls="border-emerald-500/60 bg-emerald-500/15 text-emerald-200"
          />

          <ActionCard
            active={dropPinMode || hasMedicPin}
            onClick={onToggleDropPinMode}
            icon={Crosshair}
            label={dropPinMode ? 'Click Map…' : 'Drop Medic Pin'}
            sub={hasMedicPin ? 'A* Route Active' : 'Weighted A*'}
            activeCls="border-sky-400/60 bg-sky-500/20 text-sky-200"
          />
        </div>

        {/* Active Medic Dispatch Card */}
        {medicSummary && (
          <div className="rounded-xl border border-sky-500/30 bg-sky-950/35 p-3 text-xs tabular-nums">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-sky-300">
                Medic A* · {medicSummary.distanceM.toFixed(1)} m
              </span>
              <button
                type="button"
                onClick={onClearMedicPin}
                className="flex items-center gap-1 rounded-md border border-white/10 bg-slate-900/80 px-2 py-0.5 text-[10px] font-medium text-slate-300 hover:bg-slate-800"
              >
                <Trash2 className="h-3 w-3" />
                Clear Pin
              </button>
            </div>
            <div className="mt-1 text-[11px] font-medium text-sky-100">
              {medicSummary.comparisonText}
            </div>
            <div className="mt-1 text-[10px] text-slate-400">
              Max corridor density: {medicSummary.maxPathDensity.toFixed(2)} p/m²
            </div>
          </div>
        )}
      </div>

      {/* Section 2: Crowd Inflow Slider */}
      <div className="rounded-xl border border-white/[0.08] bg-slate-900/75 p-3.5">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-medium text-slate-300">Crowd Inflow Rate</span>
          <span className="font-mono text-sm font-bold text-sky-300 tabular-nums">
            {inflowRate} / sec
            {trainSurge ? (
              <span className="ml-1 text-xs text-rose-300">
                ({(inflowRate * 2.6).toFixed(0)}/s)
              </span>
            ) : null}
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
          className="h-2.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-700 accent-sky-400"
        />
        <div className="mt-1.5 flex justify-between text-[11px] text-slate-500">
          <span>Calm (2/s)</span>
          <span>Rush (10/s)</span>
          <span>Extreme (18/s)</span>
        </div>
      </div>

      {/* Section 3: Collapsible "More Controls & Event Log" Drawer */}
      <div className="flex flex-1 min-h-0 flex-col rounded-xl border border-white/[0.08] bg-slate-900/65 overflow-hidden">
        <button
          type="button"
          onClick={() => setDrawerOpen((o) => !o)}
          className="flex w-full items-center justify-between px-3.5 py-2.5 text-left text-xs font-semibold text-slate-200 transition hover:bg-white/[0.04]"
        >
          <span>More Controls, Replay & Event Log</span>
          <span className="flex items-center gap-2 text-[11px] text-slate-400">
            {events.length > 0 && (
              <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                {events.length}
              </span>
            )}
            {drawerOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </span>
        </button>

        {/* Keep drawer content mounted when replaySlot needs 1 Hz interval active; hide visually when collapsed */}
        <div className={`${drawerOpen ? 'flex flex-1 min-h-0 flex-col border-t border-white/[0.08]' : 'hidden'}`}>
          {/* Tabs */}
          <div className="flex gap-1 border-b border-white/[0.08] bg-slate-950/50 p-1.5 text-[11px]">
            {[
              { id: 'controls', label: 'Gates & Rain' },
              { id: 'replay', label: 'Black-Box Replay' },
              { id: 'events', label: 'Event Log' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex-1 rounded-lg px-2 py-1.5 font-medium transition ${
                  activeTab === tab.id
                    ? 'bg-slate-800 text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            {/* Tab 1: Gates, Rain & PA Test */}
            <div className={activeTab === 'controls' ? 'space-y-2.5' : 'hidden'}>
              <button
                type="button"
                onClick={onToggleHeavyRain}
                className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-xs transition ${
                  heavyRain
                    ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                    : 'border-white/10 bg-slate-950/60 text-slate-300 hover:bg-slate-800/70'
                }`}
              >
                <span className="flex items-center gap-2 font-medium">
                  <CloudRain className="h-3.5 w-3.5" />
                  Heavy Rain (Slow Walk ~0.85 m/s)
                </span>
                <span className="text-[10px] font-bold">{heavyRain ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={onTestPa}
                className="flex w-full items-center justify-between rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200 transition hover:bg-amber-500/20"
              >
                <span className="flex items-center gap-2">
                  <Megaphone className="h-3.5 w-3.5" />
                  Test Multilingual Voice PA
                </span>
                <span className="text-[10px] font-bold">PLAY</span>
              </button>

              <div className="space-y-1.5 pt-1">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                  Individual Gates
                </div>
                {gates.map((gate) => {
                  const isOpen = gatesOpen[gate.id] ?? gate.open;
                  return (
                    <button
                      key={gate.id}
                      type="button"
                      onClick={() => onToggleGate(gate.id)}
                      className={`flex w-full items-center justify-between rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                        isOpen
                          ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-200'
                          : 'border-rose-500/35 bg-rose-500/10 text-rose-200'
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
                      <span className="text-[10px] font-bold">{isOpen ? 'OPEN' : 'BLOCKED'}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Tab 2: Black-Box Replay Scrubber (stays mounted even when hidden so 1 Hz recording continues) */}
            <div className={activeTab === 'replay' ? 'block' : 'hidden'}>{replaySlot}</div>

            {/* Tab 3: Concise Event Log */}
            <div className={activeTab === 'events' ? 'space-y-1.5 text-[11px]' : 'hidden'}>
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className={`rounded-lg border px-2.5 py-1.5 ${
                    ev.level === 'critical'
                      ? 'border-rose-500/30 bg-rose-500/10 text-rose-200'
                      : ev.level === 'reroute'
                        ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                        : ev.level === 'warn'
                          ? 'border-amber-500/30 bg-amber-500/10 text-amber-200'
                          : 'border-white/5 bg-slate-950/60 text-slate-300'
                  }`}
                >
                  <span className="mr-1.5 font-mono text-[10px] opacity-60">{ev.time}</span>
                  <span>{ev.message}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Keep ReplayScrubber mounted silently when drawer is closed so 1 Hz recording always runs */}
        {!drawerOpen && <div className="hidden">{replaySlot}</div>}
      </div>
    </aside>
  );
}

function ActionCard({ active, onClick, icon: Icon, label, sub, activeCls }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-start justify-between rounded-xl border p-3 text-left transition-all ${
        active
          ? activeCls
          : 'border-white/[0.08] bg-slate-900/75 text-slate-200 hover:border-white/20 hover:bg-slate-800/80'
      }`}
    >
      <div className="flex w-full items-center justify-between">
        <Icon className="h-4 w-4" />
        <span
          className={`h-2 w-2 rounded-full ${active ? 'bg-current' : 'bg-slate-600'}`}
        />
      </div>
      <div className="mt-2.5">
        <div className="text-xs font-semibold leading-tight">{label}</div>
        <div className="mt-0.5 text-[11px] opacity-75">{sub}</div>
      </div>
    </button>
  );
}
