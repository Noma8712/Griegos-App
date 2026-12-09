"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Button, ButtonLink } from "@/components/ui";
import { DIAS_SEMANA, diasPorDefecto } from "@/lib/agenda";
import { cargarPerfil } from "@/lib/perfil-nube";
import { guardarRutina, type Rutina } from "@/lib/rutina";
import { guardarDiasEntrenoNube } from "@/lib/rutina-nube";
import { useRutina } from "@/lib/useRutina";

// Días de entrenamiento: después de guardar la primera rutina, y desde Mi rutina para cambiarlos.
export default function Agenda() {
  return (
    <Suspense fallback={null}>
      <AgendaCliente />
    </Suspense>
  );
}

function AgendaCliente() {
  const primera = useSearchParams().has("primera");
  const { cargando, rutina } = useRutina();
  if (cargando) return <p className="px-6 py-10 text-muted">Cargando…</p>;
  if (!rutina)
    return (
      <main className="flex flex-1 flex-col gap-4 px-6 py-10">
        <h1 className="font-display text-[28px] font-extrabold">Primero, tu rutina</h1>
        <p className="text-text">Arma tu rutina y después eliges qué días entrenas.</p>
        <ButtonLink href="/crear">Armar mi rutina</ButtonLink>
      </main>
    );
  return <Selector rutina={rutina} primera={primera} />;
}

function Selector({ rutina, primera }: { rutina: Rutina; primera: boolean }) {
  const router = useRouter();
  const [dias, setDias] = useState<number[]>(rutina.diasEntreno);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState("");

  // Sin días aún: los sugerimos según "días por semana" del perfilado.
  useEffect(() => {
    if (rutina.diasEntreno.length) return;
    let vivo = true;
    cargarPerfil()
      .catch(() => null)
      .then((p) => vivo && setDias((actual) => (actual.length ? actual : diasPorDefecto(p?.fila?.dias_semana))));
    return () => {
      vivo = false;
    };
  }, [rutina.diasEntreno.length]);

  const alternar = (id: number) =>
    setDias((d) => (d.includes(id) ? d.filter((x) => x !== id) : [...d, id].sort((a, b) => a - b)));

  async function guardar() {
    setGuardando(true);
    setAviso("");
    guardarRutina({ ...rutina, diasEntreno: dias });
    const r = await guardarDiasEntrenoNube(dias);
    setGuardando(false);
    if (r === "error") return setAviso("Se guardó en este dispositivo, pero no en tu cuenta. Revisa tu conexión.");
    router.push(primera ? "/hoy" : "/crear");
  }

  const n = rutina.dias.length;
  return (
    <main className="flex flex-1 flex-col gap-6 px-6 pt-10 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      {!primera && (
        <button type="button" onClick={() => router.back()} aria-label="Atrás" className="-mt-4 grid size-11 place-items-center rounded-xl text-xl text-text">
          ←
        </button>
      )}
      <div className="flex flex-col gap-2">
        <h1 className="font-display text-[28px] font-extrabold leading-tight">¿Qué días entrenas?</h1>
        <p className="text-text">
          Tu rutina tiene {n === 1 ? "1 día" : `${n} días`}. Se van turnando en los días que elijas; si te saltas uno, no se
          pierde: queda para tu siguiente día de entreno.
        </p>
      </div>

      <div role="group" aria-label="Días de entrenamiento" className="grid grid-cols-7 gap-1.5">
        {DIAS_SEMANA.map((d) => {
          const activo = dias.includes(d.id);
          return (
            <button
              key={d.id}
              type="button"
              aria-pressed={activo}
              aria-label={d.largo}
              onClick={() => alternar(d.id)}
              className={`grid aspect-square min-h-[44px] place-items-center rounded-xl text-sm font-bold ${
                activo ? "bg-accent text-black" : "border border-line bg-surface-2 text-text"
              }`}
            >
              {d.corto}
            </button>
          );
        })}
      </div>

      <p role="status" className="text-sm text-text">
        {dias.length === 0
          ? "Elige al menos un día."
          : `${dias.length} ${dias.length === 1 ? "día" : "días"} por semana.`}
        {aviso && ` ${aviso}`}
      </p>

      <div className="mt-auto flex flex-col gap-3">
        <Button onClick={guardar} disabled={dias.length === 0 || guardando}>
          {guardando ? "Guardando…" : primera ? "Listo, empezar" : "Guardar días"}
        </Button>
      </div>
    </main>
  );
}
