# Shared API & WebSocket Contracts

All services run locally on `localhost` with zero external runtime dependencies.

---

## 1. Vision Engine -> Frontend (`ws://localhost:8000/ws/vision`)

Streamed at ~15 FPS (`?source=replay|webcam|rtsp`):

```json
{
  "timestamp": 1764650000123,
  "source": "cctv_replay_1",
  "venue_dims": { "width_m": 40, "height_m": 24 },
  "latency_ms": 42,
  "agent_count": 148,
  "panic_index": 0.24,
  "counter_flow_alert": false,
  "agents": [
    { "id": 104, "x": 12.4, "y": 8.1, "vx": 0.8, "vy": -0.1 }
  ]
}
```

- `panic_index`: `0.0` (calm) to `1.0` (severe panic / sudden kinetic energy spike).
- `counter_flow_alert`: `true` when opposing optical flow vectors clash in narrow corridors.
- `agents[i].x`, `agents[i].y`: Bottom-center foot coordinates projected into venue meters (`0..40`, `0..24`).

---

## 2. Annotated Privacy-Blurred Video (`GET http://localhost:8000/video_feed`)

- `Content-Type`: `multipart/x-mixed-replace; boundary=frame`
- Query parameters: `?source=replay|webcam|rtsp&blur=true`
- Top 25% of each detected person bounding box is Gaussian-blurred in memory before MJPEG encoding; zero frames are written to disk.

---

## 3. Operations Backend REST Endpoints (`http://localhost:4000`)

### Health & LAN Discovery
- `GET /api/health` -> `{ "ok": true, "service": "ops-backend", "db": "connected" }`
- `GET /api/network-info` -> `{ "lanIp": "192.168.1.42", "port": 5173, "volunteerBaseUrl": "http://192.168.1.42:5173/volunteer" }`

### Incident Logging (`POST http://localhost:4000/api/incidents`)
Request payload:
```json
{
  "venue_id": "pune_fob_01",
  "zone_id": "ZONE_NORTH_EXIT",
  "severity": "CRITICAL",
  "peak_density": 4.65,
  "panic_index": 0.72,
  "recommended_action": "OPEN_GATE_3_AND_HOLD_ENTRY_A",
  "pa_message_mr": "कृपया लक्ष द्या, उत्तरेकडील गेट बंद आहे. गेट क्रमांक ३ चा वापर करा."
}
```
- `severity`: `"WARNING" | "CRITICAL" | "PANIC"`
- `GET /api/incidents`: Returns recent incidents ordered by `created_at DESC`.

### Black-Box Replay Snapshots
- `POST /api/replays/snapshot`: Stores 1 Hz `{ session_id, venue_id, tick_sec, agent_count, peak_density, panic_index, compressed_grid_json }`.
- `GET /api/replays/:sessionId`: Returns ordered timeline snapshots for Black-Box playback.

---

## 4. Volunteer Dispatch WebSocket (`ws://localhost:4000/ws/volunteers?zone=ZONE_EAST_EXIT`)

### Server -> Phone (`DISPATCH_ALERT`)
```json
{
  "type": "DISPATCH_ALERT",
  "incident_id": 42,
  "zone_id": "ZONE_NORTH_EXIT",
  "title": "CRUSH RISK: 4.65 p/m²",
  "instruction": "OPEN STANDBY GATE 3 IMMEDIATELY",
  "priority": "CRITICAL"
}
```

### Phone -> Server (`VOLUNTEER_ACK`)
```json
{
  "type": "VOLUNTEER_ACK",
  "incident_id": 42,
  "volunteer_name": "Zone B Guard",
  "action_taken": "GATE_3_OPENED",
  "timestamp": 1764650005000
}
```
