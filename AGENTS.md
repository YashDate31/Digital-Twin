# AGENTS.md — CrowdTwin DIPEX 2027 Engineering Guide

This repository implements **CrowdTwin**, a 100% offline-first real-time 2D Crowd Pressure & Stampede Prevention Digital Twin (modeled on Pune Railway Station Foot-Overbridge #2, `40m × 24m`).

## Repository Structure
- `frontend/` — React 19 + Vite + Tailwind CSS v4 + HTML5 2D Canvas (`src/engine/canvasRenderer.js`), Web Worker physics (`src/workers/physics.worker.js`), Weighted A* Medic Router (`src/engine/astarMedic.js`), 10s EWLS + Speed-Coupled TTC Predictor (`src/engine/densityPredictor.js`), Offline Web Speech PA (`src/engine/speechPA.js`), and Volunteer Mobile view (`/volunteer/:zoneId`).
- `backend/` — Node.js 24 (`node:sqlite`) + Express 5 + WebSocket (`ws`) server (`src/server.js`, `src/db.js`, `src/services/alerts.js`) running on `:4000` (or unified `:8080` on Cloud Run).
- `vision-engine/` — Python 3.12 FastAPI + OpenCV + YOLOv8n ONNX + ByteTrack + 4-point foot homography + Farneback Optical Flow (`main.py`, `detector.py`, `homography.py`, `optical_flow.py`, `privacy.py`).
- `docs/` — Shared REST/WebSocket schemas (`API_CONTRACTS.md`) and SQLite schema (`DB_SCHEMA.sql`).

## Non-Negotiable Architectural Invariants
1. **100% Offline-First Execution**: Zero runtime dependency on external cloud APIs or internet connectivity. Any optional external webhook or AI advisor call MUST run inside a non-blocking `try/catch` with a clean offline fallback.
2. **60 FPS Canvas & Zero Per-Frame React State**: NEVER store per-frame agent coordinates, velocities, density grids, or A* paths in React `useState`. Keep live buffers in `useRef` / `Float32Array` and draw inside `requestAnimationFrame` (`src/engine/canvasRenderer.js`). Throttle React HUD updates to `>= 250ms`.
3. **Web Worker + Spatial Hash Grid Physics**: Social-Force physics MUST stay inside `frontend/src/workers/physics.worker.js` using the `2m × 2m` Spatial Hash Grid ($O(N)$ neighbor lookups). Never introduce $O(N^2)$ loops.
4. **Homography Foot-Point Rule**: Always project bounding-box **bottom-center foot points** `((x1 + x2) / 2, y2)` into venue meters `(0..40, 0..24)`.
5. **Privacy-by-Design**: Never write raw video frames to disk. Always blur the top 25% (head/face region) of detected person boxes on preview streams in memory.
6. **Contract Adherence**: All REST & WebSocket payloads MUST match `docs/API_CONTRACTS.md` and `docs/DB_SCHEMA.sql`.

## Build & Verification Commands (Cloud VM / CI Friendly)
- **Frontend build**:
  ```bash
  cd frontend && npm ci && npm run build
  ```
- **Backend install & syntax/health check** (requires Node 22+/24+ for `node:sqlite`):
  ```bash
  cd backend && npm ci && node --check src/server.js && node --check src/db.js
  ```
- **Vision Engine checks**: Note that `*.onnx` weights and `*.mp4` demo clips are `.gitignore`d and not stored in Git. Unit tests for `homography.py`, `privacy.py`, and `optical_flow.py` should use synthetic `numpy` arrays or mocked detector sessions rather than expecting `models/yolov8n.onnx` on disk.

## Coding Conventions
- Keep changes focused and minimal; preserve existing comments and docstrings unrelated to your task.
- Do not commit `node_modules/`, `frontend/dist/`, `backend/data/`, `.venv/`, `*.onnx`, `*.mp4`, or `*.db*`.
