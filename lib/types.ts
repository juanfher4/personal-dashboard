// Row shapes — mirror supabase/migrations/0001_init.sql

export type EventType = "meeting" | "focus" | "personal";

export interface EventRow {
  id: string;
  title: string;
  type: EventType;
  /** 0 = today, -1 = yesterday, +1 = tomorrow … (kept relative so the demo is always populated) */
  day_offset: number;
  start_time: string; // "HH:MM"
  end_time: string | null; // "HH:MM"
  location: string | null;
  is_next: boolean; // flagged "próximo evento" highlight in the mockup
  sort_order: number;
}

export type Priority = "urgent" | "important" | "normal";

export interface TaskRow {
  id: string;
  title: string;
  tag: string;
  priority: Priority;
  due_label: string; // "vence hoy 17:00", "sin fecha", …
  done: boolean;
  featured: boolean; // shown in the top-5 list
  sort_order: number;
  completed_at?: string | null; // ISO timestamp when marked done
}

export interface InboxRow {
  id: string;
  from_name: string;
  initials: string;
  subject: string;
  preview: string;
  when_label: string; // "hace 18m", "ayer", …
  replyable: boolean;
  sort_order: number;
}

export interface MealRow {
  id: string;
  meal_type: string; // Desayuno / Almuerzo / Comida / Cena / Extra
  name: string;
  kcal: number;
  sort_order: number;
  logged_on?: string; // "YYYY-MM-DD" (APP_TZ day)
}

/** Constant nutrition goals (do not reset daily). */
export interface NutritionRow {
  id: string;
  kcal_goal: number;
  protein_goal: number;
  carbs_goal: number;
  fat_goal: number;
  water_goal_l: number;
}

/** Per-day consumed macros + water (resets daily). */
export interface NutritionLogRow {
  day: string; // "YYYY-MM-DD"
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  water_l: number;
}

/** Per-day activity (resets daily). Goal fields are constant targets. */
export interface MovementRow {
  day: string; // "YYYY-MM-DD"
  move_kcal: number;
  move_goal: number;
  exercise_min: number;
  exercise_goal: number;
  stand_h: number;
  stand_goal: number;
  steps: number;
  distance_km: number;
  resting_hr: number;
  workouts: number;
}

export interface PortfolioPosition {
  id: string;
  sym: string;
  name: string;
  alloc_pct: number;
  value_eur: number;
  change_pct: number;
  sort_order: number;
}

export interface PortfolioRow {
  id: string;
  total_eur: number;
  day_change_eur: number;
  day_change_pct: number;
  series_30d: number[]; // y-values for the sparkline (viewBox space)
}

export type TimeBlockKind = "deep" | "meet" | "admin" | "free" | "break";

export interface TimeBlockRow {
  id: string;
  kind: TimeBlockKind;
  label: string; // "FOCO · 2h", "•", …
  flex: number;
  sort_order: number;
}

export interface TimeSummaryRow {
  id: string;
  day_start: string; // "08:00"
  day_end: string; // "19:00"
  usage_pct: number;
  focus_total: string; // "4h 40m"
  meet_total: string;
  admin_total: string;
  break_total: string;
  free_total: string;
  focus_sub: string;
  meet_sub: string;
  admin_sub: string;
  break_sub: string;
  free_sub: string;
}

export interface SettingsRow {
  id: string;
  owner_name: string;
  week_number: number;
  sync_label: string;
  inbox_unread_total: number;
  tasks_completed_today: number;
  tasks_day_total: number;
}

export interface DashboardData {
  settings: SettingsRow;
  events: EventRow[];
  tasks: TaskRow[];
  inbox: InboxRow[];
  meals: MealRow[];
  nutrition: NutritionRow;
  nutritionLog: NutritionLogRow;
  movement: MovementRow;
  portfolio: PortfolioRow;
  positions: PortfolioPosition[];
  timeBlocks: TimeBlockRow[];
  timeSummary: TimeSummaryRow;
  /** Días distintos con alguna comida registrada en los últimos 30 días. */
  mealDaysLogged30: number;
  /** Horario diario (checklist de la pestaña Hoy). */
  routine: RoutineItem[];
  /** Bloques marcados en los últimos 7 días (incluido hoy). */
  routineChecks: RoutineCheck[];
  /** "supabase" = datos reales; "default" = datos de ejemplo (sin BD o error). */
  source?: "supabase" | "default";
  /** Motivo por el que se usan datos de ejemplo (si aplica). */
  sourceError?: string | null;
}

export interface SyncServiceStatus {
  configured: boolean;
  last_at: string | null;
  error: string | null;
  count: number | null;
}

export interface SyncStatus {
  db: boolean;
  calendar: SyncServiceStatus;
  gmail: SyncServiceStatus;
}

// ---------- DAM ----------

export interface DamModule {
  id: string; // "AD", "PMDM", …
  name: string;
  hue: number;
  sort_order: number;
}

export interface DamSlot {
  id: string;
  weekday: number; // 1 = lunes … 7 = domingo
  start_time: string; // "HH:MM"
  end_time: string;
  module_id: string;
  room: string | null;
}

export type DamTaskKind = "tarea" | "entrega" | "examen" | "hito";

export interface DamTask {
  id: string;
  module_id: string | null;
  title: string;
  kind: DamTaskKind;
  due_date: string | null; // "YYYY-MM-DD"
  done: boolean;
  completed_at: string | null;
  created_at?: string;
}

export interface DamFocus {
  id: string;
  module_id: string | null;
  minutes: number;
  day: string; // "YYYY-MM-DD"
}

export interface DamData {
  modules: DamModule[];
  schedule: DamSlot[];
  tasks: DamTask[];
  /** Sesiones de foco de los últimos 7 días (incluido hoy). */
  focus: DamFocus[];
  today: string; // "YYYY-MM-DD" en APP_TZ
  source: "supabase" | "default";
  sourceError?: string | null;
}

// ---------- Rutina (horario diario, entreno, compra, vicio) ----------

export interface RoutineItem {
  id: string;
  time_label: string; // "08:30/09:00"
  start_time: string; // "HH:MM"
  title: string;
  note: string | null;
  sort_order: number;
}

export interface RoutineCheck {
  day: string; // "YYYY-MM-DD"
  item_id: string;
}

export interface WorkoutExercise {
  id: string;
  name: string;
  sets: number;
  reps: string;
  note: string | null;
  sort_order: number;
}

export type ShopCategory = "proteinas" | "hidratos" | "fruta_verdura" | "varios";

export interface ShopItem {
  id: string;
  category: ShopCategory;
  name: string;
  needed: boolean;
  sort_order: number;
}

export interface HabitEntry {
  day: string; // "YYYY-MM-DD"
  alcohol: boolean;
  exercise: boolean;
  cigarettes: number | null;
  savings: number; // € (calculado en la BD)
}

/** Pestaña Salud: vicio, entreno, movimiento, comidas y compra. */
export interface SaludData {
  workout: WorkoutExercise[];
  shopping: ShopItem[];
  /** Historial completo del tracker, del más reciente al más antiguo. */
  habits: HabitEntry[];
  /** Comidas de hoy. */
  meals: MealRow[];
  /** Días distintos con alguna comida registrada en los últimos 30 días. */
  mealDaysLogged30: number;
  /** Actividad de hoy (manual hasta conectar Strava). */
  movement: MovementRow;
  today: string;
  source: "supabase" | "default";
  sourceError?: string | null;
}
