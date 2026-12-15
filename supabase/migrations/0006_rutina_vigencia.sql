-- Rutina mensual: cada rutina rige hasta el último día de un mes. Al empezar el mes
-- siguiente, la app pregunta si se continúa con la misma (y entonces se renueva hasta
-- el fin de ese mes) o si se edita o cambia.
-- Fechas en hora de Colombia. No contiene datos de salud. RLS de `rutina` ya aplica (user_id = auth.uid()).
alter table public.rutina
  add column vigente_hasta date
  default ((date_trunc('month', now() at time zone 'America/Bogota') + interval '1 month - 1 day')::date);

-- Rutinas existentes: rigen hasta el fin del mes en que se crearon.
update public.rutina
  set vigente_hasta = (date_trunc('month', creado_en at time zone 'America/Bogota') + interval '1 month - 1 day')::date
  where vigente_hasta is null;

alter table public.rutina alter column vigente_hasta set not null;
