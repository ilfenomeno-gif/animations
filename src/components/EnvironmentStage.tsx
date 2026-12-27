"use client";

import React, { useState } from "react";
import Link from "next/link";
import { RotateCcw, Sparkles, ArrowRight, Activity } from "lucide-react";
import type { PlaceDefinition, PowerDefinition } from "@/lib/catalog";
import { useExperience } from "@/store/experience";

interface EnvironmentStageProps {
  place: PlaceDefinition;
  power?: PowerDefinition | null;
}

export function EnvironmentStage({ place, power }: EnvironmentStageProps) {
  const {
    teleportCounts,
    resetTeleport,
    selectedPower,
    tracking,
  } = useExperience();

  const [pointerPos, setPointerPos] = useState<{ x: number; y: number }>({
    x: 0.5,
    y: 0.5,
  });

  const count = teleportCounts[place.id] ?? 0;

  // In combined mode, aura follows real tracked wrists if available, otherwise pointer
  const leftAura = tracking.wrists.left ?? {
    x: Math.max(0.1, pointerPos.x - 0.12),
    y: pointerPos.y,
  };
  const rightAura = tracking.wrists.right ?? {
    x: Math.min(0.9, pointerPos.x + 0.12),
    y: pointerPos.y,
  };

  return (
    <div
      onMouseMove={(e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        setPointerPos({
          x: (e.clientX - rect.left) / rect.width,
          y: (e.clientY - rect.top) / rect.height,
        });
      }}
      className="relative min-h-[420px] overflow-hidden rounded-3xl border p-8 backdrop-blur-xl transition-all duration-700 sm:p-10"
      style={{
        background: place.bgGradient,
        borderColor: `${power ? power.primaryHex : place.primaryHex}66`,
        boxShadow: `0 0 60px ${power ? power.glowRgba : `${place.primaryHex}33`}`,
      }}
    >
      {/* Power Aura following wrists / pointer when in combined mode */}
      {power && (
        <>
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl transition-all duration-75"
            style={{
              left: `${leftAura.x * 100}%`,
              top: `${leftAura.y * 100}%`,
              background: `radial-gradient(circle, ${power.primaryHex}cc, ${power.secondaryHex}55 55%, transparent 75%)`,
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full blur-2xl transition-all duration-75"
            style={{
              left: `${rightAura.x * 100}%`,
              top: `${rightAura.y * 100}%`,
              background: `radial-gradient(circle, ${power.primaryHex}cc, ${power.secondaryHex}55 55%, transparent 75%)`,
            }}
          />
        </>
      )}

      <div className="relative z-10 flex h-full flex-col justify-between gap-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span
              className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em]"
              style={{
                borderColor: `${place.primaryHex}66`,
                color: place.primaryHex,
                backgroundColor: "rgba(4,6,13,0.65)",
              }}
            >
              Varco Sbloccato • {place.realm}
            </span>
            <h2 className="mt-3 text-3xl font-bold text-white sm:text-4xl">
              {power ? `${place.name} × ${power.name}` : place.name}
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-200">
              {place.description}
            </p>
          </div>

          <div className="rounded-2xl border border-white/15 bg-black/45 px-4 py-3 text-right backdrop-blur-md">
            <div className="text-[11px] uppercase tracking-widest text-slate-400">
              Teletrasporti registrati
            </div>
            <div
              className="mt-0.5 text-2xl font-bold"
              style={{ color: place.primaryHex }}
            >
              {count}
            </div>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl border border-white/10 bg-black/40 p-4 backdrop-blur-md">
            <div className="text-[11px] uppercase tracking-widest text-slate-400">
              Atmosfera del Reame
            </div>
            <div className="mt-1 text-sm font-medium text-slate-100">
              {place.atmosphere}
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-black/40 p-4 backdrop-blur-md">
            <div className="text-[11px] uppercase tracking-widest text-slate-400">
              {power ? "Stato Aura Polsi" : "Gesto di Apertura"}
            </div>
            <div className="mt-1 flex items-center gap-2 text-sm font-medium text-slate-100">
              <Activity
                className="h-4 w-4"
                style={{ color: power ? power.primaryHex : place.primaryHex }}
              />
              {power
                ? tracking.wrists.left || tracking.wrists.right
                  ? `Aura ${power.name} agganciata ai tuoi polsi`
                  : `Aura ${power.name} attiva (muovi il cursore o attiva la webcam)`
                : place.gestureLabel}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={() => resetTeleport(place.id)}
            className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/45 px-4 py-2 text-xs font-medium text-slate-200 transition hover:bg-black/70"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Richiudi Gate
          </button>

          {!power && (
            <Link
              href={
                selectedPower
                  ? `/entrambi/${selectedPower}/${place.id}`
                  : "/entrambi"
              }
              className="inline-flex items-center gap-2 rounded-full border border-purple-400/60 bg-purple-500/20 px-5 py-2.5 text-sm font-semibold text-purple-100 transition hover:bg-purple-500/35"
            >
              <Sparkles className="h-4 w-4" />
              {selectedPower
                ? `Apri Entrambi (${selectedPower} + ${place.name})`
                : "Combina con un Potere"}
              <ArrowRight className="h-4 w-4" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
