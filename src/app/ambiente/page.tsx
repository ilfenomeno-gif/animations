"use client";

import React from "react";
import Link from "next/link";
import { Lock, Unlock, ArrowRight, Sparkles } from "lucide-react";
import { PLACES } from "@/lib/catalog";
import { useExperience } from "@/store/experience";

export default function AmbientePage() {
  const { isPlaceUnlocked, teleportCounts, setSelectedPlace } = useExperience();

  return (
    <section className="space-y-8">
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold uppercase tracking-[0.25em] text-emerald-400">
          Bandiera 02 • Ambiente
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          Seleziona un Reame &amp; Apri il Varco
        </h1>
        <p className="max-w-2xl text-sm text-slate-300">
          Ogni luogo è protetto da un gate di teletrasporto che richiede un gesto
          specifico da mantenere per circa 1 secondo davanti alla webcam (oppure
          simulabile per test rapidi).
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {PLACES.map((place) => {
          const unlocked = isPlaceUnlocked(place.id);
          const count = teleportCounts[place.id] ?? 0;

          return (
            <Link
              key={place.id}
              href={`/ambiente/${place.id}`}
              onClick={() => setSelectedPlace(place.id)}
              className="group relative flex flex-col justify-between overflow-hidden rounded-3xl border border-white/12 bg-slate-950/75 p-6 backdrop-blur-xl transition-all duration-300 hover:-translate-y-1 hover:border-white/30"
              style={{
                boxShadow: `inset 0 0 40px ${place.primaryHex}18`,
              }}
            >
              <div>
                <div className="flex items-center justify-between">
                  <span
                    className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium"
                    style={{
                      borderColor: `${place.primaryHex}66`,
                      color: place.primaryHex,
                      backgroundColor: `${place.primaryHex}15`,
                    }}
                  >
                    {unlocked ? (
                      <>
                        <Unlock className="h-3 w-3" />
                        Sbloccato
                      </>
                    ) : (
                      <>
                        <Lock className="h-3 w-3" />
                        Gate attivo
                      </>
                    )}
                  </span>

                  <span className="text-xs font-mono text-slate-400">
                    {count} teletrasporti
                  </span>
                </div>

                <h2 className="mt-4 text-xl font-bold text-white">
                  {place.name}
                </h2>
                <p className="text-xs font-medium text-slate-400">
                  {place.realm}
                </p>
                <p className="mt-3 text-xs leading-relaxed text-slate-300">
                  {place.description}
                </p>
              </div>

              <div className="mt-6 flex items-center justify-between border-t border-white/10 pt-4 text-xs">
                <span className="flex items-center gap-1.5 text-slate-300">
                  <Sparkles
                    className="h-3.5 w-3.5"
                    style={{ color: place.primaryHex }}
                  />
                  {place.gestureLabel}
                </span>
                <ArrowRight className="h-4 w-4 text-slate-400 transition-transform group-hover:translate-x-1 group-hover:text-white" />
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
