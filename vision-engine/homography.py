"""4-Point Perspective Homography: projects strictly bottom-center foot points into venue meters."""

import json
from pathlib import Path
import cv2
import numpy as np

BASE_DIR = Path(__file__).resolve().parent
CALIB_PATH = BASE_DIR / "calibrations.json"

VENUE_WIDTH_M = 40.0
VENUE_HEIGHT_M = 24.0
DEFAULT_DST_POINTS = [
    [0.0, 0.0],
    [VENUE_WIDTH_M, 0.0],
    [VENUE_WIDTH_M, VENUE_HEIGHT_M],
    [0.0, VENUE_HEIGHT_M],
]


def default_src_points(width: int = 1280, height: int = 720):
    """Sensible default angled CCTV floor trapezoid when uncalibrated."""
    return [
        [round(width * 0.12, 1), round(height * 0.22, 1)],
        [round(width * 0.88, 1), round(height * 0.22, 1)],
        [round(width * 0.96, 1), round(height * 0.95, 1)],
        [round(width * 0.04, 1), round(height * 0.95, 1)],
    ]


def compute_homography_matrix(src_points, dst_points=None) -> np.ndarray:
    src = np.array(src_points, dtype=np.float32)
    dst = np.array(dst_points or DEFAULT_DST_POINTS, dtype=np.float32)
    return cv2.getPerspectiveTransform(src, dst)


def load_calibrations() -> dict:
    if CALIB_PATH.exists():
        try:
            return json.loads(CALIB_PATH.read_text(encoding="utf-8"))
        except Exception:
            pass
    return {}


def save_calibration(source_key: str, src_points, frame_width: int = 1280, frame_height: int = 720):
    data = load_calibrations()
    matrix = compute_homography_matrix(src_points, DEFAULT_DST_POINTS)
    data[source_key] = {
        "frame_width": frame_width,
        "frame_height": frame_height,
        "src_points": [[float(x), float(y)] for x, y in src_points],
        "dst_points": DEFAULT_DST_POINTS,
        "h_matrix": matrix.tolist(),
    }
    CALIB_PATH.write_text(json.dumps(data, indent=2), encoding="utf-8")
    return matrix


def get_homography_for_source(source_key: str, frame_width: int = 1280, frame_height: int = 720) -> np.ndarray:
    data = load_calibrations()
    entry = data.get(source_key)
    if entry and "src_points" in entry:
        src = np.array(entry["src_points"], dtype=np.float32)
        ew = float(entry.get("frame_width", frame_width) or frame_width)
        eh = float(entry.get("frame_height", frame_height) or frame_height)
        if ew > 0 and eh > 0 and (int(ew) != frame_width or int(eh) != frame_height):
            src[:, 0] *= frame_width / ew
            src[:, 1] *= frame_height / eh
        return compute_homography_matrix(src, entry.get("dst_points", DEFAULT_DST_POINTS))

    return compute_homography_matrix(default_src_points(frame_width, frame_height), DEFAULT_DST_POINTS)


def project_foot_point(x1: float, y1: float, x2: float, y2: float, h_matrix: np.ndarray):
    """Project strictly the bounding-box bottom-center foot point ((x1+x2)/2, y2) into venue meters."""
    foot_x = (float(x1) + float(x2)) * 0.5
    foot_y = float(y2)
    pt = np.array([[[foot_x, foot_y]]], dtype=np.float32)
    projected = cv2.perspectiveTransform(pt, h_matrix)[0][0]
    xm = float(np.clip(projected[0], 0.0, VENUE_WIDTH_M))
    ym = float(np.clip(projected[1], 0.0, VENUE_HEIGHT_M))
    return xm, ym
