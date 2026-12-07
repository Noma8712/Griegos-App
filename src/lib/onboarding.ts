import type { Nivel } from "./domain";
import type { ParqRespuestas } from "./parq";

export type Onboarding = {
  nombre: string;
  genero?: "h" | "m" | "otro";
  edad?: number;
  estaturaCm?: number;
  pesoKg?: number;
  tipoCuerpo?: "delgado" | "promedio" | "robusto";
  parq: ParqRespuestas;
  nivel?: Nivel;
  metas: string[]; // metas[0] = principal
  equipo: string[];
  diasSemana: number;
  minSesion: number;
  consentimiento: boolean;
};

export const ONBOARDING_VACIO: Onboarding = {
  nombre: "",
  parq: {},
  metas: [],
  equipo: [],
  diasSemana: 3,
  minSesion: 45,
  consentimiento: false,
};

const KEY = "griegos.onboarding";
export const guardarOnboarding = (o: Onboarding) => sessionStorage.setItem(KEY, JSON.stringify(o));
export const leerOnboarding = (): Onboarding | null => {
  const raw = sessionStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as Onboarding) : null;
};
