import { daysBetweenYmd } from "./dates";
import type { DamModule, DamTask, DamTaskKind, Priority } from "./types";

export const KIND_LABEL: Record<DamTaskKind, string> = {
  tarea: "Tarea",
  entrega: "Entrega",
  examen: "Examen",
  hito: "Hito",
};

export const WEEKDAYS = ["Lun", "Mar", "Mié", "Jue", "Vie"];

/** Urgencia a partir de la fecha de entrega (o nada si no tiene fecha). */
export function urgency(t: DamTask, today: string): { priority: Priority; label: string; days: number | null } {
  if (!t.due_date) return { priority: "normal", label: "sin fecha", days: null };
  const d = daysBetweenYmd(today, t.due_date);
  const label =
    d < 0 ? `atrasada ${-d} d` : d === 0 ? "hoy" : d === 1 ? "mañana" : `en ${d} días`;
  const priority: Priority = d <= 2 ? "urgent" : d <= 7 ? "important" : "normal";
  return { priority, label, days: d };
}

/** Pendientes primero por fecha (sin fecha al final). */
export function byDue(a: DamTask, b: DamTask): number {
  if (a.due_date && b.due_date) return a.due_date.localeCompare(b.due_date);
  if (a.due_date) return -1;
  if (b.due_date) return 1;
  return (a.created_at ?? "").localeCompare(b.created_at ?? "");
}

export const moduleColor = (m: DamModule | undefined) =>
  m ? `oklch(0.74 0.14 ${m.hue})` : "var(--fg-dim)";

export const postDam = async (body: Record<string, unknown>) => {
  const res = await fetch("/api/dam", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.ok === false) throw new Error(json?.error || `HTTP ${res.status}`);
  return json;
};

/** "08:15" -> minutos del día. */
export const hm = (t: string) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
};
