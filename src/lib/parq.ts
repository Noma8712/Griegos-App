/**
 * PAR-Q+ — COMPUERTA DE SEGURIDAD (no negociable, ver CLAUDE.md).
 * Si cualquier respuesta es "Sí", la IA NO genera rutina: solo modo manual
 * + aviso de consultar a un profesional. La BD recalcula `par_q_riesgo`
 * a partir de las respuestas, así que el cliente no puede saltarse esto.
 */
export const PARQ_PREGUNTAS = [
  { id: "corazon_presion", texto: "¿Un médico te ha dicho que tienes una condición del corazón o presión arterial alta?" },
  { id: "lesion", texto: "¿Tienes alguna lesión de rodilla, espalda u otra articulación que empeore con el ejercicio?" },
  { id: "cirugia_reciente", texto: "¿Has tenido una cirugía en los últimos 6 meses?" },
  { id: "mareos_equilibrio", texto: "¿Pierdes el equilibrio por mareos o has perdido el conocimiento recientemente?" },
  { id: "medicacion_cronica", texto: "¿Tomas medicación para una condición crónica?" },
] as const;

export type ParqId = (typeof PARQ_PREGUNTAS)[number]["id"];
export type ParqRespuestas = Partial<Record<ParqId, boolean>>;

export function parqCompleto(r: ParqRespuestas): boolean {
  return PARQ_PREGUNTAS.every((p) => typeof r[p.id] === "boolean");
}

/** true = hay riesgo → solo modo manual. Respuestas incompletas cuentan como riesgo. */
export function parqRiesgo(r: ParqRespuestas): boolean {
  if (!parqCompleto(r)) return true;
  return PARQ_PREGUNTAS.some((p) => r[p.id] === true);
}

export type ModoRutina = "ia" | "manual";
export function modoPermitido(r: ParqRespuestas): ModoRutina {
  return parqRiesgo(r) ? "manual" : "ia";
}
