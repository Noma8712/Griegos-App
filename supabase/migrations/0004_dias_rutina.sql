-- Rutinas por días o grupos (Día A/B, Pierna, Empuje…).
-- Los bloques ya llevan su día en bloque_rutina.dia (1…7). Aquí se guarda,
-- por cada día de la rutina y en ese mismo orden, su nombre y los días de la
-- semana en que toca (0 = domingo … 6 = sábado). Ejemplo:
--   [{"nombre": "Pierna", "semana": [1, 4]}, {"nombre": "Empuje", "semana": [2, 5]}]
-- Sin días de la semana asignados, la app rota los días en orden.
-- No contiene datos de salud. RLS de `rutina` ya aplica (user_id = auth.uid()).

alter table public.rutina
  add column dias jsonb not null default '[]'::jsonb
  check (jsonb_typeof(dias) = 'array' and jsonb_array_length(dias) <= 7);
