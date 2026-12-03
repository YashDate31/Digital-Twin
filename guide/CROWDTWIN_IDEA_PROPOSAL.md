# CROWDTWIN
## AI-Powered Real-Time Crowd Safety & Stampede Prevention Platform

**Event:** Build with Gemini – Pune Metro Edition  
**Challenge Theme:** Urban Mobility  
**Product Category:** AI / Urban Mobility / Crowd Safety Platform  
**Initial Target Market:** Metro stations, railway foot-overbridges, and busy city transit hubs in India

---

## 1. Project Overview

CrowdTwin is an AI-powered crowd safety and digital mapping platform built to prevent overcrowding and stampedes at busy transit stations.

It turns ordinary station cameras into an easy-to-read live floor map that shows where crowds are building up, predicts dangerous crowding before it happens, suggests which backup gates to open, finds safe paths for medical teams, and alerts ground staff directly on their phones.

Unlike normal camera screens that only show raw video, CrowdTwin shows a clear colour-coded bird's-eye view (Green for safe, Yellow for busy, Red for danger) so station staff can act immediately.

The platform adapts to different transit spaces:

- **CrowdTwin Core:** The central live map, early-warning system, and alert hub.
- **Railway Bridge View:** Built for busy railway foot-overbridges (modeled on Pune Railway Station Foot-Overbridge #2).
- **Metro Station View:** Built for metro platforms, stairs, and interchange walkways.
- **Live Camera View:** Connects directly to any station camera, laptop camera, or phone camera.

**Future Expansion Plans:** Beyond daily metro and railway stations, CrowdTwin can expand to **Pandharpur Wari, Ganeshotsav processions, temple queues, and large public events**.

**Our central concept: One Platform. Smarter Crowd Movement. Zero Extra Hardware.**

---

## 2. Problem Statement

During rush hours, two trains or metro coaches often arrive at the same time and empty hundreds of passengers onto narrow bridges and stairs.

Station staff usually monitor crowds by watching multiple separate CCTV screens and using walkie-talkies or manual guesswork.

By the time staff notice a jam on a screen, the crowd is already tightly packed and panicking. Guards do not have a clear live view of which side exit is free, which path is safe for a medical stretcher, or a fast way to guide people in local languages.

Installing expensive crowd sensors at every bridge and station is also too costly and slow. Transit hubs need a simple software solution that works with their existing cameras and staff smartphones.

---

## 3. Target Audience

CrowdTwin is designed for teams responsible for managing daily commuter crowds safely:

1. **Metro Station Staff:** Live platform and concourse crowd tracking with early crowding alerts.
2. **Railway Station Masters:** Foot-overbridge monitoring during peak train arrivals, backup gate rerouting, and voice announcements.
3. **Police & Ground Volunteers:** Instant phone alerts via a simple QR scan—no app download needed.
4. **Medical & Rescue Teams:** Clear, safe paths plotted around heavy crowds to reach someone in distress quickly.

**Future Expansion (Coming Soon):** Expanding the same platform to **Pandharpur Wari routes, Ganeshotsav mandals, temple queues, and stadium exits**.

Our first focus is **Pune Metro stations and Pune Railway Station Foot-Overbridge #2**.

---

## 4. Proposed Solution

CrowdTwin creates a live, easy-to-understand floor map from existing station cameras, a phone camera, or an interactive station simulator where staff can practice emergency scenarios like train surges, heavy rain, or blocked exits.

Key everyday features include:

- **Early Danger Warning:** Alerts operators *before* a crowded area turns dangerous.
- **Automatic Crowd Rerouting:** Suggests and opens standby exits to spread out the crowd.
- **Safe Medical Paths:** Clicking any spot on the map immediately shows rescue teams the clearest path around thick crowds.
- **Privacy Protection:** Automatically blurs people's faces on live camera feeds and never saves raw video recordings.

---

## 5. Google Gemini Integration

Google Gemini serves as the smart brain behind CrowdTwin:

- **Understanding crowd situations:** Combines camera insights with sudden crowd movement or panic signals to explain *why* a jam is happening.
- **Station assistant:** Lets staff ask simple questions (such as *"Which exit is safest to open right now?"*) and get clear answers from live station data.
- **Smart action suggestions:** Recommends which backup gates to open and which areas need volunteers first.
- **Local-language announcements:** Prepares clear, calm Marathi, Hindi, and English announcements for commuters during diversions.

---

## 6. Volunteer Alerts & Multilingual Voice Announcements

CrowdTwin connects the control room directly to staff on the ground without requiring any special devices or mobile apps:

- **Instant Phone Alerts:** Ground volunteers scan a QR code on their phone. If crowding turns dangerous, their phone vibrates and flashes a red instruction telling them which gate to open.
- **One-Tap Confirmation:** Once the volunteer opens the gate and taps **Confirm** on their phone, the live map updates instantly for everyone.
- **Automated Voice Announcements:** The system plays calm voice instructions in **Marathi, Hindi, and English** (with on-screen captions) guiding commuters toward open exits.

---

## 7. Proposed Technology Stack

- **Frontend:** React and Tailwind CSS
- **Backend:** Node.js and Express
- **Camera & Crowd Analysis:** Python and Computer Vision
- **Database:** Local SQLite database
- **AI:** Google Gemini API
- **Deployment:** Google Cloud Run

---

## 8. Expected Impact

CrowdTwin helps prevent dangerous bottlenecks before they turn into stampedes, reduces panic during rush hours, and cuts emergency response time from minutes to seconds.

Because it uses existing cameras and ordinary smartphones with zero extra hardware, it is affordable and fast to deploy at **Pune Metro and Railway stations today**, and ready to scale to **Pandharpur Wari, Ganeshotsav, and large public gatherings tomorrow**.

**CrowdTwin – Safer Movement Today. Safer Gatherings Tomorrow.**
