You are building my DIPEX 2027 Open Innovation project: a 100% pure-software "Real-Time Crowd Pressure & Stampede Prevention Digital Twin" for crowded Indian venues (modeled on Pune Railway Station Foot-Overbridge #2).

Start in Planning Mode and execute ONLY Phase A (Project Rules & Contracts) followed by Phase B (Core 2D Digital Twin Frontend). Do NOT build backend or Python vision code yet—stop after Phase B verification so I can review.

### PHASE A: Create Workspace Rules & Architecture Docs First
Before scaffolding any app code, create these exact files:
1. `GEMINI.md` (workspace root, no YAML frontmatter) enforcing these non-negotiable invariants for all future stages:
   - 100% offline localhost execution (no external cloud API dependency at runtime).
   - 60 FPS Canvas rule: NEVER store per-frame agent positions or density grids in React `useState`; keep live frame data in `useRef` and throttle React HUD updates to 250ms.
   - Physics rule: Social-Force physics MUST run inside a Web Worker using a 2m×2m Spatial Hash Grid ($O(N)$ neighbor checks, zero nested $O(N^2)$ loops).
   - Vision rule (for later stages): Always project bounding-box bottom-center foot points via 4-point homography; apply live head/face blur and never save raw video frames to disk.
2. `.agents/rules/frontend-performance.md` (with valid YAML frontmatter `trigger: always_on`) enforcing decoupled HTML5 Canvas rendering, `devicePixelRatio` sharpness, and a live engineering telemetry bar.
3. `docs/API_CONTRACTS.md` defining clean shared JSON contracts for:
   - `ws://localhost:8000/ws/vision` (15 FPS agents with id, x, y, vx, vy, latency_ms, panic_index, counter_flow_alert)
   - `GET /video_feed` (MJPEG blurred preview)
   - `POST /api/incidents` (zone_id, severity, peak_density, panic_index, recommended_action)
   - `ws://localhost:4000/ws/volunteers` (DISPATCH_ALERT and VOLUNTEER_ACK)
4. `docs/DB_SCHEMA.sql` with SQLite-compatible tables for `venues`, `incidents`, and `blackbox_snapshots`.

### PHASE B: Scaffold & Build the Interactive 2D Digital Twin (`frontend/`)
Scaffold a React + Vite + Tailwind CSS app inside `frontend/` with a sleek dark command-center UI:
1. **Real Venue Layout (`src/data/pune_fob.json`)**: A 40m × 24m Pune Railway Foot-Overbridge with 2 platform entry spawners on the left, a narrow 12m-wide elevated bridge corridor in the middle, 2 open main east exits (`GATE_1`, `GATE_2`), 1 closed standby south skywalk exit (`GATE_3`), named zones, and a Medic Station marker.
2. **Physics Engine (`src/workers/physics.worker.js`)**: Helbing's Social-Force model inside a Web Worker using typed arrays and a 2m×2m Spatial Hash Grid (supporting up to 2,000 smooth agents), 2-stage bridge waypoint guidance so agents never get stuck on corners, live 2m×2m density grid (persons/m²), 5-second rolling slope for Predictive Time-to-Critical (TTC) forecasting, and an Auto-Reroute Brain that automatically opens `GATE_3` and diverts 65% of approaching crowd when density exceeds 3.2 persons/m².
3. **60 FPS Canvas (`src/components/TwinCanvas.jsx`)**: Renders venue walls, metric grid, color-coded crowd density heatmap (Green under 2.0, Amber 2.0–4.0, Red over 4.0 persons/m²), agents colored by walking speed (blue moving, amber slowing, red stalled), and clickable gates so clicking any gate on the map toggles it OPEN/BLOCKED live.
4. **HUD & Controls**:
   - Top `TelemetryBar`: Real-time FPS, Active Agents, Peak Density (persons/m²), Avg Speed (m/s), Predictive TTC badge, Risk Status badge, and a placeholder 3-Mode Switcher (`Stress-Test` active; `CCTV Replay` and `Live Cam` labeled ready for Stage 5).
   - Right `ChaosControlPanel`: Crowd Inflow slider (2–18/sec), "Express Train Surge (2.6x)" toggle, "Heavy Rain (Slow Walk)" toggle, "Auto-Reroute Brain" toggle, manual gate toggles, Reset button, and a live Event Log.

### VERIFICATION BEFORE FINISHING
Start the Vite dev server and verify via `/browser`:
1. Zero console errors and steady 55–60 FPS.
2. Turning on "Express Train Surge" and clicking `GATE_1` to block it pushes Peak Density above 4.0 persons/m² with a visible red crush zone.
3. Enabling "Auto-Reroute Brain" automatically opens `GATE_3`, diverts the crowd, and drops Peak Density back below 3.0 persons/m².

Present your Implementation Plan first, wait for my approval, then execute and verify.