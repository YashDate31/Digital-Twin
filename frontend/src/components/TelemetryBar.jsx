import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Megaphone,
  QrCode,
  Radio,
  ShieldCheck,
  Video,
  Volume2,
  VolumeX,
} from 'lucide-react';

export default function TelemetryBar({
  mode,
  onSelectMode,
  onOpenVolunteerQR,
  opsConnected = false,
  visionConnected = false,
  paLanguage,
  onPaLanguageChange,
  paMuted,
  onTogglePaMuted,
  peakDensity = 0,
  panicIndex = 0,
  counterFlowAlert = false,
  ttcSeconds = null,
}) {
  const isCritical = peakDensity >= 4.0 || panicIndex >= 0.65 || counterFlowAlert;
  const isWarning =
    !isCritical && (peakDensity >= 2.0 || panicIndex >= 0.35 || (ttcSeconds !== null && ttcSeconds <= 45));

  const statusPill = isCritical
    ? {
        label: counterFlowAlert ? 'COUNTER-FLOW RISK' : 'STAMPEDE RISK',
        cls: 'border-rose-500/50 bg-rose-500/15 text-rose-300 shadow-[0_0_18px_rgba(244,63,94,0.25)]',
        dot: 'bg-rose-400 animate-ping',
        Icon: AlertTriangle,
      }
    : isWarning
      ? {
          label: 'WARNING',
          cls: 'border-amber-500/50 bg-amber-500/15 text-amber-300',
          dot: 'bg-amber-400',
          Icon: AlertTriangle,
        }
      : {
          label: 'SAFE',
          cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
          dot: 'bg-emerald-400',
          Icon: ShieldCheck,
        };

  const StatusIcon = statusPill.Icon;

  const modes = [
    { id: 'STRESS_TEST', label: 'Stress-Test', Icon: Activity },
    { id: 'CCTV_REPLAY', label: 'CCTV Replay', Icon: Video },
    { id: 'LIVE_CAM', label: 'Live Cam', Icon: Radio },
  ];

  return (
    <header className="w-full border-b border-white/[0.08] bg-[#0B0F19]/85 px-5 py-2.5 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-3">
        {/* Left: Clean Project Badge + Venue Title */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-sky-400/30 bg-gradient-to-br from-sky-500/20 to-indigo-500/10 text-sky-300 font-bold text-xs tracking-wider shadow-inner">
            CT
          </div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-sm font-semibold tracking-tight text-white">Pune Station FOB #2</h1>
            <span className="hidden sm:inline-flex items-center rounded-full border border-white/10 bg-white/[0.04] px-2 py-0.5 text-[10px] font-medium text-slate-400">
              CrowdTwin · Offline
            </span>
          </div>
        </div>

        {/* Center: Sleek Segmented Pill Switcher */}
        <nav
          aria-label="Simulation Modes"
          className="flex items-center rounded-full border border-white/[0.08] bg-slate-950/80 p-1"
        >
          {modes.map((m) => {
            const Icon = m.Icon;
            const active = mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => onSelectMode(m.id)}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-all ${
                  active
                    ? 'bg-sky-400 text-slate-950 font-semibold shadow-sm'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Volunteer QR, PA Mute/Language Pill, Live Status Pill */}
        <div className="flex items-center gap-2">
          {mode !== 'STRESS_TEST' && (
            <span
              className={`hidden md:inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold ${
                visionConnected
                  ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/35 bg-amber-500/10 text-amber-300'
              }`}
            >
              <span className={`h-1.5 w-1.5 rounded-full ${visionConnected ? 'bg-emerald-400' : 'bg-amber-400'}`} />
              {visionConnected ? 'Vision :8000' : 'Vision Offline'}
            </span>
          )}

          {/* PA Mute / Language Pill */}
          <div className="flex items-center rounded-full border border-white/[0.08] bg-slate-900/80 p-0.5">
            <button
              type="button"
              onClick={onTogglePaMuted}
              title={paMuted ? 'Unmute Voice PA' : 'Mute Voice PA'}
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition ${
                paMuted ? 'text-rose-300 hover:bg-white/5' : 'text-emerald-300 hover:bg-white/5'
              }`}
            >
              {paMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span className="hidden xl:inline">{paMuted ? 'PA Muted' : 'PA Live'}</span>
            </button>
            <div className="h-3.5 w-px bg-white/10" />
            <div className="flex items-center pl-1.5 pr-2">
              <Megaphone className="mr-1 h-3 w-3 text-amber-400" />
              <select
                aria-label="PA Language"
                value={paLanguage}
                onChange={(e) => onPaLanguageChange(e.target.value)}
                className="bg-transparent text-[11px] font-medium text-slate-200 focus:outline-none cursor-pointer"
              >
                <option value="ALL" className="bg-slate-900">MR/HI/EN</option>
                <option value="mr" className="bg-slate-900">मराठी</option>
                <option value="hi" className="bg-slate-900">हिन्दी</option>
                <option value="en" className="bg-slate-900">English</option>
              </select>
            </div>
          </div>

          {/* One-click Volunteer QR button */}
          <button
            type="button"
            onClick={onOpenVolunteerQR}
            className="flex items-center gap-1.5 rounded-full border border-sky-400/35 bg-sky-500/15 px-3.5 py-1.5 text-xs font-semibold text-sky-200 transition hover:bg-sky-500/25"
          >
            <span
              className={`h-2 w-2 rounded-full ${opsConnected ? 'bg-emerald-400' : 'bg-slate-500'}`}
              title={opsConnected ? 'Ops Backend Connected' : 'Ops Backend Offline'}
            />
            <QrCode className="h-3.5 w-3.5 text-sky-300" />
            <span>Volunteer QR</span>
          </button>

          {/* Live Status Pill */}
          <div
            className={`flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold tracking-wider ${statusPill.cls}`}
          >
            <span className="relative flex h-2 w-2">
              <span className={`absolute inline-flex h-full w-full rounded-full opacity-75 ${statusPill.dot}`} />
              <span className={`relative inline-flex h-2 w-2 rounded-full ${isCritical ? 'bg-rose-400' : isWarning ? 'bg-amber-400' : 'bg-emerald-400'}`} />
            </span>
            <StatusIcon className="h-3.5 w-3.5" />
            <span>{statusPill.label}</span>
          </div>
        </div>
      </div>
    </header>
  );
}
