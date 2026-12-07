/** Lógica pura de la sesión diaria (checklist) y de las estadísticas de Home. */

export type EstadoSesion = "completa" | "parcial" | "no_realizada";

export function estadoSesion(hechos: number, total: number): EstadoSesion {
  if (total > 0 && hechos >= total) return "completa";
  if (hechos > 0) return "parcial";
  return "no_realizada";
}

/** Fecha local en formato AAAA-MM-DD (no UTC: en Colombia la noche cambiaría de día). */
export function fechaLocal(d: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function restarDias(fecha: string, n: number): string {
  const [a, m, d] = fecha.split("-").map(Number);
  return fechaLocal(new Date(a, m - 1, d - n));
}

/**
 * Días seguidos entrenando. Cuenta hacia atrás desde hoy; si hoy aún no
 * entrenó, la racha de ayer sigue viva.
 */
export function racha(fechasEntrenadas: string[], hoy: string = fechaLocal()): number {
  const dias = new Set(fechasEntrenadas);
  let cursor = dias.has(hoy) ? hoy : restarDias(hoy, 1);
  let n = 0;
  while (dias.has(cursor)) {
    n++;
    cursor = restarDias(cursor, 1);
  }
  return n;
}

/** Lunes de la semana de `hoy`. */
export function inicioSemana(hoy: string = fechaLocal()): string {
  const [a, m, d] = hoy.split("-").map(Number);
  const dia = new Date(a, m - 1, d).getDay(); // 0 = domingo
  return restarDias(hoy, (dia + 6) % 7);
}

export function sesionesSemana(fechasEntrenadas: string[], hoy: string = fechaLocal()): number {
  const lunes = inicioSemana(hoy);
  return new Set(fechasEntrenadas.filter((f) => f >= lunes && f <= hoy)).size;
}

export function formatoReloj(seg: number): string {
  const s = Math.max(0, Math.round(seg));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, "0")}`;
}

/** Descansos ajustados durante la sesión: uid del bloque → segundos. */
export type Descansos = Record<string, number>;

/** Bloques con los descansos que el usuario ajustó en la sesión. */
export function aplicarDescansos<B extends { uid: string; descanso_s: number | null }>(bloques: readonly B[], d: Descansos): B[] {
  return bloques.map((b) => (b.uid in d ? { ...b, descanso_s: d[b.uid] } : b));
}

/** Solo los bloques cuyo descanso cambió respecto a la rutina. */
export function cambiosDescanso(bloques: readonly { uid: string; descanso_s: number | null }[], d: Descansos) {
  return bloques
    .filter((b) => b.uid in d && d[b.uid] !== (b.descanso_s ?? 0))
    .map((b) => ({ uid: b.uid, descanso_s: d[b.uid] }));
}
