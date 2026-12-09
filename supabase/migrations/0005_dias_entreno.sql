-- Días de la semana en que se entrena (ISO: 1 = lunes … 7 = domingo).
-- Los días de la rutina rotan sobre estas fechas; vacío = sin agenda fija.
alter table public.rutina
  add column dias_entreno smallint[] not null default '{}'
  check (dias_entreno <@ array[1,2,3,4,5,6,7]::smallint[]);
