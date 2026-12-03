# CROWDTWIN
## AI-Powered Real-Time Crowd Pressure & Stampede Prevention Platform

**Event:** Build with Gemini – Pune Metro Edition  
**Challenge Theme:** Urban Mobility  
**Product Category:** AI / Urban Mobility / Crowd Safety Digital Twin  
**Initial Target Market:** Metro stations, railway foot-overbridges, and high-footfall city transit hubs in India

---

## 1. Project Overview

CrowdTwin is a configurable, AI-powered 2D Digital Twin platform designed to predict crowd pressure, prevent bottlenecks, and coordinate emergency response across high-density urban transit hubs.

It brings essential crowd-mobility operations—including live CCTV person tracking, privacy face-blurring, real-time density heatmaps, predictive Time-to-Critical (TTC) forecasting, automated crowd rerouting, weighted A* medic pathfinding, and QR volunteer dispatch—into a single platform.

Unlike passive CCTV monitoring screens, CrowdTwin adapts its layout, density thresholds, and intervention workflows to the monitored transit corridor.

The platform follows a unified-engine-and-venue-twin architecture:

- **CrowdTwin Core:** The central 60 FPS Digital Twin, prediction engine, and alert hub.
- **Railway FOB Twin:** Specialised layout for railway foot-overbridges (modeled on Pune Railway Station FOB #2).
- **Metro Concourse Twin:** Specialised platform, staircase, and interchange monitoring for Pune Metro stations.
- **Open Camera FOV Twin:** Real-time camera projection zone for existing transit CCTV and mobile streams.

**Future Expansion Plans:** Additional venue templates—including **Pandharpur Wari yatra routes, Ganeshotsav mandals & visarjan corridors, temple queues, and stadium exits**—will be introduced in future releases, demonstrating the platform's scalability beyond transit.

**Our central concept: One Platform. Smarter Crowd Mobility. Zero-Hardware Stampede Prevention.**

---

## 2. Problem Statement

Transit authorities and station staff often monitor rush-hour commuter crowds using disconnected CCTV screens, walkie-talkies, and manual guesswork.

Gate status, platform surges, blocked exits, medical emergencies, and public announcements are handled separately, resulting in delayed reactions, sudden foot-overbridge bottlenecks, and zero early visibility before crowd density crosses the critical `4.0 persons/m²` crush threshold.

Dedicated crowd-sensing hardware (LiDAR, thermal gates, IoT turnstiles) is also expensive and slow to roll out across every station bridge and interchange.

Urban transit hubs need an accessible, zero-hardware, software-first platform that turns existing cameras into an early-warning and live crowd-mobility coordination system.

---

## 3. Target Audience

CrowdTwin targets urban transit operators, station security, and emergency responders across India.

The initial platform focuses on urban mobility & transit hubs:

1. **Metro Station Operators (e.g., Pune Metro):** Real-time concourse density tracking, opposing-flow clash alerts, and mobile gate-staff dispatch.
2. **Railway Station Masters (e.g., Pune Junction FOB #2):** Train-unload surge prediction (`> 4.0 persons/m²`), standby gate rerouting, and Marathi/Hindi/English PA announcements.
3. **RPF, Transit Police & Field Volunteers:** Zero-install QR mobile alerts (`/volunteer/:zoneId`) to open relief gates within seconds.
4. **Station Medical & Emergency Squads:** Weighted A* extraction routing around red crush zones plus 1 Hz Black-Box incident replay.

**Future Expansion (Coming Soon):** Scaling the exact same zero-hardware engine to **Pandharpur Wari corridors, Ganeshotsav processions, temple queues, and stadium/event exits**.

Our first validation focus is **Pune Metro interchanges and Pune Railway Station Foot-Overbridge #2**.

---

## 4. Proposed Solution

CrowdTwin creates a live 2D spatial Digital Twin for any transit corridor using existing CCTV feeds, a laptop webcam, an Android phone camera, or an interactive physics stress-test simulator.

The platform provides 4-point floor calibration, privacy face-blurring, 10-second predictive TTC forecasting, SQLite incident logging, and Black-Box timeline replay, alongside clickable gates, platform entry zones, and medic posts.

For example, during an express train unload or metro interchange rush, operators see green/amber/red crowd pressure build up in real time, receive early TTC warnings, plot curved medic lanes around red crush zones, and alert nearby volunteers on their phones without installing any mobile app.

---

## 5. Google Gemini Integration

Google Gemini serves as the core AI intelligence and multimodal reasoning layer of CrowdTwin:

- **Multimodal crowd scene analysis:** Analyse live CCTV frames alongside optical-flow panic spikes and counter-flow alerts to explain *why* transit congestion is forming.
- **AI operations assistant:** Answer natural-language station-master questions about zone density, gate bottlenecks, and active incidents using verified telemetry.
- **Intelligent intervention recommendations:** Suggest standby gate openings, commuter flow split ratios, and medic route priorities based on live operational pressure.
- **Gemini-assisted multilingual PA scripts:** Generate clear, calm commuter redirection announcements in Marathi, Hindi, and English tailored to the active bottleneck.

---

## 6. Volunteer Dispatch & Multilingual PA Automation

Using WebSockets, browser QR pairing, and multilingual voice synthesis, CrowdTwin automates on-ground station coordination:

- When a zone crosses `4.0 persons/m²` (or detects a panic/counter-flow spike), CrowdTwin logs the incident and pushes a flashing, vibrating alert straight to gate volunteers' smartphones via a scannable QR link (`/volunteer/:zoneId`).
- Volunteers tap **Confirm Gate Opened** on their phone browser, flipping the standby exit open live on the Digital Twin map.
- Simultaneously, the offline-capable Public Address (PA) module chimes and announces gate redirections in **Marathi, Hindi, and English** with live subtitles.

---

## 7. Proposed Technology Stack

- **Frontend:** React, Vite, Tailwind CSS, HTML5 2D Canvas (`60 FPS`), Web Workers (Social-Force Physics + Spatial Hash Grid), Weighted A* Router, Web Speech API.
- **Vision Engine:** Python, FastAPI, OpenCV, YOLOv8n (`ONNXRuntime`), ByteTrack, Farneback Optical Flow, 4-Point Perspective Homography.
- **Backend & Realtime Dispatch:** Node.js, Express, SQLite, WebSockets (`ws`), `qrcode.react`.
- **AI:** Google Gemini API & Google Antigravity.
- **Deployment:** Docker & Google Cloud Run.

---

## 8. Expected Impact

CrowdTwin eliminates blind spots in urban crowd mobility, warns station teams minutes before a stampede occurs, and turns existing cameras and staff smartphones into a coordinated safety network with zero new hardware.

Starting with **Pune Metro and Railway Foot-Overbridges** and expanding in future phases to **Pandharpur Wari, Ganeshotsav, and mega-gatherings**, our long-term vision is a unified, privacy-first crowd safety operating system across India.

**CrowdTwin – Safer Mobility Today. Every Crowded Venue Tomorrow.**
