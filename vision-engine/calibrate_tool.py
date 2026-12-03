"""Standalone 4-point floor calibration utility for CCTV videos or webcam."""

import argparse
from pathlib import Path
import cv2
from homography import save_calibration

clicked_points = []


def on_mouse(event, x, y, _flags, param):
    if event == cv2.EVENT_LBUTTONDOWN and len(clicked_points) < 4:
        clicked_points.append([x, y])
        cv2.circle(param["preview"], (x, y), 6, (0, 255, 255), -1)
        cv2.putText(
            param["preview"],
            f"P{len(clicked_points)}",
            (x + 8, y - 8),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.6,
            (0, 255, 255),
            2,
        )
        cv2.imshow("Click 4 Floor Corners (TL, TR, BR, BL)", param["preview"])


def main():
    parser = argparse.ArgumentParser(description="Click 4 floor corners to calibrate 40m x 24m homography.")
    parser.add_argument("--source", default="demo_videos/pune_cctv.mp4", help="Video file path or webcam index (0)")
    parser.add_argument("--key", default="replay", help="Calibration key in calibrations.json (replay|webcam|rtsp)")
    args = parser.parse_args()

    src = int(args.source) if args.source.isdigit() else str(Path(args.source))
    cap = cv2.VideoCapture(src)
    ok, frame = cap.read()
    cap.release()
    if not ok or frame is None:
        raise RuntimeError(f"Could not read frame from source: {args.source}")

    h, w = frame.shape[:2]
    preview = frame.copy()
    cv2.putText(
        preview,
        "Click 4 floor corners: 1=TL(0,0), 2=TR(40,0), 3=BR(40,24), 4=BL(0,24)",
        (20, 32),
        cv2.FONT_HERSHEY_SIMPLEX,
        0.65,
        (56, 189, 248),
        2,
    )

    cv2.imshow("Click 4 Floor Corners (TL, TR, BR, BL)", preview)
    cv2.setMouseCallback("Click 4 Floor Corners (TL, TR, BR, BL)", on_mouse, {"preview": preview})

    while len(clicked_points) < 4:
        key = cv2.waitKey(30) & 0xFF
        if key == 27:
            cv2.destroyAllWindows()
            print("Calibration cancelled.")
            return

    cv2.waitKey(400)
    cv2.destroyAllWindows()

    save_calibration(args.key, clicked_points, frame_width=w, frame_height=h)
    print(f"Saved 4-point calibration for '{args.key}' ({w}x{h}): {clicked_points}")


if __name__ == "__main__":
    main()
