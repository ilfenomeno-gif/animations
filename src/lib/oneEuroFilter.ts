import type { PoseLandmark } from "./gestures";

class LowPassFilter {
  private y: number | null = null;
  private s: number | null = null;

  filter(value: number, alpha: number): number {
    if (this.y === null || this.s === null) {
      this.y = value;
      this.s = value;
      return value;
    }
    const result = alpha * value + (1 - alpha) * this.s;
    this.y = value;
    this.s = result;
    return result;
  }

  lastValue(): number {
    return this.y ?? 0;
  }

  hasLastValue(): boolean {
    return this.y !== null;
  }
}

class OneEuroScalar {
  private readonly minCutoff: number;
  private readonly beta: number;
  private readonly dCutoff: number;
  private xFilter = new LowPassFilter();
  private dxFilter = new LowPassFilter();
  private lastTime: number | null = null;

  constructor(minCutoff = 1.2, beta = 0.08, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  private alpha(cutoff: number, dt: number): number {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }

  filter(value: number, timestampMs: number): number {
    if (this.lastTime === null) {
      this.lastTime = timestampMs;
      return this.xFilter.filter(value, 1);
    }

    const dt = Math.max(0.001, (timestampMs - this.lastTime) / 1000);
    this.lastTime = timestampMs;

    const dValue = this.xFilter.hasLastValue()
      ? (value - this.xFilter.lastValue()) / dt
      : 0;
    const edValue = this.dxFilter.filter(dValue, this.alpha(this.dCutoff, dt));
    const cutoff = this.minCutoff + this.beta * Math.abs(edValue);
    return this.xFilter.filter(value, this.alpha(cutoff, dt));
  }
}

/**
 * Applies a One Euro Filter independently to each (x, y, z) coordinate
 * of MediaPipe's 33 pose landmarks to remove jitter while preserving fast motion.
 */
export class PoseOneEuroSmoother {
  private filters: Array<{
    x: OneEuroScalar;
    y: OneEuroScalar;
    z: OneEuroScalar;
  }> = [];

  smooth(landmarks: PoseLandmark[], timestampMs: number): PoseLandmark[] {
    if (this.filters.length !== landmarks.length) {
      this.filters = landmarks.map(() => ({
        x: new OneEuroScalar(1.3, 0.12, 1.0),
        y: new OneEuroScalar(1.3, 0.12, 1.0),
        z: new OneEuroScalar(1.0, 0.08, 1.0),
      }));
    }

    return landmarks.map((lm, idx) => {
      const f = this.filters[idx];
      return {
        x: f.x.filter(lm.x, timestampMs),
        y: f.y.filter(lm.y, timestampMs),
        z: f.z.filter(lm.z, timestampMs),
        visibility: lm.visibility,
      };
    });
  }

  reset() {
    this.filters = [];
  }
}
