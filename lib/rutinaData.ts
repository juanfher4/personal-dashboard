import { getServerSupabase } from "./supabase/server";
import { addDaysYmd, todayInTz } from "./dates";
import { routineDay } from "./rutina";
import type { HabitEntry, RoutineItem, RutinaData, ShopItem, WorkoutExercise } from "./types";

// Contenido por defecto (igual que la migración 0009) para ver la página sin BD.
const DEFAULT_ROUTINE: RoutineItem[] = [
  ["arriba", "08:30/09:00", "08:30", "Arriba + Desayuno", null],
  ["estudio", "09:30", "09:30", "ESTUDIO", "2h"],
  ["entreno", "11:30", "11:30", "ENTRENAMIENTO", null],
  ["almuerzo", "13:30", "13:30", "Cocinar y Almorzar", null],
  ["clases", "16:00", "16:00", "Clases Ciclo", null],
  ["cena", "22:00", "22:00", "Cena", null],
  ["lectura", "23:30", "23:30", "LECTURA", "Sin pantalla"],
  ["dormir", "00:00/00:30", "00:00", "A dormir", null],
].map(([id, time_label, start_time, title, note], i) => ({
  id: id as string,
  time_label: time_label as string,
  start_time: start_time as string,
  title: title as string,
  note,
  sort_order: i + 1,
}));

const DEFAULT_WORKOUT: WorkoutExercise[] = [
  ["sentadillas", "Sentadillas", "15 reps", null],
  ["jalon", "Jalón Dorsal con Toalla", "12-15 reps", "¡Romper la toalla!"],
  ["flexiones", "Flexiones", "10-12 reps", "Bajada lenta"],
  ["zancadas", "Zancadas", "10 (cada pierna)", null],
  ["plancha", "Plancha (Plank)", "40 seg", null],
  ["encogim", "Encogimientos (Rodillas al pecho)", "12-15 reps", null],
].map(([id, name, reps, note], i) => ({
  id: id as string,
  name: name as string,
  sets: 3,
  reps: reps as string,
  note,
  sort_order: i + 1,
}));

const empty = (today: string, sourceError: string): RutinaData => ({
  routine: DEFAULT_ROUTINE,
  checks: [],
  workout: DEFAULT_WORKOUT,
  shopping: [],
  habits: [],
  today,
  source: "default",
  sourceError,
});

/** Carga todo lo de la página Rutina en el servidor (service-role). */
export async function loadRutinaData(): Promise<RutinaData> {
  const today = todayInTz();
  const sb = getServerSupabase();
  if (!sb) return empty(today, "Supabase no configurado");

  try {
    const [routine, checks, workout, shopping, habits] = await Promise.all([
      sb.from("routine_items").select("*").eq("active", true).order("sort_order"),
      sb.from("routine_checks").select("day,item_id").gte("day", addDaysYmd(routineDay(), -6)),
      sb.from("workout_exercises").select("*").order("sort_order"),
      sb.from("shopping_items").select("id,category,name,needed,sort_order").order("sort_order").order("name"),
      sb.from("habit_log").select("day,alcohol,exercise,cigarettes,savings").order("day", { ascending: false }),
    ]);

    const failed = [
      ["routine_items", routine.error],
      ["routine_checks", checks.error],
      ["workout_exercises", workout.error],
      ["shopping_items", shopping.error],
      ["habit_log", habits.error],
    ].find(([, e]) => e) as [string, { message: string }] | undefined;
    if (failed) {
      return empty(
        today,
        `Error leyendo "${failed[0]}": ${failed[1].message} — ejecuta la migración 0009_rutina.sql en Supabase`
      );
    }

    return {
      routine: (routine.data as RoutineItem[])?.length ? (routine.data as RoutineItem[]) : DEFAULT_ROUTINE,
      checks: checks.data ?? [],
      workout: (workout.data as WorkoutExercise[])?.length ? (workout.data as WorkoutExercise[]) : DEFAULT_WORKOUT,
      shopping: (shopping.data as ShopItem[]) ?? [],
      // numeric llega como string desde PostgREST → a número.
      habits: ((habits.data ?? []) as HabitEntry[]).map((h) => ({ ...h, savings: Number(h.savings) })),
      today,
      source: "supabase",
      sourceError: null,
    };
  } catch (e) {
    return empty(today, `No se pudo conectar con Supabase: ${(e as Error).message}`);
  }
}
