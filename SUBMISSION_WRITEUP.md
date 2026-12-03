# CrowdTwin — Real-Time Crowd Pressure & Stampede Prevention Digital Twin

**Challenge Theme:** Urban Mobility / Civic & Community Tools  
**Repository:** https://github.com/YashDate31/Digital-Twin  
**Live App (Cloud Run):** `<PASTE_YOUR_CLOUD_RUN_URL_AFTER_DEPLOY>`

---

## Stage 2 Final Submission Writeup (Under 250 Words)

> **Word count: ~195 words** (ready to paste directly into the final submission form after replacing `<YOUR_CLOUD_RUN_URL>`).

**CrowdTwin** is a real-time 2D Crowd Pressure & Stampede Prevention Digital Twin built for urban transit hubs like **Pune Metro** and **Pune Railway Station Foot-Overbridge #2** (40m × 24m)—with future expansion to **Pandharpur Wari, Ganeshotsav, and mega-crowds**. Instead of reacting after a crush starts, CrowdTwin forecasts critical pressure (`> 4.0 persons/m²`) minutes ahead, reroutes commuters automatically, guides medical teams around bottlenecks, and dispatches gate volunteers via QR mobile alerts.

**How we built it:** The 60 FPS HTML5 Canvas runs Helbing's Social-Force physics in a Web Worker using a 2m × 2m Spatial Hash Grid (up to 2,000 agents). A cubic density-weighted A* router (`Cost = 1 + 2ρ³`) plots safe medic lanes, while an offline Web Speech PA broadcasts Marathi, Hindi, and English redirections. A Node.js + Express + SQLite + WebSocket server logs incidents, records 1 Hz Black-Box replays, and syncs live volunteer confirmations (`/volunteer/:zoneId`) via QR codes. A Python FastAPI engine runs local YOLOv8n ONNX + ByteTrack, 4-point foot homography, face-blurring, and Farneback optical-flow panic/counter-flow detection. Built with Antigravity & Gemini and deployed on Cloud Run (`<PASTE_YOUR_CLOUD_RUN_URL>`), source at https://github.com/YashDate31/Digital-Twin.

**Why it matters & impact:** Peak train-unload surges turn narrow bridges into crush hazards within seconds. CrowdTwin works on existing CCTV/phones with zero custom hardware—making daily transit safer today and scaling to festivals tomorrow.

---

## Stage 1 Idea Submission (For Thu, 3 Dec, 11:59 PM IST)

- **Challenge Theme:** Urban Mobility (or Civic & Community Tools)
- **Problem Statement:** Sudden train/metro unloads and blocked exits on narrow Indian foot-overbridges (like Pune Railway Station FOB #2 and Metro interchanges) rapidly push crowd density past the critical `4.0 persons/m²` crush threshold before authorities can react.
- **Who It Is For:** Railway/Metro station masters, RPF/traffic police, civic disaster teams, and on-ground volunteers managing peak commuter surges.
- **How We Use Gemini / Antigravity:** Built with Google Antigravity's multi-stage agentic workflow (`GEMINI.md` invariants, Web Worker physics, A* medic routing, Node/SQLite ops hub, and FastAPI ONNX vision pipeline) and deployed on Google Cloud Run with real-time QR volunteer mobile dispatch and multilingual Marathi/Hindi/English PA guidance.
- **GitHub Reference:** https://github.com/YashDate31/Digital-Twin

---

## Deploy to Google Cloud Run (2 Commands)

Run in **Google Cloud Shell** (https://shell.cloud.google.com) or locally after installing Google Cloud CLI (`gcloud`):

```bash
git clone https://github.com/YashDate31/Digital-Twin.git
cd Digital-Twin
gcloud run deploy crowd-twin-dipex \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --port 8080
```

Once deployed, copy the printed `Service URL` (`https://crowd-twin-dipex-xxxx-el.a.run.app`) into your submission writeup above!
