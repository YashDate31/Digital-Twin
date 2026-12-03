# CROWDTWIN
## AI-Powered Real-Time Crowd Pressure & Stampede Prevention Digital Twin

**Event:** Build with Gemini – Pune Metro Edition  
**Challenge Theme:** Urban Mobility / Civic & Community Tools *(Public Safety)*  
**Product Category:** AI / Public Safety / Crowd Digital Twin  
**Initial Target Market:** Metro & railway stations, Pandharpur Wari, Ganeshotsav mandals, temple queues, and mega-gatherings across India

---

## 1. Project Overview

CrowdTwin is a 100% pure-software, real-time 2D Digital Twin and stampede-prevention platform built for **any high-density crowded venue in India** — from **Pandharpur Wari**, **Ganeshotsav**, and **Nashik Kumbh Mela** to **Pune Metro stations** and **Pune Railway Station Foot-Overbridge #2**.

Instead of reacting *after* a crowd crush happens, CrowdTwin turns existing CCTV cameras, drone/phone streams, or live crowd simulations into a top-down 40m × 24m digital map that forecasts dangerous crowd pressure (`> 4.0 persons/m²`) before a stampede starts, automatically redirects crowds, guides medical squads around bottlenecks, and alerts ground volunteers directly on their phones via QR codes.

**Our central concept: One Platform. Any Crowded Venue. Zero Hardware. Stampede Prevention.**

---

## 2. Problem Statement

Across India, massive crowds gather daily and seasonally — during **Pandharpur Wari**, **Ganeshotsav processions & pandal queues**, **temple festivals**, **cricket/concert exits**, and **railway/metro peak surges**.

Currently, organizers, police, and station authorities only watch passive CCTV screens manually:
- By the time staff spot a bottleneck visually, crowd density has already crossed the dangerous `4.0 persons/m²` crush threshold.
- A blocked barricade, narrow corridor, sudden rain, or opposing crowd streams ("counter-flow clash") triggers domino-effect crushes within seconds.
- Ground volunteers and medical squads have no live spatial view of which side lane to open, which route is safe for a stretcher, or how to warn devotees/commuters quickly in Marathi and Hindi.

Public-event organizers and transit hubs need an affordable, fast, software-only early warning system that predicts crushes early and coordinates volunteers and crowds in seconds.

---

## 3. Target Audience

CrowdTwin is built for anyone managing high-density public spaces and gatherings:

1. **Festival & Yatra Organizers:** **Pandharpur Wari**, **Ganeshotsav mandals & visarjan routes**, **Kumbh Mela ghats**, and major temple trusts (e.g., Dagadusheth, Shirdi, Tirupati).
2. **Police, Disaster Management & Civic Volunteers:** On-ground squads and volunteers stationed at barricades/exits who receive instant mobile alerts via zero-install QR codes.
3. **Medical & Emergency Response Teams:** Ambulance, stretcher, and NDRF/first-aid units needing clear extraction routes through packed crowds.
4. **Metro & Railway Authorities:** Station masters monitoring platform stairs, concourses, and foot-overbridges during peak rushes.

---

## 4. Proposed Solution

CrowdTwin runs a closed-loop **Predict → Reroute → Route Medics → Dispatch Volunteers** pipeline in real time:

- **3 Instant Operating Modes:**
  - **CCTV Replay Mode:** Analyzes real overhead CCTV clips side-by-side with the live 2D heatmap.
  - **Live Camera Mode:** Connects directly to a laptop webcam or an Android phone camera over Wi-Fi/hotspot (`IP Webcam` HTTP/RTSP).
  - **Stress-Test Simulator:** Lets operators simulate up to 2,000 people with **Express Train Surges (2.6×)**, **Heavy Rain**, and **Gate Blocks** to test emergency readiness.
- **Predictive Crush Forecasting (TTC):** Tracks a 10-second exponentially weighted density trend coupled with crowd walking speed to count down **Time-to-Critical (TTC)** before `4.0 persons/m²` is reached.
- **Auto-Reroute Brain & Multilingual Voice PA:** Automatically opens standby exit **Gate 3**, diverts 65% of approaching flow, and plays Marathi, Hindi, and English audio announcements.
- **Weighted A* Medic Router:** Clicking any distress point plots a cyan path (`Cost = 1 + 2ρ³`) that curves *around* red crush zones instead of cutting straight through them.
- **QR Volunteer Mobile Dispatch & Black-Box Replay:** Any volunteer or judge scans an on-screen QR code (`/volunteer/:zoneId`), receives a flashing vibrating alert, and taps **Confirm Gate 3 Opened** to flip the exit open live on the map while recording a 1 Hz Black-Box timeline.
- **Privacy by Design:** Blurs the top 25% (head/face region) of every person on video streams in memory and stores zero raw video frames on disk.

---

## 5. Google Gemini Integration

Built using **Google Antigravity** and **Gemini**, with Gemini serving as the intelligent reasoning layer on top of live telemetry:

- **Multimodal Scene & Incident Analysis:** Interpret live CCTV snapshots, optical-flow panic spikes, and counter-flow clash alerts to explain *why* congestion is forming (e.g., blocked exit vs. opposing commuter waves).
- **Automated Action Briefings:** Summarize active crush risks and generate clear, human-readable dispatch instructions for station masters and field volunteers.
- **Multilingual Crowd Communication:** Produce natural, calm Marathi, Hindi, and English public-address scripts tailored to the active bottleneck and open standby gates.
- **Post-Incident Black-Box Review:** Query recorded 1 Hz incident logs and replay timelines in natural language to audit response times and improve station gate plans.

---

## 6. Proposed Technology Stack

- **Frontend:** React, Vite, Tailwind CSS, HTML5 2D Canvas (`60 FPS` `useRef` pipeline), Web Workers (Social-Force Physics + `2m × 2m` Spatial Hash Grid), Weighted A* Router, Web Speech API.
- **Vision & AI Engine:** Python, FastAPI, OpenCV, YOLOv8n (`ONNXRuntime`), ByteTrack, Farneback Optical Flow, 4-Point Perspective Homography.
- **Operations Backend & Realtime Hub:** Node.js, Express, SQLite (`node:sqlite`), WebSockets (`ws`), `qrcode.react`.
- **AI & Deployment:** Google Antigravity, Google Gemini, Docker, Google Cloud Run.

---

## 7. Expected Impact

- **Zero New Hardware Cost:** Works with existing CCTV cameras, temporary festival cameras/phones, a standard laptop, and volunteers' existing smartphones (zero app installation).
- **Safer Festivals & Transit:** Protects lakhs of devotees and commuters across **Pandharpur Wari**, **Ganeshotsav**, **Kumbh Mela**, **temples**, **metros**, and **railway stations**.
- **Minutes-Earlier Warning:** Shifts crowd safety from reactive panic to proactive intervention using TTC forecasting, optical-flow panic detection, and counter-flow alerts.
- **Faster Emergency & Gate Response:** Cuts barricade-opening and medic-routing coordination from minutes of radio confusion to a single-tap mobile alert and curved A* path.
- **Privacy & Offline Resilience:** Blurs faces in memory and works cleanly in remote yatra routes or metro tunnels with patchy internet.

**CrowdTwin — Zero Hardware. Predict Early. Prevent Stampedes.**
