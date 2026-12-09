/**
 * Guarda la rutina del Constructor en Supabase (`rutina` + `bloque_rutina`).
 * Cada día de la rutina es un valor de `bloque_rutina.dia` (1…7); el nombre y los
 * días de la semana de cada uno van en `rutina.dias` (migración 0004).
 * RLS garantiza que cada usuario solo escribe y lee sus filas.
 */
import type { Bloque, DiaRutina, Rutina } from "./rutina";
import { duracionTotalMin, nombreDiaDefecto, nuevoDia } from "./rutina";
import { createClient, supabaseConfigurado } from "./supabase/client";

const KEY_ID = "griegos.rutina.id";

export type ResultadoNube = "guardada" | "sin_sesion" | "error";

/** Metadatos por día, en el orden de `dia` (índice 0 = dia 1). */
type DiaMeta = { nombre: string; semana: number[] };

function aFila(b: Bloque, dia: number, orden: number, rutinaId: string, userId: string) {
  return {
    rutina_id: rutinaId,
    user_id: userId,
    dia,
    orden,
    seccion: b.seccion,
    ejercicio_id: b.ejercicio_id,
    series: b.tipo === "fuerza" ? b.series : null,
    rondas: b.tipo === "intervalos" ? b.series : null,
    reps: b.reps,
    descanso_s: b.descanso_s,
    trabajo_s: b.trabajo_s,
    duracion_s: b.duracion_s,
  };
}

/** La columna `rutina.dias` no existe si la migración 0004 aún no se aplicó. */
const faltaColumnaDias = (e: { message?: string; code?: string } | null) =>
  !!e && (e.code === "PGRST204" || e.code === "42703" || /\bdias\b/.test(e.message ?? ""));

export async function guardarRutinaNube(r: Rutina): Promise<ResultadoNube> {
  if (!supabaseConfigurado) return "sin_sesion";
  const sb = createClient();
  const { data: auth } = await sb.auth.getUser();
  const user = auth.user;
  if (!user) return "sin_sesion";

  // Duración de referencia: la sesión más larga.
  const duracion = Math.max(0, ...r.dias.map((d) => duracionTotalMin(d.bloques)));
  const dias: DiaMeta[] = r.dias.map((d) => ({ nombre: d.nombre, semana: d.semana }));
  let cabecera: Record<string, unknown> = { nombre: r.nombre, duracion_min: duracion, dias };
  let id = localStorage.getItem(KEY_ID);

  // Si la columna `dias` aún no existe, guarda sin ella (los bloques conservan su día).
  async function conReintento<T extends { error: { message?: string; code?: string } | null }>(
    q: (c: Record<string, unknown>) => PromiseLike<T>,
  ): Promise<T> {
    const res = await q(cabecera);
    if (faltaColumnaDias(res.error)) {
      const { dias: _omit, ...resto } = cabecera;
      void _omit;
      cabecera = resto;
      return q(cabecera);
    }
    return res;
  }

  if (id) {
    const { data, error } = await conReintento((c) => sb.from("rutina").update(c).eq("id", id!).select("id"));
    if (error) return "error";
    if (!data?.length) id = null; // ya no existe: crear de nuevo
  }
  if (!id) {
    const { data, error } = await conReintento((c) =>
      sb.from("rutina").insert({ ...c, user_id: user.id, autor_id: user.id, origen: "manual" }).select("id").single(),
    );
    if (error || !data) return "error";
    id = (data as { id: string }).id;
    localStorage.setItem(KEY_ID, id);
  }

  const { error: errBorrar } = await sb.from("bloque_rutina").delete().eq("rutina_id", id);
  if (errBorrar) return "error";
  const filas = r.dias.flatMap((d, i) => d.bloques.map((b, orden) => aFila(b, i + 1, orden, id!, user.id)));
  if (filas.length) {
    const { error } = await sb.from("bloque_rutina").insert(filas);
    if (error) return "error";
  }
  return "guardada";
}

type FilaBloque = {
  id: string;
  dia: number;
  seccion: Bloque["seccion"];
  ejercicio_id: string;
  series: number | null;
  rondas: number | null;
  reps: number | null;
  descanso_s: number | null;
  trabajo_s: number | null;
  duracion_s: number | null;
};

export type RutinaNube = Rutina & { id: string };

/**
 * Última rutina del usuario con sus días y bloques (el uid de cada bloque es su id en BD,
 * que el checklist usa para enlazar los registros). null si no hay sesión o rutina.
 */
export async function cargarRutinaNube(tipoDe: (ejercicioId: string) => Bloque["tipo"] | undefined): Promise<RutinaNube | null> {
  if (!supabaseConfigurado) return null;
  const sb = createClient();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return null;

  const ultima = (campos: string) =>
    sb.from("rutina").select(campos).order("creado_en", { ascending: false }).limit(1).maybeSingle();
  let res = await ultima("id, nombre, dias");
  if (faltaColumnaDias(res.error)) res = await ultima("id, nombre");
  const rutina = res.data as unknown as { id: string; nombre: string; dias?: DiaMeta[] } | null;
  if (!rutina) return null;

  const { data: filas } = await sb
    .from("bloque_rutina")
    .select("id, dia, seccion, ejercicio_id, series, rondas, reps, descanso_s, trabajo_s, duracion_s")
    .eq("rutina_id", rutina.id)
    .order("dia")
    .order("orden");

  const meta = (rutina.dias ?? []).slice(0, 7);
  const maxDia = Math.max(meta.length, ...((filas ?? []) as FilaBloque[]).map((f) => f.dia), 1);
  const dias: DiaRutina[] = Array.from({ length: maxDia }, (_, i) => ({
    ...nuevoDia(i),
    nombre: meta[i]?.nombre || nombreDiaDefecto(i),
    semana: Array.isArray(meta[i]?.semana) ? meta[i].semana : [],
  }));

  for (const f of (filas ?? []) as FilaBloque[]) {
    const tipo = tipoDe(f.ejercicio_id);
    if (!tipo) continue;
    dias[f.dia - 1]?.bloques.push({
      uid: f.id,
      ejercicio_id: f.ejercicio_id,
      seccion: f.seccion,
      tipo,
      series: (tipo === "intervalos" ? f.rondas : f.series) ?? 1,
      reps: f.reps,
      descanso_s: f.descanso_s,
      trabajo_s: f.trabajo_s,
      duracion_s: f.duracion_s,
    });
  }
  localStorage.setItem(KEY_ID, rutina.id);
  return { id: rutina.id, nombre: rutina.nombre, dias };
}

/** ¿La cuenta ya tiene una rutina con ejercicios? (para decidir a dónde ir tras ingresar). */
export async function tieneRutinaNube(): Promise<boolean> {
  if (!supabaseConfigurado) return false;
  const { count } = await createClient().from("bloque_rutina").select("id", { count: "exact", head: true });
  return (count ?? 0) > 0;
}
