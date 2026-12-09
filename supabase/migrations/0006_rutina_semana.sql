-- SIN USO desde que se eligió la rotación (rutina.dias_entreno, 0005). Se conserva porque
-- ya está aplicada en Supabase; la app no lee ni escribe esta columna.
-- Calendario de la rutina: qué día de la rutina toca cada día de la semana.
-- semana[1..7] indexado por día de la semana empezando en domingo (getDay() + 1):
-- 1–7 = día de la rutina (bloque_rutina.dia), 0 = descanso.
-- Vacío = sin calendario: la app rota los días en orden.
-- No contiene datos de salud. RLS de `rutina` ya aplica (user_id = auth.uid()).
alter table public.rutina
  add column semana smallint[] not null default '{}'
  check (cardinality(semana) in (0, 7) and 0 <= all(semana) and 7 >= all(semana));
