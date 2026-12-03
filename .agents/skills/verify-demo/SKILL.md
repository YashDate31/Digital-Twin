---
name: verify-demo
description: Run a complete offline DIPEX 2027 pre-flight verification across local assets, backend (:4000), vision-engine (:8000), frontend (:5173), and end-to-end browser behavior.
---

# DIPEX 2027 Pre-Flight Verification (`/verify-demo`)

Execute these checks in order and output a concise **PASS / FAIL readiness checklist table** at the end:

## 1. Verify Local Offline Assets
Confirm all required offline files exist on disk:
- `vision-engine/models/yolov8n.onnx`
- At least one `.mp4` video inside `vision-engine/demo_videos/`
- `backend/data/crowd_twin.db` (or verify `backend` creates & seeds it on startup)

## 2. Start & Health-Check All 3 Local Services
Ensure these 3 localhost servers are running:
- `backend` on `:4000` (`cd backend && npm start`) -> check `GET http://localhost:4000/api/health` returns `ok: true` and `db: "connected"`
- `vision-engine` on `:8000` (`cd vision-engine && .\.venv\Scripts\uvicorn.exe main:app --host 0.0.0.0 --port 8000`) -> check `GET http://localhost:8000/health` returns `ok: true` and `model_exists: true`
- `frontend` on `:5173` (`cd frontend && npm run dev`) -> confirm Vite is serving cleanly

## 3. Verify LAN IP Discovery for QR Volunteer Pairing
- Call `GET http://localhost:4000/api/network-info` and confirm `lanIp` is a valid non-loopback local IPv4 address (`192.168.x.x` / `10.x.x.x` / `172.16-31.x.x`) and `defaultZoneUrl` points to `:5173/volunteer/ZONE_EAST_EXIT`.

## 4. End-to-End `/browser` Check
Open `http://localhost:5173/` in Chrome via `/browser` and confirm:
- Zero console errors and zero failed external network calls on `localhost`.
- Steady 55–60 FPS in **Stress-Test** mode with moving crowd agents rendered on the 40m × 24m Pune Station FOB #2 canvas.
- Enabling **Train Surge** + blocking **Gate 1** pushes Peak Density above `4.0 p/m²` with a visible red crush zone and `STAMPEDE RISK` status.
- Enabling **Auto-Reroute** opens **Gate 3** and drops Peak Density back below `3.0 p/m²`.
- Activating **Drop Medic Pin** and clicking the canvas plots a curved cyan weighted-A* path around congestion.
- Switching to **CCTV Replay** opens the split-screen privacy-blurred stream cleanly.

## 5. Final Output
Present a clean Markdown table with columns `Check | Target | Status (PASS/FAIL) | Details`.
