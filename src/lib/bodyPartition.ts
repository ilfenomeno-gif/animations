import type { PoseLandmark } from "./gestures";

export type BodyRegionId =
  | "head"
  | "torso"
  | "leftArm"
  | "rightArm"
  | "leftHand"
  | "rightHand"
  | "leftLeg"
  | "rightLeg"
  | "leftFoot"
  | "rightFoot";

export type TriggeredAbilityId =
  | "beam"
  | "shield"
  | "shockwave"
  | "storm"
  | "stomp"
  | "clap";

export interface RegionDefinition {
  id: BodyRegionId;
  label: string;
  indices: number[];
  color: string;
}

export interface RegionMetrics {
  id: BodyRegionId;
  label: string;
  color: string;
  centroid: { x: number; y: number } | null;
  speed: number;
  vy: number; // positive = downward, negative = upward
  visible: boolean;
}

export interface TriggeredAbility {
  id: TriggeredAbilityId;
  label: string;
  origin: { x: number; y: number };
}

export const BODY_REGIONS: RegionDefinition[] = [
  { id: "head", label: "Testa", indices: [0, 1, 2, 3, 4, 5, 6, 7, 8], color: "#38bdf8" },
  { id: "torso", label: "Busto", indices: [11, 12, 23, 24], color: "#a855f7" },
  { id: "leftArm", label: "Braccio SX", indices: [11, 13, 15], color: "#34d399" },
  { id: "rightArm", label: "Braccio DX", indices: [12, 14, 16], color: "#f97316" },
  { id: "leftHand", label: "Mano SX", indices: [15, 17, 19, 21], color: "#2dd4bf" },
  { id: "rightHand", label: "Mano DX", indices: [16, 18, 20, 22], color: "#facc15" },
  { id: "leftLeg", label: "Gamba SX", indices: [23, 25, 27], color: "#60a5fa" },
  { id: "rightLeg", label: "Gamba DX", indices: [24, 26, 28], color: "#f472b6" },
  { id: "leftFoot", label: "Piede SX", indices: [27, 29, 31], color: "#818cf8" },
  { id: "rightFoot", label: "Piede DX", indices: [28, 30, 32], color: "#fb7185" },
];

const BUFFER_SIZE = 10;

export class BodyPartitionEngine {
  private history: Record<BodyRegionId, Array<{ x: number; y: number; t: number }>> = {
    head: [],
    torso: [],
    leftArm: [],
    rightArm: [],
    leftHand: [],
    rightHand: [],
    leftLeg: [],
    rightLeg: [],
    leftFoot: [],
    rightFoot: [],
  };

  private lastTriggered: Record<TriggeredAbilityId, number> = {
    beam: 0,
    shield: 0,
    shockwave: 0,
    storm: 0,
    stomp: 0,
    clap: 0,
  };

  analyze(
    landmarks: PoseLandmark[] | null,
    timestampMs: number
  ): {
    regions: Record<BodyRegionId, RegionMetrics>;
    triggered: TriggeredAbility[];
    shieldActive: boolean;
    stormActive: boolean;
  } {
    const regions = {} as Record<BodyRegionId, RegionMetrics>;
    const triggered: TriggeredAbility[] = [];

    for (const def of BODY_REGIONS) {
      let sumX = 0;
      let sumY = 0;
      let count = 0;

      if (landmarks) {
        for (const idx of def.indices) {
          const lm = landmarks[idx];
          if (lm && (typeof lm.visibility !== "number" || lm.visibility > 0.35)) {
            // Mirrored X to match video display
            sumX += 1 - lm.x;
            sumY += lm.y;
            count += 1;
          }
        }
      }

      const centroid = count > 0 ? { x: sumX / count, y: sumY / count } : null;
      const buf = this.history[def.id];
      if (centroid) {
        buf.push({ x: centroid.x, y: centroid.y, t: timestampMs });
        if (buf.length > BUFFER_SIZE) buf.shift();
      } else if (buf.length > 0) {
        buf.shift();
      }

      let speed = 0;
      let vy = 0;
      if (buf.length >= 2) {
        const first = buf[0];
        const last = buf[buf.length - 1];
        const dt = Math.max(0.016, (last.t - first.t) / 1000);
        speed = Math.hypot(last.x - first.x, last.y - first.y) / dt;
        vy = (last.y - first.y) / dt;
      }

      regions[def.id] = {
        id: def.id,
        label: def.label,
        color: def.color,
        centroid,
        speed,
        vy,
        visible: count > 0,
      };
    }

    let shieldActive = false;
    let stormActive = false;

    if (landmarks && landmarks.length >= 25) {
      const canTrigger = (id: TriggeredAbilityId, cooldownMs: number) => {
        if (timestampMs - this.lastTriggered[id] > cooldownMs) {
          this.lastTriggered[id] = timestampMs;
          return true;
        }
        return false;
      };

      const lh = regions.leftHand;
      const rh = regions.rightHand;
      const torso = regions.torso;
      const lf = regions.leftFoot;
      const rf = regions.rightFoot;

      // 1. Raggio Energetico: mano destra mossa rapidamente
      if (rh.centroid && rh.speed > 1.35 && canTrigger("beam", 900)) {
        triggered.push({
          id: "beam",
          label: "Raggio Energetico!",
          origin: rh.centroid,
        });
      }

      // 2. Scudo: braccia incrociate davanti al petto
      if (lh.centroid && rh.centroid && torso.centroid) {
        const wristsClose =
          Math.hypot(lh.centroid.x - rh.centroid.x, lh.centroid.y - rh.centroid.y) < 0.14;
        const nearChest =
          Math.abs(lh.centroid.y - torso.centroid.y) < 0.16 &&
          Math.abs(rh.centroid.y - torso.centroid.y) < 0.16;
        if (wristsClose && nearChest) {
          shieldActive = true;
          if (canTrigger("shield", 1800)) {
            triggered.push({
              id: "shield",
              label: "Scudo Olografico!",
              origin: torso.centroid,
            });
          }
        } else if (wristsClose && canTrigger("clap", 1200)) {
          triggered.push({
            id: "clap",
            label: "Esplosione Polsi!",
            origin: {
              x: (lh.centroid.x + rh.centroid.x) / 2,
              y: (lh.centroid.y + rh.centroid.y) / 2,
            },
          });
        }
      }

      // 3. Salto -> Onda d'urto (accelerazione verticale verso l'alto del busto)
      if (torso.centroid && torso.vy < -0.55 && canTrigger("shockwave", 1500)) {
        triggered.push({
          id: "shockwave",
          label: "Onda d'Urto!",
          origin: { x: torso.centroid.x, y: Math.min(0.92, torso.centroid.y + 0.3) },
        });
      }

      // 4. Tempesta di particelle: entrambe le mani alzate sopra le spalle
      const ls = landmarks[11];
      const rs = landmarks[12];
      if (
        lh.centroid &&
        rh.centroid &&
        ls &&
        rs &&
        lh.centroid.y < ls.y - 0.08 &&
        rh.centroid.y < rs.y - 0.08
      ) {
        stormActive = true;
        if (canTrigger("storm", 1800)) {
          triggered.push({
            id: "storm",
            label: "Tempesta di Particelle!",
            origin: { x: 0.5, y: 0.3 },
          });
        }
      }

      // 5. Piede che batte a terra -> Impulso a terra
      const fastFoot =
        lf.centroid && lf.vy > 0.75
          ? lf
          : rf.centroid && rf.vy > 0.75
            ? rf
            : null;
      if (fastFoot?.centroid && canTrigger("stomp", 1300)) {
        triggered.push({
          id: "stomp",
          label: "Impulso a Terra!",
          origin: fastFoot.centroid,
        });
      }
    }

    return { regions, triggered, shieldActive, stormActive };
  }
}
