"use client";

import { useEffect, useState } from "react";
import { TabBar } from "@/components/TabBar";
import Link from "next/link";
import { ButtonLink } from "@/components/ui";
import { PILAR_LABEL, type Pilar } from "@/lib/domain";
import { duracionBloque, duracionTotalMin, resumenSemana, SEMANA, sesionDeHoy, type Bloque, type Rutina, type SesionDeHoy } from "@/lib/rutina";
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

/** Sesión de hoy; si ya entrenó hoy en modo rotación, sigue mostrando la que hizo. */
function calcularHoy(rutina: Rutina, ultimoDia: number | null, yaEntreno: boolean): SesionDeHoy {
  const hoy = sesionDeHoy(rutina, new Date().getDay(), ultimoDia);
  if (hoy.tipo === "rotacion" && yaEntreno && ultimoDia && rutina.dias[ultimoDia - 1]?.bloques.length)
    return { tipo: "rotacion", indice: ultimoDia - 1 };
  return hoy;
}

/** Próximo día de la semana (desde mañana) dentro de `semana`. */
function proximoDiaSemana(semana: number[]): number {
  const hoy = new Date().getDay();
  for (let k = 1; k <= 7; k++) if (semana.includes((hoy + k) % 7)) return (hoy + k) % 7;
  return semana[0];
}

const nombreSemana = (d: number) => SEMANA.find((s) => s.id === d)?.label.toLowerCase() ?? "";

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
  const hoy = rutina ? calcularHoy(rutina, hist?.ultimoDia ?? null, yaEntreno) : ({ tipo: "vacia" } as const);
  const idxHoy = hoy.tipo === "programada" || hoy.tipo === "rotacion" ? hoy.indice : null;
  const diaHoy = idxHoy !== null && rutina ? rutina.dias[idxHoy] : null;
  const bloques = diaHoy?.bloques ?? [];
  const pilar = pilarDominante(bloques);
  const otros = (rutina?.dias ?? []).map((d, i) => ({ d, i })).filter((x) => x.d.bloques.length > 0 && x.i !== idxHoy);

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
        ) : !rutina || hoy.tipo === "vacia" ? (
          <section className="flex flex-col gap-4 rounded-2xl bg-surface p-5">
            <h2 className="font-display text-xl font-bold">Aún no tienes rutina</h2>
            <p className="text-text">Arma tu primera sesión con la biblioteca de ejercicios.</p>
            <ButtonLink href="/crear">Crear mi rutina</ButtonLink>
          </section>
        ) : hoy.tipo === "descanso" ? (
          <section className="flex flex-col gap-4 rounded-[18px] bg-surface p-5">
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">Hoy</p>
            <div>
              <h2 className="font-display text-2xl font-extrabold">Día de descanso</h2>
              <p className="text-text">
                El músculo crece cuando descansa.
                {hoy.siguiente !== null &&
                  ` Próxima sesión: ${rutina.dias[hoy.siguiente].nombre}${
                    rutina.dias[hoy.siguiente].semana.length ? ` (${nombreSemana(proximoDiaSemana(rutina.dias[hoy.siguiente].semana))})` : ""
                  }.`}
              </p>
            </div>
            {yaEntreno && <p className="text-sm text-text">✓ Hoy ya entrenaste.</p>}
          </section>
        ) : (
          diaHoy && (
            <section className="relative overflow-hidden rounded-[18px] bg-surface">
              {/* Placeholder de estatua: degradado negro donde va el texto. */}
              <div aria-hidden className="absolute inset-0 bg-[radial-gradient(ellipse_at_85%_10%,#4a4542_0%,transparent_55%)]" />
              <div className="relative flex flex-col gap-4 p-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Sesión de hoy{pilar ? ` · ${PILAR_LABEL[pilar]}` : ""}
                </p>
                <div>
                  <h2 className="font-display text-2xl font-extrabold">{diaHoy.nombre}</h2>
                  <p className="text-text">
                    ≈ {duracionTotalMin(bloques)} min · {bloques.length} ejercicios
                  </p>
                  {rutina.dias.length > 1 && <p className="text-sm text-muted">{rutina.nombre}</p>}
                </div>
                {yaEntreno && <p className="text-sm text-text">✓ Hoy ya entrenaste. Puedes repetir si quieres.</p>}
                <ButtonLink href={`/sesion?dia=${idxHoy! + 1}`}>{yaEntreno ? "Entrenar otra vez" : "Empezar sesión"}</ButtonLink>
              </div>
            </section>
          )
        )}

        {!cargando && otros.length > 0 && (
          <section className="flex flex-col gap-2" aria-labelledby="otros-dias">
            <h2 id="otros-dias" className="font-display text-lg font-bold">
              {hoy.tipo === "descanso" ? "¿Quieres entrenar igual?" : "Tus otros días"}
            </h2>
            <ul className="flex flex-col gap-2">
              {otros.map(({ d, i }) => (
                <li key={d.uid}>
                  <Link
                    href={`/sesion?dia=${i + 1}`}
                    className="flex min-h-[56px] items-center gap-3 rounded-[14px] bg-surface-3 px-4 py-3"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-text">{d.nombre}</span>
                      <span className="text-sm text-muted">
                        {d.semana.length ? `${resumenSemana(d.semana)} · ` : ""}≈ {duracionTotalMin(d.bloques)} min · {d.bloques.length} ejercicios
                      </span>
                    </span>
                    <span aria-hidden className="text-text">›</span>
                  </Link>
                </li>
              ))}
            </ul>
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
