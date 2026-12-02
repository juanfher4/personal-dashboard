"use client";

import { useCallback, useEffect, useState } from "react";
import type { RutinaData } from "@/lib/types";
import { useNow } from "@/lib/hooks/useNow";
import { todayInTz } from "@/lib/dates";
import { fmtLongDate, greetingWord } from "@/lib/format";
import { fmtEur, routineDay } from "@/lib/rutina";
import AppFrame from "../AppFrame";
import DailyRoutineCard from "./DailyRoutineCard";
import WorkoutCard from "./WorkoutCard";
import ShoppingCard from "./ShoppingCard";
import HabitsCard from "./HabitsCard";

// Página "Rutina": horario diario, entrenamiento, lista de la compra y tracker "Vicio"
// (lo que antes estaba en Notion).
export default function RutinaDashboard({ initial, serverNow }: { initial: RutinaData; serverNow: number }) {
  const [data, setData] = useState<RutinaData>(initial);
  const now = useNow(serverNow);

  const refetch = useCallback(async () => {
    try {
      const res = await fetch("/api/rutina", { cache: "no-store" });
      if (res.ok) setData((await res.json()) as RutinaData);
    } catch {
      /* offline */
    }
  }, []);

  // Refresca al volver a la pestaña (p. ej. tras usar el bot de Telegram) y cada
  // minuto, así el horario diario se resetea solo a las 05:00 con la página abierta.
  useEffect(() => {
    window.addEventListener("focus", refetch);
    const id = setInterval(refetch, 60_000);
    return () => {
      window.removeEventListener("focus", refetch);
      clearInterval(id);
    };
  }, [refetch]);

  const today = todayInTz(now);
  const rDay = routineDay(now);
  const routineDone = data.checks.filter((c) => c.day === rDay).length;
  const toBuy = data.shopping.filter((i) => i.needed).length;
  const saved = data.habits.reduce((s, h) => s + h.savings, 0);

  return (
    <AppFrame page="rutina" now={now} sourceError={data.sourceError}>
      <div className="greeting">
        <h1>
          {greetingWord(now)}{" "}
          <span className="accent">
            — Rutina ·{" "}
            <span style={{ fontFamily: "var(--mono)", color: "var(--fg)" }} suppressHydrationWarning>
              {fmtLongDate(now)}
            </span>
          </span>
        </h1>
        <div className="meta" suppressHydrationWarning>
          HORARIO <b>{routineDone}</b>/{data.routine.length} · <b>{toBuy}</b> POR COMPRAR · AHORRADO{" "}
          <b>{fmtEur(saved)}</b>
        </div>
      </div>

      <div className="grid grid-rutina">
        <DailyRoutineCard routine={data.routine} checks={data.checks} now={now} onChanged={refetch} />
        <HabitsCard habits={data.habits} today={today} onChanged={refetch} />
        <WorkoutCard workout={data.workout} habits={data.habits} today={today} onChanged={refetch} />
        <ShoppingCard items={data.shopping} onChanged={refetch} />
      </div>
    </AppFrame>
  );
}
