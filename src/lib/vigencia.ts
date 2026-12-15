/**
 * Rutina mensual: una rutina rige hasta el último día del mes. Al empezar el mes
 * siguiente se pregunta si continuar con ella. Lo recomendado es mantenerla 3 o 4
 * meses y luego ajustarla, pero se puede editar o cambiar cuando se quiera.
 */
import { fechaLocal } from "./sesion";

export const MESES_RECOMENDADOS = { min: 3, max: 4 };

const partes = (f: string) => f.split("-").map(Number) as [number, number, number];

/** Último día del mes de `fecha` (AAAA-MM-DD). */
export function finDeMes(fecha: string = fechaLocal()): string {
  const [a, m] = partes(fecha);
  return fechaLocal(new Date(a, m, 0));
}

/** Mes de la rutina que corre hoy: 1 el mes en que se creó, 2 el siguiente… */
export function mesDeRutina(creadoEn: string, hoy: string = fechaLocal()): number {
  const [a1, m1] = partes(creadoEn);
  const [a2, m2] = partes(hoy);
  return Math.max(1, (a2 - a1) * 12 + (m2 - m1) + 1);
}

/** Ya empezó un mes después de la vigencia: hay que preguntar si continúa. */
export const necesitaRenovar = (vigenteHasta: string | null, hoy: string = fechaLocal()) =>
  !!vigenteHasta && hoy > vigenteHasta;

/** «Ya es buen momento para ajustarla»: llegó al rango recomendado. */
export const tocaAjustar = (mes: number) => mes > MESES_RECOMENDADOS.min;

// Respaldo en el dispositivo mientras la migración 0006 no esté aplicada.
const clave = (rutinaId: string) => `griegos.rutina.vigente.${rutinaId}`;
export const leerVigenciaLocal = (rutinaId: string) => localStorage.getItem(clave(rutinaId));
export const guardarVigenciaLocal = (rutinaId: string, hasta: string) => localStorage.setItem(clave(rutinaId), hasta);
