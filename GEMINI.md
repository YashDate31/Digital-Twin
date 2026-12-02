# Project: Real-Time Crowd Pressure & Stampede Prevention Digital Twin (DIPEX 2027)

## Core Mission
A 100% pure-software web platform that converts existing CCTV streams and real-time multi-agent simulations into an interactive 2D Digital Twin (modeled on Pune Railway Station Foot-Overbridge #2) to predict stampedes minutes ahead, dynamically reroute crowds, guide medics via density-weighted A*, and dispatch field volunteers via QR mobile alerts.

## Strict Architectural Invariants
1. **100% Offline-First Execution**: Zero runtime dependency on external cloud APIs or internet connectivity. All ONNX models, demo MP4 videos, venue maps, speech synthesis, and SQLite databases run strictly on `localhost`. Any optional external webhook (e.g., Telegram/WhatsApp) must fail gracefully inside a non-blocking `try/catch` and fall back to an on-screen toast.
2. **60 FPS Canvas & Zero Per-Frame React State Rule**: NEVER store per-frame agent coordinates, velocities, or density grid arrays in React `useState`. Store live simulation/vision buffers in `useRef` (or transferable `Float32Array` buffers) and draw inside `requestAnimationFrame`. Throttle React HUD/telemetry state updates to at most every 250ms (<= 4 Hz).
3. **Web Worker + Spatial Hash Grid Physics Rule**: Helbing's Social-Force physics MUST run inside a dedicated Web Worker (`frontend/src/workers/physics.worker.js`) using a 2m×2m Spatial Hash Grid ($O(N)$ neighbor lookups across the 3×3 neighborhood). Never write nested $O(N^2)$ agent-to-agent loops.
4. **Homography Foot-Point Rule (Vision Stage)**: Always project each person bounding box's **bottom-center foot point** `((x1 + x2) / 2, y2)` into venue meters `(0..40, 0..24)` via 4-point perspective homography—never the bounding-box center.
5. **Privacy-by-Design**: Never write raw video frames or identifiable faces to disk. Apply real-time Gaussian blur to the top 25% (head/face region) of every detected person bounding box on MJPEG preview streams, and persist/stream only anonymous `(x, y, vx, vy)` coordinates and aggregate density metrics.
6. **Contract Adherence**: All REST endpoints, database tables, and WebSocket payloads MUST strictly match `@docs/API_CONTRACTS.md` and `@docs/DB_SCHEMA.sql`.
