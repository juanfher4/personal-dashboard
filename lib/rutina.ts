import { addDaysYmd, isoWeekdayYmd, timeInTz, todayInTz } from "./dates";
import type { HabitEntry, RoutineItem, ShopCategory } from "./types";

// Lógica compartida de la página Rutina (cliente y servidor).

export const SHOP_CATEGORIES: { id: ShopCategory; label: string }[] = [
  { id: "proteinas", label: "Proteínas" },
  { id: "hidratos", label: "Hidratos" },
  { id: "fruta_verdura", label: "Frutas y verduras" },
  { id: "varios", label: "Varios" },
];

/** Días de entreno (ISO: 1 = lunes … 7 = domingo). */
export const WORKOUT_DAYS = [1, 3, 5];
export const DOW_SHORT = ["L", "M", "X", "J", "V", "S", "D"];
export const DOW_LONG = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];

/** Ahorro del día: (6 - cigarros) * 0,15 €. Sin dato → 0. */
export const CIG_BASE = 6;
export const CIG_PRICE = 0.15;
export const habitSavings = (cigarettes: number | null) =>
  cigarettes == null ? 0 : Math.round((CIG_BASE - cigarettes) * CIG_PRICE * 100) / 100;

export const fmtEur = (n: number) =>
  `${n.toLocaleString("es-ES", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

/**
 * Racha de días seguidos que cumplen `ok`, contando hacia atrás desde hoy.
 * Si hoy todavía no está apuntado, empieza en ayer (para no "romperla" antes de
 * rellenar el día). Un día sin registro corta la racha.
 */
export function streak(habits: HabitEntry[], today: string, ok: (h: HabitEntry) => boolean): number {
  const byDay = new Map(habits.map((h) => [h.day, h]));
  let day = byDay.has(today) ? today : addDaysYmd(today, -1);
  let n = 0;
  for (;;) {
    const h = byDay.get(day);
    if (!h || !ok(h)) return n;
    n++;
    day = addDaysYmd(day, -1);
  }
}

/** Próximo día de entreno a partir de hoy (0 = hoy). */
export function nextWorkout(today: string): { offset: number; weekday: number } {
  const wd = isoWeekdayYmd(today);
  for (let i = 0; i < 7; i++) {
    const d = ((wd - 1 + i) % 7) + 1;
    if (WORKOUT_DAYS.includes(d)) return { offset: i, weekday: d };
  }
  return { offset: 0, weekday: wd };
}

/**
 * Día del horario diario: cambia a las 05:00, no a medianoche, para que marcar
 * "A dormir" a las 00:30 cuente para el día que termina.
 */
export const routineDay = (now: Date = new Date()) => todayInTz(new Date(now.getTime() - 5 * 3_600_000));

/** Minutos "del día de rutina": lo de antes de las 05:00 cuenta como noche anterior. */
const routineMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  const min = h * 60 + m;
  return h < 5 ? min + 24 * 60 : min;
};

/** Bloque que toca ahora (el último cuyo inicio ya pasó), o null antes del primero. */
export function currentRoutineId(items: RoutineItem[], now: Date): string | null {
  const nowMin = routineMin(timeInTz(now)); // hora de Madrid, también en el servidor (UTC)
  let cur: string | null = null;
  for (const it of [...items].sort((a, b) => routineMin(a.start_time) - routineMin(b.start_time))) {
    if (routineMin(it.start_time) <= nowMin) cur = it.id;
  }
  return cur;
}

export const postRutina = async (body: Record<string, unknown>) => {
  const res = await fetch("/api/rutina", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json?.ok === false) throw new Error(json?.error || `HTTP ${res.status}`);
  return json;
};
