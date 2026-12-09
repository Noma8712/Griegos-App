-- Rutina por días: cada día (bloque_rutina.dia, 1–7) es una sesión distinta.
-- dias[i] guarda el nombre opcional del día i+1 (p. ej. 'Pierna'); su largo es el número de días.
alter table public.rutina
  add column dias text[] not null default '{""}'
  check (cardinality(dias) between 1 and 7);
