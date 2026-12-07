-- Griegos — esquema inicial (MVP alumno). Ver docs/data-model.md.
-- Principio: separar lo PLANIFICADO (bloque_rutina) de lo REALIZADO (registro).
-- RLS: cada usuario solo accede a sus filas. El catálogo de ejercicios es de solo lectura.

create type rol_usuario      as enum ('alumno', 'entrenador');
create type pilar            as enum ('fuerza', 'hiit', 'cuerpo_mente');
create type tipo_medicion    as enum ('fuerza', 'intervalos', 'flujo');
create type nivel            as enum ('principiante', 'intermedio', 'avanzado');
create type origen_rutina    as enum ('manual', 'ia');
create type rol_sesion       as enum ('calentamiento', 'principal', 'accesorio', 'vuelta_calma');
create type equipo_acceso    as enum ('peso_corporal', 'casa', 'gimnasio');
create type seccion_bloque   as enum ('calentamiento', 'principal', 'vuelta_calma');
create type estado_sesion    as enum ('pendiente', 'completa', 'parcial', 'no_realizada');
create type trigger_mensaje  as enum ('recordatorio', 'reenganche', 'racha', 'al_abrir');
create type unidad_carga     as enum ('kg', 'lb');

-- Usuario (extiende auth.users) ---------------------------------------------
create table public.usuario (
  id         uuid primary key references auth.users(id) on delete cascade,
  correo     text not null,
  rol        rol_usuario not null default 'alumno',
  creado_en  timestamptz not null default now()
);

-- Perfil (1:1) — contiene datos de salud (sensibles, Ley 1581) ---------------
create table public.perfil (
  user_id              uuid primary key references public.usuario(id) on delete cascade,
  nombre               text,
  genero               text check (genero in ('h', 'm', 'otro')),
  edad                 smallint check (edad between 13 and 100),
  estatura_cm          numeric(5,1),
  peso_kg              numeric(5,1),
  tipo_cuerpo          text check (tipo_cuerpo in ('delgado', 'promedio', 'robusto')),
  nivel                nivel,
  meta_principal       text,
  metas_secundarias    text[] not null default '{}' check (cardinality(metas_secundarias) <= 2),
  dias_semana          smallint check (dias_semana between 1 and 7),
  min_sesion           smallint check (min_sesion between 10 and 180),
  lugar                text,
  equipo               text[] not null default '{}',
  par_q_respuestas     jsonb not null default '{}',
  -- Calculado en BD: no se puede falsear desde el cliente.
  par_q_riesgo         boolean generated always as (
                         jsonb_path_exists(par_q_respuestas, '$.* ? (@ == true)')
                       ) stored,
  unidades             unidad_carga not null default 'kg',
  consentimiento_datos boolean not null default false,
  consentimiento_en    timestamptz,
  actualizado_en       timestamptz not null default now()
);

-- Ejercicio (catálogo / seed) ------------------------------------------------
-- Datos: supabase/seed.sql, generado con `npm run seed` desde data/ejercicios.csv.
create table public.ejercicio (
  id               text primary key,            -- p. ej. PIE-001, HIT-003, MED-002
  nombre           text not null,
  nombre_en        text,
  grupo_muscular   text not null,
  rol_sesion       rol_sesion not null,
  pilar            pilar not null,
  subdisciplina    text not null,
  tipo_medicion    tipo_medicion not null,
  nivel            nivel not null,
  equipo_texto     text not null,              -- tal como está en la hoja
  equipo_acceso    equipo_acceso not null,     -- acceso mínimo, para filtrar
  musculos         text[] not null default '{}',
  etiquetas_riesgo text[] not null default '{}',  -- normalizadas: lumbar, rodilla, hombro…
  riesgo_texto     text,
  series_min       smallint, series_max smallint,   -- intervalos: rondas
  reps_min         smallint, reps_max   smallint,   -- intervalos: segundos de trabajo
  duracion_min_s   integer,  duracion_max_s integer, -- flujo
  intensidad       text,
  notas            text,
  video_url        text,
  estado           text not null default 'por_validar' check (estado in ('por_validar', 'validado'))
);

-- Rutina y bloques (PLANIFICADO) ---------------------------------------------
create table public.rutina (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.usuario(id) on delete cascade,
  autor_id         uuid references public.usuario(id),
  nombre           text not null,
  origen           origen_rutina not null,
  duracion_min     smallint,
  razon_ia         text,                          -- "por qué se armó así"
  creado_en        timestamptz not null default now()
);

create table public.bloque_rutina (
  id            uuid primary key default gen_random_uuid(),
  rutina_id     uuid not null references public.rutina(id) on delete cascade,
  user_id       uuid not null references public.usuario(id) on delete cascade,
  dia           smallint not null check (dia between 1 and 7),
  orden         smallint not null,
  seccion       seccion_bloque not null default 'principal',
  ejercicio_id  text not null references public.ejercicio(id),
  -- Fuerza
  series        smallint, reps smallint, carga numeric(6,2), tempo text, descanso_s smallint,
  -- Intervalos
  trabajo_s     smallint, rondas smallint,
  -- Flujo
  duracion_s    integer
);
create index on public.bloque_rutina (rutina_id, dia, orden);

-- Sesión programada ----------------------------------------------------------
create table public.sesion_programada (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references public.usuario(id) on delete cascade,
  rutina_id        uuid not null references public.rutina(id) on delete cascade,
  dia_rutina       smallint not null,
  fecha            date not null,
  hora_recordatorio time,
  estado           estado_sesion not null default 'pendiente'
);
create index on public.sesion_programada (user_id, fecha);

-- Registro (REALIZADO) -------------------------------------------------------
create table public.registro (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.usuario(id) on delete cascade,
  sesion_id   uuid not null references public.sesion_programada(id) on delete cascade,
  bloque_id   uuid not null references public.bloque_rutina(id) on delete cascade,
  serie       smallint,
  reps        smallint, carga numeric(6,2), trabajo_s smallint, duracion_s integer,
  hecho       boolean not null default false,
  registrado_en timestamptz not null default now()
);

-- Mensajes motivacionales ----------------------------------------------------
create table public.mensaje_motivacional (
  id         uuid primary key default gen_random_uuid(),
  plantilla  text not null,
  autor      text,
  categoria  text,
  trigger    trigger_mensaje not null,
  pilar      pilar,
  tono       text default 'estoico'
);

create table public.preferencias_avisos (
  user_id            uuid primary key references public.usuario(id) on delete cascade,
  recordatorio       boolean not null default true,
  reenganche         boolean not null default true,
  racha              boolean not null default true,
  frase_al_abrir     boolean not null default false,
  frecuencia         text not null default 'normal' check (frecuencia in ('minima','normal','alta')),
  silencio_desde     time not null default '22:00',
  silencio_hasta     time not null default '06:00'
);

-- Costo de IA (control de costos desde el día uno) ---------------------------
create table public.generacion_ia (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.usuario(id) on delete cascade,
  rutina_id      uuid references public.rutina(id) on delete set null,
  modelo         text not null,
  tokens_entrada integer, tokens_salida integer,
  costo_usd      numeric(10,6),
  valido         boolean,
  creado_en      timestamptz not null default now()
);

-- v2: asignación entrenador-alumno (tabla prevista, sin uso en MVP)
create table public.asignacion_entrenador (
  entrenador_id uuid references public.usuario(id) on delete cascade,
  alumno_id     uuid references public.usuario(id) on delete cascade,
  primary key (entrenador_id, alumno_id)
);

-- RLS ------------------------------------------------------------------------
alter table public.usuario               enable row level security;
alter table public.perfil                enable row level security;
alter table public.ejercicio             enable row level security;
alter table public.rutina                enable row level security;
alter table public.bloque_rutina         enable row level security;
alter table public.sesion_programada     enable row level security;
alter table public.registro              enable row level security;
alter table public.mensaje_motivacional  enable row level security;
alter table public.preferencias_avisos   enable row level security;
alter table public.generacion_ia         enable row level security;
alter table public.asignacion_entrenador enable row level security;

-- usuario: solo lectura (el rol no lo puede cambiar el propio usuario).
create policy "leer_propio" on public.usuario for select using (id = (select auth.uid()));

do $$
declare t text;
begin
  foreach t in array array['perfil','rutina','bloque_rutina','sesion_programada','registro','preferencias_avisos']
  loop
    execute format(
      'create policy "propio" on public.%I for all using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Generaciones IA: el usuario solo lee; inserta el servidor (service role).
create policy "leer_propio" on public.generacion_ia for select using (user_id = (select auth.uid()));

-- Catálogos: lectura para usuarios autenticados.
create policy "leer" on public.ejercicio            for select to authenticated using (true);
create policy "leer" on public.mensaje_motivacional for select to authenticated using (true);

-- Al registrarse: crear fila de usuario + perfil + preferencias.
create function public.al_crear_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.usuario (id, correo) values (new.id, new.email);
  insert into public.perfil (user_id) values (new.id);
  insert into public.preferencias_avisos (user_id) values (new.id);
  return new;
end $$;

revoke execute on function public.al_crear_usuario() from public, anon, authenticated;

create trigger al_crear_usuario after insert on auth.users
  for each row execute function public.al_crear_usuario();
