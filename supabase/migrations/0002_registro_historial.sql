-- El historial (registro) debe sobrevivir a la edición de la rutina.
-- Al guardar en el Constructor se reemplazan los bloques; antes eso borraba
-- en cascada los registros. Ahora cada registro guarda su ejercicio y lo
-- planificado, y el vínculo al bloque pasa a null si el bloque se borra.

alter table public.registro
  add column ejercicio_id text references public.ejercicio(id),
  add column planificado jsonb,
  alter column bloque_id drop not null;

alter table public.registro drop constraint registro_bloque_id_fkey;
alter table public.registro
  add constraint registro_bloque_id_fkey
  foreign key (bloque_id) references public.bloque_rutina(id) on delete set null;

-- Duración real de la sesión (temporizador del checklist).
alter table public.sesion_programada
  add column duracion_real_s integer,
  add column completada_en timestamptz;

create index on public.registro (user_id, sesion_id);
