"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { TabBar } from "@/components/TabBar";
import { Button, ButtonLink } from "@/components/ui";
import { NIVELES } from "@/lib/domain";
import { guardarOnboarding } from "@/lib/onboarding";
import {
  actualizarUnidades,
  cargarPerfil,
  cerrarSesion,
  perfilAOnboarding,
  type Perfil,
  type Unidad,
} from "@/lib/perfil-nube";

// 11. Perfil y ajustes (docs/screens.md).
export default function PerfilPage() {
  const router = useRouter();
  const [perfil, setPerfil] = useState<Perfil | null | undefined>(undefined);
  const [unidad, setUnidad] = useState<Unidad>("kg");
  const [aviso, setAviso] = useState("");
  const [saliendo, setSaliendo] = useState(false);

  useEffect(() => {
    let vivo = true;
    cargarPerfil()
      .catch(() => null)
      .then((p) => {
        if (!vivo) return;
        setPerfil(p);
        if (p?.fila) setUnidad(p.fila.unidades);
      });
    return () => {
      vivo = false;
    };
  }, []);

  async function cambiarUnidad(u: Unidad) {
    const antes = unidad;
    setUnidad(u);
    setAviso("");
    if ((await actualizarUnidades(u)) === "error") {
      setUnidad(antes);
      setAviso("No pudimos guardar las unidades. Revisa tu conexión.");
    } else setAviso(`Carga en ${u === "kg" ? "kilogramos" : "libras"}.`);
  }

  function editarDatos() {
    if (perfil?.fila) guardarOnboarding(perfilAOnboarding(perfil.fila));
    router.push("/perfilado?editar=1");
  }

  async function salir() {
    setSaliendo(true);
    await cerrarSesion();
    router.push("/");
  }

  if (perfil === undefined)
    return (
      <>
        <p className="flex-1 px-6 py-10 text-text">Cargando tu perfil…</p>
        <TabBar />
      </>
    );

  if (perfil === null)
    return (
      <>
        <main className="flex flex-1 flex-col gap-4 px-6 py-10">
          <h1 className="font-display text-[28px] font-extrabold">Perfil</h1>
          <p className="text-text">Ingresa con tu cuenta para ver tu perfil, tus ajustes y tus datos.</p>
          <ButtonLink href="/login">Ingresar</ButtonLink>
          <Link href="/privacidad" className="min-h-[44px] py-3 text-sm text-text underline underline-offset-4">
            Política de tratamiento de datos
          </Link>
        </main>
        <TabBar />
      </>
    );

  const f = perfil.fila;
  const nombre = f?.nombre?.trim() || "Guerrero";
  const nivel = NIVELES.find((n) => n.id === f?.nivel)?.label;

  return (
    <>
      <main className="flex flex-1 flex-col gap-6 pb-6">
        {/* Banner: placeholder de la estatua (docs/design-system.md · Imagen). */}
        <header className="relative flex flex-col items-center gap-2 px-6 pt-10 pb-2 text-center">
          <div
            aria-hidden
            className="pointer-events-none absolute inset-x-0 top-0 h-36 bg-[radial-gradient(ellipse_at_50%_0%,#3a3633_0%,#000_75%)]"
          />
          <div
            aria-hidden
            className="relative grid size-20 place-items-center rounded-full border-2 border-accent bg-surface font-epic text-4xl text-text"
          >
            {nombre[0].toUpperCase()}
          </div>
          <h1 className="relative font-display text-[26px] font-extrabold leading-tight">{nombre}</h1>
          <p className="relative text-sm text-text">
            {[nivel, perfil.email].filter(Boolean).join(" · ")}
          </p>
        </header>

        <div className="flex flex-col gap-6 px-6">
          <section aria-labelledby="plan" className="flex items-center justify-between gap-4 rounded-2xl bg-surface p-5">
            <div>
              <h2 id="plan" className="font-display text-lg font-bold">Plan Gratis</h2>
              <p className="text-sm text-text">Constructor, checklist y 1 rutina con IA de prueba.</p>
            </div>
            <span className="shrink-0 rounded-full border border-accent px-3 py-1 text-xs font-semibold text-accent">
              Pro muy pronto
            </span>
          </section>

          <section aria-labelledby="ajustes" className="flex flex-col gap-2">
            <h2 id="ajustes" className="text-xs font-semibold tracking-[0.12em] text-text uppercase">Ajustes</h2>

            <Fila titulo="Unidades de carga" detalle="Cómo ves el peso en el checklist.">
              <div role="group" aria-label="Unidades de carga" className="flex gap-1 rounded-xl bg-surface-2 p-1">
                {(["kg", "lb"] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    aria-pressed={unidad === u}
                    onClick={() => unidad !== u && cambiarUnidad(u)}
                    className={`min-h-[44px] min-w-[52px] rounded-lg px-3 text-sm font-semibold ${
                      unidad === u ? "bg-accent text-black" : "text-text"
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </Fila>

            <Fila
              titulo="Datos de salud"
              detalle={
                !f
                  ? "Aún no completas tu perfilado."
                  : f.par_q_riesgo
                    ? "PAR-Q+ con alguna respuesta «Sí»: solo modo manual. Consulta a un profesional."
                    : "PAR-Q+ sin riesgos marcados."
              }
            >
              <button
                type="button"
                onClick={editarDatos}
                className="min-h-[44px] shrink-0 rounded-xl border border-line px-3 text-sm font-semibold text-text"
              >
                {f ? "Actualizar" : "Completar"}
              </button>
            </Fila>

            <Fila titulo="Notificaciones" detalle="Recordatorios y motivación.">
              <span className="shrink-0 text-sm text-text">Muy pronto</span>
            </Fila>

            <Link
              href="/privacidad"
              className="flex min-h-[64px] items-center justify-between gap-4 rounded-2xl bg-surface-3 px-5 py-4"
            >
              <span>
                <span className="block font-semibold text-text">Privacidad · Ley 1581</span>
                <span className="block text-sm text-text">Tus datos, tus derechos y borrar tu cuenta.</span>
              </span>
              <span aria-hidden className="text-xl text-text">›</span>
            </Link>
          </section>

          <p role="status" className="min-h-5 text-center text-sm text-text">{aviso}</p>

          <Button variant="secondary" onClick={salir} disabled={saliendo}>
            {saliendo ? "Cerrando sesión…" : "Cerrar sesión"}
          </Button>
          <p className="text-center text-xs text-text">
            Griegos es una guía de entrenamiento, no un servicio médico.
          </p>
        </div>
      </main>
      <TabBar />
    </>
  );
}

function Fila({ titulo, detalle, children }: { titulo: string; detalle: string; children: ReactNode }) {
  return (
    <div className="flex min-h-[64px] items-center justify-between gap-4 rounded-2xl bg-surface-3 px-5 py-4">
      <div className="min-w-0">
        <h3 className="font-semibold text-text">{titulo}</h3>
        <p className="text-sm text-text">{detalle}</p>
      </div>
      {children}
    </div>
  );
}
