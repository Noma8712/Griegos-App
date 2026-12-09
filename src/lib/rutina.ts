/**
 * Rutina planificada (lado PLANIFICADO del modelo; ver docs/data-model.md).
 * Por ahora se guarda en el navegador; con Supabase irá a `rutina` + `bloque_rutina`.
 */
import type { Ejercicio } from "./catalogo";
import type { TipoMedicion } from "./domain";

export type Seccion = "calentamiento" | "principal" | "vuelta_calma";

export const SECCIONES: { id: Seccion; label: string }[] = [
  { id: "calentamiento", label: "Calentamiento" },
  { id: "principal", label: "Principal" },
  { id: "vuelta_calma", label: "Vuelta a la calma" },
];

export type Bloque = {
  uid: string;
  ejercicio_id: string;
  seccion: Seccion;
  tipo: TipoMedicion;
  /** fuerza: series · intervalos: rondas · flujo: 1 */
  series: number;
  /** fuerza: repeticiones */
  reps: number | null;
  /** fuerza: descanso entre series · intervalos: descanso entre rondas */
  descanso_s: number | null;
  /** intervalos: segundos de trabajo */
  trabajo_s: number | null;
  /** flujo: duración total */
  duracion_s: number | null;
};

/**
 * Un día (o grupo) de la rutina: «Día A», «Pierna», «Empuje»… con sus propios bloques.
 * `semana` son los días de la semana asignados (0 = domingo … 6 = sábado); vacío = rotación.
 */
export type DiaRutina = { uid: string; nombre: string; semana: number[]; bloques: Bloque[] };

export type Rutina = { nombre: string; dias: DiaRutina[] };

/** Límite del esquema (bloque_rutina.dia entre 1 y 7). */
export const MAX_DIAS = 7;

/** Lunes primero, como se lee la semana en Colombia. */
export const SEMANA: { id: number; corto: string; label: string }[] = [
  { id: 1, corto: "L", label: "Lunes" },
  { id: 2, corto: "M", label: "Martes" },
  { id: 3, corto: "X", label: "Miércoles" },
  { id: 4, corto: "J", label: "Jueves" },
  { id: 5, corto: "V", label: "Viernes" },
  { id: 6, corto: "S", label: "Sábado" },
  { id: 0, corto: "D", label: "Domingo" },
];

const SEG_POR_REP = 4; // tempo promedio
const TRANSICION_S = 30; // cambiar de ejercicio / preparar equipo

let contador = 0;
const nuevoUid = () => `b${Date.now().toString(36)}${(contador++).toString(36)}`;

export function seccionDe(e: Ejercicio): Seccion {
  if (e.rol_sesion === "calentamiento") return "calentamiento";
  if (e.rol_sesion === "vuelta_calma") return "vuelta_calma";
  return "principal";
}

/** Valores planificados por defecto, tomados de los rangos de la biblioteca. */
export function crearBloque(e: Ejercicio): Bloque {
  const base = { uid: nuevoUid(), ejercicio_id: e.id, seccion: seccionDe(e), tipo: e.tipo_medicion };
  if (e.tipo_medicion === "flujo") {
    return { ...base, series: 1, reps: null, descanso_s: null, trabajo_s: null, duracion_s: e.duracion_min_s ?? 300 };
  }
  if (e.tipo_medicion === "intervalos") {
    const trabajo = e.reps_min ?? 30;
    return { ...base, series: e.series_min ?? 4, reps: null, descanso_s: trabajo, trabajo_s: trabajo, duracion_s: null };
  }
  const descanso = e.rol_sesion === "principal" ? 90 : e.rol_sesion === "accesorio" ? 60 : 30;
  return {
    ...base,
    series: e.series_min ?? 1,
    reps: e.reps_max ?? e.reps_min ?? 10, // "al fallo" sin rango → 10 como referencia
    descanso_s: descanso,
    trabajo_s: null,
    duracion_s: null,
  };
}

export const nombreDiaDefecto = (i: number) => `Día ${"ABCDEFG"[i] ?? i + 1}`;

export const nuevoDia = (i: number, bloques: Bloque[] = []): DiaRutina => ({
  uid: nuevoUid(),
  nombre: nombreDiaDefecto(i),
  semana: [],
  bloques,
});

/** Asigna un día de la semana a un día de la rutina y lo quita de los demás (un día de la semana = una sesión). */
export function alternarSemana(dias: DiaRutina[], uid: string, diaSemana: number): DiaRutina[] {
  const actual = dias.find((d) => d.uid === uid);
  if (!actual) return dias;
  const quitar = actual.semana.includes(diaSemana);
  return dias.map((d) => {
    if (d.uid === uid)
      return { ...d, semana: quitar ? d.semana.filter((x) => x !== diaSemana) : [...d.semana, diaSemana].sort((a, b) => a - b) };
    return { ...d, semana: d.semana.filter((x) => x !== diaSemana) };
  });
}

export const todosLosBloques = (r: Rutina) => r.dias.flatMap((d) => d.bloques);

/** Texto corto de los días asignados: «L · J». */
export const resumenSemana = (semana: number[]) =>
  SEMANA.filter((s) => semana.includes(s.id)).map((s) => s.corto).join(" · ");

export type SesionDeHoy =
  | { tipo: "programada"; indice: number }
  | { tipo: "rotacion"; indice: number }
  | { tipo: "descanso"; siguiente: number | null }
  | { tipo: "vacia" };

/**
 * Qué día de la rutina toca hoy.
 * - Si algún día tiene días de la semana asignados, manda el calendario
 *   (y un día sin asignar es descanso).
 * - Si no, rota: el siguiente al último entrenado (`ultimoDia`, 1-based como en BD).
 */
export function sesionDeHoy(r: Rutina, diaSemana: number, ultimoDia: number | null): SesionDeHoy {
  const conBloques = r.dias.map((d, i) => ({ d, i })).filter((x) => x.d.bloques.length > 0);
  if (conBloques.length === 0) return { tipo: "vacia" };
  if (conBloques.some((x) => x.d.semana.length > 0)) {
    const hoy = conBloques.find((x) => x.d.semana.includes(diaSemana));
    if (hoy) return { tipo: "programada", indice: hoy.i };
    for (let k = 1; k <= 7; k++) {
      const sig = conBloques.find((x) => x.d.semana.includes((diaSemana + k) % 7));
      if (sig) return { tipo: "descanso", siguiente: sig.i };
    }
    return { tipo: "descanso", siguiente: null };
  }
  const ultimo = ultimoDia == null ? -1 : ultimoDia - 1;
  const sig = conBloques.find((x) => x.i > ultimo) ?? conBloques[0];
  return { tipo: "rotacion", indice: sig.i };
}

/** Acepta el formato anterior ({ nombre, bloques }: una sola sesión) y lo pasa a días. */
export function normalizarRutina(raw: unknown): Rutina | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as { nombre?: string; bloques?: Bloque[]; dias?: DiaRutina[] };
  const nombre = r.nombre || "Mi rutina";
  if (Array.isArray(r.dias)) {
    const dias = r.dias.slice(0, MAX_DIAS).map((d, i) => ({
      uid: d.uid || nuevoUid(),
      nombre: d.nombre || nombreDiaDefecto(i),
      semana: Array.isArray(d.semana) ? d.semana : [],
      bloques: Array.isArray(d.bloques) ? d.bloques : [],
    }));
    return { nombre, dias: dias.length ? dias : [nuevoDia(0)] };
  }
  return { nombre, dias: [nuevoDia(0, Array.isArray(r.bloques) ? r.bloques : [])] };
}

export const duplicar = (b: Bloque): Bloque => ({ ...b, uid: nuevoUid() });

/** Duración estimada en segundos, incluida la transición. */
export function duracionBloque(b: Bloque): number {
  let s: number;
  if (b.tipo === "flujo") s = b.duracion_s ?? 0;
  else if (b.tipo === "intervalos") s = b.series * ((b.trabajo_s ?? 0) + (b.descanso_s ?? 0));
  else s = b.series * (b.reps ?? 0) * SEG_POR_REP + Math.max(0, b.series - 1) * (b.descanso_s ?? 0);
  return s + TRANSICION_S;
}

export const duracionTotalMin = (bloques: Bloque[]) =>
  Math.round(bloques.reduce((t, b) => t + duracionBloque(b), 0) / 60);

/** Mueve un bloque dentro de su sección (dir -1 = arriba, 1 = abajo). */
export function mover(bloques: Bloque[], uid: string, dir: -1 | 1): Bloque[] {
  const i = bloques.findIndex((b) => b.uid === uid);
  if (i < 0) return bloques;
  const seccion = bloques[i].seccion;
  let j = i + dir;
  while (j >= 0 && j < bloques.length && bloques[j].seccion !== seccion) j += dir;
  if (j < 0 || j >= bloques.length) return bloques;
  const copia = [...bloques];
  [copia[i], copia[j]] = [copia[j], copia[i]];
  return copia;
}

/** Ordena por sección conservando el orden interno. */
export const ordenarPorSeccion = (bloques: Bloque[]) =>
  SECCIONES.flatMap((s) => bloques.filter((b) => b.seccion === s.id));

const KEY = "griegos.rutina";
export const guardarRutina = (r: Rutina) => localStorage.setItem(KEY, JSON.stringify(r));
export function leerRutina(): Rutina | null {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return normalizarRutina(JSON.parse(raw));
  } catch {
    return null;
  }
}
