import { useEffect, useRef, useState } from 'react';
import { hitTestGate, renderDigitalTwin, screenToMeters } from '../engine/canvasRenderer';

export default function TwinCanvas({ venue, simStateRef, onToggleGate, onFpsSample }) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const hoveredGateRef = useRef(null);
  const [cursorPointer, setCursorPointer] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    let width = container.clientWidth;
    let height = container.clientHeight;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      width = Math.max(300, rect.width);
      height = Math.max(260, rect.height);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let rafId = 0;
    let frames = 0;
    let lastFpsTime = performance.now();

    const drawLoop = (now) => {
      renderDigitalTwin(ctx, width, height, venue, simStateRef.current, {
        hoveredGateId: hoveredGateRef.current,
        nowMs: now,
      });

      frames++;
      if (now - lastFpsTime >= 500) {
        const fps = Math.round((frames * 1000) / (now - lastFpsTime));
        frames = 0;
        lastFpsTime = now;
        if (onFpsSample) onFpsSample(fps);
      }

      rafId = requestAnimationFrame(drawLoop);
    };

    rafId = requestAnimationFrame(drawLoop);

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
    };
  }, [venue, simStateRef, onFpsSample]);

  const handleMouseMove = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const { x, y } = screenToMeters(e.clientX, e.clientY, rect, venue);
    const gateId = hitTestGate(venue, simStateRef.current.gatesOpen, x, y);
    hoveredGateRef.current = gateId;
    setCursorPointer(Boolean(gateId));
  };

  const handleMouseLeave = () => {
    hoveredGateRef.current = null;
    setCursorPointer(false);
  };

  const handleClick = (e) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const { x, y } = screenToMeters(e.clientX, e.clientY, rect, venue);
    const gateId = hitTestGate(venue, simStateRef.current.gatesOpen, x, y);
    if (gateId && onToggleGate) {
      onToggleGate(gateId);
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[460px] rounded-xl border border-white/10 bg-[#0B0F19] overflow-hidden shadow-2xl"
    >
      <canvas
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
        className={`block w-full h-full ${cursorPointer ? 'cursor-pointer' : 'cursor-crosshair'}`}
      />

      {/* Top-Left Hint Pill */}
      <div className="pointer-events-none absolute top-3 left-3 flex items-center gap-2 rounded-lg border border-white/10 bg-slate-900/80 px-3 py-1.5 text-xs text-slate-300 backdrop-blur-md">
        <span className="inline-block h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
        <span>40m × 24m Twin · Click any gate on map to Block / Open</span>
      </div>

      {/* Bottom-Left Compact Legend */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex flex-wrap items-center gap-3 rounded-lg border border-white/10 bg-slate-900/85 px-3 py-1.5 text-[11px] text-slate-300 backdrop-blur-md">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500/70 border border-emerald-400" />
          &lt; 2.0 Safe
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-amber-500/75 border border-amber-400" />
          2.0–4.0 Congested
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-rose-500/85 border border-rose-400" />
          &gt; 4.0 p/m² Crush
        </span>
        <span className="h-3 w-px bg-white/15" />
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-sky-400" />
          Moving
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-400" />
          Slowing
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-rose-400" />
          Stalled
        </span>
      </div>
    </div>
  );
}
