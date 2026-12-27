"use client";

import React, { useEffect, useRef, useState } from "react";
import { Lock, Radio, Play, CheckCircle2, Camera } from "lucide-react";
import type { PlaceDefinition } from "@/lib/catalog";
import { detectGesture } from "@/lib/gestures";
import { useExperience } from "@/store/experience";

interface TeleportGateProps {
  place: PlaceDefinition;
}

const HOLD_DURATION_MS = 1000;

export function TeleportGate({ place }: TeleportGateProps) {
  const { tracking, setTrackingEnabled, completeTeleport } = useExperience();
  const [progress, setProgress] = useState(0);
  const [simulating, setSimulating] = useState(false);
  const [unlockedFlash, setUnlockedFlash] = useState(false);

  const holdStartRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  // Real-time webcam gesture recognition loop
  useEffect(() => {
    if (simulating || completedRef.current) return;

    const matched = detectGesture(tracking.landmarks, place.gestureId);
    if (matched) {
      if (holdStartRef.current === null) {
        holdStartRef.current = performance.now();
      }
      const elapsed = performance.now() - holdStartRef.current;
      const pct = Math.min(100, Math.round((elapsed / HOLD_DURATION_MS) * 100));
      setProgress(pct);

      if (elapsed >= HOLD_DURATION_MS && !completedRef.current) {
        completedRef.current = true;
        setUnlockedFlash(true);
        void completeTeleport(place.id, "webcam");
      }
    } else {
      holdStartRef.current = null;
      setProgress(0);
    }
  }, [tracking.landmarks, place.gestureId, place.id, simulating, completeTeleport]);

  // Simulated 1-second gesture hold for testing without webcam
  const handleSimulate = () => {
    if (simulating || completedRef.current) return;
    setSimulating(true);
    const start = performance.now();

    const step = () => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, Math.round((elapsed / HOLD_DURATION_MS) * 100));
      setProgress(pct);
      if (elapsed < HOLD_DURATION_MS) {
        requestAnimationFrame(step);
      } else {
        completedRef.current = true;
        setUnlockedFlash(true);
        void completeTeleport(place.id, "simulated");
      }
    };
    requestAnimationFrame(step);
  };

  const circumference = 2 * Math.PI * 54;
  const strokeDashoffset = circumference * (1 - progress / 100);

  return (
    <div
      className="relative overflow-hidden rounded-3xl border bg-slate-950/85 p-8 backdrop-blur-xl sm:p-10"
      style={{
        borderColor: `${place.primaryHex}55`,
        boxShadow: `0 0 50px ${place.primaryHex}22, inset 0 0 60px ${place.primaryHex}14`,
      }}
    >
      <div className="flex flex-col items-center text-center">
        <div
          className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1 text-xs font-semibold uppercase tracking-[0.2em]"
          style={{
            borderColor: `${place.primaryHex}66`,
            color: place.primaryHex,
            backgroundColor: `${place.primaryHex}18`,
          }}
        >
          <Lock className="h-3.5 w-3.5" />
          Gate di Teletrasporto • {place.name}
        </div>

        <h2 className="mt-4 text-2xl font-bold text-white sm:text-3xl">
          Movimento richiesto: {place.gestureLabel}
        </h2>
        <p className="mt-2 max-w-xl text-sm text-slate-300">
          {place.gestureInstruction}
        </p>

        {/* Circular Holographic Progress Ring */}
        <div className="relative my-8 flex h-36 w-36 items-center justify-center">
          <svg className="h-full w-full -rotate-90" viewBox="0 0 128 128">
            <circle
              cx="64"
              cy="64"
              r="54"
              fill="none"
              stroke="rgba(255,255,255,0.1)"
              strokeWidth="6"
            />
            <circle
              cx="64"
              cy="64"
              r="54"
              fill="none"
              stroke={place.primaryHex}
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-75"
              style={{
                filter: `drop-shadow(0 0 10px ${place.primaryHex})`,
              }}
            />
          </svg>
          <div className="absolute flex flex-col items-center">
            {unlockedFlash ? (
              <CheckCircle2
                className="h-9 w-9"
                style={{ color: place.primaryHex }}
              />
            ) : (
              <>
                <span className="text-2xl font-bold text-white">{progress}%</span>
                <span className="text-[10px] uppercase tracking-widest text-slate-400">
                  {simulating
                    ? "Teletrasporto..."
                    : tracking.status === "active"
                      ? "In ascolto"
                      : "In attesa"}
                </span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3">
          {!tracking.enabled && (
            <button
              type="button"
              onClick={() => setTrackingEnabled(true)}
              className="inline-flex items-center gap-2 rounded-full border border-cyan-400/50 bg-cyan-500/15 px-5 py-2.5 text-sm font-medium text-cyan-200 transition hover:bg-cyan-500/25"
            >
              <Camera className="h-4 w-4" />
              Attiva Webcam Reale
            </button>
          )}

          <button
            type="button"
            onClick={handleSimulate}
            disabled={simulating}
            className="inline-flex items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold text-white transition hover:brightness-110 disabled:opacity-60"
            style={{
              borderColor: place.primaryHex,
              backgroundColor: `${place.primaryHex}33`,
              boxShadow: `0 0 24px ${place.primaryHex}44`,
            }}
          >
            <Play className="h-4 w-4" />
            {simulating ? "Apertura varco..." : "Simula movimento"}
          </button>
        </div>

        <p className="mt-5 flex items-center gap-1.5 text-xs text-slate-400">
          <Radio className="h-3.5 w-3.5" style={{ color: place.primaryHex }} />
          Il contenuto di {place.realm} resta bloccato finché il gesto non viene completato.
        </p>
      </div>
    </div>
  );
}
