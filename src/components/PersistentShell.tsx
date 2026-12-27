"use client";

import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, Globe, Sparkles, Compass, ChevronDown } from "lucide-react";
import { FLAGS, type FlagId, getFlagById, getPlaceById, getPowerById } from "@/lib/catalog";
import { useExperience } from "@/store/experience";
import { SkeletalTrackingLayer } from "./SkeletalTrackingLayer";

const FLAG_ICONS: Record<FlagId, React.ReactNode> = {
  potere: <Flame className="h-4 w-4" />,
  ambiente: <Globe className="h-4 w-4" />,
  entrambi: <Sparkles className="h-4 w-4" />,
};

export function PersistentShell({ children }: { children: React.ReactNode }) {
  const {
    activeFlag,
    setActiveFlag,
    cycleFlagByScroll,
    selectedPower,
    selectedPlace,
  } = useExperience();
  const pathname = usePathname();
  const lastWheelRef = useRef<number>(0);

  const currentFlag = getFlagById(activeFlag);
  const powerObj = getPowerById(selectedPower);
  const placeObj = getPlaceById(selectedPlace);
  const activeIndex = FLAGS.findIndex((f) => f.id === activeFlag);

  const segments = pathname.split("/").filter(Boolean);
  const isImmersiveCamera =
    (segments[0] === "potere" && segments.length === 2) ||
    (segments[0] === "ambiente" && segments.length === 2) ||
    (segments[0] === "entrambi" && segments.length === 3);

  // Global scroll listener to cycle flags clockwise without reloading shell
  useEffect(() => {
    const handleWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaY) < 35) return;
      const now = Date.now();
      if (now - lastWheelRef.current < 650) return;
      lastWheelRef.current = now;
      cycleFlagByScroll(e.deltaY > 0 ? 1 : -1);
    };

    window.addEventListener("wheel", handleWheel, { passive: true });
    return () => window.removeEventListener("wheel", handleWheel);
  }, [cycleFlagByScroll]);

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#04060d] text-slate-100 selection:bg-cyan-500/30">
      {/* Cinematic holographic grid background */}
      <div className="holo-grid pointer-events-none fixed inset-0 z-0 opacity-35" />

      {/* Ambient radial glow matching active flag */}
      <div
        className="pointer-events-none fixed inset-0 z-0 transition-all duration-700"
        style={{
          background: `radial-gradient(circle at 12% 50%, ${currentFlag.glowRgba}, transparent 48%)`,
        }}
      />

      {/* Luce laterale persistente */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-y-0 left-0 z-30 w-1.5 transition-all duration-700"
        style={{
          backgroundColor: currentFlag.accentHex,
          boxShadow: `0 0 28px 6px ${currentFlag.glowRgba}, 0 0 90px 24px ${currentFlag.glowRgba}`,
        }}
      />

      {/* Top persistent HUD bar */}
      <header className="fixed inset-x-0 top-0 z-30 flex items-center justify-between border-b border-white/10 bg-[#04060d]/75 px-6 py-3 backdrop-blur-xl">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-sm font-semibold tracking-[0.22em] text-white uppercase"
        >
          <span
            className="inline-block h-2.5 w-2.5 rounded-full transition-colors duration-500"
            style={{
              backgroundColor: currentFlag.accentHex,
              boxShadow: `0 0 12px ${currentFlag.accentHex}`,
            }}
          />
          Aura Nexus
        </Link>

        <div className="hidden items-center gap-3 text-xs md:flex">
          <span className="rounded-full border border-white/10 bg-white/5 px-3 py-1 font-mono text-slate-300">
            {pathname}
          </span>
          {powerObj && (
            <span
              className="rounded-full border px-3 py-1 font-medium"
              style={{
                borderColor: `${powerObj.primaryHex}66`,
                color: powerObj.primaryHex,
                backgroundColor: `${powerObj.primaryHex}18`,
              }}
            >
              Potere: {powerObj.name}
            </span>
          )}
          {placeObj && (
            <span
              className="rounded-full border px-3 py-1 font-medium"
              style={{
                borderColor: `${placeObj.primaryHex}66`,
                color: placeObj.primaryHex,
                backgroundColor: `${placeObj.primaryHex}18`,
              }}
            >
              Luogo: {placeObj.name}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-400">
          <Compass className="h-3.5 w-3.5" style={{ color: currentFlag.accentHex }} />
          <span className="hidden sm:inline">Scorri per ruotare le bandiere</span>
          <ChevronDown className="h-3.5 w-3.5 animate-bounce" />
        </div>
      </header>

      {/* Left persistent rail: Three Flags with clockwise orbital rotation */}
      <aside
        aria-label="Navigazione Bandiere"
        className="fixed left-4 top-1/2 z-30 hidden -translate-y-1/2 lg:block"
      >
        <div className="relative h-[340px] w-60">
          {FLAGS.map((flag, idx) => {
            // Clockwise visual slot: 0 = active foreground, 1 = bottom-right, 2 = top-right
            const slot = (idx - activeIndex + FLAGS.length) % FLAGS.length;
            const isActive = slot === 0;

            const transformStyle =
              slot === 0
                ? "translate3d(0px, 118px, 0px) scale(1.04) rotate(0deg)"
                : slot === 1
                  ? "translate3d(22px, 232px, 0px) scale(0.88) rotate(3deg)"
                  : "translate3d(22px, 8px, 0px) scale(0.88) rotate(-3deg)";

            return (
              <button
                key={flag.id}
                type="button"
                onClick={() => setActiveFlag(flag.id, true)}
                data-flag={flag.id}
                data-active={isActive ? "true" : "false"}
                className="group absolute left-0 top-0 w-56 rounded-2xl border p-4 text-left backdrop-blur-xl transition-all duration-700 ease-out"
                style={{
                  transform: transformStyle,
                  zIndex: isActive ? 30 : 10,
                  opacity: isActive ? 1 : 0.52,
                  borderColor: isActive ? flag.accentHex : "rgba(255,255,255,0.12)",
                  backgroundColor: isActive
                    ? "rgba(8, 13, 28, 0.9)"
                    : "rgba(8, 13, 28, 0.55)",
                  boxShadow: isActive
                    ? `0 0 32px ${flag.glowRgba}, inset 0 0 18px ${flag.glowRgba}`
                    : "none",
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className="flex h-7 w-7 items-center justify-center rounded-lg border border-white/15"
                      style={{
                        color: flag.accentHex,
                        backgroundColor: `${flag.accentHex}1f`,
                      }}
                    >
                      {FLAG_ICONS[flag.id]}
                    </span>
                    <span className="text-sm font-semibold tracking-wide text-white">
                      {flag.label}
                    </span>
                  </div>
                  {isActive && (
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor: flag.accentHex,
                        boxShadow: `0 0 10px ${flag.accentHex}`,
                      }}
                    />
                  )}
                </div>
                <p className="mt-2 text-[11px] leading-snug text-slate-400">
                  {flag.subtitle}
                </p>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Mobile / tablet persistent flag bar */}
      <nav
        aria-label="Navigazione Bandiere Mobile"
        className="fixed inset-x-4 top-16 z-30 flex items-center justify-center gap-2 lg:hidden"
      >
        {FLAGS.map((flag) => {
          const isActive = flag.id === activeFlag;
          return (
            <button
              key={flag.id}
              type="button"
              onClick={() => setActiveFlag(flag.id, true)}
              className="flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium backdrop-blur-md transition-all"
              style={{
                borderColor: isActive ? flag.accentHex : "rgba(255,255,255,0.14)",
                backgroundColor: isActive ? `${flag.accentHex}22` : "rgba(4,6,13,0.7)",
                color: isActive ? "#ffffff" : "#94a3b8",
                boxShadow: isActive ? `0 0 16px ${flag.glowRgba}` : "none",
              }}
            >
              {FLAG_ICONS[flag.id]}
              {flag.label}
            </button>
          );
        })}
      </nav>

      {/* Main dynamic route content */}
      <main className="relative z-10 min-h-screen px-5 pb-24 pt-28 lg:pl-72 lg:pr-12 lg:pt-24">
        <div className="mx-auto max-w-5xl">{children}</div>
      </main>

      {/* Global Skeletal Tracking Layer (hidden on full-screen camera routes to avoid duplicate streams) */}
      {!isImmersiveCamera && <SkeletalTrackingLayer />}
    </div>
  );
}
