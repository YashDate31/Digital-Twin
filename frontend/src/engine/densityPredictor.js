// High-Accuracy Crowd Pressure & Time-to-Critical (TTC) Forecaster
// Combines top-3 spatial cell smoothing, EMA filtering, 10s Exponentially Weighted
// Linear Regression (EWLS), and Fruin speed-density jam coupling.

export function computeSmoothedGridPeak(densityGrid) {
  if (!densityGrid || densityGrid.length === 0) return 0;
  let max1 = 0;
  let max2 = 0;
  let max3 = 0;
  for (let i = 0; i < densityGrid.length; i++) {
    const v = densityGrid[i];
    if (v >= max1) {
      max3 = max2;
      max2 = max1;
      max1 = v;
    } else if (v >= max2) {
      max3 = max2;
      max2 = v;
    } else if (v > max3) {
      max3 = v;
    }
  }
  const top3Avg = (max1 + max2 + max3) / 3.0;
  return 0.72 * max1 + 0.28 * top3Avg;
}

export class DensityPredictor {
  constructor(windowSize = 40, sampleIntervalSec = 0.25) {
    this.windowSize = windowSize; // 40 * 0.25s = 10 seconds
    this.dt = sampleIntervalSec;
    this.samples = [];
    this.smoothedPeak = 0;
  }

  reset() {
    this.samples.length = 0;
    this.smoothedPeak = 0;
  }

  push(densityGrid, rawPeak, avgSpeed = 1.2) {
    const spatialPeak = computeSmoothedGridPeak(densityGrid);
    const target = Math.max(rawPeak || 0, spatialPeak);
    if (this.samples.length === 0) {
      this.smoothedPeak = target;
    } else {
      this.smoothedPeak = 0.28 * target + 0.72 * this.smoothedPeak;
    }

    this.samples.push(this.smoothedPeak);
    if (this.samples.length > this.windowSize) {
      this.samples.shift();
    }

    if ((rawPeak || 0) >= 4.0) {
      return {
        ttcSeconds: 0,
        forecast60s: rawPeak,
        slopePerSec: 0,
        smoothedPeak: this.smoothedPeak,
      };
    }

    const n = this.samples.length;
    if (n < 8) {
      return {
        ttcSeconds: null,
        forecast60s: this.smoothedPeak,
        slopePerSec: 0,
        smoothedPeak: this.smoothedPeak,
      };
    }

    // Exponentially weighted least-squares slope over rolling window
    let sumW = 0;
    let sumWT = 0;
    let sumWY = 0;
    let sumWTT = 0;
    let sumWTY = 0;

    for (let k = 0; k < n; k++) {
      const t = k * this.dt;
      const y = this.samples[k];
      const w = Math.exp(0.06 * k);
      sumW += w;
      sumWT += w * t;
      sumWY += w * y;
      sumWTT += w * t * t;
      sumWTY += w * t * y;
    }

    const denom = sumW * sumWTT - sumWT * sumWT;
    if (Math.abs(denom) < 1e-6) {
      return {
        ttcSeconds: null,
        forecast60s: this.smoothedPeak,
        slopePerSec: 0,
        smoothedPeak: this.smoothedPeak,
      };
    }

    const rawSlope = (sumW * sumWTY - sumWT * sumWY) / denom;
    // Fruin speed-density jam coupling: slowing crowd accelerates pressure buildup
    const jamBoost = avgSpeed > 0 && avgSpeed < 0.85 ? 1.0 + 0.35 * (0.85 - avgSpeed) : 1.0;
    const effectiveSlope = rawSlope > 0 ? rawSlope * jamBoost : rawSlope;
    const forecast60s = Math.max(0, Math.min(8.0, this.smoothedPeak + effectiveSlope * 60.0));

    let ttcSeconds = null;
    if (effectiveSlope > 0.015 && (rawPeak >= 1.2 || this.smoothedPeak >= 1.15)) {
      const sec = Math.round((4.0 - Math.max(rawPeak, this.smoothedPeak)) / effectiveSlope);
      if (sec > 0 && sec <= 300) {
        ttcSeconds = sec;
      }
    }

    return {
      ttcSeconds,
      forecast60s: Number(forecast60s.toFixed(2)),
      slopePerSec: Number(effectiveSlope.toFixed(4)),
      smoothedPeak: Number(this.smoothedPeak.toFixed(2)),
    };
  }
}
