/**
 * Guarda la rutina del Constructor en Supabase (`rutina` + `bloque_rutina`).
 * RLS garantiza que cada usuario solo escribe y lee sus filas.
 */
import type { Bloque, Rutina } from "./rutina";
import { bloquesDelDia, duracionTotalMin, normalizarRutina } from "./rutina";
import { createClient, supabaseConfigurado } from "./supabase/client";

const KEY_ID = "griegos.rutina.id";

export type ResultadoNube = "guardada" | "sin_sesion" | "error";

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
  const cabecera = { nombre: r.nombre, dias: r.dias, dias_entreno: r.diasEntreno, duracion_min: duracion };
  let id = localStorage.getItem(KEY_ID);

  if (id) {
    const { data, error } = await sb.from("rutina").update(cabecera).eq("id", id).select("id");
    if (error) return "error";
    if (!data?.length) id = null; // ya no existe: crear de nuevo
  }
  if (!id) {
    const { data, error } = await sb
      .from("rutina")
      .insert({ ...cabecera, user_id: user.id, autor_id: user.id, origen: "manual" })
      .select("id")
      .single();
    if (error || !data) return "error";
    id = data.id as string;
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

export type RutinaNube = Rutina & { id: string };

/**
 * Última rutina del usuario con sus bloques (el uid de cada bloque es su id en BD,
 * que el checklist usa para enlazar los registros). null si no hay sesión o rutina.
 */
export async function cargarRutinaNube(tipoDe: (ejercicioId: string) => Bloque["tipo"] | undefined): Promise<RutinaNube | null> {
  if (!supabaseConfigurado) return null;
  const sb = createClient();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return null;

  const { data: rutina } = await sb
    .from("rutina")
    .select("id, nombre, dias, dias_entreno")
    .order("creado_en", { ascending: false })
    .limit(1)
    .maybeSingle();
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
  return { id: rutina.id, ...normalizarRutina({ nombre: rutina.nombre, dias: rutina.dias ?? [], diasEntreno: rutina.dias_entreno ?? [], bloques }) };
}

/** Guarda solo los días de la semana de entreno (sin tocar los bloques ni el historial). */
export async function guardarDiasEntrenoNube(dias: number[]): Promise<ResultadoNube> {
  if (!supabaseConfigurado) return "sin_sesion";
  const id = localStorage.getItem(KEY_ID);
  const sb = createClient();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user || !id) return "sin_sesion";
  const { error } = await sb.from("rutina").update({ dias_entreno: dias }).eq("id", id);
  return error ? "error" : "guardada";
}
