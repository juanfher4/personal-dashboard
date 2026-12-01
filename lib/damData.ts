import { getServerSupabase } from "./supabase/server";
import { addDaysYmd, todayInTz } from "./dates";
import type { DamData, DamModule } from "./types";

// Módulos por defecto (mismo contenido que la migración 0006) para poder ver la
// página sin base de datos.
export const DEFAULT_MODULES: DamModule[] = [
  { id: "AD", name: "Acceso a Datos", hue: 220, sort_order: 1 },
  { id: "PSP", name: "Programación de Servicios y Procesos", hue: 75, sort_order: 2 },
  { id: "PMDM", name: "Programación Multimedia y Dispositivos Móviles", hue: 150, sort_order: 3 },
  { id: "DV", name: "Desarrollo de Videojuegos", hue: 25, sort_order: 4 },
  { id: "ING", name: "Inglés", hue: 280, sort_order: 5 },
  { id: "PROY", name: "Proyecto", hue: 340, sort_order: 6 },
];

const empty = (today: string, sourceError: string): DamData => ({
  modules: DEFAULT_MODULES,
  schedule: [],
  tasks: [],
  focus: [],
  today,
  source: "default",
  sourceError,
});

/** Carga todo lo de la página DAM en el servidor (service-role). */
export async function loadDamData(): Promise<DamData> {
  const today = todayInTz();
  const sb = getServerSupabase();
  if (!sb) return empty(today, "Supabase no configurado");

  try {
    const weekAgo = addDaysYmd(today, -6);
    const [modules, schedule, tasks, focus] = await Promise.all([
      sb.from("dam_modules").select("*").order("sort_order"),
      sb.from("dam_schedule").select("*").order("weekday").order("start_time"),
      // Pendientes + completadas en la última semana (para el contador).
      sb
        .from("dam_tasks")
        .select("*")
        .or(`done.eq.false,completed_at.gte.${weekAgo}T00:00:00Z`)
        .order("due_date", { ascending: true, nullsFirst: false }),
      sb.from("dam_focus").select("*").gte("day", weekAgo),
    ]);

    const failed = [
      ["dam_modules", modules.error],
      ["dam_schedule", schedule.error],
      ["dam_tasks", tasks.error],
      ["dam_focus", focus.error],
    ].find(([, e]) => e) as [string, { message: string }] | undefined;
    if (failed) {
      return empty(
        today,
        `Error leyendo "${failed[0]}": ${failed[1].message} — ejecuta la migración 0006_dam.sql en Supabase`
      );
    }

    return {
      modules: modules.data?.length ? modules.data : DEFAULT_MODULES,
      schedule: schedule.data ?? [],
      tasks: tasks.data ?? [],
      focus: focus.data ?? [],
      today,
      source: "supabase",
      sourceError: null,
    };
  } catch (e) {
    return empty(today, `No se pudo conectar con Supabase: ${(e as Error).message}`);
  }
}
