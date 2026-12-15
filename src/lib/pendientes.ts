/**
 * Días pendientes con calendario semanal.
 *
 * Los días de la semana asignados en Crear dicen CUÁNDO se entrena; el orden de la
 * rutina dice QUÉ toca. Si un día programado pasa sin sesión, ese día de la rutina
 * no se pierde: queda pendiente y se le pregunta al usuario si lo hace o lo salta.
 * Si lo hace (aunque sea otro día), la secuencia se corre: lo que seguía pasa a la
 * siguiente sesión. Si lo salta, se guarda como «no realizada» y la secuencia sigue.
 */
import { normalizarSemana, SEMANA, type Rutina } from "./rutina";
import { fechaLocal } from "./sesion";

/** Sesión hecha (completa o parcial) o saltada de la rutina actual. */
export type Evento = { fecha: string; dia: number; hecho: boolean };

/** Un turno de la semana: día de la semana (getDay) y día de la rutina que le toca. */
export type Turno = { diaSemana: number; dia: number };

export type Pendiente = { fecha: string; dia: number };

export type Plan = {
  /** Días programados que pasaron sin sesión, del más antiguo al más reciente, con el día de la rutina que les toca. */
  atrasados: Pendiente[];
  /** Día de la rutina que sigue en la secuencia (el primer atrasado si los hay). */
  siguiente: number;
  /** Día que el calendario asignaba a hoy (0 si hoy es descanso). */
  asignadoHoy: number;
  /** Próximas sesiones a partir de hoy (o de mañana si hoy ya entrenó), ya corridas. */
  proximas: Pendiente[];
};

const aFecha = (f: string) => {
  const [a, m, d] = f.split("-").map(Number);
  return new Date(a, m - 1, d);
};
const sumarDias = (f: string, n: number) => {
  const d = aFecha(f);
  d.setDate(d.getDate() + n);
  return fechaLocal(d);
};
/** Posición lunes-primero (lunes = 0, domingo = 6). */
const posSemana = (diaSemana: number) => (diaSemana + 6) % 7;

/** Turnos de la semana en orden lunes→domingo, solo días de la rutina con ejercicios. */
export function turnosSemana(r: Rutina): Turno[] {
  const semana = normalizarSemana(r.semana, r.dias.length);
  if (semana.length === 0) return [];
  const conEjercicios = new Set(r.bloques.map((b) => b.dia));
  return SEMANA.filter((d) => semana[d.id] > 0 && conEjercicios.has(semana[d.id])).map((d) => ({
    diaSemana: d.id,
    dia: semana[d.id],
  }));
}

/**
 * Posición en la secuencia del último evento: el turno con ese día de la rutina
 * más cercano antes (o el mismo día) de la fecha en que se hizo.
 */
function posicionDe(turnos: Turno[], e: Evento): number {
  const pe = posSemana(aFecha(e.fecha).getDay());
  let mejor = -1;
  let dist = 8;
  turnos.forEach((t, i) => {
    if (t.dia !== e.dia) return;
    const d = (pe - posSemana(t.diaSemana) + 7) % 7;
    if (d < dist) [mejor, dist] = [i, d];
  });
  return mejor;
}

/**
 * Plan de hoy con calendario semanal. null si la rutina no tiene calendario (rotación).
 * `eventos` son los de la rutina actual; `inicio` es desde cuándo cuentan los días perdidos
 * (no antes de que existiera la rutina).
 */
export function planConPendientes(
  r: Rutina,
  eventos: readonly Evento[],
  hoy: string,
  inicio: string,
  maxProximas = 14,
): Plan | null {
  const turnos = turnosSemana(r);
  if (turnos.length === 0) return null;
  const turnoDe = new Map(turnos.map((t) => [t.diaSemana, t]));

  const orden = [...eventos].filter((e) => e.fecha <= hoy).sort((a, b) => (a.fecha < b.fecha ? -1 : a.fecha > b.fecha ? 1 : 0));
  const ultimo = orden.at(-1) ?? null;
  const pos = ultimo ? posicionDe(turnos, ultimo) : -1;
  // Sin historial empieza por el primer turno; con historial, por el que sigue al último.
  let i = pos < 0 ? 0 : (pos + 1) % turnos.length;

  const entrenoHoy = orden.some((e) => e.fecha === hoy && e.hecho);
  const atrasados: Pendiente[] = [];
  const desde = ultimo && ultimo.fecha >= inicio ? sumarDias(ultimo.fecha, 1) : inicio;
  for (let f = desde; f < hoy && atrasados.length < 60; f = sumarDias(f, 1)) {
    if (!turnoDe.has(aFecha(f).getDay())) continue;
    atrasados.push({ fecha: f, dia: turnos[i].dia });
    i = (i + 1) % turnos.length;
  }
  const siguiente = atrasados[0]?.dia ?? turnos[i].dia;

  // Próximas sesiones: los atrasados (si se hacen) empujan lo demás.
  let j = (i - atrasados.length + turnos.length * 60) % turnos.length;
  const proximas: Pendiente[] = [];
  for (let k = entrenoHoy ? 1 : 0; proximas.length < maxProximas && k < 7 * maxProximas; k++) {
    const f = sumarDias(hoy, k);
    if (!turnoDe.has(aFecha(f).getDay())) continue;
    proximas.push({ fecha: f, dia: turnos[j].dia });
    j = (j + 1) % turnos.length;
  }

  return { atrasados, siguiente, asignadoHoy: turnoDe.get(aFecha(hoy).getDay())?.dia ?? 0, proximas };
}

/** Desde cuándo se cuentan días perdidos: la creación de la rutina, sin ir más atrás que el historial (90 días). */
export function inicioPendientes(creadoEn: string, hoy: string = fechaLocal()): string {
  const limite = sumarDias(hoy, -89);
  return creadoEn > limite ? creadoEn : limite;
}
