"use client";

import { useCallback, useEffect, useState } from "react";
import type { SaludData } from "@/lib/types";
import { useNow } from "@/lib/hooks/useNow";
import { todayInTz } from "@/lib/dates";
import { fmtLongDate, greetingWord } from "@/lib/format";
import { fmtEur } from "@/lib/rutina";
import AppFrame from "../AppFrame";
import HabitsCard from "./HabitsCard";
import WorkoutCard from "./WorkoutCard";
import ShoppingCard from "./ShoppingCard";
import MovementCard from "../cards/MovementCard";
import NutritionCard from "../cards/NutritionCard";

// Pestaña "Salud", agrupada por tema:
//   fila de arriba  → cuerpo / hábitos: Vicio · Entrenamiento · Movimiento
//   fila de abajo   → nutrición / casa: Comidas · Lista de la compra
// En el móvil va en una columna (Vicio → Compra → Entreno → Comidas → Movimiento)
// con accesos rápidos arriba.
export default function SaludDashboard({ initial, serverNow }: { initial: SaludData; serverNow: number }) {
  const [data, setData] = useState<SaludData>(initial);
  const now = useNow(serverNow);

  const refetch = useCallback(async () => {
    try {
      const res = await fetch("/api/salud", { cache: "no-store" });
      if (res.ok) setData((await res.json()) as SaludData);
    } catch {
      /* offline */
    }
  }, []);

  // Refresca al volver a la pestaña (p. ej. tras usar el bot de Telegram), y cada minuto.
  useEffect(() => {
    window.addEventListener("focus", refetch);
    const id = setInterval(refetch, 60_000);
    return () => {
      window.removeEventListener("focus", refetch);
      clearInterval(id);
    };
  }, [refetch]);

  const today = todayInTz(now);
  const toBuy = data.shopping.filter((i) => i.needed).length;
  const saved = data.habits.reduce((s, h) => s + h.savings, 0);

  return (
    <AppFrame page="salud" now={now} sourceError={data.sourceError}>
      <div className="greeting">
        <h1>
          {greetingWord(now)}{" "}
          <span className="accent">
            — Salud ·{" "}
            <span style={{ fontFamily: "var(--mono)", color: "var(--fg)" }} suppressHydrationWarning>
              {fmtLongDate(now)}
            </span>
          </span>
        </h1>
        <div className="meta" suppressHydrationWarning>
          AHORRADO <b>{fmtEur(saved)}</b> · <b>{toBuy}</b> POR COMPRAR · <b>{data.meals.length}</b> COMIDAS HOY
        </div>
      </div>

      {/* Solo en móvil: saltos rápidos a cada bloque. */}
      <nav className="quick-links" aria-label="Ir a">
        <a href="#vicio">Vicio</a>
        <a href="#compra">Compra</a>
        <a href="#entreno">Entreno</a>
        <a href="#comidas">Comidas</a>
      </nav>

      <div className="grid grid-salud">
        <HabitsCard habits={data.habits} today={today} onChanged={refetch} />
        <WorkoutCard workout={data.workout} habits={data.habits} today={today} onChanged={refetch} />
        <MovementCard movement={data.movement} onChanged={refetch} />
        <NutritionCard initialMeals={data.meals} daysLogged30={data.mealDaysLogged30} />
        <ShoppingCard items={data.shopping} onChanged={refetch} />
      </div>
    </AppFrame>
  );
}
