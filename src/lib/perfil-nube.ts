/** Perfil del usuario en Supabase: leer, cambiar unidades, cerrar sesión y borrar la cuenta. */
import type { Nivel } from "./domain";
import type { Onboarding } from "./onboarding";
import type { ParqRespuestas } from "./parq";
import { createClient, supabaseConfigurado } from "./supabase/client";

export type Unidad = "kg" | "lb";

export type PerfilFila = {
  nombre: string | null;
  genero: "h" | "m" | "otro" | null;
  edad: number | null;
  estatura_cm: number | null;
  peso_kg: number | null;
  tipo_cuerpo: "delgado" | "promedio" | "robusto" | null;
  nivel: Nivel | null;
  meta_principal: string | null;
  metas_secundarias: string[];
  dias_semana: number | null;
  min_sesion: number | null;
  equipo: string[];
  par_q_respuestas: ParqRespuestas;
  par_q_riesgo: boolean;
  unidades: Unidad;
  consentimiento_datos: boolean;
};

export type Perfil = { email: string | null; fila: PerfilFila | null };

const KEY_UNIDADES = "griegos.unidades";
/** Claves locales que pertenecen a la cuenta (se limpian al salir o borrar). */
const CLAVES_LOCALES = ["griegos.rutina", "griegos.rutina.id", "griegos.ultimoDia", KEY_UNIDADES];

export const leerUnidadesLocal = (): Unidad => (localStorage.getItem(KEY_UNIDADES) === "lb" ? "lb" : "kg");
const guardarUnidadesLocal = (u: Unidad) => localStorage.setItem(KEY_UNIDADES, u);

/** Perfil de la sesión actual; null si no hay sesión. */
export async function cargarPerfil(): Promise<Perfil | null> {
  if (!supabaseConfigurado) return null;
  const sb = createClient();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return null;
  const { data } = await sb
    .from("perfil")
    .select(
      "nombre, genero, edad, estatura_cm, peso_kg, tipo_cuerpo, nivel, meta_principal, metas_secundarias, dias_semana, min_sesion, equipo, par_q_respuestas, par_q_riesgo, unidades, consentimiento_datos",
    )
    .eq("user_id", auth.user.id)
    .maybeSingle();
  const fila = (data as PerfilFila | null) ?? null;
  if (fila) guardarUnidadesLocal(fila.unidades);
  return { email: auth.user.email ?? null, fila };
}

/** Sincroniza en el dispositivo las unidades de la cuenta (para el checklist). */
export async function sincronizarUnidades(): Promise<Unidad> {
  const p = await cargarPerfil().catch(() => null);
  return p?.fila?.unidades ?? leerUnidadesLocal();
}

export async function actualizarUnidades(u: Unidad): Promise<"guardada" | "error"> {
  guardarUnidadesLocal(u);
  if (!supabaseConfigurado) return "guardada";
  const sb = createClient();
  const { data: auth } = await sb.auth.getUser();
  if (!auth.user) return "guardada";
  const { error } = await sb.from("perfil").update({ unidades: u }).eq("user_id", auth.user.id);
  return error ? "error" : "guardada";
}

/** Convierte la fila del perfil al formato del perfilado, para editarla. */
export function perfilAOnboarding(f: PerfilFila): Onboarding {
  return {
    nombre: f.nombre ?? "",
    genero: f.genero ?? undefined,
    edad: f.edad ?? undefined,
    estaturaCm: f.estatura_cm ?? undefined,
    pesoKg: f.peso_kg ?? undefined,
    tipoCuerpo: f.tipo_cuerpo ?? undefined,
    parq: f.par_q_respuestas ?? {},
    nivel: f.nivel ?? undefined,
    metas: [f.meta_principal, ...(f.metas_secundarias ?? [])].filter((m): m is string => !!m),
    equipo: f.equipo ?? [],
    diasSemana: f.dias_semana ?? 3,
    minSesion: f.min_sesion ?? 45,
    consentimiento: f.consentimiento_datos,
  };
}

function limpiarLocal() {
  CLAVES_LOCALES.forEach((k) => localStorage.removeItem(k));
  sessionStorage.clear();
}

export async function cerrarSesion() {
  if (supabaseConfigurado) await createClient().auth.signOut();
  limpiarLocal();
}

/** Borra la cuenta y todos sus datos (Ley 1581). Irreversible. */
export async function borrarCuenta(): Promise<"borrada" | "error"> {
  if (!supabaseConfigurado) return "error";
  const sb = createClient();
  const { error } = await sb.rpc("borrar_mi_cuenta");
  if (error) return "error";
  await sb.auth.signOut().catch(() => {});
  limpiarLocal();
  return "borrada";
}

/** Carga en kg para guardar (el historial siempre queda en kg). */
export const aKg = (v: number, u: Unidad) => (u === "lb" ? Math.round(v * 0.45359237 * 10) / 10 : v);
