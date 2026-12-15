/**
 * Guarda la rutina del Constructor en Supabase (`rutina` + `bloque_rutina`).
 * RLS garantiza que cada usuario solo escribe y lee sus filas.
 */
import type { Bloque, Rutina } from "./rutina";
import { bloquesDelDia, duracionTotalMin, normalizarRutina } from "./rutina";
import { fechaLocal } from "./sesion";
import { finDeMes, guardarVigenciaLocal, leerVigenciaLocal } from "./vigencia";
import { createClient, supabaseConfigurado } from "./supabase/client";

const KEY_ID = "griegos.rutina.id";

export type ResultadoNube = "guardada" | "sin_sesion" | "error";

type Err = { message?: string; code?: string } | null;
/** La columna `rutina.semana` no existe todavía (migración 0005 sin aplicar). */
const faltaColumna = (e: Err, col: string) =>
  !!e && (e.code === "PGRST204" || e.code === "42703") && (e.message ?? "").includes(col);
const faltaSemana = (e: Err) => !!e && (e.code === "PGRST204" || e.code === "42703") && /semana/.test(e.message ?? "");

function aFila(b: Bloque, orden: number, rutinaId: string, userId: string) {
  return {
    rutina_id: rutinaId,
    user_id: userId,
    dia: b.dia,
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

export async function guardarRutinaNube(r: Rutina): Promise<ResultadoNube> {
  if (!supabaseConfigurado) return "sin_sesion";
  const sb = createClient();
  const { data: auth } = await sb.auth.getUser();
  const user = auth.user;
  if (!user) return "sin_sesion";

  // duracion_min = la sesión más larga de la semana.
  const duracion = Math.max(0, ...r.dias.map((_, i) => duracionTotalMin(bloquesDelDia(r.bloques, i + 1))));
  let cabecera: Record<string, unknown> = { nombre: r.nombre, dias: r.dias, semana: r.semana ?? [], duracion_min: duracion };
  let id = localStorage.getItem(KEY_ID);

  // Si la migración 0005 (rutina.semana) aún no está aplicada, guarda sin el calendario.
  async function conReintento<T extends { error: Err }>(q: (c: Record<string, unknown>) => PromiseLike<T>): Promise<T> {
    const res = await q(cabecera);
    if (!faltaSemana(res.error)) return res;
    const { semana: _s, ...resto } = cabecera;
    void _s;
    cabecera = resto;
    return q(cabecera);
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
  if (r.bloques.length) {
    const filas = r.bloques.map((b, i) => aFila(b, i, id!, user.id));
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

/** creadoEn = fecha local (AAAA-MM-DD) en que se creó la rutina. */
export type RutinaNube = Rutina & { id: string; creadoEn: string; vigenteHasta: string };

/**
 * Última rutina del usuario con sus bloques (el uid de cada bloque es su id en BD,
 * que el checklist usa para enlazar los registros). null si no hay sesión o rutina.
 */
export async function cargarRutinaNube(tipoDe: (ejercicioId: string) => Bloque["tipo"] | undefined): Promise<RutinaNube | null> {
  if (!supabaseConfigurado) return null;
  const sb = createClient();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return null;

  const ultima = (campos: string) =>
    sb.from("rutina").select(campos).order("creado_en", { ascending: false }).limit(1).maybeSingle();
  let res = await ultima("id, nombre, dias, semana, creado_en, vigente_hasta");
  // Migración 0006 (vigente_hasta) sin aplicar: la vigencia se lleva en el dispositivo.
  if (faltaColumna(res.error, "vigente_hasta")) res = await ultima("id, nombre, dias, semana, creado_en");
  if (faltaSemana(res.error)) res = await ultima("id, nombre, dias, creado_en");
  const rutina = res.data as unknown as {
    id: string;
    nombre: string;
    dias: string[] | null;
    semana?: number[] | null;
    creado_en: string;
    vigente_hasta?: string | null;
  } | null;
  if (!rutina) return null;

  const { data: filas } = await sb
    .from("bloque_rutina")
    .select("id, dia, seccion, ejercicio_id, series, rondas, reps, descanso_s, trabajo_s, duracion_s")
    .eq("rutina_id", rutina.id)
    .order("dia")
    .order("orden");

  const bloques: Bloque[] = ((filas ?? []) as FilaBloque[]).flatMap((f) => {
    const tipo = tipoDe(f.ejercicio_id);
    if (!tipo) return [];
    return [{
      uid: f.id,
      dia: f.dia,
      ejercicio_id: f.ejercicio_id,
      seccion: f.seccion,
      tipo,
      series: (tipo === "intervalos" ? f.rondas : f.series) ?? 1,
      reps: f.reps,
      descanso_s: f.descanso_s,
      trabajo_s: f.trabajo_s,
      duracion_s: f.duracion_s,
    }];
  });
  localStorage.setItem(KEY_ID, rutina.id);
  const creadoEn = fechaLocal(new Date(rutina.creado_en));
  const vigenteHasta = rutina.vigente_hasta ?? leerVigenciaLocal(rutina.id) ?? finDeMes(creadoEn);
  return { id: rutina.id, creadoEn, vigenteHasta, ...normalizarRutina({ nombre: rutina.nombre, dias: rutina.dias ?? [], semana: rutina.semana ?? [], bloques }) };
}

/**
 * Continuar con la misma rutina este mes: rige hasta el último día del mes actual.
 * Devuelve la nueva fecha. Si la migración 0006 no está aplicada, se guarda en el dispositivo.
 */
export async function renovarRutina(rutinaId: string): Promise<{ resultado: ResultadoNube; hasta: string }> {
  const hasta = finDeMes();
  if (!supabaseConfigurado) return { resultado: "sin_sesion", hasta };
  const sb = createClient();
  const { error } = await sb.from("rutina").update({ vigente_hasta: hasta }).eq("id", rutinaId);
  if (error && !faltaColumna(error, "vigente_hasta")) return { resultado: "error", hasta };
  guardarVigenciaLocal(rutinaId, hasta);
  return { resultado: "guardada", hasta };
}
