/** Guardar la sesión realizada (sesion_programada + registro) y leer el historial. */
import type { Bloque } from "./rutina";
import { fechaLocal, type EstadoSesion } from "./sesion";
import { createClient, supabaseConfigurado } from "./supabase/client";

export type Resultado = { hecho: boolean; reps: number | null; carga: number | null };

const esUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export async function guardarSesion(args: {
  rutinaId: string;
  /** Día de la rutina entrenado (1-based, como bloque_rutina.dia). */
  dia: number;
  bloques: Bloque[];
  resultados: Record<string, Resultado>;
  estado: EstadoSesion;
  duracionS: number;
}): Promise<"guardada" | "sin_sesion" | "error"> {
  if (!supabaseConfigurado) return "sin_sesion";
  const sb = createClient();
  const { data: auth } = await sb.auth.getUser();
  const user = auth.user;
  if (!user) return "sin_sesion";

  const { data: sesion, error } = await sb
    .from("sesion_programada")
    .insert({
      user_id: user.id,
      rutina_id: args.rutinaId,
      dia_rutina: args.dia,
      fecha: fechaLocal(),
      estado: args.estado,
      duracion_real_s: Math.round(args.duracionS),
      completada_en: new Date().toISOString(),
    })
    .select("id")
    .single();
  if (error || !sesion) return "error";

  const filas = args.bloques.map((b) => {
    const r = args.resultados[b.uid];
    return {
      user_id: user.id,
      sesion_id: sesion.id,
      bloque_id: esUuid(b.uid) ? b.uid : null,
      ejercicio_id: b.ejercicio_id,
      planificado: { series: b.series, reps: b.reps, descanso_s: b.descanso_s, trabajo_s: b.trabajo_s, duracion_s: b.duracion_s },
      hecho: r?.hecho ?? false,
      reps: r?.reps ?? null,
      carga: r?.carga ?? null,
    };
  });
  const { error: errReg } = await sb.from("registro").insert(filas);
  return errReg ? "error" : "guardada";
}

export type Historial = {
  nombre: string | null;
  fechasEntrenadas: string[];
  /** Día de la rutina de la última sesión entrenada (para rotar al siguiente). */
  ultimoDia: number | null;
};

/** Nombre del perfil, fechas con sesión completa o parcial (últimos 90 días) y último día entrenado. */
export async function cargarHistorial(): Promise<Historial | null> {
  if (!supabaseConfigurado) return null;
  const sb = createClient();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return null;
  const desde = new Date();
  desde.setDate(desde.getDate() - 90);
  const [perfil, sesiones] = await Promise.all([
    sb.from("perfil").select("nombre").eq("user_id", auth.user.id).maybeSingle(),
    sb
      .from("sesion_programada")
      .select("fecha, dia_rutina")
      .in("estado", ["completa", "parcial"])
      .gte("fecha", fechaLocal(desde))
      .order("completada_en", { ascending: false, nullsFirst: false }),
  ]);
  const filas = (sesiones.data ?? []) as { fecha: string; dia_rutina: number }[];
  return {
    nombre: perfil.data?.nombre ?? null,
    fechasEntrenadas: filas.map((s) => s.fecha),
    ultimoDia: filas[0]?.dia_rutina ?? null,
  };
}

/**
 * Guarda en la rutina los descansos ajustados durante la sesión.
 * Actualiza cada bloque en su lugar (no lo borra y reinserta), así el historial
 * de la sesión que se acaba de guardar sigue ligado a sus bloques.
 */
export async function actualizarDescansos(cambios: { uid: string; descanso_s: number }[]): Promise<"guardada" | "error"> {
  const conId = cambios.filter((c) => esUuid(c.uid));
  if (!supabaseConfigurado || conId.length === 0) return "guardada";
  const sb = createClient();
  const resultados = await Promise.all(
    conId.map((c) => sb.from("bloque_rutina").update({ descanso_s: c.descanso_s }).eq("id", c.uid)),
  );
  return resultados.some((r) => r.error) ? "error" : "guardada";
}
