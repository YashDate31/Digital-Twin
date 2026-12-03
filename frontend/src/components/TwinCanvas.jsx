import { useEffect, useRef, useState } from 'react';
import { hitTestGate, renderDigitalTwin, screenToMeters } from '../engine/canvasRenderer';

export default function TwinCanvas({
  venue,
  simStateRef,
  onToggleGate,
  onFpsSample,
  dropPinMode = false,
  onPlaceMedicPin,
}) {
  const containerRef = useRef(null);
  const canvasRef = useRef(null);
  const hoveredGateRef = useRef(null);
  const [cursorPointer, setCursorPointer] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const ctx = canvas.getContext('2d');
    let width = 300;
    let height = 260;

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const nextW = Math.max(300, Math.floor(rect.width));
      const nextH = Math.max(260, Math.floor(rect.height));
      const targetBackingW = Math.floor(nextW * dpr);
      const targetBackingH = Math.floor(nextH * dpr);

      width = nextW;
      height = nextH;

      if (canvas.width !== targetBackingW || canvas.height !== targetBackingH) {
        canvas.width = targetBackingW;
        canvas.height = targetBackingH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderDigitalTwin(ctx, width, height, venue, simStateRef.current, {
        hoveredGateId: hoveredGateRef.current,
        nowMs: performance.now(),
      });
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
    if (dropPinMode) {
      if (hoveredGateRef.current !== null) {
        hoveredGateRef.current = null;
        setCursorPointer(false);
      }
      return;
    }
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

    if (dropPinMode) {
      if (onPlaceMedicPin) onPlaceMedicPin({ x, y });
      return;
    }

    const gateId = hitTestGate(venue, simStateRef.current.gatesOpen, x, y);
    if (gateId && onToggleGate) {
      onToggleGate(gateId);
    }
  };

  return (
    <div
      ref={containerRef}
      className="relative w-full h-full min-h-[420px] rounded-2xl border border-white/[0.08] bg-[#0B0F19] overflow-hidden shadow-2xl"
    >
      <canvas
        ref={canvasRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
        className={`absolute inset-0 block w-full h-full ${
          dropPinMode ? 'cursor-crosshair' : cursorPointer ? 'cursor-pointer' : 'cursor-default'
        }`}
      />

      {/* Top-Left Hint Pill */}
      <div
        className={`pointer-events-none absolute top-3.5 left-3.5 flex items-center gap-2 rounded-full border px-3 py-1 text-[11px] font-medium backdrop-blur-md ${
          dropPinMode
            ? 'border-sky-400/50 bg-sky-950/85 text-sky-200'
            : 'border-white/[0.08] bg-slate-900/75 text-slate-300'
        }`}
      >
        <span
          className={`inline-block h-2 w-2 rounded-full animate-pulse ${
            dropPinMode ? 'bg-sky-400' : 'bg-emerald-400'
          }`}
        />
        <span>
          {dropPinMode
            ? 'Click inside floor plan to drop Medic Distress Pin'
            : venue.isCctvFov
              ? '40m × 24m Camera FOV · Projected Foot Positions'
              : '40m × 24m Twin · Click any gate to Block / Open'}
        </span>
      </div>

      {/* Bottom-Left Compact Floating Legend Pill */}
      <div className="pointer-events-none absolute bottom-3.5 left-3.5 flex flex-wrap items-center gap-3 rounded-full border border-white/[0.08] bg-slate-900/75 px-3.5 py-1.5 text-[11px] font-medium text-slate-300 backdrop-blur-md">
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-400" />
          Green Safe
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-400" />
          Amber Congested
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-rose-400" />
          Red Crush
        </span>
        <span className="h-3 w-px bg-white/15" />
        <span className="flex items-center gap-1.5 text-sky-300">
          <span className="h-0.5 w-3.5 border-b-2 border-dashed border-sky-400" />
          Cyan Medic Path
        </span>
      </div>
    </div>
  );
}
