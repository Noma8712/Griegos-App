/** Guardar la sesión realizada (sesion_programada + registro) y leer el historial. */
import type { Bloque } from "./rutina";
import type { FilaRegistro } from "./calendario";
import type { Evento, Pendiente } from "./pendientes";
import { fechaLocal, type EstadoSesion, type Series } from "./sesion";
import { createClient, supabaseConfigurado } from "./supabase/client";

export type Resultado = {
  hecho: boolean;
  reps: number | null;
  carga: number | null;
  /** Series marcadas en la sesión (fuerza), con sus reps y carga reales. */
  series?: Series;
};

const esUuid = (s: string) => /^[0-9a-f-]{36}$/i.test(s);

export async function guardarSesion(args: {
  rutinaId: string;
  /** Día de la rutina que se entrenó (1–7). */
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

  // Por ejercicio: una fila resumen (serie = null) y una fila por cada serie marcada (serie = 1…n).
  const filas = args.bloques.flatMap((b) => {
    const r = args.resultados[b.uid];
    const base = {
      user_id: user.id,
      sesion_id: sesion.id,
      bloque_id: esUuid(b.uid) ? b.uid : null,
      ejercicio_id: b.ejercicio_id,
      planificado: { series: b.series, reps: b.reps, descanso_s: b.descanso_s, trabajo_s: b.trabajo_s, duracion_s: b.duracion_s },
    };
    const series = Object.entries(r?.series ?? {})
      .map(([n, x]) => ({ ...base, serie: Number(n), hecho: true, reps: x.reps, carga: x.carga }))
      .sort((a, z) => a.serie - z.serie);
    return [{ ...base, serie: null, hecho: r?.hecho ?? false, reps: r?.reps ?? null, carga: r?.carga ?? null }, ...series];
  });
  const { error: errReg } = await sb.from("registro").insert(filas);
  return errReg ? "error" : "guardada";
}

export type Historial = {
  nombre: string | null;
  fechasEntrenadas: string[];
  /** Día de la rutina de la última sesión hecha (para proponer el siguiente). */
  ultimoDia: number | null;
  /** Sesiones hechas y días saltados, con su rutina (para los días pendientes). */
  eventos: (Evento & { rutinaId: string | null })[];
};

/** Nombre del perfil, fechas con sesión completa o parcial y días saltados (últimos 90 días). */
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
      .select("fecha, dia_rutina, estado, rutina_id")
      .in("estado", ["completa", "parcial", "no_realizada"])
      .gte("fecha", fechaLocal(desde))
      .order("completada_en", { ascending: false, nullsFirst: false }),
  ]);
  const filas = (sesiones.data ?? []) as { fecha: string; dia_rutina: number; estado: EstadoSesion; rutina_id: string | null }[];
  const hechas = filas.filter((s) => s.estado !== "no_realizada");
  return {
    nombre: perfil.data?.nombre ?? null,
    fechasEntrenadas: hechas.map((s) => s.fecha),
    ultimoDia: hechas[0]?.dia_rutina ?? null,
    // Del más antiguo al más reciente (la consulta viene al revés).
    eventos: [...filas].reverse().map((s) => ({ fecha: s.fecha, dia: s.dia_rutina, hecho: s.estado !== "no_realizada", rutinaId: s.rutina_id })),
  };
}

/**
 * Guarda días programados que el usuario decidió saltar: una sesión «no realizada»
 * por día, en la fecha en que tocaba. No cuentan como entrenados ni rompen nada del historial.
 */
export async function saltarDias(rutinaId: string, dias: Pendiente[]): Promise<"guardada" | "sin_sesion" | "error"> {
  if (!supabaseConfigurado) return "sin_sesion";
  const sb = createClient();
  const { data: auth } = await sb.auth.getUser();
  const user = auth.user;
  if (!user) return "sin_sesion";
  if (dias.length === 0) return "guardada";
  const { error } = await sb.from("sesion_programada").insert(
    dias.map((d) => ({
      user_id: user.id,
      rutina_id: rutinaId,
      dia_rutina: d.dia,
      fecha: d.fecha,
      estado: "no_realizada",
      completada_en: new Date().toISOString(),
    })),
  );
  return error ? "error" : "guardada";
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

export type SesionDelDia = {
  id: string;
  fecha: string;
  diaRutina: number;
  estado: EstadoSesion;
  duracionS: number | null;
  registro: FilaRegistro[];
};

/**
 * Sesiones hechas (completas o parciales) entre dos fechas, con su registro por serie.
 * null si no hay cuenta; [] si hubo un error de red (el calendario muestra solo el plan).
 */
export async function cargarSesionesRango(desde: string, hasta: string): Promise<SesionDelDia[] | null> {
  if (!supabaseConfigurado) return null;
  const sb = createClient();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return null;
  const { data, error } = await sb
    .from("sesion_programada")
    .select("id, fecha, dia_rutina, estado, duracion_real_s, completada_en, registro(ejercicio_id, serie, hecho, reps, carga, planificado)")
    .in("estado", ["completa", "parcial"])
    .gte("fecha", desde)
    .lte("fecha", hasta)
    .order("completada_en", { ascending: true, nullsFirst: true });
  if (error || !data) return [];
  return data.map((s) => ({
    id: s.id as string,
    fecha: s.fecha as string,
    diaRutina: s.dia_rutina as number,
    estado: s.estado as EstadoSesion,
    duracionS: (s.duracion_real_s as number | null) ?? null,
    registro: ((s.registro as FilaRegistro[] | null) ?? []).map((r) => ({ ...r, carga: r.carga == null ? null : Number(r.carga) })),
  }));
}
