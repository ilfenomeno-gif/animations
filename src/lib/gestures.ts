import type { GestureId } from "./catalog";

export interface PoseLandmark {
  x: number;
  y: number;
  z: number;
  visibility?: number;
}

export interface WristPositions {
  left: { x: number; y: number } | null;
  right: { x: number; y: number } | null;
}

// MediaPipe Pose landmark indices
const LEFT_SHOULDER = 11;
const RIGHT_SHOULDER = 12;
const LEFT_WRIST = 15;
const RIGHT_WRIST = 16;
const LEFT_HIP = 23;
const RIGHT_HIP = 24;

function isVisible(lm: PoseLandmark | undefined, minVis = 0.35): lm is PoseLandmark {
  if (!lm) return false;
  if (typeof lm.visibility === "number" && lm.visibility < minVis) return false;
  return true;
}

export function extractWrists(landmarks: PoseLandmark[] | null): WristPositions {
  if (!landmarks || landmarks.length < 17) {
    return { left: null, right: null };
  }
  const lw = landmarks[LEFT_WRIST];
  const rw = landmarks[RIGHT_WRIST];
  return {
    left: isVisible(lw, 0.25) ? { x: 1 - lw.x, y: lw.y } : null,
    right: isVisible(rw, 0.25) ? { x: 1 - rw.x, y: rw.y } : null,
  };
}

/**
 * Evaluates whether the current MediaPipe Pose landmarks match a target gesture.
 * Coordinates are normalized [0..1] where y=0 is top and y=1 is bottom.
 */
export function detectGesture(
  landmarks: PoseLandmark[] | null,
  target: GestureId
): boolean {
  if (!landmarks || landmarks.length < 25) return false;

  const ls = landmarks[LEFT_SHOULDER];
  const rs = landmarks[RIGHT_SHOULDER];
  const lw = landmarks[LEFT_WRIST];
  const rw = landmarks[RIGHT_WRIST];
  const lh = landmarks[LEFT_HIP];
  const rh = landmarks[RIGHT_HIP];

  if (!isVisible(ls) || !isVisible(rs) || !isVisible(lw) || !isVisible(rw)) {
    return false;
  }

  const shoulderWidth = Math.max(0.08, Math.abs(ls.x - rs.x));
  const shoulderMidX = (ls.x + rs.x) / 2;
  const shoulderMidY = (ls.y + rs.y) / 2;
  const hipMidY =
    isVisible(lh, 0.2) && isVisible(rh, 0.2)
      ? (lh.y + rh.y) / 2
      : shoulderMidY + shoulderWidth * 1.4;

  switch (target) {
    case "arms_up": {
      // Vulcano: both wrists clearly above shoulders
      return lw.y < ls.y - 0.06 && rw.y < rs.y - 0.06;
    }

    case "arms_wide": {
      // Ghiacciaio: wrists spread wide horizontally near shoulder height
      const wristSpan = Math.abs(lw.x - rw.x);
      const nearShoulderHeight =
        Math.abs(lw.y - ls.y) < 0.22 && Math.abs(rw.y - rs.y) < 0.22;
      return wristSpan > shoulderWidth * 1.85 && nearShoulderHeight;
    }

    case "hands_chest": {
      // Foresta: both wrists close to the center of the chest
      const chestY = shoulderMidY + (hipMidY - shoulderMidY) * 0.35;
      const lwDist = Math.hypot(lw.x - shoulderMidX, lw.y - chestY);
      const rwDist = Math.hypot(rw.x - shoulderMidX, rw.y - chestY);
      return lwDist < shoulderWidth * 0.75 && rwDist < shoulderWidth * 0.75;
    }

    case "right_hand_up": {
      // Città: right wrist raised above right shoulder, left wrist stays lower
      return rw.y < rs.y - 0.08 && lw.y > ls.y - 0.02;
    }

    case "hands_forward": {
      // Spazio: both wrists near shoulder height, centered in front of torso, closer to camera (z < shoulder z)
      const inFrontZ = lw.z < ls.z - 0.08 && rw.z < rs.z - 0.08;
      const nearHeight =
        Math.abs(lw.y - shoulderMidY) < 0.24 &&
        Math.abs(rw.y - shoulderMidY) < 0.24;
      const centered =
        Math.abs(lw.x - shoulderMidX) < shoulderWidth * 1.1 &&
        Math.abs(rw.x - shoulderMidX) < shoulderWidth * 1.1;
      return inFrontZ && nearHeight && centered;
    }

    default:
      return false;
  }
}
