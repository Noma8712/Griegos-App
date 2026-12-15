"use client";

import { useState } from "react";
import { Button, ButtonLink } from "@/components/ui";
import type { Pendiente } from "@/lib/pendientes";
import { etiquetaDia } from "@/lib/rutina";
import { saltarDias } from "@/lib/sesion-nube";

const fmtDia = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long" });
const aFecha = (f: string) => {
  const [a, m, d] = f.split("-").map(Number);
  return new Date(a, m - 1, d);
};

/**
 * Un día programado pasó sin sesión: se pregunta si lo hace (la rutina se corre)
 * o lo salta (queda como «no realizada» y la rutina sigue).
 */
export function PreguntaPendiente(props: {
  pendientes: Pendiente[];
  dias: string[];
  rutinaId: string;
  onSaltado: () => void;
}) {
  const { pendientes, dias, rutinaId, onSaltado } = props;
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState(false);
  const p = pendientes[0];
  const n = pendientes.length;

  async function saltar(lista: Pendiente[]) {
    setGuardando(true);
    setError(false);
    const r = await saltarDias(rutinaId, lista);
    setGuardando(false);
    if (r === "guardada") onSaltado();
    else setError(true);
  }

  return (
    <section aria-labelledby="pendiente" className="flex flex-col gap-4 rounded-[18px] border-[1.5px] border-accent bg-surface p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-accent">
        {n === 1 ? "Día pendiente" : `${n} días pendientes`}
      </p>
      <div className="flex flex-col gap-1">
        <h2 id="pendiente" className="font-display text-2xl font-extrabold">
          No hiciste el {etiquetaDia(dias, p.dia)}
        </h2>
        <p className="text-text">
          Tocaba el {fmtDia.format(aFecha(p.fecha))}. ¿Lo vas a hacer o prefieres saltarlo?
        </p>
      </div>
      <p className="text-sm text-text">
        Si lo haces, no se pierde: tus siguientes días se corren una sesión. Si lo saltas, sigues con tu rutina como estaba.
      </p>
      <div className="flex flex-col gap-2">
        <ButtonLink href={`/sesion?dia=${p.dia}`}>Hacerlo hoy</ButtonLink>
        <Button variant="secondary" disabled={guardando} onClick={() => saltar([p])}>
          {guardando ? "Guardando…" : "Saltarlo"}
        </Button>
        {n > 1 && (
          <Button variant="ghost" disabled={guardando} onClick={() => saltar(pendientes)} className="text-text underline underline-offset-2">
            Saltar los {n} y seguir desde hoy
          </Button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-sm text-text">
          No pudimos guardar. Revisa tu conexión e inténtalo de nuevo.
        </p>
      )}
    </section>
  );
}
