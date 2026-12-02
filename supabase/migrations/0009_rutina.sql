-- Página "Rutina": horario diario, entrenamiento, lista de la compra y tracker "Vicio".
-- (Lo que antes estaba en Notion.)
-- Ejecutar en Supabase → SQL Editor después de 0001–0008. Idempotente: se puede
-- relanzar sin duplicar nada ni borrar lo que hayas marcado.
-- RLS activado sin políticas: solo el servidor (service-role) lee/escribe.

-- =====================================================================
-- 1. HORARIO DIARIO (checklist que se resetea solo cada día)
-- =====================================================================
create table if not exists public.routine_items (
  id text primary key,                  -- clave corta: 'estudio', 'entreno', …
  time_label text not null,             -- lo que se ve: "08:30/09:00"
  start_time text not null,             -- "HH:MM" para saber qué bloque toca ahora
  title text not null,
  note text,
  sort_order int not null default 0,
  active boolean not null default true
);

insert into public.routine_items (id, time_label, start_time, title, note, sort_order) values
  ('arriba',   '08:30/09:00', '08:30', 'Arriba + Desayuno',   null,          1),
  ('estudio',  '09:30',       '09:30', 'ESTUDIO',             '2h',          2),
  ('entreno',  '11:30',       '11:30', 'ENTRENAMIENTO',       null,          3),
  ('almuerzo', '13:30',       '13:30', 'Cocinar y Almorzar',  null,          4),
  ('clases',   '16:00',       '16:00', 'Clases Ciclo',        null,          5),
  ('cena',     '22:00',       '22:00', 'Cena',                null,          6),
  ('lectura',  '23:30',       '23:30', 'LECTURA',             'Sin pantalla', 7),
  ('dormir',   '00:00/00:30', '00:00', 'A dormir',            null,          8)
on conflict (id) do nothing;

-- Una fila por (día, bloque) marcado. El "reset" diario es automático: cada día
-- empieza sin filas. Queda el historial para ver cómo vas.
create table if not exists public.routine_checks (
  day date not null default ((now() at time zone 'Europe/Madrid')::date),
  item_id text not null references public.routine_items(id) on delete cascade,
  checked_at timestamptz not null default now(),
  primary key (day, item_id)
);

-- =====================================================================
-- 2. RUTINA DE ENTRENAMIENTO (lunes, miércoles y viernes)
-- =====================================================================
create table if not exists public.workout_exercises (
  id text primary key,
  name text not null,
  sets int not null default 3,
  reps text not null,                   -- "15", "12-15", "40 seg", …
  note text,
  sort_order int not null default 0
);

insert into public.workout_exercises (id, name, sets, reps, note, sort_order) values
  ('sentadillas', 'Sentadillas',                       3, '15 reps',             null,                  1),
  ('jalon',       'Jalón Dorsal con Toalla',           3, '12-15 reps',          '¡Romper la toalla!',  2),
  ('flexiones',   'Flexiones',                         3, '10-12 reps',          'Bajada lenta',        3),
  ('zancadas',    'Zancadas',                          3, '10 (cada pierna)',    null,                  4),
  ('plancha',     'Plancha (Plank)',                   3, '40 seg',              null,                  5),
  ('encogim',     'Encogimientos (Rodillas al pecho)', 3, '12-15 reps',          null,                  6)
on conflict (id) do nothing;

-- =====================================================================
-- 3. LISTA DE LA COMPRA POR CATEGORÍAS
-- =====================================================================
-- needed = true → está marcado como "hay que comprarlo".
create table if not exists public.shopping_items (
  id uuid primary key default gen_random_uuid(),
  category text not null check (category in ('proteinas', 'hidratos', 'fruta_verdura', 'varios')),
  name text not null,
  needed boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create unique index if not exists shopping_items_cat_name_uidx
  on public.shopping_items (category, lower(name));

insert into public.shopping_items (category, name, sort_order)
select cat, name, ord
from (values
  ('proteinas', array['Huevos','Pechuga/contramuslo de pollo','Alitas','Atún en lata','Garbanzos','Pavo','Queso','Leche','Soja texturizada','Tofu','Humus']),
  ('hidratos', array['Arroz','Pasta','Patatas','Pan','Tortillas de trigo','Bimbo','Bimbo integral']),
  ('fruta_verdura', array['Tomates','Plátanos','Manzanas','Espinacas','Cebolletas','Cebollas','Acelgas','Lechuga','Ajos','Brócoli','Setas','Champiñones','Zanahorias']),
  ('varios', array['Café','Chocolate','Tomate frito','Salsa de Soja','Salsa Teriyaki','Salsa burguer','Sazonador para fajitas','Miel','Vinagre','Gel','Champú','Estropajo','Papel de cocina','Papel váter','Nestea de melocotón','Alioli','Ambientador','Pizza','Aceite','Nata','Leche de coco','Comino','Vino tinto','Cerveza','Suavizante','Limpia cristales'])
) as v(cat, names),
lateral unnest(names) with ordinality as u(name, ord)
on conflict do nothing;

-- =====================================================================
-- 4. TRACKER DE HÁBITOS "VICIO"
-- =====================================================================
-- Ahorro € = (6 - cigarros) * 0.15, calculado por la base de datos.
-- Si aún no has apuntado cigarros ese día (null) el ahorro es 0.
create table if not exists public.habit_log (
  day date primary key default ((now() at time zone 'Europe/Madrid')::date),
  alcohol boolean not null default false,
  exercise boolean not null default false,
  cigarettes int check (cigarettes is null or cigarettes >= 0),
  savings numeric(6,2) generated always as (
    case when cigarettes is null then 0 else (6 - cigarettes) * 0.15 end
  ) stored,
  updated_at timestamptz not null default now()
);

-- =====================================================================
alter table public.routine_items     enable row level security;
alter table public.routine_checks    enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.shopping_items    enable row level security;
alter table public.habit_log         enable row level security;
