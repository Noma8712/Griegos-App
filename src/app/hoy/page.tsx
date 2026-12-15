"use client";

import { useEffect, useState } from "react";
import { TabBar } from "@/components/TabBar";
import { ButtonLink } from "@/components/ui";
import { PILAR_LABEL, type Pilar } from "@/lib/domain";
import Link from "next/link";
import {
  bloquesDelDia,
  contarEjercicios,
  duracionBloque,
  duracionTotalMin,
  etiquetaDia,
  leerUltimoDia,
  resumenSemana,
  SEMANA,
  sesionDeHoy,
  type Bloque,
} from "@/lib/rutina";
import { inicioPendientes, planConPendientes } from "@/lib/pendientes";
import { fechaLocal, racha, sesionesSemana } from "@/lib/sesion";
import { cargarHistorial, type Historial } from "@/lib/sesion-nube";
import { mesDeRutina, necesitaRenovar } from "@/lib/vigencia";
import { PreguntaMes } from "./PreguntaMes";
import { PreguntaPendiente } from "./PreguntaPendiente";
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

const aFecha = (f: string) => {
  const [a, m, d] = f.split("-").map(Number);
  return new Date(a, m - 1, d);
};

const fmtVigencia = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long" });

const fechaLarga = () =>
  new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long" }).format(new Date());

export default function Hoy() {
  const listo = useEnCliente();
  return listo ? <HoyCliente /> : <TabBar />;
}

function HoyCliente() {
  const { cargando, rutina, rutinaId, creadoEn, vigenteHasta } = useRutina();
  const [hist, setHist] = useState<Historial | null>(null);
  const [renovadaHasta, setRenovadaHasta] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let vivo = true;
    cargarHistorial().then((h) => vivo && setHist(h));
    return () => {
      vivo = false;
    };
  }, [version]);

  const fechas = hist?.fechasEntrenadas ?? [];
  const yaEntreno = fechas.includes(fechaLocal());
  const bloques = rutina?.bloques ?? [];
  const dias = rutina?.dias ?? [""];
  // Con calendario manda el día de la semana; sin él, el día siguiente al último entrenado
  // (en la cuenta o, sin cuenta, en este dispositivo).
  let hoy = rutina
    ? sesionDeHoy(rutina, new Date().getDay(), hist?.ultimoDia ?? leerUltimoDia())
    : ({ tipo: "rotacion", dia: 1 } as const);

  // Con calendario y cuenta: los días que pasaron sin sesión quedan pendientes y la rutina se corre.
  const hoyF = fechaLocal();
  const eventos = (hist?.eventos ?? []).filter((e) => e.rutinaId === rutinaId);
  const plan =
    rutina && hist && rutinaId && creadoEn ? planConPendientes(rutina, eventos, hoyF, inicioPendientes(creadoEn)) : null;
  const hechoHoy = eventos.find((e) => e.fecha === hoyF && e.hecho);
  if (plan) {
    const prox = plan.proximas[0];
    if (plan.asignadoHoy > 0) hoy = { tipo: "programada", dia: hechoHoy?.dia ?? plan.siguiente };
    else hoy = { tipo: "descanso", siguiente: prox ? { dia: prox.dia, diaSemana: aFecha(prox.fecha).getDay() } : null };
  }
  const pendientes = plan && !hechoHoy ? plan.atrasados : [];
  // Rutina mensual: al empezar un mes nuevo se pregunta si continuar con ella.
  const vigente = renovadaHasta ?? vigenteHasta;
  const mes = creadoEn ? mesDeRutina(creadoEn, hoyF) : 1;
  const preguntarMes = !!rutinaId && necesitaRenovar(vigente, hoyF);
  const corrido = !!plan && !hechoHoy && plan.asignadoHoy > 0 && plan.siguiente !== plan.asignadoHoy ? plan.asignadoHoy : 0;
  const sugerido = pendientes[0]?.dia ?? (hoy.tipo === "descanso" ? 0 : hoy.dia);
  const hoyBloques = bloquesDelDia(bloques, sugerido);
  const pilar = pilarDominante(hoyBloques);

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
        ) : preguntarMes && rutinaId ? (
          <PreguntaMes rutinaId={rutinaId} nombre={rutina.nombre} mes={mes} onRenovada={setRenovadaHasta} />
        ) : pendientes.length > 0 && rutinaId ? (
          <PreguntaPendiente
            pendientes={pendientes}
            dias={dias}
            rutinaId={rutinaId}
            onSaltado={() => setVersion((v) => v + 1)}
          />
        ) : hoy.tipo === "descanso" ? (
          <section className="flex flex-col gap-3 rounded-[18px] bg-accent p-5 text-bg">
            <p className="text-xs font-semibold uppercase tracking-wider">Hoy</p>
            <h2 className="font-display text-2xl font-extrabold">Día de descanso</h2>
            <p>
              El músculo crece cuando descansas.
              {hoy.siguiente && (
                <>
                  <br />
                  <strong className="font-bold">Próxima sesión:</strong> {etiquetaDia(dias, hoy.siguiente.dia)}, el{" "}
                  {SEMANA.find((d) => d.id === hoy.siguiente!.diaSemana)?.label}.
                </>
              )}
            </p>
            {yaEntreno && <p className="text-sm">✓ Hoy ya entrenaste.</p>}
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
                <h2 className="font-display text-2xl font-extrabold">{etiquetaDia(dias, sugerido)}</h2>
                <p className="text-text">
                  {hoyBloques.length > 0
                    ? `≈ ${duracionTotalMin(hoyBloques)} min · ${contarEjercicios(hoyBloques.length)}`
                    : "Este día aún no tiene ejercicios."}
                </p>
              </div>
              {corrido > 0 && (
                <p className="text-sm text-text">
                  Tu rutina se corrió: hoy tocaba {etiquetaDia(dias, corrido)}, pero primero va este.
                </p>
              )}
              {yaEntreno && (
                <p className="text-sm text-text">
                  {hoy.tipo === "programada" ? "✓ Hoy ya entrenaste. Puedes repetir si quieres." : "✓ Hoy ya entrenaste. Este es tu próximo día."}
                </p>
              )}
              {hoyBloques.length > 0 ? (
                <ButtonLink href={`/sesion?dia=${sugerido}`}>
                  {!yaEntreno ? "Empezar sesión" : hoy.tipo === "programada" ? "Entrenar otra vez" : "Adelantar sesión"}
                </ButtonLink>
              ) : (
                <ButtonLink href="/crear">Agregar ejercicios</ButtonLink>
              )}
            </div>
          </section>
        )}

        {rutina && (dias.length > 1 || hoy.tipo === "descanso") && bloques.length > 0 && (
          <section aria-labelledby="mis-dias" className="flex flex-col gap-2">
            <div>
              <h2 id="mis-dias" className="text-xs font-semibold tracking-[0.12em] text-text uppercase">Tu rutina · {rutina.nombre}</h2>
              {vigente && !preguntarMes && (
                <p className="text-sm text-text">
                  Mes {mes} · vigente hasta el {fmtVigencia.format(aFecha(vigente))}
                </p>
              )}
            </div>
            <ul className="flex flex-col gap-2">
              {dias.map((_, i) => {
                const d = i + 1;
                const lista = bloquesDelDia(bloques, d);
                return (
                  <li key={d}>
                    <Link
                      href={lista.length ? `/sesion?dia=${d}` : "/crear"}
                      className={`flex min-h-[60px] items-center justify-between gap-3 rounded-2xl px-4 py-3 ${
                        d === sugerido ? "border-[1.5px] border-accent bg-surface-3" : "bg-surface-3"
                      }`}
                    >
                      <span className="min-w-0">
                        <span className="block font-semibold text-text">{etiquetaDia(dias, d)}</span>
                        <span className="block text-sm text-text">
                          {resumenSemana(rutina.semana, d) && `${resumenSemana(rutina.semana, d)} · `}
                          {lista.length ? `${contarEjercicios(lista.length)} · ≈ ${duracionTotalMin(lista)} min` : "Sin ejercicios"}
                        </span>
                      </span>
                      <span className="shrink-0 text-sm font-semibold text-accent">{d === sugerido ? "Te toca" : ""}</span>
                    </Link>
                  </li>
                );
              })}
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
