// src/lib/skeletron/features.ts
import type { Landmark } from "./landmarks";
import type { Regions, RegionId } from "./regions";

export type RegionFeature = {
  center: Landmark;
  velocity: number; // unità normalizzate / sec
  acceleration: number; // derivata della velocità
  motionRange: number; // ampiezza finestra
  openness?: number; // solo mani: 0..1
};

export type Features = Record<RegionId, RegionFeature>;

type Sample = { t: number; c: Landmark };

export class FeatureExtractor {
  private hist: Partial<Record<RegionId, Sample[]>> = {};
  private lastVel: Partial<Record<RegionId, number>> = {};
  private windowMs: number;

  constructor(windowMs = 300) {
    this.windowMs = windowMs;
  }

  update(
    regions: Regions,
    t: number,
    openness?: { handL: number; handR: number }
  ): Features {
    const out = {} as Features;

    (Object.keys(regions) as RegionId[]).forEach((rid) => {
      const c = regions[rid].center;
      const arr = (this.hist[rid] ??= []);
      arr.push({ t, c });

      // mantieni solo la finestra temporale
      while (arr.length > 2 && t - arr[0].t > this.windowMs) arr.shift();

      const first = arr[0];
      const last = arr[arr.length - 1];
      const dt = (last.t - first.t) / 1000 || 1e-3;

      const d = Math.hypot(last.c.x - first.c.x, last.c.y - first.c.y);
      const velocity = d / dt;

      // accelerazione come differenza finita della velocità
      const prevVel = this.lastVel[rid] ?? velocity;
      const acceleration = (velocity - prevVel) / dt;
      this.lastVel[rid] = velocity;

      // motionRange = bounding box diagonale nella finestra
      let minX = 1;
      let minY = 1;
      let maxX = 0;
      let maxY = 0;
      for (const s of arr) {
        minX = Math.min(minX, s.c.x);
        maxX = Math.max(maxX, s.c.x);
        minY = Math.min(minY, s.c.y);
        maxY = Math.max(maxY, s.c.y);
      }
      const motionRange = Math.hypot(maxX - minX, maxY - minY);

      out[rid] = {
        center: c,
        velocity,
        acceleration,
        motionRange,
        openness:
          rid === "handL"
            ? openness?.handL
            : rid === "handR"
              ? openness?.handR
              : undefined,
      };
    });

    return out;
  }
}

// Apertura mano: rapporto fra distanza dita e lunghezza palmo
export function handOpenness(pose: Landmark[]) {
  const calc = (wrist: Landmark, index: Landmark, pinky: Landmark) => {
    const spread = Math.hypot(index.x - pinky.x, index.y - pinky.y);
    const palm = Math.max(
      1e-3,
      Math.hypot(index.x - wrist.x, index.y - wrist.y)
    );
    return Math.max(0, Math.min(1, spread / (palm * 1.8)));
  };
  return {
    handL: calc(pose[15], pose[19], pose[17]),
    handR: calc(pose[16], pose[20], pose[18]),
  };
}
