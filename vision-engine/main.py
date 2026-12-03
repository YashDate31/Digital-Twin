"""FastAPI Vision & Optical Flow Panic Engine (port 8000, strictly offline)."""

import asyncio
import json
import threading
import time
from pathlib import Path
from typing import Dict, Optional

import cv2
import numpy as np
from fastapi import FastAPI, Query, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from detector import MODEL_PATH, PersonTracker
from homography import get_homography_for_source, project_foot_point
from optical_flow import OpticalFlowAnalyzer
from privacy import blur_head_regions

BASE_DIR = Path(__file__).resolve().parent
DEMO_DIR = BASE_DIR / "demo_videos"
DEMO_DIR.mkdir(parents=True, exist_ok=True)

app = FastAPI(title="CrowdTwin Vision Engine", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def preload_model():
    """Warm up local YOLOv8n ONNX session on startup so first WS connection has zero cold-start lag."""
    tracker = get_tracker()
    if tracker is not None:
        dummy = np.zeros((360, 640, 3), dtype=np.uint8)
        with tracker_lock:
            tracker.model.predict(dummy, classes=[0], imgsz=640, verbose=False)

tracker_lock = threading.Lock()
shared_tracker: Optional[PersonTracker] = None


def get_tracker() -> Optional[PersonTracker]:
    global shared_tracker
    if shared_tracker is not None:
        return shared_tracker
    if MODEL_PATH.exists():
        with tracker_lock:
            if shared_tracker is None:
                shared_tracker = PersonTracker(MODEL_PATH)
    return shared_tracker


def find_demo_video(video_name: str = "") -> Optional[Path]:
    if video_name:
        candidate = (DEMO_DIR / Path(video_name).name).resolve()
        if candidate.parent == DEMO_DIR.resolve() and candidate.exists():
            return candidate
    mp4s = sorted(DEMO_DIR.glob("*.mp4"))
    return mp4s[0] if mp4s else None


class LatestFrameCapture:
    """Continuously drains live camera/HTTP/RTSP frames so inference never reads stale buffered frames."""

    def __init__(self, cap):
        self.cap = cap
        self.lock = threading.Lock()
        self.latest_frame = None
        self.stopped = False
        self.thread = threading.Thread(target=self._reader, daemon=True)
        self.thread.start()

    def _reader(self):
        last_retrieve = 0.0
        while not self.stopped and self.cap.isOpened():
            ok = self.cap.grab()
            if not ok:
                time.sleep(0.01)
                continue
            now = time.perf_counter()
            if now - last_retrieve >= 0.045:
                ok_ret, frame = self.cap.retrieve()
                if ok_ret and frame is not None:
                    last_retrieve = now
                    with self.lock:
                        self.latest_frame = frame

    def read(self):
        with self.lock:
            return None if self.latest_frame is None else self.latest_frame.copy()

    def release(self):
        self.stopped = True
        self.thread.join(timeout=0.5)
        self.cap.release()


class StreamPipeline:
    """Single capture + ONNX inference + privacy JPEG pipeline shared by WS & MJPEG."""

    def __init__(self, source_type: str, rtsp_url: str = "", video_name: str = ""):
        self.source_type = source_type
        self.rtsp_url = rtsp_url
        self.video_name = video_name
        self.lock = threading.Lock()
        self.subscribers = 0
        self.running = False
        self.thread: Optional[threading.Thread] = None

        self.latest_payload: dict = {
            "timestamp": int(time.time() * 1000),
            "source": "cctv_replay_1" if source_type == "replay" else source_type,
            "venue_dims": {"width_m": 40, "height_m": 24},
            "latency_ms": 0,
            "agent_count": 0,
            "panic_index": 0.0,
            "counter_flow_alert": False,
            "agents": [],
        }
        self.latest_jpeg_blurred: Optional[bytes] = None
        self.latest_jpeg_raw: Optional[bytes] = None
        self.prev_positions: Dict[int, tuple] = {}
        self.flow_analyzer = OpticalFlowAnalyzer()

    def retain(self):
        with self.lock:
            self.subscribers += 1
            if not self.running:
                self.running = True
                self.thread = threading.Thread(target=self._run_loop, daemon=True)
                self.thread.start()

    def release(self):
        with self.lock:
            self.subscribers = max(0, self.subscribers - 1)
            if self.subscribers == 0:
                self.running = False

    def _open_capture(self):
        if self.source_type == "webcam":
            cap = cv2.VideoCapture(0)
            cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
            return LatestFrameCapture(cap), "webcam_0", True
        if self.source_type == "rtsp" and self.rtsp_url:
            stream_url = self.rtsp_url.strip()
            # If user pasted Android IP Webcam base URL (e.g. http://10.237.24.105:8080), append /video
            if stream_url.startswith(("http://", "https://")) and stream_url.rstrip("/").count("/") == 2:
                stream_url = stream_url.rstrip("/") + "/video"
            cap = cv2.VideoCapture(stream_url)
            cap.set(cv2.CAP_PROP_BUFFERSIZE, 1)
            return LatestFrameCapture(cap), "rtsp_stream", True
        video_path = find_demo_video(self.video_name)
        if video_path is not None:
            return cv2.VideoCapture(str(video_path)), f"cctv_replay:{video_path.name}", False
        return None, "synthetic_offline_fallback", False

    def _synthetic_frame(self, t_sec: float):
        """Fallback annotated frame when stream/clip is unavailable."""
        frame = np.full((540, 960, 3), (22, 27, 42), dtype=np.uint8)
        msg = (
            f"WAITING FOR PHONE STREAM ({self.rtsp_url or 'no URL'}) - CHECK HOTSPOT & PORT"
            if self.source_type == "rtsp"
            else "NO MP4 IN vision-engine/demo_videos/ - PLACE CCTV CLIP TO TRACK REAL PEDESTRIANS"
        )
        cv2.putText(
            frame,
            msg,
            (28, 42),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.52,
            (56, 189, 248),
            2,
        )
        # Draw subtle moving grid cue so MJPEG stream stays alive
        x_scan = int((t_sec * 120) % 960)
        cv2.line(frame, (x_scan, 70), (x_scan, 520), (40, 75, 110), 2)
        return frame

    def _run_loop(self):
        cap, source_label, is_live_stream = self._open_capture()
        tracker = get_tracker()
        target_interval = 1.0 / 15.0  # ~15 FPS
        self.flow_analyzer.reset()
        self.prev_positions.clear()

        try:
            while self.running:
                t0 = time.perf_counter()
                frame = None

                if is_live_stream and cap is not None:
                    frame = cap.read()
                    if frame is None:
                        frame = self._synthetic_frame(t0)
                elif cap is not None and cap.isOpened():
                    ok, frame = cap.read()
                    if not ok or frame is None:
                        if self.source_type == "replay":
                            cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                            ok, frame = cap.read()
                        if not ok or frame is None:
                            frame = self._synthetic_frame(t0)
                else:
                    frame = self._synthetic_frame(t0)

                # Downscale oversized live camera/phone frames to 854w for zero-lag MJPEG + inference
                fh, fw = frame.shape[:2]
                if is_live_stream and fw > 854:
                    new_w = 854
                    new_h = max(360, int(round(fh * (854.0 / fw))))
                    frame = cv2.resize(frame, (new_w, new_h), interpolation=cv2.INTER_AREA)
                    fh, fw = new_h, new_w
                calib_key = self.video_name if (self.source_type == "replay" and self.video_name) else self.source_type
                if self.source_type == "replay" and source_label.startswith("cctv_replay:"):
                    calib_key = source_label.split("cctv_replay:", 1)[1]
                h_matrix = get_homography_for_source(calib_key, fw, fh)

                detections = []
                if tracker is not None:
                    with tracker_lock:
                        detections = tracker.track_frame(frame)

                panic_index, counter_flow_alert = self.flow_analyzer.analyze(frame)

                now_ms = int(time.time() * 1000)
                agents = []
                active_ids = set()
                alpha_pos = 0.60
                alpha_vel = 0.45
                for det in detections:
                    pid = det["id"]
                    active_ids.add(pid)
                    raw_xm, raw_ym = project_foot_point(det["x1"], det["y1"], det["x2"], det["y2"], h_matrix)
                    xm, ym = raw_xm, raw_ym
                    vx, vy = 0.0, 0.0
                    if pid in self.prev_positions:
                        px, py, pvx, pvy, pt = self.prev_positions[pid]
                        dt = max(0.03, (now_ms - pt) / 1000.0)
                        xm = alpha_pos * raw_xm + (1.0 - alpha_pos) * px
                        ym = alpha_pos * raw_ym + (1.0 - alpha_pos) * py
                        inst_vx = float(np.clip((xm - px) / dt, -4.0, 4.0))
                        inst_vy = float(np.clip((ym - py) / dt, -4.0, 4.0))
                        vx = alpha_vel * inst_vx + (1.0 - alpha_vel) * pvx
                        vy = alpha_vel * inst_vy + (1.0 - alpha_vel) * pvy
                    self.prev_positions[pid] = (xm, ym, vx, vy, now_ms)
                    agents.append(
                        {
                            "id": pid,
                            "x": round(xm, 2),
                            "y": round(ym, 2),
                            "vx": round(vx, 2),
                            "vy": round(vy, 2),
                        }
                    )

                # Prune stale IDs
                for stale in [k for k in self.prev_positions if k not in active_ids]:
                    del self.prev_positions[stale]

                # Draw privacy-blurred annotated preview in memory (zero disk writes)
                blurred = blur_head_regions(frame, detections)
                for det in detections:
                    x1, y1, x2, y2 = int(det["x1"]), int(det["y1"]), int(det["x2"]), int(det["y2"])
                    cv2.rectangle(blurred, (x1, y1), (x2, y2), (56, 189, 248), 2)
                    foot_x = (x1 + x2) // 2
                    cv2.circle(blurred, (foot_x, y2), 4, (16, 185, 129), -1)
                    cv2.putText(
                        blurred,
                        f"ID {det['id']}",
                        (x1, max(16, y1 - 6)),
                        cv2.FONT_HERSHEY_SIMPLEX,
                        0.45,
                        (224, 242, 254),
                        1,
                    )

                latency_ms = int((time.perf_counter() - t0) * 1000)

                hud_color = (244, 63, 94) if panic_index > 0.6 else (16, 185, 129)
                cv2.putText(
                    blurred,
                    f"Persons: {len(agents)} | Panic: {panic_index:.2f} | {latency_ms}ms",
                    (14, fh - 16),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.55,
                    hud_color,
                    2,
                )

                ok_jpg, jpg_buf = cv2.imencode(".jpg", blurred, [int(cv2.IMWRITE_JPEG_QUALITY), 62])
                if ok_jpg:
                    self.latest_jpeg_blurred = jpg_buf.tobytes()

                ok_raw, raw_buf = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), 62])
                if ok_raw:
                    self.latest_jpeg_raw = raw_buf.tobytes()

                self.latest_payload = {
                    "timestamp": now_ms,
                    "source": source_label,
                    "venue_dims": {"width_m": 40, "height_m": 24},
                    "latency_ms": latency_ms,
                    "agent_count": len(agents),
                    "panic_index": panic_index,
                    "counter_flow_alert": counter_flow_alert,
                    "agents": agents,
                }

                elapsed = time.perf_counter() - t0
                sleep_s = target_interval - elapsed
                if sleep_s > 0:
                    time.sleep(sleep_s)
        finally:
            if cap is not None:
                cap.release()


pipelines: Dict[str, StreamPipeline] = {}
pipelines_lock = threading.Lock()


def get_pipeline(source: str, rtsp_url: str = "", video: str = "") -> StreamPipeline:
    if source == "rtsp":
        key = f"rtsp:{rtsp_url}"
    elif source == "replay":
        key = f"replay:{video or 'default'}"
    else:
        key = source
    with pipelines_lock:
        if key not in pipelines:
            pipelines[key] = StreamPipeline(source, rtsp_url, video)
        return pipelines[key]


@app.get("/health")
def health():
    videos = [p.name for p in sorted(DEMO_DIR.glob("*.mp4"))]
    return {
        "ok": True,
        "service": "vision-engine",
        "model_exists": MODEL_PATH.exists(),
        "demo_videos": videos,
    }


@app.get("/videos")
def list_videos():
    return {"videos": [p.name for p in sorted(DEMO_DIR.glob("*.mp4"))]}


@app.websocket("/ws/vision")
async def ws_vision(
    websocket: WebSocket,
    source: str = Query("replay"),
    rtsp_url: str = Query(""),
    video: str = Query(""),
):
    await websocket.accept()
    pipeline = get_pipeline(source, rtsp_url, video)
    pipeline.retain()
    try:
        while True:
            await websocket.send_text(json.dumps(pipeline.latest_payload))
            await asyncio.sleep(1.0 / 15.0)
    except WebSocketDisconnect:
        pass
    except Exception:
        pass
    finally:
        pipeline.release()


@app.get("/video_feed")
def video_feed(
    source: str = Query("replay"),
    rtsp_url: str = Query(""),
    video: str = Query(""),
    blur: bool = Query(True),
):
    pipeline = get_pipeline(source, rtsp_url, video)
    pipeline.retain()

    def generate():
        try:
            while True:
                jpg = pipeline.latest_jpeg_blurred if blur else pipeline.latest_jpeg_raw
                if jpg is not None:
                    yield (
                        b"--frame\r\n"
                        b"Content-Type: image/jpeg\r\n\r\n" + jpg + b"\r\n"
                    )
                time.sleep(1.0 / 15.0)
        finally:
            pipeline.release()

    return StreamingResponse(
        generate(),
        media_type="multipart/x-mixed-replace; boundary=frame",
    )
