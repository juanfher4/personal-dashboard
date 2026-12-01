-- Horario semanal real de 2º DAM (turno de tarde), curso 2026-27.
-- Ejecutar en Supabase → SQL Editor después de 0006. Idempotente: borra el horario
-- y lo vuelve a crear, así que puedes relanzarlo si cambias algo aquí.
-- Las horas consecutivas de una misma asignatura van agrupadas en un solo bloque.
-- Las horas convalidadas (DEINT, IPE II, SGEMP) no aparecen porque no asistes a ellas.

delete from public.dam_schedule;

insert into public.dam_schedule (weekday, start_time, end_time, module_id) values
  -- Lunes
  (1, '16:00', '18:45', 'PMDM'),  -- PMDMO
  -- Martes
  (2, '16:00', '17:50', 'AD'),    -- ACDAT
  -- Miércoles
  (3, '16:00', '17:50', 'ING'),   -- IP GS (Inglés profesional)
  (3, '19:00', '21:45', 'PSP'),   -- PSPRO
  -- Jueves
  (4, '16:00', '17:50', 'PROY'),  -- PIDAMU (Proyecto intermodular)
  (4, '19:00', '21:45', 'DV'),    -- AN06674 (Desarrollo de Videojuegos)
  -- Viernes
  (5, '16:00', '17:50', 'AD');    -- ACDAT
