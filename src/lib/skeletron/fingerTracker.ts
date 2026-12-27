// src/lib/skeletron/fingerTracker.ts
import type { Landmark } from "./landmarks";
import { type FingerName, FINGERTIP } from "./handLandmarks";

export type FingerFeature = {
  tip: Landmark; // posizione world-space (metri)
  tipNorm: Landmark; // posizione normalized (per overlay)
  velocity: number; // m/s
  acceleration: number; // m/s^2
  direction: { x: number; y: number; z: number };
  pathLength: number; // metri percorsi nella finestra
  flexion: number; // angolo di flessione 0..180 (0 = esteso)
};

type Sample = { t: number; tip: Landmark };

export class FingerTracker {
  private hist: Partial<Record<FingerName, Sample[]>> = {};
  private lastVel: Partial<Record<FingerName, number>> = {};
  private windowMs: number;

  constructor(windowMs = 250) {
    this.windowMs = windowMs;
  }

  update(
    worldLandmarks: Landmark[],
    normLandmarks: Landmark[],
    t: number
  ): Record<FingerName, FingerFeature> {
    const out = {} as Record<FingerName, FingerFeature>;

    (Object.keys(FINGERTIP) as FingerName[]).forEach((finger) => {
      const idx = FINGERTIP[finger];
      const tip = worldLandmarks[idx];
      const tipNorm = normLandmarks[idx];

      const arr = (this.hist[finger] ??= []);
      arr.push({ t, tip });
      while (arr.length > 2 && t - arr[0].t > this.windowMs) arr.shift();

      const first = arr[0];
      const last = arr[arr.length - 1];
      const dt = (last.t - first.t) / 1000 || 1e-3;

      const dx = last.tip.x - first.tip.x;
      const dy = last.tip.y - first.tip.y;
      const dz = last.tip.z - first.tip.z;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      const velocity = d / dt;

      const prevVel = this.lastVel[finger] ?? velocity;
      const acceleration = (velocity - prevVel) / dt;
      this.lastVel[finger] = velocity;

      const direction =
        d > 1e-6 ? { x: dx / d, y: dy / d, z: dz / d } : { x: 0, y: 0, z: 0 };

      let pathLength = 0;
      for (let i = 1; i < arr.length; i++) {
        const a = arr[i - 1].tip;
        const b = arr[i].tip;
        pathLength += Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      }

      const chain = this.chainFor(finger);
      const flexion = this.computeFlexion(worldLandmarks, chain);

      out[finger] = {
        tip,
        tipNorm,
        velocity,
        acceleration,
        direction,
        pathLength,
        flexion,
      };
    });

    return out;
  }

  private chainFor(finger: FingerName): readonly number[] {
    return {
      thumb: [1, 2, 3, 4],
      index: [5, 6, 7, 8],
      middle: [9, 10, 11, 12],
      ring: [13, 14, 15, 16],
      pinky: [17, 18, 19, 20],
    }[finger];
  }

  private computeFlexion(lm: Landmark[], chain: readonly number[]): number {
    const [a, b, c] = [chain[0], chain[1], chain[2]];
    const v1 = {
      x: lm[b].x - lm[a].x,
      y: lm[b].y - lm[a].y,
      z: lm[b].z - lm[a].z,
    };
    const v2 = {
      x: lm[c].x - lm[b].x,
      y: lm[c].y - lm[b].y,
      z: lm[c].z - lm[b].z,
    };
    const dot = v1.x * v2.x + v1.y * v2.y + v1.z * v2.z;
    const mag =
      Math.hypot(v1.x, v1.y, v1.z) * Math.hypot(v2.x, v2.y, v2.z);
    const cos = Math.max(-1, Math.min(1, dot / (mag || 1e-9)));
    return (Math.acos(cos) * 180) / Math.PI;
  }
}
