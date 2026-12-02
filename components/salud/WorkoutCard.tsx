"use client";

import { useEffect, useState } from "react";
import type { HabitEntry, WorkoutExercise } from "@/lib/types";
import { isoWeekdayYmd } from "@/lib/dates";
import { DOW_LONG, DOW_SHORT, WORKOUT_DAYS, nextWorkout, postSalud } from "@/lib/rutina";

interface Props {
  workout: WorkoutExercise[];
  habits: HabitEntry[];
  today: string;
  onChanged: () => void;
}

// Rutina de entrenamiento (L · X · V): tarjeta de consulta rápida + modal con el detalle.
export default function WorkoutCard({ workout, habits, today, onChanged }: Props) {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const wd = isoWeekdayYmd(today);
  const isWorkoutDay = WORKOUT_DAYS.includes(wd);
  const doneToday = habits.find((h) => h.day === today)?.exercise ?? false;
  const next = nextWorkout(today);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  // Marca el entreno de hoy: "Ejercicio = Sí" en el tracker y ENTRENAMIENTO en el horario.
  const markDone = async () => {
    setSaving(true);
    try {
      await Promise.all([
        postSalud({ action: "save_habit", day: today, exercise: true }),
        postSalud({ action: "toggle_routine", id: "entreno", checked: true }),
      ]);
      onChanged();
      setOpen(false);
    } catch {
      /* se ve en el siguiente refetch */
    } finally {
      setSaving(false);
    }
  };

  const status = doneToday
    ? "✓ HECHO HOY"
    : isWorkoutDay
      ? "HOY TOCA"
      : `PRÓXIMO: ${next.offset === 1 ? "MAÑANA" : DOW_LONG[next.weekday - 1].toUpperCase()}`;

  return (
    <>
      <section id="entreno" className="card" data-cat="habits" style={{ gridArea: "train" }}>
        <div className="card-head">
          <div className="card-title">
            <span className="pill"></span> Entrenamiento <span className="num">· L · X · V</span>
          </div>
          <div className="card-actions">
            <span className={`train-status${doneToday ? " done" : isWorkoutDay ? " today" : ""}`}>{status}</span>
          </div>
        </div>

        <div className="train-week">
          {DOW_SHORT.map((d, i) => (
            <span
              key={d}
              className={`tw-day${WORKOUT_DAYS.includes(i + 1) ? " on" : ""}${i + 1 === wd ? " today" : ""}`}
            >
              {d}
            </span>
          ))}
        </div>

        <div className="train-list">
          {workout.map((x) => (
            <div className="train-row" key={x.id}>
              <span className="tr-name">{x.name}</span>
              <span className="tr-sets">
                {x.sets}×{x.reps.replace(/ reps$/, "")}
              </span>
            </div>
          ))}
        </div>

        <div className="pomo-buttons">
          <button className="btn" type="button" onClick={() => setOpen(true)}>
            Ver rutina
          </button>
          {!doneToday && (
            <button className="btn primary" type="button" onClick={markDone} disabled={saving}>
              Entreno hecho
            </button>
          )}
        </div>
      </section>

      {open && (
        <div className="modal-backdrop" onClick={() => setOpen(false)}>
          <div className="modal card" data-cat="habits" role="dialog" aria-modal="true" aria-label="Rutina de entrenamiento" onClick={(e) => e.stopPropagation()}>
            <div className="card-head">
              <div className="card-title">
                <span className="pill"></span> Rutina de entrenamiento <span className="num">· lunes, miércoles y viernes</span>
              </div>
              <button className="ico-btn" type="button" onClick={() => setOpen(false)} aria-label="Cerrar">
                ×
              </button>
            </div>
            <ol className="modal-ex">
              {workout.map((x, i) => (
                <li key={x.id}>
                  <span className="mx-n">{i + 1}</span>
                  <div>
                    <div className="mx-name">{x.name}</div>
                    {x.note && <div className="mx-note">{x.note}</div>}
                  </div>
                  <div className="mx-sets">
                    <b>{x.sets}</b> series · {x.reps}
                  </div>
                </li>
              ))}
            </ol>
            <div className="pomo-buttons">
              <button className="btn" type="button" onClick={() => setOpen(false)}>
                Cerrar
              </button>
              {!doneToday && (
                <button className="btn primary" type="button" onClick={markDone} disabled={saving}>
                  Marcar entreno de hoy como hecho
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
