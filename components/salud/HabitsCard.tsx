"use client";

import { useEffect, useState } from "react";
import type { HabitEntry } from "@/lib/types";
import { addDaysYmd, isoWeekdayYmd } from "@/lib/dates";
import { CIG_BASE, DOW_LONG, fmtEur, habitSavings, postSalud, streak } from "@/lib/rutina";

interface Props {
  habits: HabitEntry[];
  today: string;
  onChanged: () => void;
}

const fmtDay = (ymd: string) =>
  new Date(`${ymd}T12:00:00`).toLocaleDateString("es-ES", { day: "2-digit", month: "2-digit", year: "2-digit" });

type Form = { day: string; alcohol: boolean; exercise: boolean; cigarettes: number };

const formFor = (habits: HabitEntry[], day: string): Form => {
  const h = habits.find((x) => x.day === day);
  return { day, alcohol: h?.alcohol ?? false, exercise: h?.exercise ?? false, cigarettes: h?.cigarettes ?? 0 };
};

// Tracker "Vicio": alcohol, ejercicio y cigarros por día, con el ahorro
// (6 - cigarros) × 0,15 € calculado en la BD, rachas e historial.
export default function HabitsCard({ habits, today, onChanged }: Props) {
  const [form, setForm] = useState<Form>(() => formFor(habits, today));
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Móvil: la tabla se pliega a 7 días ("Ver más" la despliega). En escritorio se ve entera.
  const [showAll, setShowAll] = useState(false);

  // Al llegar datos nuevos, refresca el formulario si no lo estás editando.
  useEffect(() => {
    if (!dirty) setForm((f) => formFor(habits, f.day));
  }, [habits, dirty]);

  const set = (patch: Partial<Form>) => {
    setForm((f) => ({ ...f, ...patch }));
    setDirty(true);
  };
  const pick = (day: string) => {
    setForm(formFor(habits, day));
    setDirty(false);
  };

  const total = habits.reduce((s, h) => s + h.savings, 0);
  const noAlcohol = streak(habits, today, (h) => !h.alcohol);
  const exStreak = streak(habits, today, (h) => h.exercise);
  const since30 = addDaysYmd(today, -29);
  const exDays30 = habits.filter((h) => h.day >= since30 && h.exercise).length;
  const last7 = habits.filter((h) => h.day > addDaysYmd(today, -7) && h.cigarettes != null);
  const avgCig = last7.length ? last7.reduce((s, h) => s + (h.cigarettes ?? 0), 0) / last7.length : null;

  const exists = habits.some((h) => h.day === form.day);
  const preview = habitSavings(form.cigarettes);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await postSalud({ action: "save_habit", ...form });
      setDirty(false);
      onChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (day: string) => {
    if (!window.confirm(`¿Borrar el registro del ${fmtDay(day)}?`)) return;
    await postSalud({ action: "delete_habit", day }).catch(() => {});
    if (day === form.day) setDirty(false);
    onChanged();
  };

  return (
    <section
      id="vicio"
      className={`card vicio-card${showAll ? " show-all" : ""}`}
      data-cat="inbox"
      style={{ gridArea: "vicio" }}
    >
      <div className="card-head">
        <div className="card-title">
          <span className="pill"></span> Vicio <span className="num">· {habits.length} días</span>
        </div>
        <div className="card-actions">
          <span>AHORRO = ({CIG_BASE} − CIGARROS) × 0,15 €</span>
        </div>
      </div>

      <div className="vicio-stats">
        <div className={`vs-main${total < 0 ? " neg" : ""}`}>
          <small>AHORRO TOTAL</small>
          <b>{fmtEur(total)}</b>
        </div>
        <div className="vs">
          <small>SIN ALCOHOL</small>
          <b>{noAlcohol}</b>
          <span>días seguidos</span>
        </div>
        <div className="vs">
          <small>EJERCICIO</small>
          <b>{exStreak}</b>
          <span>racha · {exDays30} en 30 d</span>
        </div>
        <div className="vs">
          <small>CIGARROS</small>
          <b>{avgCig == null ? "—" : avgCig.toLocaleString("es-ES", { maximumFractionDigits: 1 })}</b>
          <span>media 7 días</span>
        </div>
      </div>

      <form className="vicio-form" onSubmit={save}>
        <input
          className="qa-input qa-date"
          type="date"
          value={form.day}
          max={today}
          onChange={(e) => e.target.value && pick(e.target.value)}
          aria-label="Fecha"
        />
        <span className="vf-dow">{DOW_LONG[isoWeekdayYmd(form.day) - 1]}</span>
        <div className="vf-field">
          ALCOHOL
          <span className="seg">
            <button type="button" className={form.alcohol ? "on neg" : ""} onClick={() => set({ alcohol: true })}>SÍ</button>
            <button type="button" className={!form.alcohol ? "on" : ""} onClick={() => set({ alcohol: false })}>NO</button>
          </span>
        </div>
        <div className="vf-field">
          EJERCICIO
          <span className="seg">
            <button type="button" className={form.exercise ? "on pos" : ""} onClick={() => set({ exercise: true })}>SÍ</button>
            <button type="button" className={!form.exercise ? "on" : ""} onClick={() => set({ exercise: false })}>NO</button>
          </span>
        </div>
        <div className="vf-field">
          CIGARROS
          <span className="stepper">
            <button type="button" onClick={() => set({ cigarettes: Math.max(0, form.cigarettes - 1) })} aria-label="Uno menos">−</button>
            <input
              type="number"
              min={0}
              max={200}
              value={form.cigarettes}
              onChange={(e) => set({ cigarettes: Math.max(0, Math.min(200, Math.round(Number(e.target.value) || 0))) })}
              aria-label="Cigarros"
            />
            <button type="button" onClick={() => set({ cigarettes: form.cigarettes + 1 })} aria-label="Uno más">+</button>
          </span>
        </div>
        <span className={`vf-preview${preview < 0 ? " neg" : preview > 0 ? " pos" : ""}`}>{fmtEur(preview)}</span>
        <button className="btn primary vf-save" type="submit" disabled={saving}>
          {exists ? "Actualizar" : form.day === today ? "Guardar hoy" : "Guardar"}
        </button>
      </form>
      {error && <div className="form-error">{error}</div>}

      <div className="vicio-table-wrap">
        <table className="vicio-table">
          <thead>
            <tr>
              <th>Fecha</th>
              <th>Día</th>
              <th>Alcohol</th>
              <th>Ejercicio</th>
              <th>Cigarros</th>
              <th>Ahorro €</th>
              <th aria-label="Borrar"></th>
            </tr>
          </thead>
          <tbody>
            {habits.map((h, i) => (
              <tr
                key={h.day}
                className={`${h.day === form.day ? "sel" : ""}${i >= 7 ? " extra" : ""}`}
                onClick={() => {
                  pick(h.day);
                  // En el móvil el formulario está arriba de la tarjeta: sube hasta él.
                  if (window.matchMedia("(max-width: 767px)").matches) {
                    document.getElementById("vicio")?.scrollIntoView({ behavior: "smooth" });
                  }
                }}
                title="Editar este día"
              >
                <td>{fmtDay(h.day)}</td>
                <td className="cap">{DOW_LONG[isoWeekdayYmd(h.day) - 1]}</td>
                <td className={h.alcohol ? "neg" : "dim"}>{h.alcohol ? "Sí" : "No"}</td>
                <td className={h.exercise ? "pos" : "dim"}>{h.exercise ? "Sí" : "No"}</td>
                <td>{h.cigarettes ?? "—"}</td>
                <td className={h.savings < 0 ? "neg" : h.savings > 0 ? "pos" : "dim"}>{fmtEur(h.savings)}</td>
                <td>
                  <button
                    className="meal-del"
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      remove(h.day);
                    }}
                    title="Borrar"
                  >
                    ×
                  </button>
                </td>
              </tr>
            ))}
            {habits.length === 0 && (
              <tr>
                <td colSpan={7} className="dim" style={{ textAlign: "center", padding: 14 }}>
                  Aún no hay registros. Rellena el de hoy arriba.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {habits.length > 7 && (
        <button className="btn vicio-more" type="button" onClick={() => setShowAll((v) => !v)}>
          {showAll ? "Ver solo 7 días" : `Ver más (${habits.length - 7} días)`}
        </button>
      )}
    </section>
  );
}
