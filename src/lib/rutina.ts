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

export type Rutina = { nombre: string; bloques: Bloque[] };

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
  return raw ? (JSON.parse(raw) as Rutina) : null;
}
