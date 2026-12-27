"use client";

import React from "react";
import type { PlaceDefinition, PowerDefinition } from "@/lib/catalog";
import { useExperience } from "@/store/experience";
import { TeleportGate } from "./TeleportGate";
import { EnvironmentStage } from "./EnvironmentStage";

interface PlaceGateOrStageProps {
  place: PlaceDefinition;
  power?: PowerDefinition | null;
}

export function PlaceGateOrStage({ place, power }: PlaceGateOrStageProps) {
  const { isPlaceUnlocked } = useExperience();
  const unlocked = isPlaceUnlocked(place.id);

  if (!unlocked) {
    return <TeleportGate place={place} />;
  }

  return <EnvironmentStage place={place} power={power} />;
}
