// src/lib/skeletron/fingerTracker.ts
import type { Landmark } from "./landmarks";
import { type FingerName, FINGERTIP } from "./handLandmarks";
import { PoseSmoother } from "./oneeuro";

export type FingerFeature = {
  tip: Landmark; // posizione world-space filtrata One Euro (metri)
  tipNorm: Landmark; // posizione normalized [0..1] (per overlay)
  velocity: number; // m/s
  acceleration: number; // m/s^2
  direction: { x: number; y: number; z: number };
  pathLength: number; // metri percorsi nella finestra
  flexion: number; // angolo di flessione [0..180] (0 = esteso)
  trail: Array<{ x: number; y: number }>; // ultimi <= 10 punti normalized
};

type Sample = { t: number; tip: Landmark };

// Soglia massima di punti per la scia visiva (evita saturazione del canvas)
const MAX_TRAIL_POINTS = 10;

export class FingerTracker {
  private hist: Partial<Record<FingerName, Sample[]>> = {};
  private trails: Partial<Record<FingerName, Array<{ x: number; y: number }>>> =
    {};
  private lastVel: Partial<Record<FingerName, number>> = {};
  // Finestra temporale di 250 ms: compromesso tra stabilità della velocità e reattività dei gesti
  private windowMs: number;
  // One Euro Filter dedicato ai 21 worldLandmarks (minCutoff=1.0 riduce jitter da fermo, beta=0.03 mantiene reattività)
  private worldSmoother: PoseSmoother;
  private debug: boolean;
  private lastLogMs = 0;

  constructor(windowMs = 250, debug = false) {
    this.windowMs = windowMs;
    this.debug = debug;
    this.worldSmoother = new PoseSmoother(21, 60, 1.0, 0.03);
  }

  setDebug(enabled: boolean) {
    this.debug = enabled;
  }

  update(
    rawWorldLandmarks: Landmark[],
    normLandmarks: Landmark[],
    t: number
  ): Record<FingerName, FingerFeature> {
    // Applica One Euro Filter ai worldLandmarks prima di qualsiasi calcolo derivato
    const worldLandmarks = this.worldSmoother.smooth(rawWorldLandmarks, t);
    const out = {} as Record<FingerName, FingerFeature>;

    (Object.keys(FINGERTIP) as FingerName[]).forEach((finger) => {
      const idx = FINGERTIP[finger];
      const tip = worldLandmarks[idx];
      const tipNorm = normLandmarks[idx];

      const arr = (this.hist[finger] ??= []);
      arr.push({ t, tip });
      while (arr.length > 2 && t - arr[0].t > this.windowMs) arr.shift();

      const trail = (this.trails[finger] ??= []);
      trail.push({ x: tipNorm.x, y: tipNorm.y });
      if (trail.length > MAX_TRAIL_POINTS) trail.shift();

      const first = arr[0];
      const last = arr[arr.length - 1];
      const dt = Math.max(1e-3, (last.t - first.t) / 1000);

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
        trail: [...trail],
      };
    });

    // Logging condizionale (throttled ogni 500 ms) per calibrazione soglie
    if (this.debug && t - this.lastLogMs > 500) {
      this.lastLogMs = t;
      const summary = (Object.keys(out) as FingerName[]).map((f) => ({
        finger: f,
        vel_cm_s: Math.round(out[f].velocity * 100),
        flexion_deg: Math.round(out[f].flexion),
      }));
      console.debug("[FingerTracker]", summary);
    }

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
    // Angolo tra vettori (MCP->PIP) e (PIP->DIP) in gradi [0..180]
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
