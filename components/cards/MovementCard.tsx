"use client";

import { useState } from "react";
import type { MovementRow } from "@/lib/types";
import { fmtInt, fmtNum1 } from "@/lib/format";
import { postSalud } from "@/lib/rutina";

interface Props {
  movement: MovementRow;
  onChanged: () => void;
}

type Form = { steps: string; exercise_min: string; distance_km: string };
const EMPTY: Form = { steps: "", exercise_min: "", distance_km: "" };

// Actividad de hoy, compacta. Mientras no esté conectado Strava se apunta a mano
// (pasos, minutos de ejercicio y km). Sin datos muestra "—" en vez de ceros.
export default function MovementCard({ movement: m, onChanged }: Props) {
  const [form, setForm] = useState<Form>(EMPTY);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasData = m.steps > 0 || m.exercise_min > 0 || m.distance_km > 0;
  const goal = m.exercise_goal || 30;
  const pct = Math.min(100, (m.exercise_min / goal) * 100);
  const filled = Object.values(form).some((v) => v.trim() !== "");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!filled || saving) return;
    setSaving(true);
    setError(null);
    try {
      const body: Record<string, unknown> = { action: "save_movement" };
      for (const [k, v] of Object.entries(form)) if (v.trim() !== "") body[k] = Number(v.replace(",", "."));
      await postSalud(body);
      setForm(EMPTY);
      onChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const tile = (label: string, value: string | null, unit: string) => (
    <div className="mv-tile">
      <b>{value ?? "—"}</b>
      <span>
        {label}
        {value != null && unit ? ` · ${unit}` : ""}
      </span>
    </div>
  );

  return (
    <section
      id="movimiento"
      className="card"
      data-cat="habits"
      style={{ gridArea: "mov", "--accent": "oklch(0.66 0.21 18)" } as React.CSSProperties}
    >
      <div className="card-head">
        <div className="card-title">
          <span className="pill"></span> Movimiento <span className="num">· hoy</span>
        </div>
        <div className="card-actions">
          <span className="mv-source" title="Se apunta a mano hasta conectar Strava">
            MANUAL
          </span>
        </div>
      </div>

      <div className="mv-tiles">
        {tile("Pasos", m.steps > 0 ? fmtInt(m.steps) : null, "")}
        {tile("Ejercicio", m.exercise_min > 0 ? String(m.exercise_min) : null, "min")}
        {tile("Distancia", m.distance_km > 0 ? fmtNum1(m.distance_km) : null, "km")}
      </div>

      <div className="mv-goal" title={`Objetivo: ${goal} min de ejercicio`}>
        <div className="diet-progress">
          <i style={{ width: `${pct.toFixed(1)}%`, background: "oklch(0.66 0.21 18)" }}></i>
        </div>
        <span>
          {hasData ? `${m.exercise_min}/${goal} min de ejercicio` : "Sin actividad apuntada hoy"}
        </span>
      </div>

      <form className="mv-form" onSubmit={save}>
        <input
          className="qa-input"
          inputMode="numeric"
          placeholder="Pasos"
          value={form.steps}
          onChange={(e) => setForm({ ...form, steps: e.target.value })}
          aria-label="Pasos de hoy"
        />
        <input
          className="qa-input"
          inputMode="numeric"
          placeholder="Min"
          value={form.exercise_min}
          onChange={(e) => setForm({ ...form, exercise_min: e.target.value })}
          aria-label="Minutos de ejercicio de hoy"
        />
        <input
          className="qa-input"
          inputMode="decimal"
          placeholder="Km"
          value={form.distance_km}
          onChange={(e) => setForm({ ...form, distance_km: e.target.value })}
          aria-label="Kilómetros de hoy"
        />
        <button className="meal-add" type="submit" disabled={!filled || saving} title="Guardar (sustituye el valor de hoy)">
          ✓
        </button>
      </form>
      {error && <div className="form-error">{error}</div>}
    </section>
  );
}
