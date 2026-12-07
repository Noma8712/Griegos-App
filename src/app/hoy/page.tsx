"use client";

import { useEffect, useState } from "react";
import { TabBar } from "@/components/TabBar";
import { ButtonLink } from "@/components/ui";
import { PILAR_LABEL, type Pilar } from "@/lib/domain";
import { duracionBloque, duracionTotalMin, type Bloque } from "@/lib/rutina";
import { fechaLocal, racha, sesionesSemana } from "@/lib/sesion";
import { cargarHistorial, type Historial } from "@/lib/sesion-nube";
import { useEnCliente } from "@/lib/useEnCliente";
import { POR_ID, useRutina } from "@/lib/useRutina";

/** Pilar con más tiempo planificado en la sesión. */
function pilarDominante(bloques: Bloque[]): Pilar | null {
  const t = new Map<Pilar, number>();
  for (const b of bloques) {
    const p = POR_ID.get(b.ejercicio_id)?.pilar;
    if (p) t.set(p, (t.get(p) ?? 0) + duracionBloque(b));
  }
  return [...t.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

const fechaLarga = () =>
  new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long" }).format(new Date());

export default function Hoy() {
  const listo = useEnCliente();
  return listo ? <HoyCliente /> : <TabBar />;
}

function HoyCliente() {
  const { cargando, rutina } = useRutina();
  const [hist, setHist] = useState<Historial | null>(null);

  useEffect(() => {
    let vivo = true;
    cargarHistorial().then((h) => vivo && setHist(h));
    return () => {
      vivo = false;
    };
  }, []);

  const fechas = hist?.fechasEntrenadas ?? [];
  const yaEntreno = fechas.includes(fechaLocal());
  const bloques = rutina?.bloques ?? [];
  const pilar = pilarDominante(bloques);

  return (
    <>
      <main className="flex flex-1 flex-col gap-6 px-6 pt-8 pb-6">
        <header>
          <p className="text-sm capitalize text-muted">{fechaLarga()}</p>
          <h1 className="font-display text-[28px] font-extrabold leading-tight">
            {hist?.nombre ? `Hola, ${hist.nombre}` : "Hola, guerrero"}
          </h1>
        </header>

        {cargando ? (
          <p className="text-muted">Cargando tu sesión…</p>
        ) : !rutina || bloques.length === 0 ? (
          <section className="flex flex-col gap-4 rounded-2xl bg-surface p-5">
            <h2 className="font-display text-xl font-bold">Aún no tienes rutina</h2>
            <p className="text-text">Arma tu primera sesión con la biblioteca de ejercicios.</p>
            <ButtonLink href="/crear">Crear mi rutina</ButtonLink>
          </section>
        ) : (
          <section className="relative overflow-hidden rounded-[18px] bg-surface">
            {/* Placeholder de estatua: degradado negro donde va el texto. */}
            <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_85%_10%,#4a4542_0%,transparent_55%)]" />
            <div className="relative flex flex-col gap-4 p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                Sesión de hoy{pilar ? ` · ${PILAR_LABEL[pilar]}` : ""}
              </p>
              <div>
                <h2 className="font-display text-2xl font-extrabold">{rutina.nombre}</h2>
                <p className="text-text">
                  ≈ {duracionTotalMin(bloques)} min · {bloques.length} ejercicios
                </p>
              </div>
              {yaEntreno && <p className="text-sm text-text">✓ Hoy ya entrenaste. Puedes repetir si quieres.</p>}
              <ButtonLink href="/sesion">{yaEntreno ? "Entrenar otra vez" : "Empezar sesión"}</ButtonLink>
            </div>
          </section>
        )}

        <section className="grid grid-cols-2 gap-3" aria-label="Estadísticas">
          <div className="rounded-2xl bg-surface-3 p-4">
            <p className="font-display text-3xl font-extrabold">{racha(fechas)}</p>
            <p className="text-sm text-muted">días seguidos</p>
          </div>
          <div className="rounded-2xl bg-surface-3 p-4">
            <p className="font-display text-3xl font-extrabold">{sesionesSemana(fechas)}</p>
            <p className="text-sm text-muted">sesiones esta semana</p>
          </div>
        </section>
        {!hist && !cargando && (
          <p className="text-xs text-faint">Ingresa con tu cuenta para guardar tu racha y tu historial.</p>
        )}
      </main>
      <TabBar />
    </>
  );
}
