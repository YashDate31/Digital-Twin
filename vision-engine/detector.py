"""Local YOLOv8n ONNX + ByteTrack person detector with shadow CLAHE & recall tuning."""

from pathlib import Path
import cv2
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
        self.clahe = cv2.createCLAHE(clipLimit=1.4, tileGridSize=(8, 8))

    def _enhance_contrast(self, frame_bgr):
        """Normalize uneven CCTV shadows via fast LAB luminance CLAHE."""
        mean_luma = float(cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2GRAY).mean())
        if mean_luma > 135.0:
            return frame_bgr
        lab = cv2.cvtColor(frame_bgr, cv2.COLOR_BGR2LAB)
        l_ch, a_ch, b_ch = cv2.split(lab)
        l_eq = self.clahe.apply(l_ch)
        return cv2.cvtColor(cv2.merge((l_eq, a_ch, b_ch)), cv2.COLOR_LAB2BGR)

    def track_frame(self, frame_bgr):
        """Run ByteTrack on class 0 (person) and return list of dicts with id & bbox in original coords."""
        orig_h, orig_w = frame_bgr.shape[:2]
        scale_x = 1.0
        scale_y = 1.0
        infer_frame = frame_bgr

        # Normalize 4K / ultra-HD inputs to 1280w for fast CPU inference while mapping coords back
        if orig_w > 1280:
            new_w = 1280
            new_h = max(360, int(round(orig_h * (1280.0 / orig_w))))
            infer_frame = cv2.resize(frame_bgr, (new_w, new_h), interpolation=cv2.INTER_AREA)
            scale_x = orig_w / float(new_w)
            scale_y = orig_h / float(new_h)

        enhanced = self._enhance_contrast(infer_frame)

        results = self.model.track(
            enhanced,
            persist=True,
            classes=[0],
            tracker="bytetrack.yaml",
            conf=0.22,
            iou=0.50,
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
                    "x1": x1 * scale_x,
                    "y1": y1 * scale_y,
                    "x2": x2 * scale_x,
                    "y2": y2 * scale_y,
                    "conf": round(conf, 2),
                }
            )

        return detections
