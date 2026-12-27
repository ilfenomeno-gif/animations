"use client";

import React from "react";
import Link from "next/link";
import { Sparkles, ArrowRight, Zap } from "lucide-react";
import { POWERS, type PowerDefinition, type PowerId } from "@/lib/catalog";
import { useExperience } from "@/store/experience";

interface PowerYoyoStageProps {
  focusedPower?: PowerDefinition | null;
  compact?: boolean;
  onSelectPower?: (id: PowerId) => void;
}

export function PowerYoyoStage({
  focusedPower,
  compact = false,
  onSelectPower,
}: PowerYoyoStageProps) {
  const { selectedPower, setSelectedPower, selectedPlace } = useExperience();
  const activeId = focusedPower?.id ?? selectedPower;
  const activePower =
    focusedPower ?? POWERS.find((p) => p.id === activeId) ?? POWERS[0];

  return (
    <section className="space-y-8">
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.25em] text-sky-400">
          Bandiera 01 • Potere
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          {focusedPower
            ? `Focus Potere: ${focusedPower.name}`
            : "Scegli il tuo Potere Olografico"}
        </h1>
        <p className="max-w-2xl text-sm text-slate-300">
          {focusedPower
            ? focusedPower.description
            : "Uno yoyo quantistico sospeso genera i cerchi olografici dei poteri sopra di sé. Seleziona un cerchio per entrare in risonanza."}
        </p>
      </div>

      {/* Holographic Yoyo + Orbiting Power Rings */}
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden rounded-3xl border border-white/10 bg-slate-950/70 backdrop-blur-xl ${
          compact ? "py-10 px-6" : "py-14 px-6"
        }`}
        style={{
          boxShadow: `inset 0 0 80px ${activePower.glowRgba}`,
        }}
      >
        {/* Holographic Power Rings orbiting above the Yoyo */}
        <div className="relative mb-6 flex flex-wrap items-center justify-center gap-3 sm:gap-5">
          {POWERS.map((power) => {
            const isSelected = power.id === activeId;
            const ringContent = (
              <div
                className={`group relative flex h-20 w-20 flex-col items-center justify-center rounded-full border-2 bg-slate-950/80 transition-all duration-500 sm:h-24 sm:w-24 ${
                  isSelected
                    ? "scale-110 border-white"
                    : "border-white/20 opacity-75 hover:scale-105 hover:opacity-100"
                }`}
                style={{
                  borderColor: isSelected ? power.primaryHex : `${power.primaryHex}66`,
                  boxShadow: isSelected
                    ? `0 0 32px ${power.glowRgba}, inset 0 0 18px ${power.glowRgba}`
                    : `0 0 12px ${power.glowRgba}`,
                }}
              >
                <div
                  className="animate-spin-slow pointer-events-none absolute -inset-1.5 rounded-full border border-dashed opacity-60"
                  style={{ borderColor: power.primaryHex }}
                />
                <span
                  className="text-xs font-bold tracking-wider uppercase"
                  style={{ color: power.primaryHex }}
                >
                  {power.name}
                </span>
                <span className="mt-0.5 text-[10px] text-slate-400">
                  {power.frequencyHz}
                </span>
              </div>
            );

            if (onSelectPower) {
              return (
                <button
                  key={power.id}
                  type="button"
                  onClick={() => {
                    setSelectedPower(power.id);
                    onSelectPower(power.id);
                  }}
                  aria-label={`Seleziona potere ${power.name}`}
                >
                  {ringContent}
                </button>
              );
            }

            return (
              <Link
                key={power.id}
                href={`/potere/${power.id}`}
                onClick={() => setSelectedPower(power.id)}
                aria-label={`Seleziona potere ${power.name}`}
              >
                {ringContent}
              </Link>
            );
          })}
        </div>

        {/* Energy tether from rings to Yoyo */}
        <div
          className="h-10 w-0.5 opacity-80 transition-colors duration-500"
          style={{
            background: `linear-gradient(to bottom, ${activePower.primaryHex}, transparent)`,
            boxShadow: `0 0 14px ${activePower.primaryHex}`,
          }}
        />

        {/* Central Quantum Yoyo */}
        <div className="animate-yoyo-bob relative flex h-36 w-36 items-center justify-center">
          <div
            className="animate-spin-slow absolute inset-0 rounded-full border-2 border-dashed opacity-70"
            style={{ borderColor: activePower.primaryHex }}
          />
          <div
            className="animate-spin-reverse absolute inset-3 rounded-full border opacity-80"
            style={{
              borderColor: activePower.secondaryHex,
              boxShadow: `0 0 28px ${activePower.glowRgba}`,
            }}
          />
          <div
            className="relative flex h-20 w-20 flex-col items-center justify-center rounded-full border border-white/30 bg-slate-900/90 shadow-inner"
            style={{
              boxShadow: `0 0 36px ${activePower.glowRgba}, inset 0 0 20px ${activePower.glowRgba}`,
            }}
          >
            <Zap className="h-6 w-6" style={{ color: activePower.primaryHex }} />
            <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest text-white">
              Yoyo
            </span>
          </div>
        </div>

        {/* Active Power Telemetry */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-300">
          <span className="flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1">
            <Sparkles className="h-3.5 w-3.5" style={{ color: activePower.primaryHex }} />
            {activePower.epithet}
          </span>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">
            Intensità: {activePower.intensity}%
          </span>
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1">
            Frequenza: {activePower.frequencyHz}
          </span>
        </div>

        {focusedPower && !compact && (
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              href={selectedPlace ? `/ambiente/${selectedPlace}` : "/ambiente"}
              className="inline-flex items-center gap-2 rounded-full border border-emerald-400/50 bg-emerald-500/15 px-5 py-2.5 text-sm font-medium text-emerald-200 transition hover:bg-emerald-500/25"
            >
              Vai ad Ambiente
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href={
                selectedPlace
                  ? `/entrambi/${focusedPower.id}/${selectedPlace}`
                  : "/entrambi"
              }
              className="inline-flex items-center gap-2 rounded-full border border-purple-400/50 bg-purple-500/15 px-5 py-2.5 text-sm font-medium text-purple-200 transition hover:bg-purple-500/25"
            >
              Combina in Entrambi
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        )}
      </div>
    </section>
  );
}
