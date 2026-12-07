"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState, type FormEvent } from "react";
import { Button, Field } from "@/components/ui";
import { createClient, supabaseConfigurado } from "@/lib/supabase/client";

function LoginForm() {
  const router = useRouter();
  const nuevo = useSearchParams().get("nuevo") === "1";
  const [modoRegistro, setModoRegistro] = useState(nuevo);
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    if (!supabaseConfigurado) {
      // Modo demo local: sin backend todavía.
      router.push("/perfilado");
      return;
    }
    setCargando(true);
    const sb = createClient();
    const { error } = modoRegistro
      ? await sb.auth.signUp({ email: correo, password: clave })
      : await sb.auth.signInWithPassword({ email: correo, password: clave });
    setCargando(false);
    if (error) return setError(error.message);
    router.push("/perfilado");
  }

  async function google() {
    if (!supabaseConfigurado) return router.push("/perfilado");
    await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${location.origin}/perfilado` },
    });
  }

  return (
    <main className="flex flex-1 flex-col gap-7 px-6 py-10">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-[28px] font-extrabold">{modoRegistro ? "Crear cuenta" : "Ingresar"}</h1>
        <p className="text-muted">¿Cómo vas a usar Griegos?</p>
      </header>

      <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Rol">
        <button
          type="button"
          role="radio"
          aria-checked
          className="min-h-[64px] rounded-xl border-[1.5px] border-accent px-3 text-left"
        >
          <span className="block font-display font-bold text-accent">Alumno</span>
          <span className="text-xs text-muted">Entreno por mi cuenta</span>
        </button>
        <button
          type="button"
          role="radio"
          aria-checked={false}
          disabled
          className="min-h-[64px] rounded-xl border border-dashed border-line px-3 text-left"
        >
          <span className="block font-display font-bold text-faint">Entrenador</span>
          <span className="text-xs text-faint">Próximamente · v2</span>
        </button>
      </div>

      <form onSubmit={enviar} className="flex flex-col gap-4">
        <Field label="Correo" type="email" autoComplete="email" required value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="tu@correo.com" />
        <Field
          label="Contraseña"
          type="password"
          autoComplete={modoRegistro ? "new-password" : "current-password"}
          required
          minLength={8}
          value={clave}
          onChange={(e) => setClave(e.target.value)}
          placeholder="Mínimo 8 caracteres"
        />
        {error && <p role="alert" className="text-sm text-text">⚠ {error}</p>}
        <Button type="submit" disabled={cargando}>
          {cargando ? "Un momento…" : modoRegistro ? "Crear cuenta" : "Entrar"}
        </Button>
      </form>

      <div className="flex items-center gap-3 text-sm text-faint" aria-hidden>
        <span className="h-px flex-1 bg-surface" />o<span className="h-px flex-1 bg-surface" />
      </div>
      <Button variant="secondary" type="button" onClick={google}>
        Continuar con Google
      </Button>

      <p className="mt-auto text-center text-sm text-muted">
        {modoRegistro ? "¿Ya tienes cuenta? " : "¿Nuevo aquí? "}
        <button type="button" onClick={() => setModoRegistro(!modoRegistro)} className="min-h-[44px] font-semibold text-text underline underline-offset-4">
          {modoRegistro ? "Ingresar" : "Crear cuenta"}
        </button>
      </p>
      {!supabaseConfigurado && (
        <p className="text-center text-xs text-faint">Modo demo: Supabase aún no está configurado.</p>
      )}
    </main>
  );
}

export default function Login() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
