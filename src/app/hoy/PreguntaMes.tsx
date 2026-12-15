"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui";
import { renovarRutina } from "@/lib/rutina-nube";
import { MESES_RECOMENDADOS, tocaAjustar } from "@/lib/vigencia";

const fmtMes = new Intl.DateTimeFormat("es-CO", { month: "long" });

/**
 * Empezó un mes nuevo: ¿sigue con la misma rutina? Continuar la renueva hasta fin de mes;
 * editar también la renueva y abre el constructor para ajustarla o cambiarla.
 */
export function PreguntaMes(props: { rutinaId: string; nombre: string; mes: number; onRenovada: (hasta: string) => void }) {
  const { rutinaId, nombre, mes, onRenovada } = props;
  const router = useRouter();
  const [guardando, setGuardando] = useState<"continuar" | "editar" | null>(null);
  const [error, setError] = useState(false);
  const llevados = mes - 1;
  const ajustar = tocaAjustar(mes);

  async function renovar(accion: "continuar" | "editar") {
    setGuardando(accion);
    setError(false);
    const { resultado, hasta } = await renovarRutina(rutinaId);
    setGuardando(null);
    if (resultado !== "guardada") return setError(true);
    onRenovada(hasta);
    if (accion === "editar") router.push("/crear");
  }

  return (
    <section aria-labelledby="nuevo-mes" className="flex flex-col gap-4 rounded-[18px] border-[1.5px] border-accent bg-surface p-5">
      <p className="text-xs font-semibold uppercase tracking-wider text-accent">Empieza {fmtMes.format(new Date())}</p>
      <div className="flex flex-col gap-1">
        <h2 id="nuevo-mes" className="font-display text-2xl font-extrabold">¿Sigues con la misma rutina?</h2>
        <p className="text-text">
          Llevas {llevados === 1 ? "1 mes" : `${llevados} meses`} con «{nombre}».
          {ajustar ? " Ya es buen momento para ajustarla." : ""}
        </p>
      </div>
      <p className="rounded-xl bg-surface-3 p-3 text-sm text-text">
        Lo recomendado es mantener la misma rutina {MESES_RECOMENDADOS.min} o {MESES_RECOMENDADOS.max} meses y luego ajustarla:
        así tu cuerpo se adapta y puedes medir tu progreso. Igual puedes editarla o cambiarla cuando quieras.
      </p>
      <div className="flex flex-col gap-2">
        <Button variant={ajustar ? "secondary" : "primary"} disabled={!!guardando} onClick={() => renovar("continuar")}>
          {guardando === "continuar" ? "Guardando…" : "Continuar con esta rutina"}
        </Button>
        <Button variant={ajustar ? "primary" : "secondary"} disabled={!!guardando} onClick={() => renovar("editar")}>
          {guardando === "editar" ? "Guardando…" : "Editar o cambiar mi rutina"}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-sm text-text">
          No pudimos guardar. Revisa tu conexión e inténtalo de nuevo.
        </p>
      )}
    </section>
  );
}
