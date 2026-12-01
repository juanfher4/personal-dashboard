"use client";

import { useState } from "react";
import type { DamModule, DamSlot } from "@/lib/types";
import { WEEKDAYS, hm, moduleColor, postDam } from "@/lib/dam";
import { isoWeekdayYmd, todayInTz } from "@/lib/dates";
import { fmtDur } from "@/lib/format";

interface Props {
  modules: DamModule[];
  schedule: DamSlot[];
  now: Date;
  onChanged: () => void;
}

// Horario semanal del IES (lunes a viernes). Editable desde la propia tarjeta.
export default function ScheduleCard({ modules, schedule, now, onChanged }: Props) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ weekday: "1", start_time: "16:00", end_time: "16:55", module_id: modules[0]?.id ?? "", room: "" });
  const [error, setError] = useState<string | null>(null);

  const mod = (id: string) => modules.find((m) => m.id === id);
  const wd = isoWeekdayYmd(todayInTz(now));
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const todaySlots = schedule.filter((s) => s.weekday === wd).sort((a, b) => a.start_time.localeCompare(b.start_time));
  const current = todaySlots.find((s) => hm(s.start_time) <= nowMin && nowMin < hm(s.end_time));
  const next = todaySlots.find((s) => hm(s.start_time) > nowMin);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      await postDam({ action: "add_slot", ...form, weekday: Number(form.weekday) });
      // Siguiente franja: empieza donde acabó esta (mismo día).
      const dur = hm(form.end_time) - hm(form.start_time);
      const s = hm(form.end_time);
      const e2 = s + dur;
      const f = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      setForm((cur) => ({ ...cur, start_time: f(s), end_time: f(e2) }));
      onChanged();
    } catch (err) {
      setError((err as Error).message);
    }
  };

  const del = async (id: string) => {
    await postDam({ action: "delete_slot", id }).catch(() => {});
    onChanged();
  };

  let status = "Sin clases ahora";
  if (current) status = `Ahora · ${current.module_id}${current.room ? ` · ${current.room}` : ""} · quedan ${fmtDur(hm(current.end_time) - nowMin)}`;
  else if (next) status = `Siguiente · ${next.module_id} a las ${next.start_time} (en ${fmtDur(hm(next.start_time) - nowMin)})`;

  return (
    <section className="card" data-cat="cal" style={{ gridArea: "sched" }}>
      <div className="card-head">
        <div className="card-title">
          <span className="pill"></span> Horario <span className="num">· semana</span>
        </div>
        <div className="card-actions">
          <span style={{ color: current ? "var(--cat-cal)" : undefined }} suppressHydrationWarning>
            {status}
          </span>
          <button className="day-jump" type="button" onClick={() => setEditing((v) => !v)}>
            {editing ? "LISTO" : "EDITAR"}
          </button>
        </div>
      </div>

      <div className="sched-week">
        {WEEKDAYS.map((label, i) => {
          const day = i + 1;
          const slots = schedule.filter((s) => s.weekday === day).sort((a, b) => a.start_time.localeCompare(b.start_time));
          return (
            <div className={`sched-day${day === wd ? " today" : ""}`} key={day}>
              <div className="sched-dow">{day === wd ? `Hoy · ${label}` : label}</div>
              {slots.length === 0 && <div className="sched-empty">—</div>}
              {slots.map((s) => {
                const m = mod(s.module_id);
                const isNow = s === current;
                const past = day === wd && hm(s.end_time) <= nowMin;
                return (
                  <div
                    className={`sched-slot${isNow ? " now" : ""}${past ? " past" : ""}`}
                    key={s.id}
                    style={{ "--mod": moduleColor(m) } as React.CSSProperties}
                    title={`${m?.name ?? s.module_id} · ${s.start_time}–${s.end_time}${s.room ? ` · ${s.room}` : ""}`}
                  >
                    <span className="ss-time">
                      {s.start_time}–{s.end_time}
                    </span>
                    <span className="ss-mod">{s.module_id}</span>
                    {s.room && <span className="ss-room">{s.room}</span>}
                    {editing && (
                      <button className="meal-del ss-del" type="button" title="Quitar" onClick={() => del(s.id)}>
                        ×
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {editing && (
        <form className="quick-add" onSubmit={add}>
          <select className="qa-select" value={form.weekday} onChange={(e) => setForm({ ...form, weekday: e.target.value })} aria-label="Día">
            {WEEKDAYS.map((l, i) => (
              <option key={l} value={i + 1}>
                {l}
              </option>
            ))}
          </select>
          <input className="qa-input qa-time" type="time" value={form.start_time} onChange={(e) => setForm({ ...form, start_time: e.target.value })} aria-label="Inicio" />
          <input className="qa-input qa-time" type="time" value={form.end_time} onChange={(e) => setForm({ ...form, end_time: e.target.value })} aria-label="Fin" />
          <select className="qa-select" value={form.module_id} onChange={(e) => setForm({ ...form, module_id: e.target.value })} aria-label="Módulo">
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id}
              </option>
            ))}
          </select>
          <input className="qa-input" value={form.room} placeholder="Aula (opcional)" onChange={(e) => setForm({ ...form, room: e.target.value })} maxLength={40} />
          <button className="meal-add" type="submit">
            + Franja
          </button>
        </form>
      )}
      {error && <div className="form-error">{error}</div>}
    </section>
  );
}
