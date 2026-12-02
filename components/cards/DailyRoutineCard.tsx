"use client";

import { useEffect, useState } from "react";
import type { RoutineCheck, RoutineItem } from "@/lib/types";
import { addDaysYmd, isoWeekdayYmd } from "@/lib/dates";
import { DOW_SHORT, currentRoutineId, postSalud, routineDay } from "@/lib/rutina";

interface Props {
  routine: RoutineItem[];
  checks: RoutineCheck[];
  now: Date;
  onChanged: () => void;
}

// Horario diario como checklist. Cada día (a partir de las 05:00) empieza vacío;
// lo marcado queda guardado para ver los últimos 7 días.
export default function DailyRoutineCard({ routine, checks, now, onChanged }: Props) {
  const day = routineDay(now);
  const serverDone = new Set(checks.filter((c) => c.day === day).map((c) => c.item_id));
  // Estado optimista: lo que el usuario acaba de tocar, hasta que llegue el refetch.
  const [pending, setPending] = useState<Map<string, boolean>>(new Map());
  useEffect(() => setPending(new Map()), [checks]);

  const isDone = (id: string) => pending.get(id) ?? serverDone.has(id);
  const doneCount = routine.filter((r) => isDone(r.id)).length;
  const current = currentRoutineId(routine, now);
  const curIdx = routine.findIndex((r) => r.id === current);
  const curItem = curIdx >= 0 ? routine[curIdx] : null;
  const nextItem = routine[curIdx + 1] ?? null; // curIdx = -1 → el primero del día

  const toggle = async (id: string) => {
    const next = !isDone(id);
    setPending((m) => new Map(m).set(id, next));
    try {
      await postSalud({ action: "toggle_routine", id, checked: next });
    } catch {
      setPending((m) => {
        const n = new Map(m);
        n.delete(id);
        return n;
      });
    }
    onChanged();
  };

  const reset = async () => {
    if (!doneCount) return;
    setPending(new Map(routine.map((r) => [r.id, false])));
    await postSalud({ action: "reset_routine" }).catch(() => {});
    onChanged();
  };

  // Últimos 7 días: % de bloques cumplidos.
  const week = Array.from({ length: 7 }, (_, i) => {
    const d = addDaysYmd(day, i - 6);
    const n = d === day ? doneCount : checks.filter((c) => c.day === d).length;
    return { d, pct: routine.length ? n / routine.length : 0, wd: isoWeekdayYmd(d) };
  });

  return (
    <section id="horario" className="card" data-cat="cal" style={{ gridArea: "day" }}>
      <div className="card-head">
        <div className="card-title">
          <span className="pill"></span> Horario diario
        </div>
        <div className="card-actions">
          <span>
            <b style={{ color: "var(--fg)" }}>{doneCount}</b>/{routine.length}
          </span>
          <button className="ico-btn" type="button" onClick={reset} title="Desmarcar todo hoy" aria-label="Desmarcar todo hoy">
            ↺
          </button>
        </div>
      </div>

      {/* Solo en móvil: qué toca ahora y qué viene después, sin buscarlo en la lista. */}
      <div className="routine-now-banner" suppressHydrationWarning>
        {curItem ? (
          <>
            <span className="rnb-label">AHORA</span>
            <b>{curItem.title}</b>
            {nextItem && (
              <span className="rnb-next">
                Después: {nextItem.title} · {nextItem.time_label}
              </span>
            )}
          </>
        ) : (
          nextItem && (
            <span className="rnb-next">
              Empieza a las {nextItem.time_label}: {nextItem.title}
            </span>
          )
        )}
      </div>

      <div className="routine-progress" aria-hidden>
        <i style={{ width: `${routine.length ? (doneCount / routine.length) * 100 : 0}%` }}></i>
      </div>

      <div className="routine-list">
        {routine.map((r) => {
          const done = isDone(r.id);
          return (
            <button
              type="button"
              key={r.id}
              className={`routine-row${done ? " done" : ""}${r.id === current ? " now" : ""}`}
              onClick={() => toggle(r.id)}
              aria-pressed={done}
            >
              <span className="rr-check" aria-hidden></span>
              <span className="rr-time">{r.time_label}</span>
              <span className="rr-title">
                {r.title}
                {r.note && <em> · {r.note}</em>}
              </span>
              {r.id === current && <span className="rr-now">AHORA</span>}
            </button>
          );
        })}
      </div>

      <div className="routine-week" title="Cumplimiento de los últimos 7 días">
        {week.map((w) => (
          <div className={`rw-day${w.d === day ? " today" : ""}`} key={w.d}>
            <div className="rw-bar">
              <i style={{ height: `${Math.round(w.pct * 100)}%` }}></i>
            </div>
            <span>{DOW_SHORT[w.wd - 1]}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
