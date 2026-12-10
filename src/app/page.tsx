import Image from "next/image";
import { AvisoCuentaBorrada } from "@/components/AvisoCuentaBorrada";
import { ButtonLink } from "@/components/ui";
import portada from "../../public/brand/portada.jpg";

// 1. Intro — portada: estatua a sangre + logo oficial (greca y mancuerna) + llamada a la acción.
// TODO: animación Lottie/Rive saltable, solo la primera vez.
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
        <ButtonLink href="/login?nuevo=1">Comenzar</ButtonLink>
        <ButtonLink href="/login" variant="secondary">
          Ya tengo cuenta
        </ButtonLink>
      </div>
    </main>
  );
}
