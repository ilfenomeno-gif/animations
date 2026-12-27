// src/lib/skeletron/oneeuro.ts
import type { Landmark } from "./landmarks";

export class LowPassFilter {
  private y: number | null = null;
  private s: number | null = null;

  filter(value: number, alpha: number): number {
    if (this.y === null) {
      this.y = value;
      this.s = value;
      return value;
    }
    this.y = alpha * value + (1 - alpha) * this.y;
    return this.y;
  }

  lastRawValue(): number | null {
    return this.s;
  }

  setLastRawValue(v: number) {
    this.s = v;
  }

  reset() {
    this.y = null;
    this.s = null;
  }
}

export class OneEuroFilter {
  private xFilter: LowPassFilter;
  private dxFilter: LowPassFilter;
  private lastTime: number | null = null;
  private lastValue: number | null = null;

  constructor(
    private freq: number,
    private minCutoff = 1.0,
    private beta = 0.03,
    private dCutoff = 1.0
  ) {
    this.xFilter = new LowPassFilter();
    this.dxFilter = new LowPassFilter();
  }

  private alpha(cutoff: number, dt: number): number {
    const tau = 1 / (2 * Math.PI * cutoff);
    return 1 / (1 + tau / dt);
  }

  filter(value: number, timestampMs: number): number {
    const dt =
      this.lastTime !== null
        ? Math.max(0.001, (timestampMs - this.lastTime) / 1000)
        : 1 / this.freq;
    this.lastTime = timestampMs;

    const dx = this.lastValue !== null ? (value - this.lastValue) / dt : 0;
    const edx = this.dxFilter.filter(dx, this.alpha(this.dCutoff, dt));

    const cutoff = this.minCutoff + this.beta * Math.abs(edx);
    const filtered = this.xFilter.filter(value, this.alpha(cutoff, dt));

    this.lastValue = value;
    return filtered;
  }

  reset() {
    this.xFilter.reset();
    this.dxFilter.reset();
    this.lastTime = null;
    this.lastValue = null;
  }
}

export class LandmarkOneEuroFilter {
  private fx: OneEuroFilter;
  private fy: OneEuroFilter;
  private fz: OneEuroFilter;

  constructor(freq = 30, minCutoff = 1.0, beta = 0.03, dCutoff = 1.0) {
    this.fx = new OneEuroFilter(freq, minCutoff, beta, dCutoff);
    this.fy = new OneEuroFilter(freq, minCutoff, beta, dCutoff);
    this.fz = new OneEuroFilter(freq, minCutoff, beta, dCutoff);
  }

  filter(lm: Landmark, t: number): Landmark {
    return {
      x: this.fx.filter(lm.x, t),
      y: this.fy.filter(lm.y, t),
      z: this.fz.filter(lm.z, t),
      visibility: lm.visibility,
    };
  }

  reset() {
    this.fx.reset();
    this.fy.reset();
    this.fz.reset();
  }
}

export class PoseSmoother {
  private filters: LandmarkOneEuroFilter[];

  constructor(numLandmarks = 33, freq = 60, minCutoff = 1.0, beta = 0.03) {
    this.filters = Array.from(
      { length: numLandmarks },
      () => new LandmarkOneEuroFilter(freq, minCutoff, beta)
    );
  }

  smooth(pose: Landmark[], timestampMs: number): Landmark[] {
    return pose.map((lm, i) =>
      this.filters[i] ? this.filters[i].filter(lm, timestampMs) : lm
    );
  }

  reset() {
    this.filters.forEach((f) => f.reset());
  }
}
