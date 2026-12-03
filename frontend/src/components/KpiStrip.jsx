import { Activity, Clock, Gauge, Users } from 'lucide-react';

export default function KpiStrip({ telemetry }) {
  const {
    fps = 60,
    workerMs = 0,
    agentCount = 0,
    peakDensity = 0,
    avgSpeed = 0,
    ttcSeconds = null,
    panicIndex = 0,
    counterFlowAlert = false,
  } = telemetry;

  const isCritical = peakDensity >= 4.0 || panicIndex >= 0.65 || counterFlowAlert;
  const isWarning =
    !isCritical && (peakDensity >= 2.0 || panicIndex >= 0.35 || (ttcSeconds !== null && ttcSeconds <= 45));

  const densityColor = isCritical
    ? 'text-rose-400'
    : isWarning
      ? 'text-amber-300'
      : 'text-emerald-400';

  const ttcValue = isCritical
    ? 'CRUSH NOW'
    : ttcSeconds !== null
      ? `~${ttcSeconds}s`
      : 'Stable';

  const ttcSub = isCritical
    ? 'Peak > 4.0 p/m²'
    : ttcSeconds !== null
      ? 'Time-to-Critical'
      : panicIndex > 0.1
        ? `Panic ${panicIndex.toFixed(2)}`
        : 'Nominal Flow';

  return (
    <div className="relative grid grid-cols-2 gap-2.5 sm:grid-cols-4 tabular-nums">
      <KpiCard
        icon={Users}
        label="Active Crowd"
        value={String(agentCount)}
        sub="Tracked agents"
        accent="text-sky-300"
      />
      <KpiCard
        icon={Gauge}
        label="Peak Density"
        value={peakDensity.toFixed(2)}
        unit="p/m²"
        sub={isCritical ? 'Critical (> 4.0)' : isWarning ? 'Congested (2–4)' : 'Safe (< 2.0)'}
        accent={densityColor}
      />
      <KpiCard
        icon={Activity}
        label="Avg Speed"
        value={avgSpeed.toFixed(2)}
        unit="m/s"
        sub={avgSpeed < 0.6 ? 'Queueing / Slow' : 'Free-flow pace'}
        accent={avgSpeed < 0.6 ? 'text-amber-300' : 'text-slate-100'}
      />
      <KpiCard
        icon={Clock}
        label="Risk / TTC Forecast"
        value={ttcValue}
        sub={ttcSub}
        accent={isCritical ? 'text-rose-400' : ttcSeconds !== null ? 'text-amber-300' : 'text-emerald-400'}
        extraPill={`${fps} FPS · ${workerMs.toFixed(0)}ms`}
      />
    </div>
  );
}

function KpiCard({ icon: Icon, label, value, unit = '', sub, accent, extraPill = '' }) {
  return (
    <div className="relative flex flex-col justify-between rounded-xl border border-white/[0.08] bg-slate-900/75 px-3.5 py-2.5 backdrop-blur-md">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
          <Icon className="h-3.5 w-3.5 text-slate-400" />
          {label}
        </span>
        {extraPill && (
          <span className="rounded-full border border-white/10 bg-slate-950/70 px-2 py-0.5 font-mono text-[10px] text-slate-400">
            {extraPill}
          </span>
        )}
      </div>
      <div className="mt-1 flex items-baseline gap-1.5">
        <span className={`text-xl font-bold tracking-tight ${accent}`}>{value}</span>
        {unit && <span className="text-xs font-medium text-slate-400">{unit}</span>}
      </div>
      <div className="mt-0.5 text-[11px] text-slate-500">{sub}</div>
    </div>
  );
}
