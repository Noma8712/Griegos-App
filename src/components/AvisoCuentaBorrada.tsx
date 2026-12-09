"use client";

import { useSearchParams } from "next/navigation";
import { Suspense } from "react";

function Aviso() {
  if (useSearchParams().get("cuenta") !== "borrada") return null;
  return (
    <p role="status" className="rounded-xl border border-line bg-black/60 p-3 text-center text-sm text-text">
      Tu cuenta y tus datos fueron borrados.
    </p>
  );
}

/** Confirmación tras borrar la cuenta (/?cuenta=borrada). En Suspense para que la Intro siga siendo estática. */
export function AvisoCuentaBorrada() {
  return (
    <Suspense fallback={null}>
      <Aviso />
    </Suspense>
  );
}
