"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Sparkles, ArrowRight } from "lucide-react";
import { PLACES, POWERS, type PlaceId, type PowerId } from "@/lib/catalog";
import { useExperience } from "@/store/experience";
import { PowerYoyoStage } from "@/components/PowerYoyoStage";

export default function EntrambiPage() {
  const router = useRouter();
  const {
    selectedPower,
    setSelectedPower,
    selectedPlace,
    setSelectedPlace,
    teleportCounts,
  } = useExperience();

  const activePower: PowerId = selectedPower ?? POWERS[0].id;
  const activePlace: PlaceId = selectedPlace ?? PLACES[0].id;

  return (
    <section className="space-y-10">
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.25em] text-purple-400">
          Bandiera 03 • Entrambi
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Selettore Combinato: Potere + Ambiente
        </h1>
        <p className="max-w-2xl text-sm text-slate-300">
          Componi i moduli di Potere e Ambiente con stato condiviso. Scegli
          entrambi e lancia l&apos;esperienza fusa con l&apos;aura agganciata ai polsi.
        </p>
      </div>

      {/* Reuses the exact PowerYoyoStage module */}
      <PowerYoyoStage
        compact
        onSelectPower={(id) => setSelectedPower(id)}
      />

      {/* Place selector */}
      <div className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-300">
          Scegli il Luogo della Fusione
        </h2>
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {PLACES.map((place) => {
            const isSelected = place.id === activePlace;
            return (
              <button
                key={place.id}
                type="button"
                onClick={() => setSelectedPlace(place.id)}
                className="rounded-2xl border p-4 text-left transition-all"
                style={{
                  borderColor: isSelected
                    ? place.primaryHex
                    : "rgba(255,255,255,0.12)",
                  backgroundColor: isSelected
                    ? `${place.primaryHex}22`
                    : "rgba(8,13,28,0.65)",
                  boxShadow: isSelected
                    ? `0 0 22px ${place.primaryHex}44`
                    : "none",
                }}
              >
                <div className="text-sm font-bold text-white">{place.name}</div>
                <div className="mt-1 text-[11px] text-slate-400">
                  {place.gestureLabel}
                </div>
                <div className="mt-2 font-mono text-[10px] text-slate-400">
                  {teleportCounts[place.id] ?? 0} teletrasporti
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Launch Fusion CTA */}
      <div className="flex justify-center pt-2">
        <button
          type="button"
          onClick={() => router.push(`/entrambi/${activePower}/${activePlace}`)}
          className="inline-flex items-center gap-2.5 rounded-full border border-purple-400/70 bg-gradient-to-r from-purple-600/80 to-fuchsia-600/80 px-7 py-3.5 text-sm font-semibold text-white shadow-[0_0_32px_rgba(192,132,252,0.45)] transition hover:brightness-110"
        >
          <Sparkles className="h-4 w-4" />
          Avvia Fusione: {activePower} + {activePlace}
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
