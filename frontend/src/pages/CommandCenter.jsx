import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, BellRing, Camera, ShieldCheck, VideoOff, Volume2, VolumeX } from 'lucide-react';
import puneFob from '../data/pune_fob.json';
import cctvZone from '../data/cctv_zone.json';
import TwinCanvas from '../components/TwinCanvas';
import TelemetryBar from '../components/TelemetryBar';
import KpiStrip from '../components/KpiStrip';
import ChaosControlPanel from '../components/ChaosControlPanel';
import VolunteerQRModal from '../components/VolunteerQRModal';
import ReplayScrubber from '../components/ReplayScrubber';
import { clampToVenue, computeMedicRoute } from '../engine/astarMedic';
import { PA_SCRIPTS, stopPA, triggerPAAnnouncement } from '../engine/speechPA';
import { getServiceEndpoints } from '../config/endpoints';
import { DensityPredictor } from '../engine/densityPredictor';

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

  // Stage 3: Medic Pin & Multilingual PA state
  const [dropPinMode, setDropPinMode] = useState(false);
  const [hasMedicPin, setHasMedicPin] = useState(false);
  const [medicSummary, setMedicSummary] = useState(null);
  const [paLanguage, setPaLanguage] = useState('ALL');
  const [paMuted, setPaMuted] = useState(false);
  const [paSubtitle, setPaSubtitle] = useState({
    lang: 'en',
    eventType: 'READY',
    text: 'PA System Ready · Marathi / Hindi / English',
  });

  // Stage 4: Ops Backend, QR Dispatch, Toast & Black-Box Replay state
  const [qrModalOpen, setQrModalOpen] = useState(false);
  const [opsConnected, setOpsConnected] = useState(false);
  const [isReplayMode, setIsReplayMode] = useState(false);
  const [toast, setToast] = useState(null);
  const sessionIdRef = useRef(`session_${Date.now()}`);

  // Stage 5: Vision Engine state (live coords kept in useRef for 60 FPS interpolation)
  const [visionConnected, setVisionConnected] = useState(false);
  const [liveCamSource, setLiveCamSource] = useState('webcam');
  const [rtspInput, setRtspInput] = useState('http://10.237.24.105:8080/video');
  const [activeRtspUrl, setActiveRtspUrl] = useState('http://10.237.24.105:8080/video');
  const [demoVideos, setDemoVideos] = useState(['01_oxford_towncentre.mp4']);
  const [selectedVideo, setSelectedVideo] = useState('01_oxford_towncentre.mp4');
  const [visionPanic, setVisionPanic] = useState({ panicIndex: 0, counterFlowAlert: false, source: '' });

  const initialGatesOpen = Object.fromEntries(puneFob.gates.map((g) => [g.id, g.open]));
  const [gatesOpen, setGatesOpen] = useState(initialGatesOpen);

  const [telemetry, setTelemetry] = useState({
    fps: 60,
    agentCount: 0,
    peakDensity: 0,
    avgSpeed: 0,
    ttcSeconds: null,
    workerMs: 0,
    panicIndex: 0,
    counterFlowAlert: false,
  });

  const [events, setEvents] = useState([
    {
      id: 1,
      level: 'info',
      time: formatTime(Date.now()),
      message: 'Digital Twin initialized (Pune Station FOB #2, 40m × 24m)',
    },
  ]);

  const simStateRef = useRef({
    agentCount: 0,
    agents: null,
    densityGrid: null,
    gridCols: 20,
    gridRows: 12,
    gatesOpen: { ...initialGatesOpen },
    medicPin: null,
    astarRoute: null,
  });

  const visionTargetRef = useRef({
    agents: [],
    receivedAt: 0,
    panicIndex: 0,
    counterFlowAlert: false,
    latencyMs: 0,
  });

  const latestMetricsRef = useRef({
    fps: 60,
    agentCount: 0,
    peakDensity: 0,
    avgSpeed: 0,
    ttcSeconds: null,
    workerMs: 0,
    panicIndex: 0,
    counterFlowAlert: false,
  });

  const workerRef = useRef(null);
  const criticalAlertLoggedRef = useRef(false);
  const crushStartTsRef = useRef(null);
  const lastIncidentPostTsRef = useRef(0);
  const isReplayModeRef = useRef(false);
  const modeRef = useRef('STRESS_TEST');
  const visionPredictorRef = useRef(new DensityPredictor(40, 0.25));
  const paSettingsRef = useRef({ languageMode: 'ALL', muted: false });

  useEffect(() => {
    paSettingsRef.current = { languageMode: paLanguage, muted: paMuted };
  }, [paLanguage, paMuted]);

  useEffect(() => {
    isReplayModeRef.current = isReplayMode;
  }, [isReplayMode]);

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  const showToast = useCallback((title, detail, tone = 'info') => {
    const id = Date.now();
    setToast({ id, title, detail, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
    }, 5000);
  }, []);

  const pushEvent = useCallback((level, message, timestamp = Date.now()) => {
    setEvents((prev) => [
      { id: `${timestamp}-${Math.random()}`, level, time: formatTime(timestamp), message },
      ...prev.slice(0, 24),
    ]);
  }, []);

  const announcePA = useCallback((eventType, force = false) => {
    const { languageMode, muted } = paSettingsRef.current;
    return triggerPAAnnouncement({
      eventType,
      languageMode,
      muted,
      force,
      onSubtitle: (payload) => setPaSubtitle(payload),
    });
  }, []);

  const postCriticalIncident = useCallback(
    (peakDensity, panicIndex = 0.0) => {
      const now = Date.now();
      if (now - lastIncidentPostTsRef.current < 15000) return;
      lastIncidentPostTsRef.current = now;

      const { opsHttp } = getServiceEndpoints();
      fetch(`${opsHttp}/api/incidents`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          venue_id: puneFob.id,
          zone_id: 'ZONE_EAST_EXIT',
          severity: panicIndex >= 0.65 ? 'PANIC' : 'CRITICAL',
          peak_density: Number(peakDensity.toFixed(2)),
          panic_index: Number(panicIndex.toFixed(2)),
          recommended_action: 'OPEN_GATE_3_AND_HOLD_ENTRY_A',
          pa_message_mr: PA_SCRIPTS.REROUTE_GATE_3.mr,
        }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data?.incident?.id) {
            pushEvent(
              'critical',
              `Incident #${data.incident.id} logged & dispatched to Volunteer QR phones`
            );
            if (data.externalAlert && !data.externalAlert.sent) {
              showToast(
                `Dispatched Incident #${data.incident.id} to Volunteers`,
                `Offline-first local WS active (${data.externalAlert.reason})`,
                'warn'
              );
            }
          }
        })
        .catch(() => {
          showToast(
            'Crush Alert (Local UI Fallback)',
            'Ops backend unreachable on :4000 — running standalone on localhost',
            'warn'
          );
        });
    },
    [pushEvent, showToast]
  );

  const recalcMedicRoute = useCallback(() => {
    const pin = simStateRef.current.medicPin;
    if (!pin) {
      simStateRef.current.astarRoute = null;
      return;
    }
    const route = computeMedicRoute({
      venue: puneFob,
      densityGrid: simStateRef.current.densityGrid,
      gridCols: simStateRef.current.gridCols,
      gridRows: simStateRef.current.gridRows,
      gatesOpen: simStateRef.current.gatesOpen,
      startPoint: puneFob.medicStation,
      targetPoint: pin,
    });
    simStateRef.current.astarRoute = route;
    if (route) {
      setMedicSummary({
        distanceM: route.distanceM,
        maxPathDensity: route.maxPathDensity,
        comparisonText: route.comparisonText,
        reachable: route.reachable,
      });
    }
  }, []);

  // Connect to Ops Backend WebSocket hub for Volunteer ACKs
  useEffect(() => {
    let closed = false;
    let reconnectTimer = null;
    let ws = null;

    const connectOpsWs = () => {
      if (closed) return;
      const { opsWs } = getServiceEndpoints();
      ws = new WebSocket(`${opsWs}/ws/volunteers?role=command_center`);

      ws.onopen = () => {
        if (!closed) setOpsConnected(true);
      };

      ws.onmessage = (e) => {
        try {
          const msg = JSON.parse(e.data);
          if (msg.type === 'VOLUNTEER_ACK') {
            workerRef.current?.postMessage({ type: 'TOGGLE_GATE', gateId: 'GATE_3', open: true });
            const actor = msg.volunteer_name || 'Field Volunteer';
            pushEvent(
              'reroute',
              `Volunteer ACK (${actor}): ${msg.action_taken || 'GATE_3_OPENED'} — GATE 3 flipped OPEN`
            );
            showToast(
              `Volunteer Confirmed: ${actor}`,
              'Standby Gate 3 flipped OPEN live on Digital Twin',
              'success'
            );
          }
        } catch {
          // ignore malformed messages
        }
      };

      ws.onclose = () => {
        if (!closed) {
          setOpsConnected(false);
          reconnectTimer = setTimeout(connectOpsWs, 3000);
        }
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connectOpsWs();

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [pushEvent, showToast]);

  // Physics Web Worker (active in STRESS_TEST mode)
  useEffect(() => {
    const worker = new Worker(new URL('../workers/physics.worker.js', import.meta.url), {
      type: 'module',
    });
    workerRef.current = worker;

    worker.postMessage({ type: 'INIT', venue: puneFob });

    worker.onmessage = (e) => {
      const msg = e.data;
      if (msg.type === 'FRAME') {
        if (isReplayModeRef.current || modeRef.current !== 'STRESS_TEST') return;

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
        latestMetricsRef.current.panicIndex = 0;
        latestMetricsRef.current.counterFlowAlert = false;

        const now = Date.now();
        if (msg.peakDensity > 4.0) {
          if (crushStartTsRef.current === null) {
            crushStartTsRef.current = now;
          } else if (now - crushStartTsRef.current >= 3000) {
            announcePA('CRITICAL_CRUSH');
            postCriticalIncident(msg.peakDensity, 0.0);
          }
        } else {
          crushStartTsRef.current = null;
        }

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
        if (msg.level === 'reroute') {
          announcePA('REROUTE_GATE_3');
        }
      }
    };

    const hudTimer = setInterval(() => {
      setTelemetry({ ...latestMetricsRef.current });
    }, 250);

    const astarTimer = setInterval(() => {
      if (simStateRef.current.medicPin && !isReplayModeRef.current) {
        recalcMedicRoute();
      }
    }, 500);

    return () => {
      clearInterval(hudTimer);
      clearInterval(astarTimer);
      stopPA();
      worker.terminate();
    };
  }, [pushEvent, announcePA, recalcMedicRoute, postCriticalIncident]);

  // Vision Engine WebSocket + 60 FPS Linear Interpolation Loop (CCTV_REPLAY & LIVE_CAM)
  useEffect(() => {
    if (mode === 'STRESS_TEST') {
      setVisionConnected(false);
      workerRef.current?.postMessage({ type: 'SET_RUNNING', running: !isReplayModeRef.current });
      return;
    }

    workerRef.current?.postMessage({ type: 'SET_RUNNING', running: false });
    visionPredictorRef.current.reset();

    if (mode === 'CCTV_REPLAY') {
      const { isDevVite, visionHttp } = getServiceEndpoints();
      if (isDevVite || import.meta.env.VITE_ENABLE_VISION_IN_PROD) {
        fetch(`${visionHttp}/videos`)
          .then((r) => r.json())
          .then((d) => {
            if (Array.isArray(d?.videos) && d.videos.length > 0) {
              setDemoVideos(d.videos);
              if (!d.videos.includes(selectedVideo)) setSelectedVideo(d.videos[0]);
            }
          })
          .catch(() => {});
      }
    }

    const sourceParam =
      mode === 'CCTV_REPLAY'
        ? `replay&video=${encodeURIComponent(selectedVideo)}`
        : liveCamSource === 'rtsp' && activeRtspUrl
          ? `rtsp&rtsp_url=${encodeURIComponent(activeRtspUrl)}`
          : 'webcam';

    let closed = false;
    let reconnectTimer = null;
    let ws = null;
    let rafId = 0;

    const connectVision = () => {
      if (closed) return;
      const { isDevVite, visionWs } = getServiceEndpoints();
      if (!isDevVite && !import.meta.env.VITE_ENABLE_VISION_IN_PROD) {
        setVisionConnected(false);
        return;
      }
      ws = new WebSocket(`${visionWs}/ws/vision?source=${sourceParam}`);

      ws.onopen = () => {
        if (!closed) {
          setVisionConnected(true);
          pushEvent('info', `Connected to Python Vision Engine (:8000) in ${mode} mode`);
        }
      };

      ws.onmessage = (e) => {
        try {
          const data = JSON.parse(e.data);
          visionTargetRef.current = {
            agents: data.agents || [],
            receivedAt: performance.now(),
            panicIndex: data.panic_index || 0,
            counterFlowAlert: Boolean(data.counter_flow_alert),
            latencyMs: data.latency_ms || 0,
          };
          latestMetricsRef.current.workerMs = data.latency_ms || 0;
          latestMetricsRef.current.panicIndex = data.panic_index || 0;
          latestMetricsRef.current.counterFlowAlert = Boolean(data.counter_flow_alert);
          setVisionPanic({
            panicIndex: data.panic_index || 0,
            counterFlowAlert: Boolean(data.counter_flow_alert),
            source: data.source || mode,
          });
        } catch {
          // ignore invalid frame
        }
      };

      ws.onclose = () => {
        if (!closed) {
          setVisionConnected(false);
          reconnectTimer = setTimeout(connectVision, 2500);
        }
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    connectVision();

    const cols = 20;
    const rows = 12;
    const densityBuf = new Float32Array(cols * rows);
    let lastPredictSampleMs = 0;
    const interpStep = () => {
      if (!isReplayModeRef.current) {
        const snap = visionTargetRef.current;
        const dt = Math.min(0.15, (performance.now() - snap.receivedAt) / 1000);
        const list = snap.agents;
        const count = list.length;
        const agentBuf = new Float32Array(count * 3);
        densityBuf.fill(0);
        let speedSum = 0;

        for (let i = 0; i < count; i++) {
          const a = list[i];
          const x = Math.max(1.4, Math.min(38.6, a.x + (a.vx || 0) * dt));
          const y = Math.max(2.4, Math.min(21.6, a.y + (a.vy || 0) * dt));
          const spd = Math.hypot(a.vx || 0, a.vy || 0);
          speedSum += spd;

          const base = i * 3;
          agentBuf[base] = x;
          agentBuf[base + 1] = y;
          agentBuf[base + 2] = spd;

          const cx = Math.max(0, Math.min(cols - 1, Math.floor(x / 2)));
          const cy = Math.max(0, Math.min(rows - 1, Math.floor(y / 2)));
          densityBuf[cy * cols + cx] += 0.25;
        }

        let peak = 0;
        for (let c = 0; c < densityBuf.length; c++) {
          if (densityBuf[c] > peak) peak = densityBuf[c];
        }

        const avgSpeed = count > 0 ? speedSum / count : 0;
        const nowPerf = performance.now();
        if (nowPerf - lastPredictSampleMs >= 250) {
          lastPredictSampleMs = nowPerf;
          const pred = visionPredictorRef.current.push(densityBuf, peak, avgSpeed);
          latestMetricsRef.current.ttcSeconds = pred.ttcSeconds;
        }

        simStateRef.current.agentCount = count;
        simStateRef.current.agents = agentBuf;
        simStateRef.current.densityGrid = new Float32Array(densityBuf);
        simStateRef.current.gridCols = cols;
        simStateRef.current.gridRows = rows;

        latestMetricsRef.current.agentCount = count;
        latestMetricsRef.current.peakDensity = peak;
        latestMetricsRef.current.avgSpeed = avgSpeed;

        if (peak >= 4.0 || snap.panicIndex >= 0.7) {
          postCriticalIncident(peak, snap.panicIndex);
        }
      }

      rafId = requestAnimationFrame(interpStep);
    };

    rafId = requestAnimationFrame(interpStep);

    return () => {
      closed = true;
      cancelAnimationFrame(rafId);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      ws?.close();
    };
  }, [mode, liveCamSource, activeRtspUrl, selectedVideo, pushEvent, postCriticalIncident]);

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

  const handleToggleGate = useCallback(
    (gateId) => {
      workerRef.current?.postMessage({ type: 'TOGGLE_GATE', gateId });
      setTimeout(() => {
        if (simStateRef.current.medicPin) recalcMedicRoute();
      }, 60);
    },
    [recalcMedicRoute]
  );

  const handlePlaceMedicPin = useCallback(
    ({ x, y }) => {
      const clamped = clampToVenue(x, y, puneFob);
      simStateRef.current.medicPin = clamped;
      setHasMedicPin(true);
      setDropPinMode(false);
      recalcMedicRoute();
      pushEvent(
        'info',
        `Medic Distress Pin dropped at (${clamped.x.toFixed(1)}m, ${clamped.y.toFixed(1)}m)`
      );
      announcePA('MEDIC_DISPATCH', true);
    },
    [recalcMedicRoute, pushEvent, announcePA]
  );

  const handleClearMedicPin = useCallback(() => {
    simStateRef.current.medicPin = null;
    simStateRef.current.astarRoute = null;
    setHasMedicPin(false);
    setMedicSummary(null);
    setDropPinMode(false);
  }, []);

  const applyReplaySnapshot = useCallback(
    (snapshot) => {
      if (!snapshot) return;
      simStateRef.current.agentCount = 0;
      simStateRef.current.agents = null;
      simStateRef.current.densityGrid = Float32Array.from(snapshot.densityGrid || []);
      if (snapshot.gatesOpen) {
        simStateRef.current.gatesOpen = { ...snapshot.gatesOpen };
        setGatesOpen({ ...snapshot.gatesOpen });
      }
      latestMetricsRef.current.agentCount = snapshot.agent_count;
      latestMetricsRef.current.peakDensity = snapshot.peak_density;
      latestMetricsRef.current.avgSpeed = 0;
      latestMetricsRef.current.ttcSeconds = null;
      setTelemetry({ ...latestMetricsRef.current });
      if (simStateRef.current.medicPin) recalcMedicRoute();
    },
    [recalcMedicRoute]
  );

  const handleEnterReplay = useCallback(
    (snapshot) => {
      setIsReplayMode(true);
      isReplayModeRef.current = true;
      workerRef.current?.postMessage({ type: 'SET_RUNNING', running: false });
      applyReplaySnapshot(snapshot);
      pushEvent('info', 'Entered Black-Box Replay scrub mode');
    },
    [applyReplaySnapshot, pushEvent]
  );

  const handleExitReplay = useCallback(() => {
    setIsReplayMode(false);
    isReplayModeRef.current = false;
    if (modeRef.current === 'STRESS_TEST') {
      workerRef.current?.postMessage({ type: 'SET_RUNNING', running: true });
    }
    pushEvent('info', 'Resumed live Digital Twin stream');
  }, [pushEvent]);

  const handleReset = useCallback(() => {
    if (isReplayModeRef.current) {
      setIsReplayMode(false);
      isReplayModeRef.current = false;
      workerRef.current?.postMessage({ type: 'SET_RUNNING', running: true });
    }
    setTrainSurge(false);
    setHeavyRain(false);
    setAutoReroute(false);
    setInflowRate(8);
    criticalAlertLoggedRef.current = false;
    crushStartTsRef.current = null;
    lastIncidentPostTsRef.current = 0;
    handleClearMedicPin();
    workerRef.current?.postMessage({ type: 'RESET', seedCount: 180 });
  }, [handleClearMedicPin]);

  const handleSelectMode = useCallback(
    (nextMode) => {
      setMode(nextMode);
      latestMetricsRef.current.ttcSeconds = null;
      latestMetricsRef.current.panicIndex = 0;
      latestMetricsRef.current.counterFlowAlert = false;
      pushEvent('info', `Switched to ${nextMode.replace('_', ' ')} mode`);
    },
    [pushEvent]
  );

  const activeVenue = mode === 'STRESS_TEST' ? puneFob : cctvZone;

  const handleTestPa = useCallback(() => {
    announcePA('REROUTE_GATE_3', true);
  }, [announcePA]);

  const langBadgeLabel =
    paSubtitle.lang === 'mr' ? 'MR · मराठी' : paSubtitle.lang === 'hi' ? 'HI · हिन्दी' : 'EN';

  const { visionHttp } = getServiceEndpoints();
  const mjpegSourceQuery =
    mode === 'CCTV_REPLAY'
      ? `replay&video=${encodeURIComponent(selectedVideo)}`
      : liveCamSource === 'rtsp' && activeRtspUrl
        ? `rtsp&rtsp_url=${encodeURIComponent(activeRtspUrl)}`
        : 'webcam';
  const mjpegUrl = `${visionHttp}/video_feed?source=${mjpegSourceQuery}&blur=true`;

  const replayNode = (
    <ReplayScrubber
      sessionId={sessionIdRef.current}
      simStateRef={simStateRef}
      isReplayMode={isReplayMode}
      onEnterReplay={handleEnterReplay}
      onScrubSnapshot={applyReplaySnapshot}
      onExitReplay={handleExitReplay}
    />
  );

  return (
    <div className="flex min-h-screen lg:h-screen lg:overflow-hidden flex-col bg-[#090D16] text-slate-100">
      <TelemetryBar
        mode={mode}
        onSelectMode={handleSelectMode}
        onOpenVolunteerQR={() => setQrModalOpen(true)}
        opsConnected={opsConnected}
        visionConnected={visionConnected}
        paLanguage={paLanguage}
        onPaLanguageChange={setPaLanguage}
        paMuted={paMuted}
        onTogglePaMuted={() => {
          setPaMuted((m) => {
            const next = !m;
            if (next) stopPA();
            return next;
          });
        }}
        peakDensity={telemetry.peakDensity}
        panicIndex={telemetry.panicIndex}
        counterFlowAlert={telemetry.counterFlowAlert}
        ttcSeconds={telemetry.ttcSeconds}
      />

      {toast && (
        <div
          className={`fixed right-5 top-16 z-40 flex max-w-sm items-start gap-2.5 rounded-2xl border px-4 py-3 text-xs shadow-2xl backdrop-blur-md ${
            toast.tone === 'success'
              ? 'border-emerald-500/45 bg-emerald-950/90 text-emerald-100'
              : 'border-amber-500/45 bg-amber-950/90 text-amber-100'
          }`}
        >
          <BellRing className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <div className="font-bold">{toast.title}</div>
            <div className="opacity-85">{toast.detail}</div>
          </div>
        </div>
      )}

      <main className="mx-auto flex w-full max-w-[1680px] flex-1 min-h-0 flex-col gap-4 p-4 lg:flex-row">
        {/* Left/Center Canvas-First Stage (75%) */}
        <section className="relative flex flex-1 min-h-0 flex-col gap-3">
          {/* Glanceable 4-Card KPI Strip */}
          <KpiStrip telemetry={telemetry} />

          {/* Hero Map / Split-Screen Vision */}
          {mode !== 'STRESS_TEST' ? (
            <div className="flex flex-1 min-h-[380px] flex-col gap-3 lg:flex-row">
              <div className="flex w-full flex-col gap-2.5 rounded-2xl border border-white/[0.08] bg-[#0B0F19]/90 p-3.5 lg:w-[44%]">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-2">
                  <div className="flex items-center gap-2">
                    <Camera className="h-4 w-4 text-sky-400" />
                    <span className="text-xs font-semibold text-white">
                      {mode === 'CCTV_REPLAY' ? 'CCTV Privacy-Blurred Feed' : 'Live Camera Feed'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        visionPanic.panicIndex >= 0.65
                          ? 'bg-rose-500/20 text-rose-300'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      Panic {visionPanic.panicIndex.toFixed(2)}
                    </span>
                    <span
                      className={`flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                        visionPanic.counterFlowAlert
                          ? 'bg-rose-500/25 text-rose-200 animate-pulse'
                          : 'bg-emerald-500/15 text-emerald-300'
                      }`}
                    >
                      {visionPanic.counterFlowAlert ? (
                        <>
                          <AlertTriangle className="h-3 w-3" /> CLASH
                        </>
                      ) : (
                        <>
                          <ShieldCheck className="h-3 w-3" /> ALIGNED
                        </>
                      )}
                    </span>
                  </div>
                </div>

                {mode === 'CCTV_REPLAY' && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-slate-900/70 px-2.5 py-1.5 text-xs">
                    <span className="text-[11px] font-medium text-slate-400">CCTV Clip</span>
                    <select
                      aria-label="Select CCTV Clip"
                      value={selectedVideo}
                      onChange={(e) => setSelectedVideo(e.target.value)}
                      className="flex-1 rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1 text-xs text-slate-200 focus:border-sky-400 focus:outline-none"
                    >
                      {demoVideos.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {mode === 'LIVE_CAM' && (
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.08] bg-slate-900/70 p-2 text-xs">
                    <button
                      type="button"
                      onClick={() => setLiveCamSource('webcam')}
                      className={`rounded-lg px-2.5 py-1 font-semibold ${
                        liveCamSource === 'webcam'
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      Laptop Webcam
                    </button>
                    <button
                      type="button"
                      onClick={() => setLiveCamSource('rtsp')}
                      className={`rounded-lg px-2.5 py-1 font-semibold ${
                        liveCamSource === 'rtsp'
                          ? 'bg-sky-400 text-slate-950'
                          : 'bg-slate-800 text-slate-300'
                      }`}
                    >
                      Phone RTSP
                    </button>
                    {liveCamSource === 'rtsp' && (
                      <div className="flex flex-1 items-center gap-1.5 min-w-[200px]">
                        <input
                          type="text"
                          value={rtspInput}
                          onChange={(e) => setRtspInput(e.target.value)}
                          placeholder="rtsp://192.168.1.100:8080/h264_ulaw.sdp"
                          className="flex-1 rounded-lg border border-white/10 bg-slate-950 px-2.5 py-1 font-mono text-[11px] text-slate-200"
                        />
                        <button
                          type="button"
                          onClick={() => setActiveRtspUrl(rtspInput.trim())}
                          className="rounded-lg bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950"
                        >
                          Connect
                        </button>
                      </div>
                    )}
                  </div>
                )}

                <div className="relative flex flex-1 items-center justify-center overflow-hidden rounded-xl border border-white/[0.08] bg-slate-950">
                  {visionConnected ? (
                    <img
                      src={mjpegUrl}
                      alt="Face-blurred CCTV MJPEG feed"
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-2 p-6 text-center text-xs text-slate-400">
                      <VideoOff className="h-8 w-8 text-amber-400" />
                      <div className="font-semibold text-slate-200">
                        Python Vision Engine (:8000) is offline
                      </div>
                      <p className="max-w-xs text-[11px]">
                        Start <code className="text-sky-300">vision-engine</code> on port 8000 for
                        YOLOv8n + Farneback Optical Flow, or return to Stress-Test Mode.
                      </p>
                      <button
                        type="button"
                        onClick={() => setMode('STRESS_TEST')}
                        className="mt-1 rounded-lg bg-sky-400 px-3 py-1.5 text-xs font-semibold text-slate-950"
                      >
                        Switch to Stress-Test
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-1 min-h-[380px]">
                <TwinCanvas
                  venue={activeVenue}
                  simStateRef={simStateRef}
                  onToggleGate={handleToggleGate}
                  onFpsSample={handleFpsSample}
                  dropPinMode={dropPinMode}
                  onPlaceMedicPin={handlePlaceMedicPin}
                />
              </div>
            </div>
          ) : (
            <div className="flex flex-1 min-h-[380px]">
              <TwinCanvas
                venue={puneFob}
                simStateRef={simStateRef}
                onToggleGate={handleToggleGate}
                onFpsSample={handleFpsSample}
                dropPinMode={dropPinMode}
                onPlaceMedicPin={handlePlaceMedicPin}
              />
            </div>
          )}

          {/* Subtle PA Subtitle Ticker */}
          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.08] bg-[#0B0F19]/85 px-3.5 py-2 text-xs backdrop-blur-md">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="shrink-0 rounded-full border border-amber-500/35 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                PA · {langBadgeLabel}
              </span>
              <span className="truncate font-medium text-slate-200" title={paSubtitle.text}>
                {paSubtitle.text}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setPaMuted((m) => {
                  const next = !m;
                  if (next) stopPA();
                  return next;
                });
              }}
              className="flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-slate-900 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
            >
              {paMuted ? (
                <VolumeX className="h-3.5 w-3.5 text-rose-400" />
              ) : (
                <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
              )}
              <span>{paMuted ? 'Muted' : 'Audio On'}</span>
            </button>
          </div>
        </section>

        {/* Right Control Dock (25%) */}
        {mode === 'STRESS_TEST' && (
          <section className="w-full lg:w-[340px] shrink-0 min-h-0">
            <ChaosControlPanel
              inflowRate={inflowRate}
              onInflowChange={setInflowRate}
              trainSurge={trainSurge}
              onToggleTrainSurge={() => {
                setTrainSurge((v) => {
                  const next = !v;
                  pushEvent(
                    next ? 'warn' : 'info',
                    `Express Train Surge ${next ? 'ACTIVATED (2.6×)' : 'deactivated'}`
                  );
                  return next;
                });
              }}
              heavyRain={heavyRain}
              onToggleHeavyRain={() => {
                setHeavyRain((v) => {
                  const next = !v;
                  pushEvent(next ? 'warn' : 'info', `Heavy Rain ${next ? 'ON (0.85 m/s)' : 'OFF'}`);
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
              dropPinMode={dropPinMode}
              onToggleDropPinMode={() => setDropPinMode((v) => !v)}
              hasMedicPin={hasMedicPin}
              onClearMedicPin={handleClearMedicPin}
              medicSummary={medicSummary}
              onTestPa={handleTestPa}
              gates={puneFob.gates}
              gatesOpen={gatesOpen}
              onToggleGate={handleToggleGate}
              onReset={handleReset}
              events={events}
              replaySlot={replayNode}
            />
          </section>
        )}
      </main>

      <VolunteerQRModal open={qrModalOpen} onClose={() => setQrModalOpen(false)} />
    </div>
  );
}
