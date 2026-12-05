# CrowdTwin — Real-Time Crowd Pressure & Stampede Prevention Digital Twin

A 100% offline-first 2D Digital Twin and crowd-safety platform built for crowded Indian transit hubs (**Pune Metro**, **Pune Railway Station Foot-Overbridge #2**) and scalable to mega-gatherings (**Pandharpur Wari**, **Ganeshotsav**, temple queues).

## Core Capabilities
- **60 FPS 2D Digital Twin (`frontend/`)**: HTML5 Canvas renderer (`useRef` pipeline) driven by Helbing's Social-Force physics in a Web Worker using a `2m × 2m` Spatial Hash Grid (up to 2,000 agents).
- **10s Predictive TTC Forecasting**: Exponentially weighted regression + Fruin speed-density coupling predicts critical congestion (`> 4.0 persons/m²`) ahead of impact.
- **Auto-Reroute & Multilingual Voice PA**: Automatically opens Standby Gate 3, diverts 65% of approaching flow, and announces instructions in Marathi, Hindi, and English via Web Speech API + Web Audio chime.
- **Weighted A* Medic Router**: Cubic density cost (`Cost = 1 + 2ρ³`) plots safe extraction corridors curving around red crush zones.
- **QR Volunteer Mobile Dispatch & Black-Box Replay (`backend/`)**: Node.js + Express + SQLite + WebSocket hub (`/ws/volunteers`) dispatches vibrating alerts to `/volunteer/:zoneId` and records 1 Hz replay snapshots.
- **Privacy-First Computer Vision (`vision-engine/`)**: FastAPI + local YOLOv8n ONNX + ByteTrack + 4-point foot homography + Farneback Optical Flow panic/counter-flow detection + live top-25% head/face Gaussian blur.

## Quick Start (Local Offline Demo)
```powershell
.\start-demo.ps1
```
Then open **http://localhost:5173/** (Ops Backend on `:4000`, Vision Engine on `:8000`).

## Cloud Run Deployment
```bash
gcloud run deploy crowd-twin-dipex --source . --region asia-south1 --port 8080 --allow-unauthenticated
```
