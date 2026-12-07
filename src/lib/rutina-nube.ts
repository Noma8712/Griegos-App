/**
 * Guarda la rutina del Constructor en Supabase (`rutina` + `bloque_rutina`).
 * RLS garantiza que cada usuario solo escribe y lee sus filas.
 */
import type { Bloque, Rutina } from "./rutina";
import { duracionTotalMin } from "./rutina";
import { createClient, supabaseConfigurado } from "./supabase/client";

const KEY_ID = "griegos.rutina.id";

export type ResultadoNube = "guardada" | "sin_sesion" | "error";

function aFila(b: Bloque, orden: number, rutinaId: string, userId: string) {
  return {
    rutina_id: rutinaId,
    user_id: userId,
    dia: 1, // una sesión por rutina por ahora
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

  const cabecera = { nombre: r.nombre, duracion_min: duracionTotalMin(r.bloques) };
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
