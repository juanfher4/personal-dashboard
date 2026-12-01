"use client";

import { useState } from "react";
import type { DamModule, DamTask } from "@/lib/types";
import { KIND_LABEL, byDue, moduleColor, postDam, urgency } from "@/lib/dam";

interface Props {
  modules: DamModule[];
  tasks: DamTask[];
  today: string;
  onChanged: () => void;
}

const fmtDate = (ymd: string) =>
  new Date(`${ymd}T12:00:00`).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });

// Cuenta atrás de exámenes e hitos (FCT, defensa del proyecto, …).
export default function ExamsCard({ modules, tasks, today, onChanged }: Props) {
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const mod = (id: string | null) => modules.find((m) => m.id === id);

  const list = tasks
    .filter((t) => !t.done && !hidden.has(t.id) && (t.kind === "examen" || t.kind === "hito"))
    .sort(byDue);
  const [first, ...rest] = list;

  const act = async (action: "complete_task" | "delete_task", id: string) => {
    setHidden((s) => new Set(s).add(id));
    await postDam({ action, id }).catch(() => {});
    onChanged();
  };

  const firstU = first ? urgency(first, today) : null;

  return (
    <section className="card" data-cat="inbox" style={{ gridArea: "exam" }}>
      <div className="card-head">
        <div className="card-title">
          <span className="pill"></span> Exámenes e hitos <span className="num">· cuenta atrás</span>
        </div>
        <div className="card-actions">
          <span>{list.length} PRÓXIMOS</span>
        </div>
      </div>

      {!first && (
        <div className="ev-empty">
          Añade exámenes o hitos (inicio de FCT, entrega del proyecto…) desde la tarjeta de Tareas eligiendo
          el tipo «Examen» o «Hito».
        </div>
      )}

      {first && firstU && (
        <div className="exam-hero" style={{ "--mod": moduleColor(mod(first.module_id)) } as React.CSSProperties}>
          <div className="eh-count">
            <b>{firstU.days === null ? "—" : Math.max(0, firstU.days)}</b>
            <small>
              {firstU.days === null
                ? "SIN FECHA"
                : firstU.days < 0
                  ? "YA PASÓ · ¿MARCAR?"
                  : firstU.days === 0
                    ? "ES HOY"
                    : firstU.days === 1
                      ? "DÍA"
                      : "DÍAS"}
            </small>
          </div>
          <div className="eh-body">
            <div className="eh-title">{first.title}</div>
            <div className="eh-meta">
              <span className="mod-dot" style={{ background: moduleColor(mod(first.module_id)) }}></span>
              {first.module_id ?? "—"} · {KIND_LABEL[first.kind]}
              {first.due_date ? ` · ${fmtDate(first.due_date)}` : ""}
            </div>
          </div>
          <div className="eh-actions">
            <button className="day-jump" type="button" onClick={() => act("complete_task", first.id)} title="Hecho">
              ✓
            </button>
            <button className="meal-del" type="button" onClick={() => act("delete_task", first.id)} title="Eliminar">
              ×
            </button>
          </div>
        </div>
      )}

      <div className="task-list">
        {rest.map((t) => {
          const u = urgency(t, today);
          const m = mod(t.module_id);
          return (
            <div className="exam-row" key={t.id}>
              <span className="mod-dot" style={{ background: moduleColor(m) }}></span>
              <span className="er-title">
                {t.title}
                <em>
                  {t.module_id ?? "—"} · {KIND_LABEL[t.kind]}
                  {t.due_date ? ` · ${fmtDate(t.due_date)}` : ""}
                </em>
              </span>
              <span className="er-days" data-pri={u.priority}>
                {u.label}
              </span>
              <button className="meal-del" type="button" onClick={() => act("delete_task", t.id)} title="Eliminar">
                ×
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
