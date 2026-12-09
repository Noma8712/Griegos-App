"use client";

import { useSyncExternalStore } from "react";
import { ButtonLink } from "@/components/ui";
import { leerOnboarding } from "@/lib/onboarding";
import { modoPermitido, type ModoRutina } from "@/lib/parq";

// 6. Rutina generada — por ahora solo resuelve la bifurcación PAR-Q+ (la IA se conecta al final).
// TODO: pipeline IA (filtrar → generar → validar → entregar) en /api/rutina.
export default function Rutina() {
  const modo = useSyncExternalStore<ModoRutina | null>(
    () => () => {},
    () => {
      const o = leerOnboarding();
      return o ? modoPermitido(o.parq) : "manual"; // sin datos → lo más seguro
    },
    () => null,
  );

  if (!modo) return null;

  return (
    <main className="flex flex-1 flex-col gap-6 px-6 py-10">
      {modo === "manual" ? (
        <>
          <h1 className="font-display text-[28px] font-extrabold leading-tight">Arma tu rutina a tu medida</h1>
          <div className="rounded-2xl border-l-[3px] border-line bg-surface p-5 text-text">
            <p className="font-semibold">Activamos el modo manual.</p>
            <p className="mt-2 text-[15px] text-text">
              Por tus respuestas de salud no generamos rutinas automáticas. En el constructor te marcamos los ejercicios que requieren precaución. Te recomendamos consultar a un
              médico o profesional del ejercicio antes de empezar.
            </p>
          </div>
          <div className="mt-auto">
            <ButtonLink href="/crear">Abrir el constructor</ButtonLink>
          </div>
        </>
      ) : (
        <>
          <h1 className="font-display text-[28px] font-extrabold leading-tight">Arma tu primera rutina</h1>
          <div className="rounded-2xl border-l-[3px] border-accent bg-surface p-5 text-text">
            <p className="font-semibold">Tu perfil está listo.</p>
            <p className="mt-2 text-[15px] text-text">
              Elige tus ejercicios por días (por ejemplo: Día 1 pierna, Día 2 empuje). Muy pronto Griegos podrá
              proponerte una rutina automática según tu perfil y tus metas.
            </p>
          </div>
          <div className="mt-auto">
            <ButtonLink href="/crear">Armar mi rutina</ButtonLink>
          </div>
        </>
      )}
      <p className="text-xs text-text">Griegos es una guía de entrenamiento, no un servicio médico.</p>
    </main>
  );
}
