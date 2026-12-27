"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  FLAGS,
  type FlagId,
  isValidPlace,
  isValidPower,
  type PlaceId,
  PLACES,
  type PowerId,
} from "@/lib/catalog";
import type { PoseLandmark, WristPositions } from "@/lib/gestures";

export type TrackingStatus =
  | "idle"
  | "initializing"
  | "active"
  | "denied"
  | "unavailable";

export interface TrackingState {
  enabled: boolean;
  status: TrackingStatus;
  error: string | null;
  landmarks: PoseLandmark[] | null;
  wrists: WristPositions;
}

interface ExperienceContextValue {
  activeFlag: FlagId;
  setActiveFlag: (flag: FlagId, navigate?: boolean) => void;
  cycleFlagByScroll: (direction: 1 | -1) => void;
  selectedPower: PowerId | null;
  setSelectedPower: (power: PowerId | null) => void;
  selectedPlace: PlaceId | null;
  setSelectedPlace: (place: PlaceId | null) => void;
  unlockedPlaces: Record<string, boolean>;
  isPlaceUnlocked: (place: PlaceId) => boolean;
  completeTeleport: (place: PlaceId, mode?: "webcam" | "simulated") => Promise<void>;
  resetTeleport: (place: PlaceId) => void;
  teleportCounts: Record<string, number>;
  tracking: TrackingState;
  setTrackingEnabled: (enabled: boolean) => void;
  updateTracking: (patch: Partial<TrackingState>) => void;
}

const ExperienceContext = createContext<ExperienceContextValue | null>(null);

const STORAGE_KEY_COUNTS = "aura_nexus_teleport_counts_v1";

function deriveFromPathname(pathname: string): {
  flag: FlagId;
  power: PowerId | null;
  place: PlaceId | null;
} {
  const segments = pathname.split("/").filter(Boolean);
  if (segments.length === 0) {
    return { flag: "potere", power: null, place: null };
  }

  const root = segments[0].toLowerCase();
  if (root === "potere") {
    const p = segments[1]?.toLowerCase();
    return {
      flag: "potere",
      power: p && isValidPower(p) ? p : null,
      place: null,
    };
  }
  if (root === "ambiente") {
    const l = segments[1]?.toLowerCase();
    return {
      flag: "ambiente",
      power: null,
      place: l && isValidPlace(l) ? l : null,
    };
  }
  if (root === "entrambi") {
    const p = segments[1]?.toLowerCase();
    const l = segments[2]?.toLowerCase();
    return {
      flag: "entrambi",
      power: p && isValidPower(p) ? p : null,
      place: l && isValidPlace(l) ? l : null,
    };
  }

  return { flag: "potere", power: null, place: null };
}

export function ExperienceProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const initial = useMemo(() => deriveFromPathname(pathname), [pathname]);

  const [activeFlag, setActiveFlagState] = useState<FlagId>(initial.flag);
  const [selectedPower, setSelectedPower] = useState<PowerId | null>(initial.power);
  const [selectedPlace, setSelectedPlace] = useState<PlaceId | null>(initial.place);
  const [unlockedPlaces, setUnlockedPlaces] = useState<Record<string, boolean>>({});
  const [teleportCounts, setTeleportCounts] = useState<Record<string, number>>(() =>
    Object.fromEntries(PLACES.map((p) => [p.id, 0]))
  );

  const [tracking, setTracking] = useState<TrackingState>({
    enabled: false,
    status: "idle",
    error: null,
    landmarks: null,
    wrists: { left: null, right: null },
  });

  // Sync dynamic routes as source of truth
  useEffect(() => {
    const derived = deriveFromPathname(pathname);
    setActiveFlagState(derived.flag);
    if (derived.power) {
      setSelectedPower(derived.power);
    }
    if (derived.place) {
      setSelectedPlace(derived.place);
    }
  }, [pathname]);

  // Hydrate teleport counts from localStorage + API
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_COUNTS);
      if (saved) {
        const parsed = JSON.parse(saved) as Record<string, number>;
        setTeleportCounts((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      // ignore storage errors
    }

    fetch("/api/teleports")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { counts?: Record<string, number> } | null) => {
        if (data?.counts) {
          setTeleportCounts((prev) => {
            const merged: Record<string, number> = { ...prev };
            for (const [k, v] of Object.entries(data.counts!)) {
              merged[k] = Math.max(merged[k] ?? 0, v);
            }
            return merged;
          });
        }
      })
      .catch(() => {
        // offline or dev restart
      });
  }, []);

  const setActiveFlag = useCallback(
    (flag: FlagId, navigate = true) => {
      setActiveFlagState(flag);
      if (!navigate) return;

      if (flag === "potere") {
        router.push(selectedPower ? `/potere/${selectedPower}` : "/potere");
      } else if (flag === "ambiente") {
        router.push(selectedPlace ? `/ambiente/${selectedPlace}` : "/ambiente");
      } else {
        if (selectedPower && selectedPlace) {
          router.push(`/entrambi/${selectedPower}/${selectedPlace}`);
        } else {
          router.push("/entrambi");
        }
      }
    },
    [router, selectedPlace, selectedPower]
  );

  const cycleFlagByScroll = useCallback(
    (direction: 1 | -1) => {
      const order: FlagId[] = FLAGS.map((f) => f.id);
      const currentIndex = order.indexOf(activeFlag);
      const nextIndex = (currentIndex + direction + order.length) % order.length;
      setActiveFlag(order[nextIndex], true);
    },
    [activeFlag, setActiveFlag]
  );

  const isPlaceUnlocked = useCallback(
    (place: PlaceId) => Boolean(unlockedPlaces[place]),
    [unlockedPlaces]
  );

  const completeTeleport = useCallback(
    async (place: PlaceId, mode: "webcam" | "simulated" = "webcam") => {
      setUnlockedPlaces((prev) => ({ ...prev, [place]: true }));
      setSelectedPlace(place);

      setTeleportCounts((prev) => {
        const next = { ...prev, [place]: (prev[place] ?? 0) + 1 };
        try {
          localStorage.setItem(STORAGE_KEY_COUNTS, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });

      try {
        await fetch("/api/teleports", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ place, mode }),
        });
      } catch {
        // local state already updated
      }
    },
    []
  );

  const resetTeleport = useCallback((place: PlaceId) => {
    setUnlockedPlaces((prev) => ({ ...prev, [place]: false }));
  }, []);

  const setTrackingEnabled = useCallback((enabled: boolean) => {
    setTracking((prev) => ({
      ...prev,
      enabled,
      status: enabled ? "initializing" : "idle",
      error: enabled ? null : prev.error,
      landmarks: enabled ? prev.landmarks : null,
      wrists: enabled ? prev.wrists : { left: null, right: null },
    }));
  }, []);

  const updateTracking = useCallback((patch: Partial<TrackingState>) => {
    setTracking((prev) => ({ ...prev, ...patch }));
  }, []);

  const value = useMemo<ExperienceContextValue>(
    () => ({
      activeFlag,
      setActiveFlag,
      cycleFlagByScroll,
      selectedPower,
      setSelectedPower,
      selectedPlace,
      setSelectedPlace,
      unlockedPlaces,
      isPlaceUnlocked,
      completeTeleport,
      resetTeleport,
      teleportCounts,
      tracking,
      setTrackingEnabled,
      updateTracking,
    }),
    [
      activeFlag,
      setActiveFlag,
      cycleFlagByScroll,
      selectedPower,
      selectedPlace,
      unlockedPlaces,
      isPlaceUnlocked,
      completeTeleport,
      resetTeleport,
      teleportCounts,
      tracking,
      setTrackingEnabled,
      updateTracking,
    ]
  );

  return (
    <ExperienceContext.Provider value={value}>
      {children}
    </ExperienceContext.Provider>
  );
}

export function useExperience() {
  const ctx = useContext(ExperienceContext);
  if (!ctx) {
    throw new Error("useExperience must be used inside ExperienceProvider");
  }
  return ctx;
}
