"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { borrarCuenta } from "@/lib/perfil-nube";
import { createClient, supabaseConfigurado } from "@/lib/supabase/client";

const PALABRA = "BORRAR";

// Política de tratamiento de datos (Ley 1581 de 2012) + borrado de cuenta.
// BORRADOR: requiere revisión legal antes del lanzamiento comercial (CLAUDE.md).
export default function Privacidad() {
  const router = useRouter();
  const [conSesion, setConSesion] = useState(false);
  const [confirmando, setConfirmando] = useState(false);
  const [texto, setTexto] = useState("");
  const [borrando, setBorrando] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!supabaseConfigurado) return;
    let vivo = true;
    createClient()
      .auth.getUser()
      .then(({ data }) => vivo && setConSesion(!!data.user));
    return () => {
      vivo = false;
    };
  }, []);

  async function borrar() {
    setBorrando(true);
    setError("");
    if ((await borrarCuenta()) === "error") {
      setBorrando(false);
      setError("No pudimos borrar tu cuenta. Revisa tu conexión e inténtalo de nuevo.");
      return;
    }
    router.push("/?cuenta=borrada");
  }

  return (
    <main className="flex flex-1 flex-col gap-6 px-6 pt-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
      <button
        type="button"
        onClick={() => router.back()}
        aria-label="Atrás"
        className="grid size-11 place-items-center rounded-xl text-xl text-text"
      >
        ←
      </button>
      <h1 className="font-display text-[28px] font-extrabold leading-tight">Tus datos y tu privacidad</h1>

      <article className="flex flex-col gap-5 text-text [&_h2]:font-display [&_h2]:text-lg [&_h2]:font-bold [&_li]:ml-5 [&_li]:list-disc">
        <p className="text-sm">
          Política de tratamiento de datos personales según la Ley 1581 de 2012 y el Decreto 1377 de 2013 (Colombia).
        </p>

        <section className="flex flex-col gap-2">
          <h2>Qué datos tratamos</h2>
          <ul className="flex flex-col gap-1">
            <li>Cuenta: correo y nombre.</li>
            <li>Perfil: edad, estatura, peso, nivel, metas y equipo disponible.</li>
            <li>
              <strong>Datos de salud</strong> (cuestionario PAR-Q+). Son datos sensibles: solo los tratamos con tu
              autorización expresa y no estás obligado a darla.
            </li>
            <li>Entrenamiento: rutinas, sesiones y lo que registras en cada una.</li>
          </ul>
        </section>

        <section className="flex flex-col gap-2">
          <h2>Para qué los usamos</h2>
          <ul className="flex flex-col gap-1">
            <li>Armar y ajustar tus rutinas, y llevar tu historial y tu racha.</li>
            <li>
              Proteger tu salud: si el PAR-Q+ marca riesgo, desactivamos la generación automática y te sugerimos
              consultar a un profesional.
            </li>
            <li>No vendemos tus datos ni los usamos para publicidad de terceros.</li>
          </ul>
        </section>

        <section className="flex flex-col gap-2">
          <h2>Dónde se guardan</h2>
          <p>
            En una base de datos protegida (Supabase) donde cada persona solo puede ver y modificar sus propios datos.
          </p>
        </section>

        <section className="flex flex-col gap-2">
          <h2>Tus derechos</h2>
          <p>
            Puedes conocer, actualizar y rectificar tus datos, revocar tu autorización y pedir que los borremos. Tus datos
            de perfil y de salud se actualizan en <Link href="/perfil" className="underline underline-offset-4">Perfil</Link>.
          </p>
        </section>

        <p className="rounded-xl border border-line p-4 text-sm">
          Griegos es una guía de entrenamiento, no un servicio médico. Esta política es un borrador y tendrá revisión legal
          antes del lanzamiento comercial.
        </p>
      </article>

      {conSesion && (
        <section aria-labelledby="borrar" className="flex flex-col gap-3 rounded-2xl bg-surface p-5">
          <h2 id="borrar" className="font-display text-lg font-bold">Borrar mi cuenta y mis datos</h2>
          <p className="text-sm text-text">
            Se borran para siempre tu cuenta, tu perfil, tus datos de salud, tus rutinas y tu historial. No se puede
            deshacer.
          </p>
          {!confirmando ? (
            <Button variant="secondary" onClick={() => setConfirmando(true)}>
              Borrar mi cuenta
            </Button>
          ) : (
            <>
              <label className="flex flex-col gap-2 text-sm text-text">
                Escribe {PALABRA} para confirmar
                <input
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  autoCapitalize="characters"
                  autoComplete="off"
                  className="min-h-[48px] rounded-xl border border-line bg-surface-2 px-4 text-base text-text"
                />
              </label>
              {error && <p role="alert" className="text-sm text-text">⚠ {error}</p>}
              <Button onClick={borrar} disabled={texto.trim().toUpperCase() !== PALABRA || borrando}>
                {borrando ? "Borrando…" : "Borrar todo para siempre"}
              </Button>
              <Button
                variant="ghost"
                onClick={() => {
                  setConfirmando(false);
                  setTexto("");
                }}
              >
                Cancelar
              </Button>
            </>
          )}
        </section>
      )}
    </main>
  );
}
