/**
 * Agenda semanal: qué días de la semana se entrena (ISO 1 = lunes … 7 = domingo).
 * Los días de la rutina rotan sobre esas fechas; si se salta una sesión, no se pierde.
 */

export const DIAS_SEMANA = [
  { id: 1, corto: "L", largo: "lunes" },
  { id: 2, corto: "M", largo: "martes" },
  { id: 3, corto: "Mi", largo: "miércoles" },
  { id: 4, corto: "J", largo: "jueves" },
  { id: 5, corto: "V", largo: "viernes" },
  { id: 6, corto: "S", largo: "sábado" },
  { id: 7, corto: "D", largo: "domingo" },
] as const;

/** Día de la semana ISO de una fecha local. */
export const diaSemanaISO = (d: Date) => ((d.getDay() + 6) % 7) + 1;

/** Días sugeridos según cuántos días por semana dijo que entrena en el perfilado. */
export function diasPorDefecto(porSemana: number | null | undefined): number[] {
  const tabla: Record<number, number[]> = {
    1: [3], 2: [2, 4], 3: [1, 3, 5], 4: [1, 2, 4, 5], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [1, 2, 3, 4, 5, 6, 7],
  };
  return tabla[porSemana ?? 3] ?? tabla[3];
}

export const esDiaEntreno = (dias: readonly number[], d: Date) => dias.length === 0 || dias.includes(diaSemanaISO(d));

/** Próxima fecha de entreno a partir de `desde` (incluido si `incluirDesde`). */
export function proximaFechaEntreno(dias: readonly number[], desde: Date, incluirDesde = true): Date {
  const d = new Date(desde.getFullYear(), desde.getMonth(), desde.getDate());
  if (!incluirDesde) d.setDate(d.getDate() + 1);
  if (dias.length === 0) return d;
  for (let i = 0; i < 7; i++) {
    if (dias.includes(diaSemanaISO(d))) return d;
    d.setDate(d.getDate() + 1);
  }
  return d;
}

/** "L · Mi · V" */
export const resumenDias = (dias: readonly number[]) =>
  DIAS_SEMANA.filter((x) => dias.includes(x.id)).map((x) => x.corto).join(" · ");

/** "hoy", "mañana" o "el miércoles". */
export function cuando(fecha: Date, hoy: Date): string {
  const a = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime();
  const b = new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate()).getTime();
  const dif = Math.round((b - a) / 86_400_000);
  if (dif === 0) return "hoy";
  if (dif === 1) return "mañana";
  return `el ${DIAS_SEMANA[diaSemanaISO(fecha) - 1].largo}`;
}
