import { getServerSupabase } from "./supabase/server";
import { addDaysYmd, todayInTz } from "./dates";
import { zeroMovement } from "./dailyDefaults";
import type { HabitEntry, MealRow, MovementRow, SaludData, ShopItem, WorkoutExercise } from "./types";

// Rutina de entreno por defecto (igual que la migración 0009) para ver la página sin BD.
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

const empty = (today: string, sourceError: string): SaludData => ({
  workout: DEFAULT_WORKOUT,
  shopping: [],
  habits: [],
  meals: [],
  mealDaysLogged30: 0,
  movement: zeroMovement(today),
  today,
  source: "default",
  sourceError,
});

/** Carga todo lo de la pestaña Salud en el servidor (service-role). */
export async function loadSaludData(): Promise<SaludData> {
  const today = todayInTz();
  const sb = getServerSupabase();
  if (!sb) return empty(today, "Supabase no configurado");

  try {
    const [workout, shopping, habits, meals, mealDays, movement] = await Promise.all([
      sb.from("workout_exercises").select("*").order("sort_order"),
      sb.from("shopping_items").select("id,category,name,needed,sort_order").order("sort_order").order("name"),
      sb.from("habit_log").select("day,alcohol,exercise,cigarettes,savings").order("day", { ascending: false }),
      sb.from("meals").select("*").eq("logged_on", today).order("sort_order"),
      sb.from("meals").select("logged_on").gte("logged_on", addDaysYmd(today, -29)).neq("name", ""),
      sb.from("movement").select("*").eq("day", today).maybeSingle(),
    ]);

    const failed = [
      ["workout_exercises", workout.error],
      ["shopping_items", shopping.error],
      ["habit_log", habits.error],
      ["meals", meals.error ?? mealDays.error],
      ["movement", movement.error],
    ].find(([, e]) => e) as [string, { message: string }] | undefined;
    if (failed) {
      return empty(
        today,
        `Error leyendo "${failed[0]}": ${failed[1].message} — ¿está ejecutada la migración 0009_rutina.sql?`
      );
    }

    return {
      workout: (workout.data as WorkoutExercise[])?.length ? (workout.data as WorkoutExercise[]) : DEFAULT_WORKOUT,
      shopping: (shopping.data as ShopItem[]) ?? [],
      // numeric llega como string desde PostgREST → a número.
      habits: ((habits.data ?? []) as HabitEntry[]).map((h) => ({ ...h, savings: Number(h.savings) })),
      meals: (meals.data as MealRow[]) ?? [],
      mealDaysLogged30: new Set((mealDays.data ?? []).map((m) => m.logged_on as string)).size,
      movement: (movement.data as MovementRow | null) ?? zeroMovement(today),
      today,
      source: "supabase",
      sourceError: null,
    };
  } catch (e) {
    return empty(today, `No se pudo conectar con Supabase: ${(e as Error).message}`);
  }
}
