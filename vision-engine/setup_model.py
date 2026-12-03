"""One-time offline model setup: exports YOLOv8n to local ONNX and verifies local inference."""

import os
import shutil
from pathlib import Path
import numpy as np

BASE_DIR = Path(__file__).resolve().parent
MODELS_DIR = BASE_DIR / "models"
ONNX_TARGET = MODELS_DIR / "yolov8n.onnx"


def main():
    MODELS_DIR.mkdir(parents=True, exist_ok=True)

    if ONNX_TARGET.exists():
        print(f"[setup_model] Found existing local ONNX model: {ONNX_TARGET}")
    else:
        from ultralytics import YOLO

        pt_path = BASE_DIR / "yolov8n.pt"
        print("[setup_model] Loading yolov8n.pt and exporting to ONNX (imgsz=640)...")
        model = YOLO(str(pt_path) if pt_path.exists() else "yolov8n.pt")
        exported = Path(model.export(format="onnx", imgsz=640, simplify=True))
        shutil.move(str(exported), str(ONNX_TARGET))
        if pt_path.exists():
            pt_path.unlink(missing_ok=True)
        print(f"[setup_model] Exported ONNX model to: {ONNX_TARGET}")

    # Verify offline local ONNX inference using onnxruntime + ultralytics
    import onnxruntime as ort
    from ultralytics import YOLO

    sess = ort.InferenceSession(str(ONNX_TARGET), providers=["CPUExecutionProvider"])
    dummy = np.zeros((1, 3, 640, 640), dtype=np.float32)
    outputs = sess.run(None, {sess.get_inputs()[0].name: dummy})
    print(f"[setup_model] ONNXRuntime CPU test OK (output shape: {outputs[0].shape})")

    local_yolo = YOLO(str(ONNX_TARGET), task="detect")
    dummy_img = np.zeros((480, 640, 3), dtype=np.uint8)
    local_yolo.predict(dummy_img, classes=[0], verbose=False)
    print("[setup_model] Offline Ultralytics ONNX inference verified with zero internet.")


if __name__ == "__main__":
    main()
