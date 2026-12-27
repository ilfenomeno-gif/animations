"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Camera,
  Flame,
  Globe,
  Sparkles,
  Zap,
  Eye,
  EyeOff,
  Lock,
  Play,
  CheckCircle2,
  Menu,
  X,
  SwitchCamera,
} from "lucide-react";
import {
  PLACES,
  POWERS,
  type PlaceDefinition,
  type PlaceId,
  type PowerDefinition,
  type PowerId,
} from "@/lib/catalog";
import { detectGesture, extractWrists, type PoseLandmark } from "@/lib/gestures";
import { PoseSmoother } from "@/lib/skeletron/oneeuro";
import { EffectRenderer } from "@/lib/skeletron/effects";
import { partitionRegions, REGION_COLORS, type RegionId } from "@/lib/skeletron/regions";
import { FeatureExtractor, handOpenness } from "@/lib/skeletron/features";
import { GestureEngine, type SkeletronPower } from "@/lib/skeletron/gestures";
import { FINGER_COLORS, FINGERTIP, type FingerName } from "@/lib/skeletron/handLandmarks";
import { FingerTracker } from "@/lib/skeletron/fingerTracker";
import { HandIdTracker } from "@/lib/skeletron/handIdTracker";
import { useExperience } from "@/store/experience";

interface CameraArenaProps {
  power?: PowerDefinition | null;
  place?: PlaceDefinition | null;
  mode: "potere" | "ambiente" | "entrambi";
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

const POSE_CONNECTIONS: Array<[number, number]> = [
  [11, 12],
  [11, 13],
  [13, 15],
  [12, 14],
  [14, 16],
  [11, 23],
  [12, 24],
  [23, 24],
];

const HOLD_DURATION_MS = 1000;

export function CameraArena({ power, place, mode }: CameraArenaProps) {
  const router = useRouter();
  const {
    selectedPower,
    setSelectedPower,
    selectedPlace,
    setSelectedPlace,
    isPlaceUnlocked,
    completeTeleport,
    teleportCounts,
    updateTracking,
  } = useExperience();

  const activePower: PowerDefinition | null =
    power ?? (selectedPower ? POWERS.find((p) => p.id === selectedPower) ?? null : null);
  const activePlace: PlaceDefinition | null =
    place ?? (selectedPlace ? PLACES.find((p) => p.id === selectedPlace) ?? null : null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const lastBurstRef = useRef<number>(0);
  const holdStartRef = useRef<number | null>(null);
  const completedPlaceRef = useRef<string | null>(null);

  const [camStatus, setCamStatus] = useState<"init" | "active" | "error">("init");
  const [camError, setCamError] = useState<string | null>(null);
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [showRegions, setShowRegions] = useState(false);
  const [smoothingEnabled, setSmoothingEnabled] = useState(true);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [panelOpen, setPanelOpen] = useState(false);
  const [fps, setFps] = useState<number>(0);

  // Open right panel by default only on desktop (>= 768px)
  useEffect(() => {
    if (typeof window !== "undefined" && window.innerWidth >= 768) {
      setPanelOpen(true);
    }
  }, []);
  const [trackingConfidence, setTrackingConfidence] = useState<number>(0);
  const [burstLabel, setBurstLabel] = useState<string | null>(null);
  const smootherRef = useRef<PoseSmoother>(new PoseSmoother(33, 60, 1.0, 0.03));
  const extractorRef = useRef<FeatureExtractor>(new FeatureExtractor(300));
  const gestureEngineRef = useRef<GestureEngine>(new GestureEngine());
  const effectRendererRef = useRef<EffectRenderer>(new EffectRenderer());
  const handIdTrackerRef = useRef<HandIdTracker>(new HandIdTracker());
  const fingerTrackersRef = useRef<Map<number, FingerTracker>>(new Map());
  const lastFingerGestureRef = useRef<number>(0);
  const lastFrameTimeRef = useRef<number>(0);
  const activePowersRef = useRef<SkeletronPower[]>([]);
  const shockwavesRef = useRef<Array<{ x: number; y: number; r: number; maxR: number; color: string }>>([]);
  const [gateProgress, setGateProgress] = useState(0);
  const [simulatingGate, setSimulatingGate] = useState(false);

  const placeLocked = activePlace ? !isPlaceUnlocked(activePlace.id) : false;

  // Reset gate progress when switching place
  useEffect(() => {
    holdStartRef.current = null;
    completedPlaceRef.current = null;
    setGateProgress(0);
    setSimulatingGate(false);
  }, [activePlace?.id]);

  // Spawn an ability burst at (x, y)
  const triggerBurst = useCallback(
    (cx?: number, cy?: number, label?: string) => {
      const canvas = canvasRef.current;
      const p = activePower ?? POWERS[0];
      const w = canvas ? canvas.width : window.innerWidth;
      const h = canvas ? canvas.height : window.innerHeight;
      const originX = cx ?? w * 0.45;
      const originY = cy ?? h * 0.5;

      for (let i = 0; i < 65; i++) {
        const angle = (Math.PI * 2 * i) / 65 + Math.random() * 0.25;
        const speed = 3 + Math.random() * 9;
        particlesRef.current.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          maxLife: 28 + Math.random() * 24,
          size: 4 + Math.random() * 8,
          color: i % 2 === 0 ? p.primaryHex : p.secondaryHex,
        });
      }

      setBurstLabel(label ?? `Abilità ${p.name} attivata!`);
      window.setTimeout(() => setBurstLabel(null), 1300);
    },
    [activePower]
  );

  // Simulate 1s teleport gesture for the current place
  const handleSimulateGate = () => {
    if (!activePlace || simulatingGate) return;
    setSimulatingGate(true);
    const start = performance.now();
    const step = () => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, Math.round((elapsed / HOLD_DURATION_MS) * 100));
      setGateProgress(pct);
      if (elapsed < HOLD_DURATION_MS) {
        requestAnimationFrame(step);
      } else {
        completedPlaceRef.current = activePlace.id;
        void completeTeleport(activePlace.id, "simulated");
        triggerBurst(undefined, undefined, `Varco ${activePlace.name} aperto!`);
        setSimulatingGate(false);
      }
    };
    requestAnimationFrame(step);
  };

  // Main full-screen webcam + MediaPipe Pose + Canvas VFX loop
  useEffect(() => {
    let cancelled = false;
    let stream: MediaStream | null = null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let landmarker: any = null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let handLandmarker: any = null;
    let rafId: number | null = null;

    async function init() {
      try {
        setCamStatus("init");
        setCamError(null);

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          setCamStatus("error");
          setCamError("Webcam non supportata in questo browser.");
        } else {
          const isMobile =
            typeof window !== "undefined" && window.innerWidth < 768;
          try {
            stream = await navigator.mediaDevices.getUserMedia({
              video: {
                width: { ideal: isMobile ? 640 : 1280 },
                height: { ideal: isMobile ? 480 : 720 },
                frameRate: { ideal: isMobile ? 30 : 60, min: 20 },
                facingMode,
              },
              audio: false,
            });
          } catch {
            // Fallback for mobile browsers with strict constraint handling
            stream = await navigator.mediaDevices.getUserMedia({
              video: { facingMode },
              audio: false,
            });
          }
          if (cancelled) {
            stream.getTracks().forEach((t) => t.stop());
            return;
          }
          const video = videoRef.current;
          if (video) {
            video.srcObject = stream;
            await video.play();
          }
          setCamStatus("active");

          const vision = await import("@mediapipe/tasks-vision");
          const fileset = await vision.FilesetResolver.forVisionTasks(
            "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm"
          );
          landmarker = await vision.PoseLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath:
                "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task",
              delegate: "GPU",
            },
            runningMode: "VIDEO",
            numPoses: 1,
            minPoseDetectionConfidence: 0.6,
            minTrackingConfidence: 0.6,
          });

          try {
            handLandmarker = await vision.HandLandmarker.createFromOptions(fileset, {
              baseOptions: {
                modelAssetPath:
                  "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
                delegate: "GPU",
              },
              runningMode: "VIDEO",
              numHands: 2,
              minHandDetectionConfidence: 0.55,
              minTrackingConfidence: 0.55,
            });
          } catch {
            // HandLandmarker optional fallback if GPU memory is constrained
            handLandmarker = null;
          }
        }
      } catch {
        if (!cancelled) {
          setCamStatus("error");
          setCamError(
            "Webcam non rilevata o permesso negato. Puoi comunque muovere il cursore sullo schermo per testare le abilità!"
          );
        }
      }

      let lastVideoTime = -1;
      let frameCount = 0;
      let totalFrames = 0;
      let fpsWindowStart = performance.now();

      const renderFrame = () => {
        if (cancelled) return;
        frameCount += 1;
        totalFrames += 1;
        const nowFps = performance.now();
        if (nowFps - fpsWindowStart >= 500) {
          setFps(Math.round((frameCount * 1000) / (nowFps - fpsWindowStart)));
          frameCount = 0;
          fpsWindowStart = nowFps;
        }
        const canvas = canvasRef.current;
        const video = videoRef.current;

        if (canvas) {
          const dpr = Math.min(window.devicePixelRatio || 1, 2);
          const cw = canvas.clientWidth;
          const ch = canvas.clientHeight;
          if (canvas.width !== Math.floor(cw * dpr) || canvas.height !== Math.floor(ch * dpr)) {
            canvas.width = Math.floor(cw * dpr);
            canvas.height = Math.floor(ch * dpr);
          }

          const ctx = canvas.getContext("2d");
          if (ctx) {
            ctx.save();
            ctx.scale(dpr, dpr);
            ctx.clearRect(0, 0, cw, ch);

            let landmarks: PoseLandmark[] | null = null;
            if (video && video.readyState >= 2 && landmarker) {
              const now = performance.now();
              if (now !== lastVideoTime) {
                lastVideoTime = now;
                const res = landmarker.detectForVideo(video, now);
                const raw: PoseLandmark[] | null = res?.landmarks?.[0] ?? null;
                if (raw) {
                  landmarks = smoothingEnabled
                    ? smootherRef.current.smooth(raw, now)
                    : raw;
                  const visList = [11, 12, 15, 16]
                    .map((i) => raw[i]?.visibility ?? 0);
                  const avgVis =
                    visList.reduce((a, b) => a + b, 0) / visList.length;
                  setTrackingConfidence(Math.round(avgVis * 100));
                } else {
                  landmarks = null;
                  setTrackingConfidence(0);
                }
                updateTracking({
                  status: "active",
                  landmarks,
                  wrists: extractWrists(landmarks),
                });
              }
            }

            // 1. Check Teleport Gate gesture if place is locked
            if (activePlace && !isPlaceUnlocked(activePlace.id) && !simulatingGate) {
              if (detectGesture(landmarks, activePlace.gestureId)) {
                if (holdStartRef.current === null) {
                  holdStartRef.current = performance.now();
                }
                const elapsed = performance.now() - holdStartRef.current;
                const pct = Math.min(100, Math.round((elapsed / HOLD_DURATION_MS) * 100));
                setGateProgress(pct);
                if (elapsed >= HOLD_DURATION_MS && completedPlaceRef.current !== activePlace.id) {
                  completedPlaceRef.current = activePlace.id;
                  void completeTeleport(activePlace.id, "webcam");
                  triggerBurst(cw * 0.5, ch * 0.5, `Varco ${activePlace.name} aperto!`);
                }
              } else {
                holdStartRef.current = null;
                setGateProgress(0);
              }
            }

            // 2. Draw Environment ambient tint if unlocked
            if (activePlace && isPlaceUnlocked(activePlace.id)) {
              const grad = ctx.createRadialGradient(
                cw * 0.5,
                ch * 0.55,
                40,
                cw * 0.5,
                ch * 0.5,
                Math.max(cw, ch) * 0.75
              );
              grad.addColorStop(0, `${activePlace.primaryHex}18`);
              grad.addColorStop(1, `${activePlace.secondaryHex}55`);
              ctx.fillStyle = grad;
              ctx.fillRect(0, 0, cw, ch);
            }

            // 3. Draw Skeleton overlay if enabled
            if (showSkeleton && landmarks) {
              const skelColor = activePower?.primaryHex ?? activePlace?.primaryHex ?? "#38bdf8";
              ctx.strokeStyle = `${skelColor}aa`;
              ctx.lineWidth = 2.5;
              for (const [a, b] of POSE_CONNECTIONS) {
                const la = landmarks[a];
                const lb = landmarks[b];
                if (!la || !lb) continue;
                ctx.beginPath();
                ctx.moveTo((1 - la.x) * cw, la.y * ch);
                ctx.lineTo((1 - lb.x) * cw, lb.y * ch);
                ctx.stroke();
              }
              ctx.fillStyle = "#ffffff";
              for (const idx of [11, 12, 13, 14, 15, 16, 23, 24]) {
                const lm = landmarks[idx];
                if (!lm) continue;
                ctx.beginPath();
                ctx.arc((1 - lm.x) * cw, lm.y * ch, 4, 0, Math.PI * 2);
                ctx.fill();
              }
            }

            // 3.5 Skeletron pipeline (PoseSmoother -> partitionRegions -> FeatureExtractor -> GestureEngine -> EffectRenderer)
            const fxColor = activePower?.primaryHex ?? activePlace?.primaryHex ?? "#38bdf8";
            const nowMs = performance.now();
            const dtSec = lastFrameTimeRef.current
              ? (nowMs - lastFrameTimeRef.current) / 1000
              : 0.016;
            lastFrameTimeRef.current = nowMs;

            if (landmarks && landmarks.length >= 33) {
              const regions = partitionRegions(landmarks);
              const openness = handOpenness(landmarks);
              const features = extractorRef.current.update(regions, nowMs, openness);
              const firedPowers = gestureEngineRef.current.evaluate(features, landmarks, nowMs);

              if (firedPowers.length > 0) {
                activePowersRef.current.push(...firedPowers);
                for (const fp of firedPowers) {
                  effectRendererRef.current.spawnPower(fp, cw, ch, true);
                  const ox = (1 - fp.origin.x) * cw;
                  const oy = fp.origin.y * ch;
                  if (fp.id === "shockwave" || fp.id === "stomp" || fp.id === "portal") {
                    shockwavesRef.current.push({
                      x: ox,
                      y: oy,
                      r: 20,
                      maxR: Math.max(cw, ch) * 0.45,
                      color: fxColor,
                    });
                  }
                  const labelMap: Record<SkeletronPower["id"], string> = {
                    ray: "Raggio Energetico!",
                    shield: "Scudo Olografico!",
                    shockwave: "Onda d'Urto!",
                    storm: "Tempesta di Particelle!",
                    portal: "Portale Dimensionale!",
                    spin: "Rotazione Aura!",
                    stomp: "Impulso a Terra!",
                  };
                  triggerBurst(ox, oy, labelMap[fp.id]);
                }
              }

              // Update & draw additive EffectRenderer
              effectRendererRef.current.update(dtSec);
              effectRendererRef.current.draw(ctx);

              // Keep active powers glowing for 500ms after trigger
              activePowersRef.current = activePowersRef.current.filter(
                (p) => nowMs - p.startedAt < 500
              );

              for (const p of activePowersRef.current) {
                const px = (1 - p.origin.x) * cw;
                const py = p.origin.y * ch;
                const r = 45 + p.intensity * 130;
                const g = ctx.createRadialGradient(px, py, 0, px, py, r);
                const rgb = {
                  ray: "0,255,255",
                  shield: "0,200,255",
                  shockwave: "255,140,0",
                  storm: "180,0,255",
                  portal: "0,255,120",
                  spin: "255,255,0",
                  stomp: "255,0,0",
                }[p.id];
                g.addColorStop(0, `rgba(${rgb},${0.85 * p.intensity})`);
                g.addColorStop(1, `rgba(${rgb},0)`);
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(px, py, r, 0, Math.PI * 2);
                ctx.fill();
              }

              // Visual Debug: draw all 12 semantic body regions with labels
              if (showRegions) {
                ctx.font = "bold 11px ui-monospace, monospace";
                (Object.keys(regions) as RegionId[]).forEach((rid) => {
                  const reg = regions[rid];
                  const rx = (1 - reg.center.x) * cw;
                  const ry = reg.center.y * ch;
                  const col = REGION_COLORS[rid];
                  ctx.fillStyle = `${col}33`;
                  ctx.strokeStyle = col;
                  ctx.lineWidth = 2;
                  ctx.beginPath();
                  ctx.arc(rx, ry, 20, 0, Math.PI * 2);
                  ctx.fill();
                  ctx.stroke();
                  ctx.fillStyle = "#ffffff";
                  ctx.fillText(rid, rx - 18, ry - 24);
                });
              }
            }

            // 3.6 Per-Finger 3D Hand Tracking (HandLandmarker every 2nd frame for mobile/desktop FPS)
            if (video && video.readyState >= 2 && handLandmarker && totalFrames % 2 === 0) {
              const handRes = handLandmarker.detectForVideo(video, nowMs);
              if (handRes?.landmarks?.length && handRes?.worldLandmarks?.length) {
                const wrists = handRes.worldLandmarks.map(
                  (h: PoseLandmark[]) => h[0]
                );
                const handIds = handIdTrackerRef.current.assign(wrists, nowMs);

                handRes.landmarks.forEach(
                  (normLm: PoseLandmark[], hIdx: number) => {
                    const worldLm: PoseLandmark[] = handRes.worldLandmarks[hIdx];
                    const hid = handIds[hIdx];
                    let tracker = fingerTrackersRef.current.get(hid);
                    if (!tracker) {
                      tracker = new FingerTracker(250, showRegions);
                      fingerTrackersRef.current.set(hid, tracker);
                    } else {
                      tracker.setDebug(showRegions);
                    }
                    const fingers = tracker.update(worldLm, normLm, nowMs);

                    // Draw 10-point motion trails + colored fingertips + optional cm/s velocity label
                    (Object.keys(FINGERTIP) as FingerName[]).forEach((fname) => {
                      const ff = fingers[fname];
                      const col = FINGER_COLORS[fname];

                      // Motion trail (<= 10 points)
                      if (ff.trail.length >= 2) {
                        ctx.beginPath();
                        ff.trail.forEach((pt, idx) => {
                          const tx = (facingMode === "user" ? 1 - pt.x : pt.x) * cw;
                          const ty = pt.y * ch;
                          if (idx === 0) ctx.moveTo(tx, ty);
                          else ctx.lineTo(tx, ty);
                        });
                        ctx.strokeStyle = `${col}99`;
                        ctx.lineWidth = 3;
                        ctx.stroke();
                      }

                      const fx = (facingMode === "user" ? 1 - ff.tipNorm.x : ff.tipNorm.x) * cw;
                      const fy = ff.tipNorm.y * ch;
                      ctx.fillStyle = col;
                      ctx.shadowColor = col;
                      ctx.shadowBlur = 12;
                      ctx.beginPath();
                      ctx.arc(fx, fy, 6 + Math.min(8, ff.velocity * 4), 0, Math.PI * 2);
                      ctx.fill();
                      ctx.shadowBlur = 0;

                      if (showRegions) {
                        ctx.font = "10px ui-monospace, monospace";
                        ctx.fillStyle = "#ffffff";
                        ctx.fillText(
                          `${fname} ${Math.round(ff.velocity * 100)}cm/s`,
                          fx + 8,
                          fy - 6
                        );
                      }
                    });

                    // Per-finger gestures with cooldown
                    if (nowMs - lastFingerGestureRef.current > 700) {
                      const tTip = fingers.thumb.tip;
                      const iTip = fingers.index.tip;
                      const pinchDist = Math.hypot(
                        tTip.x - iTip.x,
                        tTip.y - iTip.y,
                        tTip.z - iTip.z
                      );
                      const onlyIndex =
                        fingers.index.flexion < 28 &&
                        fingers.middle.flexion > 85 &&
                        fingers.ring.flexion > 85 &&
                        fingers.pinky.flexion > 85;
                      const fist =
                        fingers.index.flexion > 85 &&
                        fingers.middle.flexion > 85 &&
                        fingers.ring.flexion > 85 &&
                        fingers.pinky.flexion > 85;

                      if (pinchDist < 0.035) {
                        lastFingerGestureRef.current = nowMs;
                        const px = (facingMode === "user" ? 1 - fingers.index.tipNorm.x : fingers.index.tipNorm.x) * cw;
                        const py = fingers.index.tipNorm.y * ch;
                        triggerBurst(px, py, "Pinch Spaziale!");
                      } else if (onlyIndex && fingers.index.velocity > 0.45) {
                        lastFingerGestureRef.current = nowMs;
                        const px = (facingMode === "user" ? 1 - fingers.index.tipNorm.x : fingers.index.tipNorm.x) * cw;
                        const py = fingers.index.tipNorm.y * ch;
                        triggerBurst(px, py, "Raggio Indice!");
                      } else if (fist) {
                        lastFingerGestureRef.current = nowMs;
                        const px = (facingMode === "user" ? 1 - normLm[0].x : normLm[0].x) * cw;
                        const py = normLm[0].y * ch;
                        triggerBurst(px, py, "Carica Pugno!");
                      }
                    }
                  }
                );
              }
            }

            // Update & draw expanding shockwave rings
            const nextWaves: typeof shockwavesRef.current = [];
            for (const wv of shockwavesRef.current) {
              wv.r += 14;
              const alpha = Math.max(0, 1 - wv.r / wv.maxR);
              if (alpha > 0.03) {
                ctx.globalAlpha = alpha;
                ctx.strokeStyle = wv.color;
                ctx.lineWidth = 5 * alpha + 1;
                ctx.beginPath();
                ctx.arc(wv.x, wv.y, wv.r, 0, Math.PI * 2);
                ctx.stroke();
                nextWaves.push(wv);
              }
            }
            ctx.globalAlpha = 1;
            shockwavesRef.current = nextWaves;

            // 4. Power Abilities VFX attached to tracked wrists (or pointer fallback)
            const effPower = activePower;
            if (effPower) {
              const wrists = extractWrists(landmarks);
              const emitters: Array<{ x: number; y: number }> = [];
              if (wrists.left) emitters.push({ x: wrists.left.x * cw, y: wrists.left.y * ch });
              if (wrists.right) emitters.push({ x: wrists.right.x * cw, y: wrists.right.y * ch });
              if (emitters.length === 0 && pointerRef.current) {
                emitters.push(pointerRef.current);
              }

              // Gesture-triggered Ability Burst: wrists brought close together (clap / charge)
              if (wrists.left && wrists.right) {
                const dist = Math.hypot(
                  wrists.left.x - wrists.right.x,
                  wrists.left.y - wrists.right.y
                );
                const now = performance.now();
                if (dist < 0.11 && now - lastBurstRef.current > 1200) {
                  lastBurstRef.current = now;
                  const midX = ((wrists.left.x + wrists.right.x) / 2) * cw;
                  const midY = ((wrists.left.y + wrists.right.y) / 2) * ch;
                  triggerBurst(midX, midY, `Esplosione ${effPower.name}!`);
                }

                // Fulmine: electric arc between both wrists
                if (effPower.id === "fulmine") {
                  ctx.strokeStyle = effPower.primaryHex;
                  ctx.lineWidth = 3;
                  ctx.shadowColor = effPower.primaryHex;
                  ctx.shadowBlur = 18;
                  ctx.beginPath();
                  const x1 = wrists.left.x * cw;
                  const y1 = wrists.left.y * ch;
                  const x2 = wrists.right.x * cw;
                  const y2 = wrists.right.y * ch;
                  ctx.moveTo(x1, y1);
                  const steps = 8;
                  for (let s = 1; s < steps; s++) {
                    const t = s / steps;
                    const jx = (Math.random() - 0.5) * 28;
                    const jy = (Math.random() - 0.5) * 28;
                    ctx.lineTo(x1 + (x2 - x1) * t + jx, y1 + (y2 - y1) * t + jy);
                  }
                  ctx.lineTo(x2, y2);
                  ctx.stroke();
                  ctx.shadowBlur = 0;
                }
              }

              // Emit continuous power particles from each wrist / pointer
              for (const em of emitters) {
                // Glowing energy orb at wrist
                const orb = ctx.createRadialGradient(em.x, em.y, 4, em.x, em.y, 46);
                orb.addColorStop(0, "#ffffff");
                orb.addColorStop(0.35, `${effPower.primaryHex}dd`);
                orb.addColorStop(1, "transparent");
                ctx.fillStyle = orb;
                ctx.beginPath();
                ctx.arc(em.x, em.y, 46, 0, Math.PI * 2);
                ctx.fill();

                for (let k = 0; k < 4; k++) {
                  const isFire = effPower.id === "fuoco";
                  const isIce = effPower.id === "ghiaccio";
                  const isShadow = effPower.id === "ombra";
                  particlesRef.current.push({
                    x: em.x + (Math.random() - 0.5) * 18,
                    y: em.y + (Math.random() - 0.5) * 18,
                    vx: (Math.random() - 0.5) * (isShadow ? 4 : 2.6),
                    vy: isFire
                      ? -2.5 - Math.random() * 4.5
                      : isIce
                        ? 1 + Math.random() * 2.5
                        : (Math.random() - 0.5) * 3.5,
                    life: 1,
                    maxLife: 22 + Math.random() * 18,
                    size: 3 + Math.random() * 6,
                    color: k % 2 === 0 ? effPower.primaryHex : effPower.secondaryHex,
                  });
                }
              }
            }

            // 5. Update & draw particles
            const nextParticles: Particle[] = [];
            for (const pt of particlesRef.current) {
              pt.x += pt.vx;
              pt.y += pt.vy;
              pt.life += 1;
              const alpha = Math.max(0, 1 - pt.life / pt.maxLife);
              if (alpha > 0.02) {
                ctx.globalAlpha = alpha;
                ctx.fillStyle = pt.color;
                ctx.beginPath();
                ctx.arc(pt.x, pt.y, pt.size * alpha, 0, Math.PI * 2);
                ctx.fill();
                nextParticles.push(pt);
              }
            }
            ctx.globalAlpha = 1;
            particlesRef.current = nextParticles.slice(-360);

            ctx.restore();
          }
        }

        rafId = requestAnimationFrame(renderFrame);
      };

      rafId = requestAnimationFrame(renderFrame);
    }

    init();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (landmarker && typeof landmarker.close === "function") {
        landmarker.close();
      }
      if (handLandmarker && typeof handLandmarker.close === "function") {
        handLandmarker.close();
      }
    };
  }, [
    activePower,
    activePlace,
    showSkeleton,
    showRegions,
    smoothingEnabled,
    facingMode,
    simulatingGate,
    isPlaceUnlocked,
    completeTeleport,
    triggerBurst,
    updateTracking,
  ]);

  // Switch power from the right-hand panel
  const handleSelectPower = (id: PowerId) => {
    setSelectedPower(id);
    if (activePlace) {
      router.push(`/entrambi/${id}/${activePlace.id}`);
    } else {
      router.push(`/potere/${id}`);
    }
  };

  // Switch environment from the right-hand panel
  const handleSelectPlace = (id: PlaceId) => {
    setSelectedPlace(id);
    if (activePower) {
      router.push(`/entrambi/${activePower.id}/${id}`);
    } else {
      router.push(`/ambiente/${id}`);
    }
  };

  const accent = activePower?.primaryHex ?? activePlace?.primaryHex ?? "#38bdf8";

  return (
    <div
      className="fixed inset-0 z-50 flex h-[100dvh] w-full touch-none bg-[#04060d] text-slate-100"
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current = {
          x: e.clientX - rect.left,
          y: e.clientY - rect.top,
        };
      }}
      onTouchStart={(e) => {
        const touch = e.touches[0];
        if (!touch) return;
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current = {
          x: touch.clientX - rect.left,
          y: touch.clientY - rect.top,
        };
      }}
      onTouchMove={(e) => {
        const touch = e.touches[0];
        if (!touch) return;
        const rect = e.currentTarget.getBoundingClientRect();
        pointerRef.current = {
          x: touch.clientX - rect.left,
          y: touch.clientY - rect.top,
        };
      }}
    >
      {/* FULL-SCREEN CAMERA STAGE */}
      <div className="relative flex-1 overflow-hidden bg-black">
        <video
          ref={videoRef}
          autoPlay
          muted
          playsInline
          className={`h-full w-full object-cover ${
            facingMode === "user" ? "-scale-x-100" : ""
          }`}
        />

        {/* Full-screen VFX + Skeleton Canvas */}
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 h-full w-full"
        />

        {/* Top-left minimal back + status HUD */}
        <div className="absolute left-3 top-4 z-20 flex max-w-[calc(100%-5rem)] flex-wrap items-center gap-2 sm:left-5 sm:top-5 sm:gap-3">
          <Link
            href={mode === "ambiente" ? "/ambiente" : mode === "entrambi" ? "/entrambi" : "/potere"}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/60 px-3 py-1.5 text-xs font-medium text-white backdrop-blur-md transition hover:bg-black/80 sm:px-4 sm:py-2"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Torna al Menu</span>
            <span className="sm:hidden">Menu</span>
          </Link>

          <button
            type="button"
            onClick={() =>
              setFacingMode((m) => (m === "user" ? "environment" : "user"))
            }
            aria-label="Cambia fotocamera frontale/posteriore"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/60 px-3 py-1.5 text-xs text-slate-200 backdrop-blur-md transition hover:bg-black/80 sm:px-3.5 sm:py-2"
          >
            <SwitchCamera className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">
              {facingMode === "user" ? "Frontale" : "Posteriore"}
            </span>
          </button>

          <div
            className="inline-flex items-center gap-2 rounded-full border bg-black/60 px-3.5 py-2 text-xs font-medium backdrop-blur-md"
            style={{ borderColor: `${accent}66`, color: accent }}
          >
            <Camera className="h-3.5 w-3.5" />
            {camStatus === "active"
              ? "Camera Live + Tracking"
              : camStatus === "init"
                ? "Avvio fotocamera..."
                : "Modalità Cursore (Webcam offline)"}
          </div>

          <button
            type="button"
            onClick={() => setShowSkeleton((s) => !s)}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/60 px-3.5 py-2 text-xs text-slate-200 backdrop-blur-md transition hover:bg-black/80"
          >
            {showSkeleton ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            Scheletro
          </button>

          <button
            type="button"
            onClick={() => setShowRegions((r) => !r)}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs backdrop-blur-md transition ${
              showRegions
                ? "border-cyan-400/70 bg-cyan-500/25 text-cyan-100"
                : "border-white/15 bg-black/60 text-slate-200 hover:bg-black/80"
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            Debug Regioni
          </button>
        </div>

        {/* Camera error hint */}
        {camError && (
          <div className="absolute bottom-6 left-6 z-20 max-w-md rounded-2xl border border-amber-400/40 bg-black/75 px-4 py-3 text-xs text-amber-200 backdrop-blur-md">
            {camError}
          </div>
        )}

        {/* Ability Burst Banner */}
        {burstLabel && (
          <div
            className="pointer-events-none absolute left-1/2 top-20 z-30 -translate-x-1/2 rounded-full border px-6 py-2 text-sm font-bold uppercase tracking-widest text-white shadow-2xl backdrop-blur-md"
            style={{
              borderColor: accent,
              backgroundColor: `${accent}33`,
              boxShadow: `0 0 32px ${accent}`,
            }}
          >
            {burstLabel}
          </div>
        )}

        {/* Teleport Gate Overlay right over the camera if place is locked */}
        {activePlace && placeLocked && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-6 backdrop-blur-[2px]">
            <div
              className="w-full max-w-md rounded-3xl border bg-slate-950/85 p-7 text-center shadow-2xl backdrop-blur-xl"
              style={{ borderColor: `${activePlace.primaryHex}66` }}
            >
              <div
                className="mx-auto inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-widest"
                style={{
                  borderColor: `${activePlace.primaryHex}66`,
                  color: activePlace.primaryHex,
                }}
              >
                <Lock className="h-3.5 w-3.5" />
                Gate {activePlace.name}
              </div>
              <h2 className="mt-3 text-xl font-bold text-white">
                {activePlace.gestureLabel}
              </h2>
              <p className="mt-1.5 text-xs text-slate-300">
                {activePlace.gestureInstruction}
              </p>

              <div className="my-5 flex items-center justify-center">
                <div
                  className="flex h-20 w-20 items-center justify-center rounded-full border-4 text-lg font-bold text-white"
                  style={{
                    borderColor: activePlace.primaryHex,
                    boxShadow: `0 0 24px ${activePlace.primaryHex}66`,
                  }}
                >
                  {gateProgress}%
                </div>
              </div>

              <button
                type="button"
                onClick={handleSimulateGate}
                disabled={simulatingGate}
                className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-semibold text-white transition hover:brightness-110"
                style={{
                  borderColor: activePlace.primaryHex,
                  backgroundColor: `${activePlace.primaryHex}33`,
                }}
              >
                <Play className="h-3.5 w-3.5" />
                {simulatingGate ? "Apertura varco..." : "Simula movimento (1s)"}
              </button>
            </div>
          </div>
        )}

        {/* Bottom-left active ability hint */}
        {activePower && !placeLocked && (
          <div className="absolute bottom-6 left-6 z-20 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => triggerBurst()}
              className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-lg backdrop-blur-md transition hover:scale-105"
              style={{
                borderColor: activePower.primaryHex,
                backgroundColor: `${activePower.primaryHex}33`,
                boxShadow: `0 0 24px ${activePower.glowRgba}`,
              }}
            >
              <Zap className="h-4 w-4" />
              Scatena {activePower.name}
            </button>
            <span className="rounded-full border border-white/10 bg-black/60 px-3.5 py-2 text-[11px] text-slate-300 backdrop-blur-md">
              Avvicina i polsi davanti alla camera per l&apos;esplosione
            </span>
          </div>
        )}
      </div>

      {/* TOP-RIGHT HAMBURGER TOGGLE BUTTON */}
      <button
        type="button"
        onClick={() => setPanelOpen((o) => !o)}
        aria-label={panelOpen ? "Chiudi pannello" : "Apri pannello poteri e ambienti"}
        className="fixed right-5 top-5 z-40 flex h-11 w-11 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white shadow-xl backdrop-blur-md transition hover:scale-105 hover:bg-black/90"
        style={{
          borderColor: `${accent}88`,
          boxShadow: `0 0 20px ${accent}44`,
        }}
      >
        {panelOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </button>

      {/* RIGHT SIDEBAR (SLIDE-OVER HAMBURGER DRAWER): SWITCH POWER OR ENVIRONMENT */}
      <aside
        className={`fixed inset-y-0 right-0 z-30 flex w-72 flex-col justify-between overflow-y-auto border-l border-white/10 bg-[#060914]/92 p-5 pt-20 backdrop-blur-xl transition-transform duration-300 ease-out sm:w-80 ${
          panelOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="space-y-6">
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.25em] text-slate-400">
              Aura Nexus • Camera Live
            </p>
            <h1 className="mt-1 text-lg font-bold text-white">
              {activePower && activePlace
                ? `${activePower.name} × ${activePlace.name}`
                : activePower
                  ? `Potere: ${activePower.name}`
                  : activePlace
                    ? `Ambiente: ${activePlace.name}`
                    : "Selettore Live"}
            </h1>
          </div>

          {/* Switch Potere */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-sky-400">
              <Flame className="h-3.5 w-3.5" />
              Cambia Potere
            </div>
            <div className="grid grid-cols-1 gap-2">
              {POWERS.map((p) => {
                const isSelected = activePower?.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handleSelectPower(p.id)}
                    className="flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-all"
                    style={{
                      borderColor: isSelected ? p.primaryHex : "rgba(255,255,255,0.1)",
                      backgroundColor: isSelected ? `${p.primaryHex}24` : "rgba(255,255,255,0.03)",
                      color: isSelected ? "#ffffff" : "#cbd5e1",
                      boxShadow: isSelected ? `0 0 18px ${p.glowRgba}` : "none",
                    }}
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: p.primaryHex }}
                      />
                      {p.name}
                    </span>
                    <span className="text-[10px] text-slate-400">{p.epithet}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Switch Ambiente */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-emerald-400">
              <Globe className="h-3.5 w-3.5" />
              Cambia Ambiente
            </div>
            <div className="grid grid-cols-1 gap-2">
              {PLACES.map((pl) => {
                const isSelected = activePlace?.id === pl.id;
                const unlocked = isPlaceUnlocked(pl.id);
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => handleSelectPlace(pl.id)}
                    className="flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-all"
                    style={{
                      borderColor: isSelected ? pl.primaryHex : "rgba(255,255,255,0.1)",
                      backgroundColor: isSelected ? `${pl.primaryHex}24` : "rgba(255,255,255,0.03)",
                      color: isSelected ? "#ffffff" : "#cbd5e1",
                    }}
                  >
                    <span className="flex items-center gap-2">
                      {unlocked ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Lock className="h-3.5 w-3.5 text-slate-500" />
                      )}
                      {pl.name}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {teleportCounts[pl.id] ?? 0}x
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="mt-6 space-y-3 border-t border-white/10 pt-4 text-[11px] text-slate-400">
          <div className="flex items-center justify-between">
            <span className="font-mono text-slate-300">
              {fps > 0 ? `${fps} FPS` : "-- FPS"} • Conf: {trackingConfidence}%
            </span>
            <button
              type="button"
              onClick={() => setSmoothingEnabled((s) => !s)}
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition ${
                smoothingEnabled
                  ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                  : "border-white/15 bg-white/5 text-slate-400"
              }`}
            >
              One Euro: {smoothingEnabled ? "ON" : "OFF"}
            </button>
          </div>
          <div className="flex items-center gap-1.5 text-purple-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>MediaPipe Full (GPU) • 60fps target</span>
          </div>
        </div>
      </aside>
    </div>
  );
}
