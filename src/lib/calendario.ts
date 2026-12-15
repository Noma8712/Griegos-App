/** Lógica pura de la pestaña Calendario: cuadrícula del mes, estado de cada día y totales. */
import { normalizarSemana, type Rutina } from "./rutina";
import { fechaLocal } from "./sesion";

/** Una celda del mes: null = relleno antes del día 1 o después del último. */
export type Celda = { fecha: string; dia: number; diaSemana: number } | null;

/** Semanas del mes (lunes primero), cada una con 7 celdas. `mes` va de 0 a 11. */
export function semanasDelMes(anio: number, mes: number): Celda[][] {
  const total = new Date(anio, mes + 1, 0).getDate();
  const offset = (new Date(anio, mes, 1).getDay() + 6) % 7; // lunes = 0
  const celdas: Celda[] = Array.from({ length: offset }, () => null);
  for (let d = 1; d <= total; d++) {
    const f = new Date(anio, mes, d);
    celdas.push({ fecha: fechaLocal(f), dia: d, diaSemana: f.getDay() });
  }
  while (celdas.length % 7) celdas.push(null);
  return Array.from({ length: celdas.length / 7 }, (_, i) => celdas.slice(i * 7, i * 7 + 7));
}

/**
 * entrenado: hay sesión completa o parcial ese día.
 * pendiente: día programado de hoy en adelante, aún sin entrenar.
 * perdido: día programado ya pasado sin sesión (solo desde la primera sesión registrada).
 * descanso: con calendario semanal, día sin sesión asignada.
 * saltado: día programado que el usuario decidió saltar.
 * libre: sin calendario semanal (rotación) y sin sesión ese día.
 */
export type EstadoDia = "entrenado" | "pendiente" | "perdido" | "saltado" | "descanso" | "libre";

/** Día de la rutina programado para un día de la semana (0 = ninguno o sin ejercicios). */
export function diaProgramado(rutina: Rutina | null, diaSemana: number): number {
  if (!rutina) return 0;
  const semana = normalizarSemana(rutina.semana, rutina.dias.length);
  const d = semana[diaSemana] ?? 0;
  return d > 0 && rutina.bloques.some((b) => b.dia === d) ? d : 0;
}

export function estadoDia(args: {
  fecha: string;
  diaSemana: number;
  hoy: string;
  entrenadas: ReadonlySet<string>;
  rutina: Rutina | null;
  /** Primera fecha con sesión registrada; antes de ella no se marcan días perdidos. */
  primera: string | null;
  /** Días programados que el usuario saltó. */
  saltadas?: ReadonlySet<string>;
}): EstadoDia {
  const { fecha, diaSemana, hoy, entrenadas, rutina, primera, saltadas } = args;
  if (entrenadas.has(fecha)) return "entrenado";
  if (saltadas?.has(fecha)) return "saltado";
  const conSemana = !!rutina && normalizarSemana(rutina.semana, rutina.dias.length).length > 0;
  if (!conSemana) return "libre";
  if (diaProgramado(rutina, diaSemana) === 0) return "descanso";
  if (fecha >= hoy) return "pendiente";
  return primera && fecha >= primera ? "perdido" : "descanso";
}

/** Días distintos entrenados dentro del mes (`mes` de 0 a 11). */
export function sesionesMes(fechas: readonly string[], anio: number, mes: number): number {
  const prefijo = `${anio}-${String(mes + 1).padStart(2, "0")}-`;
  return new Set(fechas.filter((f) => f.startsWith(prefijo))).size;
}

/** Programados del mes (de hoy en adelante) que aún faltan. */
export function pendientesMes(anio: number, mes: number, hoy: string, rutina: Rutina | null, entrenadas: ReadonlySet<string>): number {
  return semanasDelMes(anio, mes)
    .flat()
    .filter((c) => c && c.fecha >= hoy && !entrenadas.has(c.fecha) && diaProgramado(rutina, c.diaSemana) > 0).length;
}

/** Primer y último día del mes en AAAA-MM-DD. */
export function rangoMes(anio: number, mes: number): { desde: string; hasta: string } {
  return { desde: fechaLocal(new Date(anio, mes, 1)), hasta: fechaLocal(new Date(anio, mes + 1, 0)) };
}

/** Fila del historial por serie (o resumen si serie es null). La carga viene en kg. */
export type FilaRegistro = {
  ejercicio_id: string | null;
  serie: number | null;
  hecho: boolean;
  reps: number | null;
  carga: number | null;
  planificado: { series?: number | null; reps?: number | null; trabajo_s?: number | null; duracion_s?: number | null } | null;
};

export type EjercicioHecho = {
  ejercicio_id: string;
  hecho: boolean;
  /** Series marcadas, en orden. Vacío si el ejercicio no es por series o no se marcó ninguna. */
  series: { n: number; reps: number | null; carga: number | null }[];
  /** Fila resumen (reps y carga finales). */
  reps: number | null;
  carga: number | null;
  planificado: FilaRegistro["planificado"];
};

/** Agrupa las filas del registro por ejercicio, en el orden en que llegaron. */
export function agruparRegistro(filas: readonly FilaRegistro[]): EjercicioHecho[] {
  const orden: string[] = [];
  const por = new Map<string, EjercicioHecho>();
  for (const f of filas) {
    if (!f.ejercicio_id) continue;
    let e = por.get(f.ejercicio_id);
    if (!e) {
      e = { ejercicio_id: f.ejercicio_id, hecho: false, series: [], reps: null, carga: null, planificado: f.planificado };
      por.set(f.ejercicio_id, e);
      orden.push(f.ejercicio_id);
    }
    if (f.serie == null) {
      e.hecho = e.hecho || f.hecho;
      e.reps = f.reps;
      e.carga = f.carga;
    } else e.series.push({ n: f.serie, reps: f.reps, carga: f.carga });
  }
  for (const e of por.values()) {
    e.series.sort((a, b) => a.n - b.n);
    if (e.series.length) e.hecho = true;
  }
  return orden.map((id) => por.get(id)!);
}

/** Carga guardada en kg, mostrada en la unidad del perfil. */
export const deKg = (kg: number, u: "kg" | "lb") => (u === "lb" ? Math.round(kg / 0.45359237) : Math.round(kg * 10) / 10);
