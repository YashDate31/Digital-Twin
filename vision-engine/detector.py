"""Local YOLOv8n ONNX + ByteTrack person detector (strictly offline)."""

from pathlib import Path
from ultralytics import YOLO

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "models" / "yolov8n.onnx"


class PersonTracker:
    def __init__(self, model_path: Path = MODEL_PATH):
        if not model_path.exists():
            raise FileNotFoundError(
                f"Missing offline ONNX model at {model_path}. Run setup_model.py first."
            )
        self.model = YOLO(str(model_path), task="detect")

    def track_frame(self, frame_bgr):
        """Run ByteTrack on class 0 (person) and return list of dicts with id & bbox."""
        results = self.model.track(
            frame_bgr,
            persist=True,
            classes=[0],
            tracker="bytetrack.yaml",
            conf=0.30,
            iou=0.45,
            imgsz=640,
            verbose=False,
        )

        detections = []
        if not results:
            return detections

        boxes = results[0].boxes
        if boxes is None or len(boxes) == 0:
            return detections

        xyxy = boxes.xyxy.cpu().numpy()
        ids = boxes.id.cpu().numpy().astype(int) if boxes.id is not None else None
        confs = boxes.conf.cpu().numpy() if boxes.conf is not None else None

        for idx, coords in enumerate(xyxy):
            x1, y1, x2, y2 = [float(v) for v in coords]
            track_id = int(ids[idx]) if ids is not None else idx + 1
            conf = float(confs[idx]) if confs is not None else 0.5
            detections.append(
                {
                    "id": track_id,
                    "x1": x1,
                    "y1": y1,
                    "x2": x2,
                    "y2": y2,
                    "conf": round(conf, 2),
                }
            )

        return detections
