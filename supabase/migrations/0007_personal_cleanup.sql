-- Limpieza de los datos de ejemplo + estado de sincronización visible.
-- Ejecutar en Supabase → SQL Editor después de 0006. Idempotente.

-- 1. Borrar las tareas de ejemplo del seed (solo esas, por título exacto).
delete from public.tasks where title in (
  'Enviar propuesta comercial a Aurora',
  'Revisar contrato Q2 · cláusulas 4–7',
  'Preparar presentación junta directiva',
  'Feedback diseño v3 · onboarding',
  'Actualizar inventario libros leídos',
  'Responder correos pendientes',
  'Planificar sprint Q2',
  'Comprar regalo cumpleaños',
  'Renovar suscripción gimnasio',
  'Leer informe del sector',
  'Organizar archivos del proyecto'
);

-- 2. Borrar las comidas de ejemplo.
delete from public.meals where name in (
  'Avena, plátano y café',
  'Yogur griego y nueces',
  'Salmón, arroz y ensalada'
) or (name = '' and kcal = 0);

-- 3. Borrar eventos y correos de ejemplo (los reales de Google/Gmail no se tocan:
--    esos tienen source = 'gcal' / 'gmail').
delete from public.events where source = 'manual' and title in (
  'Stand-up equipo producto', 'Bloque de foco · documento estrategia',
  'Revisión trimestral · cliente Aurora', 'Cita médica · revisión anual',
  'Reunión cliente', 'Sesión foco', 'Llamada proveedor', 'Revisión diseño',
  'Cena equipo', 'Brunch familia'
);
delete from public.inbox where source = 'manual' and from_name in (
  'Laura Méndez', 'Javier Ruiz', 'Indexa Capital', 'Calendar'
);

-- 4. Nombre del propietario.
update public.settings set owner_name = 'juanfher' where id = 'default';

-- 5. Guardar el último error de cada sincronización para mostrarlo en el panel.
alter table public.sync_state add column if not exists calendar_error text;
alter table public.sync_state add column if not exists gmail_error text;
alter table public.sync_state add column if not exists calendar_count int;
alter table public.sync_state add column if not exists gmail_count int;
