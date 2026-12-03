# CrowdTwin DIPEX 2027 — Hackathon Submission, ₹0 Cloud Run & Live Demo Guide

## 1. Hackathon Registration Form Answers

- **Team Size:** `3` (ask all teammates to register via the same link)
- **Challenge Theme:** `Urban Mobility`
- **Public Source Repository:** `https://github.com/YashDate31/Digital-Twin`
- **Live Cloud Run URL:** Paste your `https://crowd-twin-dipex-...run.app` URL once deployed (per the event rules, Stage 1 Idea submission due **Thu, 3 Dec, 11:59 PM IST** does not require the live URL yet; Stage 2 Final Build due **Sat, 5 Dec, before 2:00 PM IST** requires it).

### Project Writeup (Under 250 Words — Copy-Paste Ready)

> **CrowdTwin** is a real-time 2D Digital Twin and stampede-prevention command platform built for any high-density public venue in India—from **Pandharpur Wari**, **Ganeshotsav**, and **temple queues** to **Pune Metro concourses** and **railway foot-overbridges** (modeled on Pune Station FOB #2, 40m × 24m). Instead of reacting after a crush starts, CrowdTwin forecasts critical pressure (`> 4.0 persons/m²`) minutes ahead, reroutes crowds automatically, guides medical teams around jams, and alerts field volunteers via QR mobile dispatch.
>
> **How we built it:** The 60 FPS HTML5 Canvas runs Helbing's Social-Force physics in a Web Worker using a 2m × 2m Spatial Hash Grid (up to 2,000 agents). A cubic density-weighted A* router (`Cost = 1 + 2ρ³`) plots safe medic extraction lanes, while an offline Web Speech PA broadcasts Marathi, Hindi, and English redirections. A Node.js + Express + SQLite + WebSocket server logs incidents, records 1 Hz Black-Box replays, and syncs live volunteer confirmations (`/volunteer/:zoneId`) over QR codes. A Python FastAPI engine runs local YOLOv8n ONNX + ByteTrack, 4-point foot homography, face-blurring, and Farneback optical-flow panic/counter-flow detection. Built with Antigravity & Gemini and deployed on Cloud Run (`<LIVE_CLOUD_RUN_URL>`), source at https://github.com/YashDate31/Digital-Twin.
>
> **Why it matters & impact:** Religious yatras, Ganeshotsav processions, and train surges turn narrow corridors into crush hazards within seconds. CrowdTwin runs on existing cameras/phones with zero custom hardware—saving lives across festivals and transit hubs.

---

## 2. ₹0-Risk Google Cloud Run Deployment Guide

1. **Wait for GDG Pune Credits (Fri, 4 Dec)** or activate **Google Cloud Free Trial ($300 credits)** at https://console.cloud.google.com/freetrial signed in as `dypatil311@gmail.com` (card verification uses a refunded ~₹2 check; Free Trial never auto-charges unless you manually click "Upgrade").
2. Set a **₹50 Budget Alert** in **Billing → Budgets & Alerts**.
3. Create the project & deploy with strict cost caps (`--min-instances=0`, `--max-instances=2`, `--memory=512Mi`, `--cpu=1`):
   ```powershell
   gcloud projects create crowd-twin-dipex-2027 --name="CrowdTwin DIPEX 2027" --set-as-default --quiet
   gcloud run deploy crowd-twin-dipex --source . --region asia-south1 --port 8080 --allow-unauthenticated --min-instances=0 --max-instances=2 --memory=512Mi --cpu=1 --project=crowd-twin-dipex-2027 --quiet
   ```
4. **Teardown after Saturday judging (Sat, 5 Dec after 4:00 PM IST)** so ₹0 can ever be billed later:
   ```powershell
   gcloud run services delete crowd-twin-dipex --region=asia-south1 --project=crowd-twin-dipex-2027 --quiet
   ```

---

## 3. How to Start & Verify Locally Before Judges Arrive

Run one command from the project root (`c:\Users\Yash\OneDrive\Desktop\Dipex 2027`):

```powershell
.\start-demo.ps1
```

This starts:
- **Ops Backend** (`http://localhost:4000`) — Express + SQLite (`backend/data/crowd_twin.db`) + `/ws/volunteers`
- **Vision Engine** (`http://localhost:8000`) — FastAPI + local `yolov8n.onnx` + Farneback Optical Flow
- **Command Center UI** (`http://localhost:5173`) — React + Vite + 60 FPS Canvas + Web Worker

> **Important Tip for CCTV Replay Mode**: Replace `vision-engine/demo_videos/pune_fob_demo.mp4` with a real 15–30s downloaded railway/crowd MP4 clip (e.g., commuters walking on a foot-overbridge or station concourse) so YOLOv8n (`classes=[0]`) tracks real pedestrians with live face blurring. Run `.\vision-engine\.venv\Scripts\python.exe vision-engine\calibrate_tool.py --source vision-engine\demo_videos\your_clip.mp4 --key replay` once to click the 4 floor corners for your clip.

---

## 4. 3-Minute Live Judge Demo Script (Step-by-Step)

### Beat 1 — Baseline Twin & Phone QR Pairing (0:00 – 0:35)
1. Open **http://localhost:5173/** in **Stress-Test** mode (point out **60 FPS**, **Pune Station FOB #2 40m × 24m**, 2 platform spawners, 12m bridge, and closed standby **Gate 3**).
2. Connect your phone & laptop to the **same Wi-Fi / mobile hotspot**.
3. Click **Volunteer QR** in the top-right header and let a judge scan the QR code with their phone camera (or click **Open Volunteer Simulator Tab** for single-laptop backup). Their phone opens `/volunteer/ZONE_EAST_EXIT` showing `ONLINE · ZONE SAFE`.

### Beat 2 — Trigger Crush & Watch Predictive TTC + Phone Dispatch (0:35 – 1:15)
1. Click **Train Surge** (`2.6× Inflow`) and click **Block Main Exit** (or click `GATE 1` directly on the canvas).
2. Point out the **Risk / TTC Forecast** card counting down seconds *before* density hits `4.0 p/m²`.
3. Within ~10–15 seconds, Peak Density exceeds `4.0 p/m²`, the heatmap pulses **Red** (`STAMPEDE RISK`), and after 3 seconds:
   - Marathi / Hindi / English **Voice PA** plays (and appears in the bottom subtitle ticker),
   - The incident logs to SQLite, and
   - The judge's phone **vibrates and flashes RED** with **"OPEN STANDBY GATE 3 IMMEDIATELY"**.

### Beat 3 — Volunteer Phone Closes the Loop Live (1:15 – 1:40)
1. Ask the judge to tap the giant green **CONFIRM GATE 3 OPENED** button on their phone.
2. Point to the main screen: **Gate 3** flips **OPEN** live on the canvas, a toast confirms the volunteer's name, and crowd density starts draining.
3. *(Optional)* Toggle **Auto-Reroute** ON as well to divert 65% of approaching flow and drop Peak Density back below `3.0 p/m²`.

### Beat 4 — Weighted A* Medic Extraction Router (1:40 – 2:15)
1. Click **Drop Medic Pin** in the right dock and click inside/behind a congested area on the east side.
2. Show the animated **cyan A* path** curving *around* red/amber cells instead of cutting straight through (`Cost = 1 + 2ρ³`), and read the **Medic Dispatch** ETA comparison (`e.g., 27s via clear flank vs 59s stuck in crush`).

### Beat 5 — Privacy-First Live Camera & Black-Box Replay (2:15 – 3:00)
1. Switch the top segmented pill to **Live Cam** (`Laptop Webcam` or Android IP Webcam RTSP) to show live YOLOv8n person boxes, **top-25% Gaussian face blur** (zero frames saved to disk), foot-point projection on the 2D Twin, and live **Panic Index / Counter-Flow** readout.
2. Switch back to **Stress-Test**, open **More Controls, Replay & Event Log → Black-Box Replay**, click **Pause & Scrub Timeline**, and drag the slider backward/forward to replay the incident like an aviation black box.
