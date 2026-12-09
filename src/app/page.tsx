import Image from "next/image";
import { AvisoCuentaBorrada } from "@/components/AvisoCuentaBorrada";
import { ButtonLink, Wordmark } from "@/components/ui";

// 1. Intro — splash. TODO: estatua a sangre (imagen 9:16) + animación Lottie/Rive saltable, solo primera vez.
export default function Intro() {
  return (
    <main className="relative flex flex-1 flex-col justify-end px-6 pb-[max(2rem,env(safe-area-inset-bottom))]">
      {/* Placeholder de la estatua: degradado negro donde va el texto (docs/design-system.md · Imagen). */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_70%_25%,#3a3633_0%,#000_60%)]"
      />
      <div className="relative flex flex-col items-center gap-4 pb-16 text-center">
        <Image src="/icons/icon-192.png" alt="" width={96} height={96} priority />
        <Wordmark />
        <p className="font-epic text-xl italic text-text">
          Entrena como un guerrero.
          <br />
          Respira como un filósofo.
        </p>
      </div>
      <div className="relative flex flex-col gap-3">
        <AvisoCuentaBorrada />
        <ButtonLink href="/login?nuevo=1">Comenzar</ButtonLink>
        <ButtonLink href="/login" variant="secondary">
          Ya tengo cuenta
        </ButtonLink>
      </div>
    </main>
  );
}
