"use client";

import { useEffect, useState } from "react";

/** Reloj que avanza cada `ms`. Arranca con la hora del servidor para que SSR y
 *  el primer render del cliente coincidan (sin hydration mismatch). */
export function useNow(serverNow: number, ms = 1000): Date {
  const [now, setNow] = useState<Date>(() => new Date(serverNow));
  useEffect(() => {
    setNow(new Date());
    const i = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(i);
  }, [ms]);
  return now;
}
