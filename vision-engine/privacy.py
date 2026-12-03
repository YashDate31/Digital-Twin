"""Real-time privacy filter: Gaussian-blurs the top 25% (head/face region) of detected persons."""

import cv2


def blur_head_regions(frame, boxes):
    """Apply in-memory Gaussian blur to top 25% of each person bounding box."""
    if frame is None or not boxes:
        return frame

    h, w = frame.shape[:2]
    out = frame.copy()

    for box in boxes:
        x1 = max(0, int(box["x1"]))
        y1 = max(0, int(box["y1"]))
        x2 = min(w, int(box["x2"]))
        y2 = min(h, int(box["y2"]))

        if x2 <= x1 + 4 or y2 <= y1 + 4:
            continue

        head_h = max(6, int((y2 - y1) * 0.25))
        hy2 = min(h, y1 + head_h)

        roi = out[y1:hy2, x1:x2]
        if roi.size == 0:
            continue

        # Kernel size must be odd and positive
        kw = max(15, ((x2 - x1) // 3) | 1)
        kh = max(15, (head_h // 2) | 1)
        out[y1:hy2, x1:x2] = cv2.GaussianBlur(roi, (kw, kh), 0)

    return out
