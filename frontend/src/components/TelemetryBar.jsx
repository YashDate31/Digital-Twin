import { Activity, AlertTriangle, CheckCircle2, Clock, Cpu, Gauge, Users, Video, Radio } from 'lucide-react';

export default function TelemetryBar({ telemetry, mode, onSelectMode }) {
  const { fps, agentCount, peakDensity, avgSpeed, ttcSeconds, workerMs } = telemetry;

  const isCritical = peakDensity >= 4.0;
  const isWarning = !isCritical && (peakDensity >= 2.0 || (ttcSeconds !== null && ttcSeconds <= 45));

  const riskBadge = isCritical
    ? {
        label: 'CRITICAL CRUSH',
        cls: 'bg-rose-500/20 text-rose-300 border-rose-500/50 animate-pulse',
        Icon: AlertTriangle,
      }
    : isWarning
      ? {
          label: 'CONGESTED / WARNING',
          cls: 'bg-amber-500/20 text-amber-300 border-amber-500/50',
          Icon: AlertTriangle,
        }
      : {
          label: 'SAFE FLOW',
          cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40',
          Icon: CheckCircle2,
        };

  const ttcLabel = isCritical
    ? 'CRUSH NOW'
    : ttcSeconds !== null
      ? `TTC ~${ttcSeconds}s`
      : 'STABLE';

  const ttcCls = isCritical
    ? 'text-rose-300 bg-rose-500/15 border-rose-500/40'
    : ttcSeconds !== null
      ? 'text-amber-300 bg-amber-500/15 border-amber-500/40'
      : 'text-slate-300 bg-slate-800/70 border-white/10';

  const RiskIcon = riskBadge.Icon;

  const modes = [
    { id: 'STRESS_TEST', label: 'Stress-Test', ready: true, Icon: Activity },
    { id: 'CCTV_REPLAY', label: 'CCTV Replay (Stage 5)', ready: false, Icon: Video },
    { id: 'LIVE_CAM', label: 'Live Cam (Stage 5)', ready: false, Icon: Radio },
  ];

  return (
    <header className="w-full border-b border-white/10 bg-[#0B0F19]/90 px-4 py-3 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3">
        {/* Left: Brand & Venue */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-sky-500/40 bg-sky-500/15 text-sky-400 font-bold text-sm">
            CT
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-white">
                CrowdTwin DIPEX 2027
              </h1>
              <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                OFFLINE LOCALHOST
              </span>
            </div>
            <p className="text-xs text-slate-400">Pune Railway Station · Foot-Overbridge #2 (40m × 24m)</p>
          </div>
        </div>

        {/* Center: 3-Mode Switcher */}
        <div className="flex items-center rounded-xl border border-white/10 bg-slate-950/70 p-1">
          {modes.map((m) => {
            const Icon = m.Icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMode(m.id)}
                title={m.ready ? 'Active simulation mode' : 'Placeholder — connects in Stage 5'}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                  active
                    ? 'bg-sky-500 text-slate-950 shadow-sm font-semibold'
                    : m.ready
                      ? 'text-slate-300 hover:text-white'
                      : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right: Risk & Engineering Telemetry Strip */}
        <div className="flex flex-wrap items-center gap-2 tabular-nums">
          <MetricPill icon={Cpu} label="FPS" value={`${fps}`} sub={`${workerMs.toFixed(1)}ms`} />
          <MetricPill icon={Users} label="Agents" value={`${agentCount}`} />
          <MetricPill
            icon={Gauge}
            label="Peak"
            value={`${peakDensity.toFixed(2)}`}
            unit="p/m²"
            highlight={isCritical ? 'text-rose-400' : isWarning ? 'text-amber-300' : 'text-emerald-300'}
          />
          <MetricPill icon={Activity} label="Avg Spd" value={`${avgSpeed.toFixed(2)}`} unit="m/s" />

          <div
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${ttcCls}`}
          >
            <Clock className="h-3.5 w-3.5" />
            <span>{ttcLabel}</span>
          </div>

          <div
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-bold tracking-wide ${riskBadge.cls}`}
          >
            <RiskIcon className="h-3.5 w-3.5" />
            <span>{riskBadge.label}</span>
          </div>
        </div>
      </div>
    </header>
  );
}

function MetricPill({ icon: Icon, label, value, unit = '', sub = '', highlight = 'text-white' }) {
  return (
    <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-slate-900/80 px-2.5 py-1.5">
      <Icon className="h-3.5 w-3.5 text-slate-400" />
      <div className="flex items-baseline gap-1 text-xs">
        <span className="text-slate-400">{label}</span>
        <span className={`font-semibold ${highlight}`}>{value}</span>
        {unit && <span className="text-[10px] text-slate-400">{unit}</span>}
        {sub && <span className="text-[10px] text-slate-500">({sub})</span>}
      </div>
    </div>
  );
}
