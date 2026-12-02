---
trigger: always_on
description: Enforces decoupled 60 FPS HTML5 Canvas rendering, devicePixelRatio sharpness, and live engineering telemetry bar
---

- Keep HTML5 Canvas drawing logic inside dedicated renderer helpers/modules, decoupled from React JSX layout components.
- Scale the Canvas backing buffer using `window.devicePixelRatio` (with `ctx.setTransform`) so venue walls, metric grids, density heatmaps, and directional vectors remain razor-sharp on 1080p and 4K exhibition monitors.
- Never store per-frame agent arrays, density grids, or A* paths in React `useState`; read from `useRef` inside `requestAnimationFrame` and throttle React HUD metrics to 250ms intervals.
- Support the 3 instant demo modes in the top navigation bar: `STRESS_TEST`, `CCTV_REPLAY`, and `LIVE_CAM`.
- Always display a live engineering telemetry bar showing `FPS`, `WS Latency (ms)` (or worker tick latency), `Active Agents`, `Peak Density (p/m²)`, `Avg Speed (m/s)`, and `Predictive TTC / Risk Status`.
