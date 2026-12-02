import { getServerSupabase } from "./supabase/server";
import { defaultData } from "./defaultData";
import { addDaysYmd, todayInTz } from "./dates";
import { zeroLog, zeroMovement } from "./dailyDefaults";
import { routineDay } from "./rutina";
import type { DashboardData, MovementRow, NutritionLogRow, RoutineItem } from "./types";

/**
 * Load the dashboard dataset on the server. Daily data (meals, movement,
 * consumed macros/water) is scoped to today in APP_TZ and resets to empty/zero
 * at local midnight. Falls back to the bundled defaults only when Supabase is
 * unconfigured or a query fails.
 */
export async function loadDashboardData(): Promise<{
  data: DashboardData;
  source: "supabase" | "default";
}> {
  const sb = getServerSupabase();
  if (!sb) {
    return {
      data: { ...defaultData, source: "default", sourceError: "Supabase no configurado (faltan SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY)" },
      source: "default",
    };
  }

  const today = todayInTz();

  try {
    const [
      settings, events, tasks, inbox, meals, nutrition, nutritionLog,
      movement, portfolio, positions, timeBlocks, timeSummary, mealDays,
      routine, routineChecks,
    ] = await Promise.all([
      sb.from("settings").select("*").limit(1).maybeSingle(),
      sb.from("events").select("*").order("sort_order"),
      sb.from("tasks").select("*").order("sort_order"),
      sb.from("inbox").select("*").order("sort_order"),
      sb.from("meals").select("*").eq("logged_on", today).order("sort_order"),
      sb.from("nutrition").select("*").limit(1).maybeSingle(),
      sb.from("nutrition_log").select("*").eq("day", today).maybeSingle(),
      sb.from("movement").select("*").eq("day", today).maybeSingle(),
      sb.from("portfolio").select("*").limit(1).maybeSingle(),
      sb.from("portfolio_positions").select("*").order("sort_order"),
      sb.from("time_blocks").select("*").order("sort_order"),
      sb.from("time_summary").select("*").limit(1).maybeSingle(),
      sb.from("meals").select("logged_on").gte("logged_on", addDaysYmd(today, -29)).neq("name", ""),
      sb.from("routine_items").select("*").eq("active", true).order("sort_order"),
      sb.from("routine_checks").select("day,item_id").gte("day", addDaysYmd(routineDay(), -6)),
    ]);

    const results = {
      settings, events, tasks, inbox, meals, nutrition, nutrition_log: nutritionLog,
      movement, portfolio, portfolio_positions: positions, time_blocks: timeBlocks,
      time_summary: timeSummary, routine_items: routine, routine_checks: routineChecks,
    };
    const failed = Object.entries(results).find(([, r]) => r.error);
    if (failed) {
      const [table, r] = failed;
      return {
        data: {
          ...defaultData,
          source: "default",
          sourceError: `Error leyendo la tabla "${table}": ${r.error?.message} — ¿están ejecutadas todas las migraciones?`,
        },
        source: "default",
      };
    }

    const data: DashboardData = {
      // seeded-once data: fall back to defaults if absent
      settings: settings.data ?? defaultData.settings,
      // events + inbox come from Google sync — empty is a real empty, not demo.
      events: events.data ?? defaultData.events,
      // Tareas reales: una tabla vacía es "sin tareas", no datos de ejemplo.
      tasks: tasks.data ?? [],
      inbox: inbox.data ?? defaultData.inbox,
      nutrition: nutrition.data ?? defaultData.nutrition,
      portfolio: portfolio.data ?? defaultData.portfolio,
      positions: positions.data?.length ? positions.data : defaultData.positions,
      timeBlocks: timeBlocks.data?.length ? timeBlocks.data : defaultData.timeBlocks,
      timeSummary: timeSummary.data ?? defaultData.timeSummary,
      // daily data: empty/zero when today has no rows (a real reset)
      meals: meals.data ?? [],
      nutritionLog: (nutritionLog.data as NutritionLogRow | null) ?? zeroLog(today),
      movement: (movement.data as MovementRow | null) ?? zeroMovement(today),
      mealDaysLogged30: new Set((mealDays.data ?? []).map((m) => m.logged_on as string)).size,
      routine: (routine.data as RoutineItem[] | null)?.length ? (routine.data as RoutineItem[]) : defaultData.routine,
      routineChecks: routineChecks.data ?? [],
      source: "supabase",
      sourceError: null,
    };
    return { data, source: "supabase" };
  } catch (e) {
    return {
      data: { ...defaultData, source: "default", sourceError: `No se pudo conectar con Supabase: ${(e as Error).message}` },
      source: "default",
    };
  }
}
