import Image from "next/image";
import { Suspense } from "react";
import { AvisoCuentaBorrada } from "@/components/AvisoCuentaBorrada";
import { ButtonLink } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import portada from "../../public/brand/portada.jpg";

/** Con sesión iniciada, «Continuar» lleva a Hoy (o al perfilado si no lo terminó). */
async function destinoConSesion(): Promise<string | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;
  const sb = await createClient();
  const { data } = await sb.auth.getUser();
  if (!data.user) return null;
  const { data: perfil } = await sb.from("perfil").select("nivel").eq("user_id", data.user.id).maybeSingle();
  return perfil?.nivel ? "/hoy" : "/perfilado";
}

// 1. Intro — portada: estatua a sangre + logo oficial (greca y mancuerna) + llamada a la acción.
// Sale siempre al abrir la app (ver PortadaAlAbrir en el layout), también con sesión iniciada.
// TODO: animación Lottie/Rive saltable, solo la primera vez.
/** Botones según haya sesión o no. Va en Suspense: la sesión se lee de las cookies en cada visita. */
async function Acciones() {
  const destino = await destinoConSesion();
  return destino ? (
    <ButtonLink href={destino}>Continuar</ButtonLink>
  ) : (
    <>
      <ButtonLink href="/login?nuevo=1">Comenzar</ButtonLink>
      <ButtonLink href="/login" variant="secondary">
        Ya tengo cuenta
      </ButtonLink>
    </>
  );
}

export default function Intro() {
  return (
    <main className="relative isolate flex flex-1 flex-col justify-end overflow-hidden px-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
      <Image
        src={portada}
        alt=""
        fill
        priority
        placeholder="blur"
        sizes="(max-width: 480px) 100vw, 480px"
        className="-z-10 object-cover object-top"
      />
      {/* Degradado negro donde va el texto (docs/design-system.md · Imagen): nunca texto claro sobre el mármol. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(to_top,#000_0%,#000_22%,rgba(0,0,0,0.75)_42%,rgba(0,0,0,0.15)_62%,transparent_75%)]"
      />
      <div className="flex flex-col items-center pb-24 text-center">
        <h1 className="sr-only">Griegos App</h1>
        {/* Logo oficial completo: icono + GRIEGOS + App (public/brand/griegos-logo.svg). */}
        <Image
          src="/brand/griegos-logo.svg"
          alt=""
          width={200}
          height={200}
          priority
          unoptimized
          className="h-auto w-[200px]"
        />
        <p className="mt-6 max-w-[18rem] text-sm text-text">
          Entrena como un guerrero. Respira como un filósofo.
        </p>
      </div>
      <div className="flex flex-col gap-3">
        <AvisoCuentaBorrada />
        <Suspense fallback={<div aria-hidden className="min-h-[116px]" />}>
          <Acciones />
        </Suspense>
      </div>
    </main>
  );
}
