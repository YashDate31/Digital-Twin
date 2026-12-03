import { useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { AlertTriangle, Check, CheckCircle2, Radio, ShieldCheck, Wifi, WifiOff } from 'lucide-react';
import { getServiceEndpoints } from '../config/endpoints';

export default function VolunteerMobile() {
  const { zoneId = 'ZONE_EAST_EXIT' } = useParams();
  const [connected, setConnected] = useState(false);
  const [volunteerName, setVolunteerName] = useState('Zone B Guard');
  const [activeAlert, setActiveAlert] = useState(null);
  const [confirmedAt, setConfirmedAt] = useState(null);
  const wsRef = useRef(null);

  useEffect(() => {
    let closed = false;
    let reconnectTimer = null;

    const connect = () => {
      if (closed) return;
      const { opsWs } = getServiceEndpoints();
      const wsUrl = `${opsWs}/ws/volunteers?zone=${encodeURIComponent(zoneId)}&role=volunteer`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (!closed) setConnected(true);
      };

      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.type === 'DISPATCH_ALERT') {
            setActiveAlert(msg);
            setConfirmedAt(null);
            try {
              if (navigator.vibrate) navigator.vibrate([300, 150, 300]);
            } catch {
              // ignore unsupported vibrate
            }
          } else if (msg.type === 'VOLUNTEER_ACK') {
            setActiveAlert((prev) =>
              prev && (!msg.incident_id || prev.incident_id === msg.incident_id) ? null : prev
            );
            setConfirmedAt(new Date(msg.timestamp || Date.now()).toLocaleTimeString());
          }
        } catch {
          // ignore invalid JSON
        }
      };

      ws.onclose = () => {
        if (!closed) {
          setConnected(false);
          reconnectTimer = setTimeout(connect, 2000);
        }
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    connect();

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [zoneId]);

  const handleConfirmGateOpened = () => {
    const payload = {
      type: 'VOLUNTEER_ACK',
      incident_id: activeAlert?.incident_id || null,
      volunteer_name: volunteerName.trim() || 'Zone B Guard',
      action_taken: 'GATE_3_OPENED',
      timestamp: Date.now(),
    };

    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
    setActiveAlert(null);
    setConfirmedAt(new Date().toLocaleTimeString());
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#090D16] px-4 py-5 text-slate-100">
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4">
        {/* Official Emergency Responder Header */}
        <header className="flex items-center justify-between rounded-2xl border border-white/[0.08] bg-[#0B0F19]/90 px-4 py-3.5 backdrop-blur-md shadow-xl">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-400/35 bg-sky-500/15 text-sky-300">
              <Radio className="h-5 w-5" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
                CrowdTwin Responder
              </div>
              <h1 className="text-sm font-bold tracking-tight text-white font-mono">{zoneId}</h1>
            </div>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold ${
              connected
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                : 'border-amber-500/40 bg-amber-500/15 text-amber-300'
            }`}
          >
            {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
            {connected ? 'ONLINE' : 'SYNCING'}
          </span>
        </header>

        {/* Responder Identity Pill */}
        <div className="rounded-2xl border border-white/[0.08] bg-slate-900/75 px-4 py-3 backdrop-blur-md">
          <label className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-slate-400">
            Field Unit / Volunteer Name
          </label>
          <input
            type="text"
            value={volunteerName}
            onChange={(e) => setVolunteerName(e.target.value)}
            className="w-full rounded-xl border border-white/10 bg-slate-950/90 px-3 py-2 text-sm font-medium text-white focus:border-sky-400 focus:outline-none"
          />
        </div>

        {/* High-Contrast Action Card */}
        {activeAlert ? (
          <div className="flex flex-1 flex-col justify-between gap-5 rounded-3xl border-2 border-rose-500 bg-gradient-to-b from-rose-950/85 to-[#0B0F19] p-5 shadow-[0_0_50px_rgba(244,63,94,0.3)]">
            <div className="space-y-4">
              <div className="inline-flex animate-pulse items-center gap-2 rounded-full bg-rose-500 px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-wider text-white">
                <AlertTriangle className="h-4 w-4" />
                URGENT DISPATCH · {activeAlert.priority || 'CRITICAL'}
              </div>

              <h2 className="text-3xl font-extrabold tracking-tight text-white tabular-nums">
                {activeAlert.title}
              </h2>

              <div className="rounded-2xl border border-rose-400/35 bg-rose-900/40 p-4">
                <div className="text-[11px] font-bold uppercase tracking-wider text-rose-200">
                  Immediate Action Required
                </div>
                <div className="mt-1 text-xl font-bold leading-snug text-white">
                  {activeAlert.instruction}
                </div>
              </div>

              <div className="text-xs text-rose-200/80 font-mono">
                Incident #{activeAlert.incident_id} · {activeAlert.zone_id}
              </div>
            </div>

            <button
              type="button"
              onClick={handleConfirmGateOpened}
              className="w-full rounded-2xl bg-emerald-500 px-6 py-5 text-center text-lg font-extrabold tracking-wide text-slate-950 shadow-xl transition active:scale-[0.98] hover:bg-emerald-400"
            >
              CONFIRM GATE 3 OPENED
            </button>
          </div>
        ) : (
          <div className="flex flex-1 flex-col justify-between gap-5 rounded-3xl border border-white/[0.08] bg-[#0B0F19]/90 p-5 backdrop-blur-md">
            {confirmedAt ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-emerald-500/40 bg-emerald-500/10 p-6 text-center">
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-slate-950 shadow-[0_0_30px_rgba(16,185,129,0.45)]">
                  <Check className="h-9 w-9 stroke-[3]" />
                </div>
                <div className="text-lg font-extrabold text-emerald-300">GATE 3 CONFIRMED OPEN</div>
                <p className="text-xs text-emerald-100/80">
                  Command Center updated live at <span className="font-mono">{confirmedAt}</span>.
                  Crowd diversion active on Digital Twin.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-5">
                <div className="flex items-center gap-2.5 text-base font-bold text-emerald-300">
                  <ShieldCheck className="h-5 w-5" />
                  <span>ZONE SAFE · STANDING BY</span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  Connected to Command Center dispatch hub. Keep this tab open—your device will
                  vibrate and flash red immediately if crush pressure exceeds 4.0 p/m².
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={handleConfirmGateOpened}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-emerald-500/40 bg-emerald-500/15 px-5 py-4 text-sm font-bold text-emerald-200 transition hover:bg-emerald-500/25 active:scale-[0.98]"
            >
              <CheckCircle2 className="h-5 w-5" />
              CONFIRM GATE 3 OPENED
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
