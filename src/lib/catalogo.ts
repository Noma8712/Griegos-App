/**
 * Catálogo de ejercicios (seed generado desde data/ejercicios.csv con `npm run seed`).
 * Paso 1 del pipeline de IA: filtrar ANTES de llamar a Claude (ver CLAUDE.md).
 */
import type { Nivel, Pilar, TipoMedicion } from "./domain";
import { PARQ_PREGUNTAS, type ParqId, type ParqRespuestas } from "./parq";

export type RolSesion = "calentamiento" | "principal" | "accesorio" | "vuelta_calma";

/**
 * Acceso mínimo a equipo que pide el ejercicio. Si el ejercicio ofrece alternativas
 * ("Máquina de pantorrilla o escalón") se toma la más accesible.
 * - peso_corporal: nada, o algo improvisable (escalón, libros, colchoneta opcional)
 * - casa: mancuernas, bandas, banco, barra de dominadas, TRX
 * - gimnasio: poleas, máquinas, barra olímpica con discos/rack, paralelas
 */
export type EquipoAcceso = "peso_corporal" | "casa" | "gimnasio";

export const RIESGOS = [
  "lumbar",
  "rodilla",
  "tobillo",
  "hombro",
  "codo",
  "muneca",
  "impacto",
  "isquiotibiales",
  "cardiovascular",
  "equilibrio",
] as const;
export type Riesgo = (typeof RIESGOS)[number];

export type Ejercicio = {
  id: string;
  nombre: string;
  nombre_en: string | null;
  grupo_muscular: string;
  rol_sesion: RolSesion;
  pilar: Pilar;
  subdisciplina: string;
  tipo_medicion: TipoMedicion;
  nivel: Nivel;
  equipo_texto: string;
  equipo_acceso: EquipoAcceso;
  musculos: string[];
  etiquetas_riesgo: Riesgo[];
  riesgo_texto: string | null;
  /** fuerza: series · intervalos: rondas */
  series_min: number | null;
  series_max: number | null;
  /** fuerza: repeticiones · intervalos: segundos de trabajo */
  reps_min: number | null;
  reps_max: number | null;
  /** flujo: duración recomendada en segundos */
  duracion_min_s: number | null;
  duracion_max_s: number | null;
  intensidad: string | null;
  notas: string | null;
  estado: "por_validar" | "validado";
};

const ORDEN_NIVEL: Record<Nivel, number> = { principiante: 0, intermedio: 1, avanzado: 2 };
const ORDEN_ACCESO: Record<EquipoAcceso, number> = { peso_corporal: 0, casa: 1, gimnasio: 2 };

/** Chips del perfilado (EQUIPOS en domain.ts) → nivel de acceso. */
export function accesoDesdeEquipo(equipo: string[]): EquipoAcceso {
  if (equipo.includes("gimnasio")) return "gimnasio";
  if (equipo.includes("mancuernas")) return "casa";
  return "peso_corporal";
}

/** Qué etiquetas de riesgo quedan comprometidas por cada «Sí» del PAR-Q+. */
export const RIESGOS_POR_PARQ: Record<ParqId, readonly Riesgo[]> = {
  corazon_presion: ["cardiovascular", "impacto"],
  lesion: ["lumbar", "rodilla", "tobillo", "hombro", "codo", "muneca", "impacto", "isquiotibiales"],
  cirugia_reciente: RIESGOS,
  mareos_equilibrio: ["equilibrio", "cardiovascular"],
  medicacion_cronica: ["cardiovascular"],
};

export function riesgosDelPerfil(parq: ParqRespuestas): Set<Riesgo> {
  const s = new Set<Riesgo>();
  for (const p of PARQ_PREGUNTAS) if (parq[p.id]) RIESGOS_POR_PARQ[p.id].forEach((r) => s.add(r));
  return s;
}

export type FiltroPerfil = {
  nivel: Nivel;
  equipo: string[];
  parq: ParqRespuestas;
};

/**
 * Paso 1 del pipeline: catálogo permitido para la IA.
 * Quita lo que está por encima del nivel, lo que exige equipo que no hay
 * y todo ejercicio con una etiqueta de riesgo comprometida por el PAR-Q+.
 * El campo `estado` (por_validar/validado) NO se usa para filtrar.
 */
export function ejerciciosPermitidos(catalogo: readonly Ejercicio[], f: FiltroPerfil): Ejercicio[] {
  const acceso = ORDEN_ACCESO[accesoDesdeEquipo(f.equipo)];
  const riesgos = riesgosDelPerfil(f.parq);
  return catalogo.filter(
    (e) =>
      ORDEN_NIVEL[e.nivel] <= ORDEN_NIVEL[f.nivel] &&
      ORDEN_ACCESO[e.equipo_acceso] <= acceso &&
      !e.etiquetas_riesgo.some((r) => riesgos.has(r)),
  );
}

/** Para el modo manual: no se oculta nada, se marca con qué riesgos choca. */
export function advertencias(e: Ejercicio, parq: ParqRespuestas): Riesgo[] {
  const riesgos = riesgosDelPerfil(parq);
  return e.etiquetas_riesgo.filter((r) => riesgos.has(r));
}
