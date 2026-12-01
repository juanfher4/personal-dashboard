"use client";

import { useState } from "react";
import type { DamModule, DamTask, DamTaskKind } from "@/lib/types";
import { KIND_LABEL, byDue, moduleColor, postDam, urgency } from "@/lib/dam";

interface Props {
  modules: DamModule[];
  tasks: DamTask[];
  today: string;
  onChanged: () => void;
}

const PRI_LABEL = { urgent: "URG", important: "IMP", normal: "NOR" } as const;

// Tareas y entregas por módulo, ordenadas por fecha (la urgencia sale sola de la
// fecha). Exámenes e hitos se añaden desde aquí pero se ven en su tarjeta.
export default function DamTasksCard({ modules, tasks, today, onChanged }: Props) {
  const [filter, setFilter] = useState<string>("");
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [form, setForm] = useState<{ title: string; module_id: string; kind: DamTaskKind; due_date: string }>({
    title: "",
    module_id: modules[0]?.id ?? "",
    kind: "tarea",
    due_date: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const mod = (id: string | null) => modules.find((m) => m.id === id);

  const list = tasks
    .filter((t) => !t.done && !hidden.has(t.id) && (t.kind === "tarea" || t.kind === "entrega"))
    .filter((t) => !filter || t.module_id === filter)
    .sort(byDue);
  const doneWeek = tasks.filter((t) => t.done).length;

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      await postDam({ action: "add_task", ...form, due_date: form.due_date || null });
      setForm((f) => ({ ...f, title: "", due_date: "" }));
      onChanged();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const act = async (action: "complete_task" | "delete_task", id: string) => {
    setHidden((s) => new Set(s).add(id));
    try {
      await postDam({ action, id });
    } catch {
      setHidden((s) => {
        const n = new Set(s);
        n.delete(id);
        return n;
      });
    }
    onChanged();
  };

  return (
    <section className="card" data-cat="tasks" style={{ gridArea: "tasks" }}>
      <div className="card-head">
        <div className="card-title">
          <span className="pill"></span> Tareas <span className="num">· por módulo</span>
        </div>
        <div className="card-actions">
          <select className="qa-select" value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="Filtrar por módulo">
            <option value="">TODOS</option>
            {modules.map((m) => (
              <option key={m.id} value={m.id}>
                {m.id}
              </option>
            ))}
          </select>
        </div>
      </div>

      <form className="quick-add" onSubmit={add}>
        <input
          className="qa-input"
          value={form.title}
          onChange={(e) => setForm({ ...form, title: e.target.value })}
          placeholder="Nueva tarea, entrega o examen…"
          maxLength={200}
        />
        <select className="qa-select" value={form.module_id} onChange={(e) => setForm({ ...form, module_id: e.target.value })} aria-label="Módulo">
          {modules.map((m) => (
            <option key={m.id} value={m.id}>
              {m.id}
            </option>
          ))}
        </select>
        <select className="qa-select" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value as DamTaskKind })} aria-label="Tipo">
          {(Object.keys(KIND_LABEL) as DamTaskKind[]).map((k) => (
            <option key={k} value={k}>
              {KIND_LABEL[k]}
            </option>
          ))}
        </select>
        <input className="qa-input qa-date" type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} aria-label="Fecha" />
        <button className="meal-add" type="submit" disabled={saving}>
          +
        </button>
      </form>
      {error && <div className="form-error">{error}</div>}

      <div className="task-list">
        {list.map((t) => {
          const u = urgency(t, today);
          const m = mod(t.module_id);
          return (
            <div className="task" data-pri={u.priority} key={t.id}>
              <button className="check" type="button" onClick={() => act("complete_task", t.id)} title="Marcar como hecha" aria-label={`Marcar "${t.title}" como hecha`}></button>
              <div className="body">
                <div className="title">{t.title}</div>
                <div className="meta">
                  <span className="mod-dot" style={{ background: moduleColor(m) }}></span>
                  {t.module_id ?? "—"} · {KIND_LABEL[t.kind]} · <span className="due">{u.label}</span>
                </div>
              </div>
              <div className="pri">{PRI_LABEL[u.priority]}</div>
              <button className="meal-del" type="button" title="Eliminar" onClick={() => act("delete_task", t.id)}>
                ×
              </button>
            </div>
          );
        })}
        {list.length === 0 && <div className="ev-empty">Nada pendiente{filter ? ` en ${filter}` : ""} 🎉</div>}
      </div>

      <div className="footline" style={{ marginTop: 0 }}>
        <span>
          PENDIENTES · <b style={{ color: "var(--fg)" }}>{list.length}</b>
        </span>
        <span>HECHAS ESTA SEMANA · {doneWeek}</span>
      </div>
    </section>
  );
}
