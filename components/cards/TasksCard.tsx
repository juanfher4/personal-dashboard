"use client";

import { useCallback, useState } from "react";
import type { Priority, TaskRow } from "@/lib/types";
import { todayInTz } from "@/lib/dates";

interface Props {
  tasks: TaskRow[];
  onChanged: () => void;
}

const PRI_LABEL: Record<Priority, string> = {
  urgent: "URG",
  important: "IMP",
  normal: "NOR",
};
const PRI_RANK: Record<Priority, number> = { urgent: 0, important: 1, normal: 2 };

const post = (body: Record<string, unknown>) =>
  fetch("/api/tasks", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });

// Tareas personales (lo de clase va en la página DAM).
export default function TasksCard({ tasks, onChanged }: Props) {
  // Optimistic sets (the next poll/refetch will catch up).
  const [doneNow, setDoneNow] = useState<Set<string>>(new Set());
  const [deleted, setDeleted] = useState<Set<string>>(new Set());
  const [added, setAdded] = useState<TaskRow[]>([]);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>("normal");
  const [error, setError] = useState<string | null>(null);

  const isDone = useCallback((t: TaskRow) => t.done || doneNow.has(t.id), [doneNow]);

  const complete = async (t: TaskRow) => {
    if (isDone(t)) return; // checking off is one-way from the UI
    setDoneNow((s) => new Set(s).add(t.id));
    try {
      const res = await post({ action: "complete", id: t.id });
      if (!res.ok) throw new Error();
    } catch {
      setDoneNow((s) => {
        const n = new Set(s);
        n.delete(t.id);
        return n;
      });
    }
  };

  const remove = async (t: TaskRow) => {
    setDeleted((s) => new Set(s).add(t.id));
    await post({ action: "delete", id: t.id }).catch(() => {});
    onChanged();
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    setError(null);
    try {
      const res = await post({ action: "create", title: t, priority });
      const json = await res.json();
      if (!res.ok || !json?.task) throw new Error(json?.error || "error");
      setAdded((cur) => [...cur, json.task as TaskRow]);
      setTitle("");
      setPriority("normal");
      onChanged();
    } catch (err) {
      setError(`No se pudo guardar: ${(err as Error).message}`);
    }
  };

  // Server list + optimistic additions not yet returned by the refetch.
  const ids = new Set(tasks.map((t) => t.id));
  const all = [...tasks, ...added.filter((t) => !ids.has(t.id))].filter((t) => !deleted.has(t.id));

  const open = all
    .filter((t) => !isDone(t))
    .sort((a, b) => PRI_RANK[a.priority] - PRI_RANK[b.priority] || a.sort_order - b.sort_order);
  const count = (p: Priority) => open.filter((t) => t.priority === p).length;

  const today = todayInTz();
  const completedToday = all.filter(
    (t) =>
      doneNow.has(t.id) ||
      (t.done && t.completed_at && todayInTz(new Date(t.completed_at)) === today)
  ).length;

  return (
    <section className="card" data-cat="tasks" style={{ gridArea: "tasks" }}>
      <div className="card-head">
        <div className="card-title">
          <span className="pill"></span> Tareas <span className="num">· personal</span>
        </div>
        <div className="task-summary">
          <span>
            <b>{count("urgent")}</b> URG
          </span>
          <span>
            <b>{count("important")}</b> IMP
          </span>
          <span>
            <b>{count("normal")}</b> NOR
          </span>
        </div>
      </div>

      <form className="quick-add" onSubmit={add}>
        <input
          className="qa-input"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Nueva tarea personal…"
          maxLength={200}
        />
        <select
          className="qa-select"
          value={priority}
          onChange={(e) => setPriority(e.target.value as Priority)}
          aria-label="Prioridad"
        >
          <option value="normal">NOR</option>
          <option value="important">IMP</option>
          <option value="urgent">URG</option>
        </select>
        <button className="meal-add" type="submit">
          + Añadir
        </button>
      </form>
      {error && <div className="form-error">{error}</div>}

      <div className="task-list">
        {open.map((t) => (
          <div className="task" data-pri={t.priority} key={t.id}>
            <button
              className="check"
              type="button"
              onClick={() => complete(t)}
              aria-label={`Marcar "${t.title}" como hecha`}
              title="Marcar como hecha"
            ></button>
            <div className="body">
              <div className="title">{t.title}</div>
              <div className="meta">
                {t.tag} · <span className="due">{t.due_label}</span>
              </div>
            </div>
            <div className="pri">{PRI_LABEL[t.priority]}</div>
            <button className="meal-del" type="button" title="Eliminar" onClick={() => remove(t)}>
              ×
            </button>
          </div>
        ))}
        {open.length === 0 && <div className="ev-empty">Sin tareas pendientes</div>}
      </div>

      <div className="footline" style={{ marginTop: 0 }}>
        <span>
          COMPLETADAS HOY · <b style={{ color: "var(--fg)" }}>{completedToday}</b>/
          <b>{open.length + completedToday}</b>
        </span>
        <span>{open.length} ABIERTAS</span>
      </div>
    </section>
  );
}
