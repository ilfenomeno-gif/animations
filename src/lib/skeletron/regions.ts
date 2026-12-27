// src/lib/skeletron/regions.ts
import { LM, type Landmark, type Pose, centroid } from "./landmarks";

export type RegionId =
  | "head"
  | "torso"
  | "armL"
  | "armR"
  | "forearmL"
  | "forearmR"
  | "handL"
  | "handR"
  | "legL"
  | "legR"
  | "footL"
  | "footR";

export type Regions = Record<RegionId, { points: Landmark[]; center: Landmark }>;

export const REGION_COLORS: Record<RegionId, string> = {
  head: "#38bdf8",
  torso: "#a855f7",
  armL: "#34d399",
  armR: "#f97316",
  forearmL: "#2dd4bf",
  forearmR: "#fb923c",
  handL: "#22d3ee",
  handR: "#facc15",
  legL: "#60a5fa",
  legR: "#f472b6",
  footL: "#818cf8",
  footR: "#fb7185",
};

// Segmenti scheletrici -> regione (usati sia per raggruppare che per la maschera)
export const BONE_TO_REGION: [number, number, RegionId][] = [
  [LM.L_SHOULDER, LM.L_ELBOW, "armL"],
  [LM.R_SHOULDER, LM.R_ELBOW, "armR"],
  [LM.L_ELBOW, LM.L_WRIST, "forearmL"],
  [LM.R_ELBOW, LM.R_WRIST, "forearmR"],
  [LM.L_WRIST, LM.L_INDEX, "handL"],
  [LM.L_WRIST, LM.L_PINKY, "handL"],
  [LM.L_WRIST, LM.L_THUMB, "handL"],
  [LM.R_WRIST, LM.R_INDEX, "handR"],
  [LM.R_WRIST, LM.R_PINKY, "handR"],
  [LM.R_WRIST, LM.R_THUMB, "handR"],
  [LM.L_HIP, LM.L_KNEE, "legL"],
  [LM.R_HIP, LM.R_KNEE, "legR"],
  [LM.L_KNEE, LM.L_ANKLE, "legL"],
  [LM.R_KNEE, LM.R_ANKLE, "legR"],
  [LM.L_ANKLE, LM.L_FOOT_INDEX, "footL"],
  [LM.R_ANKLE, LM.R_FOOT_INDEX, "footR"],
];

export function partitionRegions(p: Pose): Regions {
  const head = centroid([
    p[LM.NOSE],
    p[LM.L_EAR],
    p[LM.R_EAR],
    p[LM.L_EYE],
    p[LM.R_EYE],
    p[LM.MOUTH_L],
    p[LM.MOUTH_R],
  ]);
  const torsoPts = [
    p[LM.L_SHOULDER],
    p[LM.R_SHOULDER],
    p[LM.L_HIP],
    p[LM.R_HIP],
  ];
  const torso = centroid(torsoPts);

  const armL = centroid([p[LM.L_SHOULDER], p[LM.L_ELBOW]]);
  const armR = centroid([p[LM.R_SHOULDER], p[LM.R_ELBOW]]);
  const forearmL = centroid([p[LM.L_ELBOW], p[LM.L_WRIST]]);
  const forearmR = centroid([p[LM.R_ELBOW], p[LM.R_WRIST]]);
  const handL = centroid([
    p[LM.L_WRIST],
    p[LM.L_INDEX],
    p[LM.L_THUMB],
    p[LM.L_PINKY],
  ]);
  const handR = centroid([
    p[LM.R_WRIST],
    p[LM.R_INDEX],
    p[LM.R_THUMB],
    p[LM.R_PINKY],
  ]);
  const legL = centroid([p[LM.L_HIP], p[LM.L_KNEE], p[LM.L_ANKLE]]);
  const legR = centroid([p[LM.R_HIP], p[LM.R_KNEE], p[LM.R_ANKLE]]);
  const footL = centroid([p[LM.L_ANKLE], p[LM.L_HEEL], p[LM.L_FOOT_INDEX]]);
  const footR = centroid([p[LM.R_ANKLE], p[LM.R_HEEL], p[LM.R_FOOT_INDEX]]);

  return {
    head: { points: [p[LM.NOSE], p[LM.L_EAR], p[LM.R_EAR]], center: head },
    torso: { points: torsoPts, center: torso },
    armL: { points: [p[LM.L_SHOULDER], p[LM.L_ELBOW]], center: armL },
    armR: { points: [p[LM.R_SHOULDER], p[LM.R_ELBOW]], center: armR },
    forearmL: { points: [p[LM.L_ELBOW], p[LM.L_WRIST]], center: forearmL },
    forearmR: { points: [p[LM.R_ELBOW], p[LM.R_WRIST]], center: forearmR },
    handL: {
      points: [p[LM.L_WRIST], p[LM.L_INDEX], p[LM.L_THUMB], p[LM.L_PINKY]],
      center: handL,
    },
    handR: {
      points: [p[LM.R_WRIST], p[LM.R_INDEX], p[LM.R_THUMB], p[LM.R_PINKY]],
      center: handR,
    },
    legL: { points: [p[LM.L_HIP], p[LM.L_KNEE], p[LM.L_ANKLE]], center: legL },
    legR: { points: [p[LM.R_HIP], p[LM.R_KNEE], p[LM.R_ANKLE]], center: legR },
    footL: {
      points: [p[LM.L_ANKLE], p[LM.L_HEEL], p[LM.L_FOOT_INDEX]],
      center: footL,
    },
    footR: {
      points: [p[LM.R_ANKLE], p[LM.R_HEEL], p[LM.R_FOOT_INDEX]],
      center: footR,
    },
  };
}

// Opzionale: partizione pixel sulla maschera di segmentazione.
// Ritorna un Uint8Array (0..12) per pixel, dove ogni valore = indice di RegionId + 1.
export function partitionMask(
  maskData: Uint8Array,
  W: number,
  H: number,
  pose: Pose
): Uint8Array {
  const regionOrder: RegionId[] = [
    "head",
    "torso",
    "armL",
    "armR",
    "forearmL",
    "forearmR",
    "handL",
    "handR",
    "legL",
    "legR",
    "footL",
    "footR",
  ];
  const out = new Uint8Array(W * H);

  const segs: { a: [number, number]; b: [number, number]; r: number }[] = [];
  BONE_TO_REGION.forEach(([i, j, rid]) => {
    segs.push({
      a: [pose[i].x * W, pose[i].y * H],
      b: [pose[j].x * W, pose[j].y * H],
      r: regionOrder.indexOf(rid),
    });
  });

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if (maskData[y * W + x] < 128) continue;
      let best = Infinity;
      let bestR = 0;
      for (const s of segs) {
        const d = pointToSegmentDist(x, y, s.a, s.b);
        if (d < best) {
          best = d;
          bestR = s.r;
        }
      }
      out[y * W + x] = bestR + 1;
    }
  }
  return out;
}

function pointToSegmentDist(
  px: number,
  py: number,
  a: [number, number],
  b: [number, number]
) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const t = Math.max(
    0,
    Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy || 1))
  );
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}
