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
  /** Día de la rutina al que pertenece (1–7): cada día es una sesión distinta. */
  dia: number;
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
 * dias[i] = nombre opcional del día i+1 (p. ej. "Pierna"); su largo es el número de días.
 * semana (opcional) = qué día de la rutina toca cada día de la semana:
 * 7 valores indexados por getDay() (0 = domingo), 1–7 = día de la rutina, 0 = descanso.
 * Vacío = sin calendario: Hoy rota los días en orden.
 */
export type Rutina = { nombre: string; dias: string[]; bloques: Bloque[]; semana?: number[] };

/** Días de la semana, lunes primero; id = getDay(). */
export const SEMANA: { id: number; corto: string; label: string }[] = [
  { id: 1, corto: "L", label: "lunes" },
  { id: 2, corto: "M", label: "martes" },
  { id: 3, corto: "X", label: "miércoles" },
  { id: 4, corto: "J", label: "jueves" },
  { id: 5, corto: "V", label: "viernes" },
  { id: 6, corto: "S", label: "sábado" },
  { id: 0, corto: "D", label: "domingo" },
];

export const MAX_DIAS = 7;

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
export function crearBloque(e: Ejercicio, dia = 1): Bloque {
  const base = { uid: nuevoUid(), dia, ejercicio_id: e.id, seccion: seccionDe(e), tipo: e.tipo_medicion };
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
  const { seccion, dia } = bloques[i];
  let j = i + dir;
  while (j >= 0 && j < bloques.length && (bloques[j].seccion !== seccion || bloques[j].dia !== dia)) j += dir;
  if (j < 0 || j >= bloques.length) return bloques;
  const copia = [...bloques];
  [copia[i], copia[j]] = [copia[j], copia[i]];
  return copia;
}

/** Ordena por día y luego por sección, conservando el orden interno. */
export const ordenarPorSeccion = (bloques: Bloque[]) => {
  const dias = [...new Set(bloques.map((b) => b.dia))].sort((a, b) => a - b);
  return dias.flatMap((d) => SECCIONES.flatMap((s) => bloques.filter((b) => b.dia === d && b.seccion === s.id)));
};

export const bloquesDelDia = (bloques: readonly Bloque[], dia: number) => bloques.filter((b) => b.dia === dia);

/** "Día 2 · Pierna" o "Día 2" si no tiene nombre. */
export const etiquetaDia = (dias: readonly string[], dia: number) =>
  `Día ${dia}${dias[dia - 1]?.trim() ? ` · ${dias[dia - 1].trim()}` : ""}`;

/**
 * Rutina con forma válida: rutinas antiguas (sin días) quedan todas en el Día 1,
 * y siempre hay al menos tantos días como el mayor día usado.
 */
export function normalizarRutina(r: { nombre?: string; dias?: string[]; bloques?: Partial<Bloque>[]; semana?: number[] }): Rutina {
  const bloques = (r.bloques ?? []).map((b) => ({ ...b, dia: b.dia && b.dia >= 1 ? Math.min(b.dia, MAX_DIAS) : 1 }) as Bloque);
  const n = Math.max(1, r.dias?.length ?? 0, ...bloques.map((b) => b.dia));
  const dias = Array.from({ length: n }, (_, i) => r.dias?.[i] ?? "");
  return { nombre: r.nombre ?? "Mi rutina", dias, bloques, semana: normalizarSemana(r.semana, n) };
}

/** 7 valores entre 0 y `totalDias`, o [] si no hay ningún día asignado. */
export function normalizarSemana(semana: readonly number[] | null | undefined, totalDias: number): number[] {
  if (!semana || semana.length !== 7) return [];
  const s = semana.map((v) => (Number.isInteger(v) && v >= 1 && v <= totalDias ? v : 0));
  return s.some((v) => v > 0) ? s : [];
}

/** Asigna (o quita, si ya lo tenía) un día de la semana a un día de la rutina. */
export function alternarSemana(semana: readonly number[] | undefined, diaSemana: number, dia: number, totalDias: number): number[] {
  const s = semana?.length === 7 ? [...semana] : [0, 0, 0, 0, 0, 0, 0];
  s[diaSemana] = s[diaSemana] === dia ? 0 : dia;
  return normalizarSemana(s, totalDias);
}

/** Días de la semana asignados a un día de la rutina, en orden lunes→domingo. */
export const diasSemanaDe = (semana: readonly number[] | undefined, dia: number) =>
  SEMANA.filter((d) => semana?.[d.id] === dia);

/** «L · J» */
export const resumenSemana = (semana: readonly number[] | undefined, dia: number) =>
  diasSemanaDe(semana, dia).map((d) => d.corto).join(" · ");

export type SesionDeHoy =
  | { tipo: "programada"; dia: number }
  | { tipo: "rotacion"; dia: number }
  | { tipo: "descanso"; siguiente: { dia: number; diaSemana: number } | null };

/**
 * Qué toca hoy. Con calendario (semana) manda el día de la semana: un día sin
 * asignar, o asignado a un día sin ejercicios, es descanso. Sin calendario, rotación.
 */
export function sesionDeHoy(r: Rutina, diaSemana: number, ultimoDia: number | null): SesionDeHoy {
  const semana = normalizarSemana(r.semana, r.dias.length);
  if (semana.length === 0) return { tipo: "rotacion", dia: siguienteDia(r.dias.length, ultimoDia) };
  const conEjercicios = (d: number) => d > 0 && r.bloques.some((b) => b.dia === d);
  if (conEjercicios(semana[diaSemana])) return { tipo: "programada", dia: semana[diaSemana] };
  for (let k = 1; k <= 7; k++) {
    const ds = (diaSemana + k) % 7;
    if (conEjercicios(semana[ds])) return { tipo: "descanso", siguiente: { dia: semana[ds], diaSemana: ds } };
  }
  return { tipo: "descanso", siguiente: null };
}

/** Quita un día y sus ejercicios; los días siguientes se corren uno hacia atrás. */
export function quitarDia(r: Rutina, dia: number): Rutina {
  if (r.dias.length <= 1) return r;
  return {
    ...r,
    dias: r.dias.filter((_, i) => i !== dia - 1),
    semana: normalizarSemana(
      r.semana?.map((v) => (v === dia ? 0 : v > dia ? v - 1 : v)),
      r.dias.length - 1,
    ),
    bloques: r.bloques.filter((b) => b.dia !== dia).map((b) => (b.dia > dia ? { ...b, dia: b.dia - 1 } : b)),
  };
}

/** Siguiente día de la rotación según el último entrenado (1 si no hay historial). */
export const siguienteDia = (totalDias: number, ultimoDia: number | null) =>
  ultimoDia && ultimoDia >= 1 && totalDias > 0 ? (ultimoDia % totalDias) + 1 : 1;

const KEY_ULTIMO_DIA = "griegos.ultimoDia";
/** Último día entrenado en este dispositivo (respaldo si no hay cuenta). */
export const leerUltimoDia = () => Number(localStorage.getItem(KEY_ULTIMO_DIA)) || null;
export const guardarUltimoDia = (d: number) => localStorage.setItem(KEY_ULTIMO_DIA, String(d));

const KEY = "griegos.rutina";
export const guardarRutina = (r: Rutina) => localStorage.setItem(KEY, JSON.stringify(r));
export function leerRutina(): Rutina | null {
  const raw = localStorage.getItem(KEY);
  return raw ? normalizarRutina(JSON.parse(raw)) : null;
}

/** "1 ejercicio" / "3 ejercicios". */
export const contarEjercicios = (n: number) => `${n} ${n === 1 ? "ejercicio" : "ejercicios"}`;
