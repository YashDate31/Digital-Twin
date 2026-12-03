"""Farneback Optical Flow analyzer for sudden panic spikes & counter-flow clashes."""

from collections import deque
import cv2
import numpy as np


class OpticalFlowAnalyzer:
    def __init__(self, width: int = 320, height: int = 180, baseline_len: int = 75):
        self.width = width
        self.height = height
        self.prev_gray = None
        self.energy_history = deque(maxlen=baseline_len)  # ~5s rolling window at 15 FPS

    def reset(self):
        self.prev_gray = None
        self.energy_history.clear()

    def analyze(self, frame_bgr):
        """Return (panic_index: float [0..1], counter_flow_alert: bool)."""
        if frame_bgr is None:
            return 0.0, False

        small = cv2.resize(frame_bgr, (self.width, self.height), interpolation=cv2.INTER_AREA)
        gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)

        if self.prev_gray is None:
            self.prev_gray = gray
            return 0.0, False

        flow = cv2.calcOpticalFlowFarneback(
            self.prev_gray,
            gray,
            None,
            pyr_scale=0.5,
            levels=3,
            winsize=15,
            iterations=3,
            poly_n=5,
            poly_sigma=1.2,
            flags=0,
        )
        self.prev_gray = gray

        fx = flow[..., 0]
        fy = flow[..., 1]
        mag_sq = fx * fx + fy * fy
        mag = np.sqrt(mag_sq)

        # Crowd kinetic energy over active motion pixels
        active_mask = mag > 0.35
        active_count = int(np.count_nonzero(active_mask))
        if active_count < 35:
            self.energy_history.append(0.05)
            return 0.0, False

        kinetic_energy = float(np.mean(mag_sq[active_mask]))
        baseline = float(np.median(self.energy_history)) if len(self.energy_history) >= 10 else kinetic_energy
        baseline = max(0.35, baseline)

        ratio = kinetic_energy / baseline
        # Sudden 3x spike pushes panic_index toward 1.0
        if ratio >= 1.5 and kinetic_energy > 1.2:
            panic_index = float(np.clip((ratio - 1.5) / 2.2, 0.0, 1.0))
        else:
            panic_index = 0.0

        self.energy_history.append(kinetic_energy)

        # Counter-flow clash detection via 8-bin directional histogram (45 deg each)
        strong_mask = mag > 0.8
        strong_count = int(np.count_nonzero(strong_mask))
        counter_flow_alert = False
        if strong_count >= 50:
            raw_angles = np.arctan2(fy[strong_mask], fx[strong_mask])
            # Shift by half-bin (pi/8) so 0 and +-pi sit centered in bins, avoiding seam splitting
            wrapped = (raw_angles + np.pi + (np.pi / 8.0)) % (2.0 * np.pi)
            bins = np.clip((wrapped * (4.0 / np.pi)).astype(np.int32), 0, 7)
            counts = np.bincount(bins, minlength=8) / float(strong_count)
            for b in range(4):
                opp = b + 4
                if counts[b] > 0.30 and counts[opp] > 0.30:
                    counter_flow_alert = True
                    break

        return round(panic_index, 3), counter_flow_alert
