-- Página DAM: módulos, horario semanal, tareas/exámenes por módulo y sesiones de foco.
-- Ejecutar en Supabase → SQL Editor (después de 0001–0005). Idempotente.
-- RLS activado sin políticas: solo el servidor (service-role) lee/escribe.

-- ---------- módulos del curso ----------
create table if not exists public.dam_modules (
  id text primary key,                 -- código corto: 'AD', 'PMDM', …
  name text not null,
  hue int not null default 250,        -- tono oklch para el puntito de color
  sort_order int not null default 0
);

-- Módulos de 2º DAM que cursas este año (DI, SGE e IPE/EMP aprobadas el curso pasado).
insert into public.dam_modules (id, name, hue, sort_order) values
  ('AD',   'Acceso a Datos',                                   220, 1),
  ('PSP',  'Programación de Servicios y Procesos',              75, 2),
  ('PMDM', 'Programación Multimedia y Dispositivos Móviles',   150, 3),
  ('DV',   'Desarrollo de Videojuegos',                         25, 4),
  ('ING',  'Inglés',                                          280, 5),
  ('PROY', 'Proyecto',                                         340, 6)
on conflict (id) do update
  set name = excluded.name, hue = excluded.hue, sort_order = excluded.sort_order;

-- Por si se ejecutó una versión anterior de esta migración: quitar las ya aprobadas.
delete from public.dam_modules where id in ('DI', 'SGE', 'EMP', 'IPE');

-- ---------- horario semanal ----------
create table if not exists public.dam_schedule (
  id uuid primary key default gen_random_uuid(),
  weekday int not null check (weekday between 1 and 7), -- 1 = lunes … 5 = viernes
  start_time text not null,                             -- "08:15"
  end_time text not null,                               -- "09:15"
  module_id text not null references public.dam_modules(id) on delete cascade,
  room text,
  created_at timestamptz not null default now()
);
create index if not exists dam_schedule_weekday_idx on public.dam_schedule (weekday);

-- ---------- tareas, entregas, exámenes e hitos ----------
create table if not exists public.dam_tasks (
  id uuid primary key default gen_random_uuid(),
  module_id text references public.dam_modules(id) on delete set null,
  title text not null,
  kind text not null default 'tarea' check (kind in ('tarea','entrega','examen','hito')),
  due_date date,
  done boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists dam_tasks_due_idx on public.dam_tasks (due_date);

-- ---------- sesiones de foco (pomodoro) ----------
create table if not exists public.dam_focus (
  id uuid primary key default gen_random_uuid(),
  module_id text references public.dam_modules(id) on delete set null,
  minutes int not null check (minutes > 0),
  day date not null default ((now() at time zone 'Europe/Madrid')::date),
  created_at timestamptz not null default now()
);
create index if not exists dam_focus_day_idx on public.dam_focus (day);

alter table public.dam_modules  enable row level security;
alter table public.dam_schedule enable row level security;
alter table public.dam_tasks    enable row level security;
alter table public.dam_focus    enable row level security;
