"use client";

import { useEffect, useState } from "react";
import { syncedLabel, weightView, type WeightPoint } from "@/lib/health";
import { getHealthState, subscribeHealth, type HealthState } from "@/lib/health-live";
import { useData } from "./DataProvider";

/** Peso compartido por toda la página: Garmin (foto o en vivo) + pesos anotados a mano. */
export function useHealth() {
  const { weights } = useData();
  const [hs, setHs] = useState<HealthState | null>(null);
  useEffect(() => {
    setHs(getHealthState());
    const off = subscribeHealth(setHs);
    return () => {
      off();
    };
  }, []);
  if (!hs) return null;
  const points: WeightPoint[] = [
    ...(hs.snap?.weights ?? []).map((w) => ({ ...w, source: "garmin" as const })),
    ...weights.map((w) => ({ date: w.date, kg: w.kg, source: "manual" as const, id: w.id })),
  ];
  return {
    view: weightView(points),
    points,
    source: hs.source,
    loading: hs.loading,
    error: hs.error,
    synced: hs.snap ? syncedLabel(hs.snap) : null,
  };
}
