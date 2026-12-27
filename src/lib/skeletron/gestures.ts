// src/lib/skeletron/gestures.ts
import type { Features } from "./features";
import { type Landmark, LM, dist } from "./landmarks";

export type SkeletronPowerId =
  | "ray" // raggio dalla mano
  | "shield" // scudo da braccia incrociate
  | "shockwave" // onda d'urto da salto
  | "storm" // tempesta da mani alzate
  | "portal" // portale da mani aperte
  | "spin" // cambio colore da rotazione busto
  | "stomp"; // battito piede

export type SkeletronPower = {
  id: SkeletronPowerId;
  intensity: number; // 0..1
  origin: Landmark; // punto nel frame (normalizzato)
  region: string;
  startedAt: number;
};

type Rule = {
  id: SkeletronPowerId;
  test: (
    f: Features,
    pose: Landmark[],
    t: number,
    ctx: RuleCtx
  ) => number | null;
  cooldownMs: number;
  minHoldMs: number;
};

export type RuleCtx = {
  now: number;
  activeSince: Partial<Record<SkeletronPowerId, number>>;
};

export class GestureEngine {
  private lastFired: Partial<Record<SkeletronPowerId, number>> = {};
  private activeSince: Partial<Record<SkeletronPowerId, number>> = {};
  private rules: Rule[];

  constructor() {
    this.rules = [
      // RAGGIO: mano destra aperta + veloce
      {
        id: "ray",
        cooldownMs: 400,
        minHoldMs: 120,
        test: (f) => {
          const h = f.handR;
          if (!h.openness || h.openness < 0.55) return null;
          if (h.velocity < 0.35) return null;
          return Math.min(1, h.velocity / 1.2);
        },
      },
      // SCUDO: polsi vicini davanti al petto
      {
        id: "shield",
        cooldownMs: 600,
        minHoldMs: 200,
        test: (_f, pose) => {
          const wristDist = dist(pose[LM.L_WRIST], pose[LM.R_WRIST]);
          const chestY = (pose[LM.L_SHOULDER].y + pose[LM.R_SHOULDER].y) / 2;
          const wristsBelowShoulders =
            pose[LM.L_WRIST].y > chestY && pose[LM.R_WRIST].y > chestY;
          if (wristDist > 0.18 || !wristsBelowShoulders) return null;
          return 1;
        },
      },
      // SHOCKWAVE: salto — accelerazione verticale del torso
      {
        id: "shockwave",
        cooldownMs: 800,
        minHoldMs: 0,
        test: (f) => {
          const a = Math.abs(f.torso.acceleration);
          if (a < 4.5) return null;
          return Math.min(1, a / 10);
        },
      },
      // STORM: entrambe le mani sopra la testa, aperte
      {
        id: "storm",
        cooldownMs: 500,
        minHoldMs: 250,
        test: (f, pose) => {
          const headY = pose[LM.NOSE].y;
          const above = pose[LM.L_WRIST].y < headY && pose[LM.R_WRIST].y < headY;
          const open =
            (f.handL.openness ?? 0) > 0.5 && (f.handR.openness ?? 0) > 0.5;
          if (!above || !open) return null;
          return 1;
        },
      },
      // PORTAL: entrambe le mani aperte davanti, distanti
      {
        id: "portal",
        cooldownMs: 600,
        minHoldMs: 200,
        test: (f, pose) => {
          const d = dist(pose[LM.L_WRIST], pose[LM.R_WRIST]);
          const open =
            (f.handL.openness ?? 0) > 0.55 && (f.handR.openness ?? 0) > 0.55;
          if (!open || d < 0.25) return null;
          return Math.min(1, d / 0.6);
        },
      },
      // SPIN: rotazione busto (differenza X spalle)
      {
        id: "spin",
        cooldownMs: 300,
        minHoldMs: 80,
        test: (_f, pose) => {
          const dx = Math.abs(pose[LM.L_SHOULDER].x - pose[LM.R_SHOULDER].x);
          const chestW = 0.18;
          const turn = Math.max(0, 1 - dx / chestW);
          return turn > 0.4 ? turn : null;
        },
      },
      // STOMP: piede con accelerazione verticale
      {
        id: "stomp",
        cooldownMs: 500,
        minHoldMs: 0,
        test: (f) => {
          const a = Math.max(
            Math.abs(f.footL.acceleration),
            Math.abs(f.footR.acceleration)
          );
          if (a < 5) return null;
          return Math.min(1, a / 12);
        },
      },
    ];
  }

  evaluate(f: Features, pose: Landmark[], now: number): SkeletronPower[] {
    const powers: SkeletronPower[] = [];

    for (const rule of this.rules) {
      const last = this.lastFired[rule.id] ?? -Infinity;
      if (now - last < rule.cooldownMs) continue;

      const intensity = rule.test(f, pose, now, {
        now,
        activeSince: this.activeSince,
      });

      if (intensity == null) {
        delete this.activeSince[rule.id];
        continue;
      }

      this.activeSince[rule.id] ??= now;
      if (now - this.activeSince[rule.id]! < rule.minHoldMs) continue;

      this.lastFired[rule.id] = now;
      powers.push({
        id: rule.id,
        intensity,
        origin: this.originFor(rule.id, f, pose),
        region: this.regionFor(rule.id),
        startedAt: now,
      });
    }

    return powers;
  }

  private originFor(
    id: SkeletronPowerId,
    f: Features,
    pose: Landmark[]
  ): Landmark {
    switch (id) {
      case "ray":
        return f.handR.center;
      case "shield":
      case "portal":
        return {
          x: (pose[LM.L_WRIST].x + pose[LM.R_WRIST].x) / 2,
          y: (pose[LM.L_WRIST].y + pose[LM.R_WRIST].y) / 2,
          z: 0,
          visibility: 1,
        };
      case "shockwave":
      case "stomp":
      case "spin":
        return f.torso.center;
      case "storm":
        return f.head.center;
    }
  }

  private regionFor(id: SkeletronPowerId): string {
    return {
      ray: "handR",
      shield: "torso",
      shockwave: "torso",
      storm: "head",
      portal: "hands",
      spin: "torso",
      stomp: "feet",
    }[id];
  }
}
