// src/lib/skeletron/handLandmarks.ts
export const HAND = {
  WRIST: 0,
  THUMB: [1, 2, 3, 4] as const,
  INDEX: [5, 6, 7, 8] as const,
  MIDDLE: [9, 10, 11, 12] as const,
  RING: [13, 14, 15, 16] as const,
  PINKY: [17, 18, 19, 20] as const,
} as const;

export type FingerName = "thumb" | "index" | "middle" | "ring" | "pinky";

export const FINGER_INDICES: Record<FingerName, readonly number[]> = {
  thumb: HAND.THUMB,
  index: HAND.INDEX,
  middle: HAND.MIDDLE,
  ring: HAND.RING,
  pinky: HAND.PINKY,
};

export const FINGERTIP: Record<FingerName, number> = {
  thumb: 4,
  index: 8,
  middle: 12,
  ring: 16,
  pinky: 20,
};

export const FINGER_COLORS: Record<FingerName, string> = {
  thumb: "#f97316",
  index: "#38bdf8",
  middle: "#a855f7",
  ring: "#34d399",
  pinky: "#f472b6",
};
