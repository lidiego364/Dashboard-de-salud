"use client";

import { useEffect, useState } from "react";
import { getCardState, subscribeCard, type CardState } from "@/lib/bbva";
import { getActivitiesState, subscribeActivities, type ActivitiesState } from "@/lib/activities";

function useStore<S>(get: () => S, subscribe: (fn: (s: S) => void) => () => unknown): S {
  const [s, setS] = useState<S>(get);
  useEffect(() => {
    setS(get());
    const off = subscribe(setS);
    return () => {
      off();
    };
  }, [get, subscribe]);
  return s;
}

/** Movimientos BBVA leídos de Gmail (solo en claude.ai). */
export const useCard = (): CardState => useStore(getCardState, subscribeCard);
/** Entrenos de Garmin de las últimas 4 semanas (solo en claude.ai). */
export const useActivities = (): ActivitiesState => useStore(getActivitiesState, subscribeActivities);
