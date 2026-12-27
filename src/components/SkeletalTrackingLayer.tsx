"use client";

import React, { useEffect, useRef } from "react";
import { Camera, CameraOff, Activity } from "lucide-react";
import { useExperience } from "@/store/experience";
import { extractWrists, type PoseLandmark } from "@/lib/gestures";
import { getFlagById } from "@/lib/catalog";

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

export function SkeletalTrackingLayer() {
  const { tracking, setTrackingEnabled, updateTracking, activeFlag } =
    useExperience();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rafRef = useRef<number | null>(null);
  const flag = getFlagById(activeFlag);

  useEffect(() => {
    if (!tracking.enabled) {
      return;
    }

    let cancelled = false;
    let stream: MediaStream | null = null;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let landmarker: any = null;

    async function start() {
      try {
        updateTracking({ status: "initializing", error: null });

        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          updateTracking({
            status: "unavailable",
            error: "Webcam non disponibile in questo browser.",
          });
          return;
        }

        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 320, height: 240, facingMode: "user" },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();

        const vision = await import("@mediapipe/tasks-vision");
        const fileset = await vision.FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm"
        );
        landmarker = await vision.PoseLandmarker.createFromOptions(fileset, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numPoses: 1,
        });

        if (cancelled) return;
        updateTracking({ status: "active", error: null });

        let lastTime = -1;
        const loop = () => {
          if (cancelled) return;
          const vid = videoRef.current;
          const canvas = canvasRef.current;
          if (vid && vid.readyState >= 2 && landmarker) {
            const now = performance.now();
            if (now !== lastTime) {
              lastTime = now;
              const result = landmarker.detectForVideo(vid, now);
              const rawLandmarks: PoseLandmark[] | null =
                result?.landmarks?.[0] ?? null;

              updateTracking({
                landmarks: rawLandmarks,
                wrists: extractWrists(rawLandmarks),
              });

              if (canvas) {
                const ctx = canvas.getContext("2d");
                if (ctx) {
                  ctx.clearRect(0, 0, canvas.width, canvas.height);
                  if (rawLandmarks) {
                    ctx.strokeStyle = flag.accentHex;
                    ctx.lineWidth = 2;
                    for (const [a, b] of POSE_CONNECTIONS) {
                      const la = rawLandmarks[a];
                      const lb = rawLandmarks[b];
                      if (!la || !lb) continue;
                      ctx.beginPath();
                      ctx.moveTo((1 - la.x) * canvas.width, la.y * canvas.height);
                      ctx.lineTo((1 - lb.x) * canvas.width, lb.y * canvas.height);
                      ctx.stroke();
                    }
                    ctx.fillStyle = "#ffffff";
                    for (const idx of [11, 12, 13, 14, 15, 16, 23, 24]) {
                      const lm = rawLandmarks[idx];
                      if (!lm) continue;
                      ctx.beginPath();
                      ctx.arc(
                        (1 - lm.x) * canvas.width,
                        lm.y * canvas.height,
                        3,
                        0,
                        Math.PI * 2
                      );
                      ctx.fill();
                    }
                  }
                }
              }
            }
          }
          rafRef.current = requestAnimationFrame(loop);
        };

        rafRef.current = requestAnimationFrame(loop);
      } catch (err) {
        if (cancelled) return;
        const msg =
          err instanceof Error ? err.message : "Errore avvio webcam";
        updateTracking({
          status: msg.toLowerCase().includes("denied")
            ? "denied"
            : "unavailable",
          error:
            "Webcam non rilevata o permesso negato. Puoi usare il pulsante 'Simula movimento' nei gate.",
        });
      }
    }

    start();

    return () => {
      cancelled = true;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (stream) stream.getTracks().forEach((t) => t.stop());
      if (landmarker && typeof landmarker.close === "function") {
        landmarker.close();
      }
    };
  }, [tracking.enabled, flag.accentHex, updateTracking]);

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
      {tracking.enabled && (
        <div
          className="relative h-32 w-44 overflow-hidden rounded-xl border bg-slate-950/90 shadow-2xl backdrop-blur-md"
          style={{
            borderColor: `${flag.accentHex}66`,
            boxShadow: `0 0 24px ${flag.glowRgba}`,
          }}
        >
          <video
            ref={videoRef}
            muted
            playsInline
            className="h-full w-full -scale-x-100 object-cover opacity-55"
          />
          <canvas
            ref={canvasRef}
            width={176}
            height={128}
            className="pointer-events-none absolute inset-0 h-full w-full"
          />
          <div className="absolute left-2 top-2 flex items-center gap-1.5 rounded-full bg-black/70 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wider text-slate-200">
            <Activity
              className="h-3 w-3 animate-pulse"
              style={{ color: flag.accentHex }}
            />
            {tracking.status === "active"
              ? "Pose Live"
              : tracking.status === "initializing"
                ? "Avvio..."
                : "Offline"}
          </div>
          {tracking.error && (
            <div className="absolute inset-x-0 bottom-0 bg-black/85 p-1.5 text-[10px] leading-tight text-amber-300">
              {tracking.error}
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        onClick={() => setTrackingEnabled(!tracking.enabled)}
        className="flex items-center gap-2 rounded-full border border-white/15 bg-slate-950/85 px-3.5 py-2 text-xs font-medium text-slate-100 shadow-lg backdrop-blur-md transition hover:border-white/35 hover:bg-slate-900"
        style={{
          boxShadow: tracking.enabled ? `0 0 18px ${flag.glowRgba}` : undefined,
        }}
      >
        {tracking.enabled ? (
          <>
            <Camera className="h-3.5 w-3.5 text-emerald-400" />
            <span>Skeletal Tracking: ON</span>
          </>
        ) : (
          <>
            <CameraOff className="h-3.5 w-3.5 text-slate-400" />
            <span>Attiva Webcam Tracking</span>
          </>
        )}
      </button>
    </div>
  );
}
