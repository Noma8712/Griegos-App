"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Button, Chip, Field, ProgressBar, Segmented } from "@/components/ui";
import { EQUIPOS, MAX_METAS, METAS, NIVELES } from "@/lib/domain";
import { guardarOnboarding, leerOnboarding, ONBOARDING_VACIO, type Onboarding } from "@/lib/onboarding";
import { PARQ_PREGUNTAS, parqCompleto, parqRiesgo } from "@/lib/parq";
import { createClient, supabaseConfigurado } from "@/lib/supabase/client";
import { useEnCliente } from "@/lib/useEnCliente";

const TOTAL = 3;
const num = (v: string) => (v === "" ? undefined : Number(v));

export default function Perfilado() {
  // Solo en el cliente: en modo edición arranca con los datos guardados (sessionStorage).
  return useEnCliente() ? (
    <Suspense fallback={null}>
      <PerfiladoCliente />
    </Suspense>
  ) : null;
}

function PerfiladoCliente() {
  const router = useRouter();
  const editando = useSearchParams().has("editar");
  const [paso, setPaso] = useState(1);
  const [o, setO] = useState<Onboarding>(() => (editando && leerOnboarding()) || ONBOARDING_VACIO);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const set = (p: Partial<Onboarding>) => setO((prev) => ({ ...prev, ...p }));

  const toggle = (lista: string[], id: string, max = Infinity) =>
    lista.includes(id) ? lista.filter((x) => x !== id) : lista.length < max ? [...lista, id] : lista;

  const valido =
    paso === 1
      ? o.nombre.trim() !== "" && !!o.genero && !!o.edad && !!o.tipoCuerpo
      : paso === 2
        ? parqCompleto(o.parq) && o.consentimiento
        : !!o.nivel && o.metas.length > 0 && o.equipo.length > 0;

  const riesgo = parqRiesgo(o.parq);

  async function terminar() {
    guardarOnboarding(o);
    if (supabaseConfigurado) {
      const sb = createClient();
      const { data } = await sb.auth.getUser();
      if (!data.user) {
        router.push("/login");
        return;
      }
      setGuardando(true);
      setError(null);
      {
        const { error } = await sb.from("perfil").upsert({
          user_id: data.user.id,
          nombre: o.nombre,
          genero: o.genero,
          edad: o.edad,
          estatura_cm: o.estaturaCm,
          peso_kg: o.pesoKg,
          tipo_cuerpo: o.tipoCuerpo,
          nivel: o.nivel,
          meta_principal: o.metas[0],
          metas_secundarias: o.metas.slice(1),
          dias_semana: o.diasSemana,
          min_sesion: o.minSesion,
          equipo: o.equipo,
          par_q_respuestas: o.parq, // par_q_riesgo lo calcula la BD
          consentimiento_datos: o.consentimiento,
          consentimiento_en: new Date().toISOString(),
        });
        setGuardando(false);
        if (error) {
          setError("No pudimos guardar tu perfil. Revisa tu conexión e inténtalo de nuevo.");
          return;
        }
      }
    }
    router.push(editando ? "/perfil" : "/rutina");
  }

  return (
    <main className="flex flex-1 flex-col gap-6 px-6 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <div className="flex items-center gap-4">
        <button
          type="button"
          onClick={() => (paso > 1 ? setPaso(paso - 1) : router.back())}
          aria-label="Atrás"
          className="grid size-11 place-items-center rounded-xl text-text"
        >
          ←
        </button>
        <ProgressBar step={paso} total={TOTAL} />
        <span className="shrink-0 text-xs text-muted">
          {paso} de {TOTAL}
        </span>
      </div>

      {paso === 1 && (
        <section className="flex flex-col gap-5">
          <h1 className="font-display text-[28px] font-extrabold leading-tight">Cuéntanos de ti</h1>
          <Field label="Nombre" value={o.nombre} onChange={(e) => set({ nombre: e.target.value })} autoComplete="given-name" placeholder="¿Cómo te llamamos?" />
          <Segmented
            label="Género"
            value={o.genero}
            onChange={(genero) => set({ genero })}
            options={[
              { id: "h", label: "Hombre" },
              { id: "m", label: "Mujer" },
              { id: "otro", label: "Otro" },
            ]}
          />
          <div className="grid grid-cols-3 gap-3">
            <Field label="Edad" type="number" inputMode="numeric" min={13} max={100} value={o.edad ?? ""} onChange={(e) => set({ edad: num(e.target.value) })} />
            <Field label="Estatura (cm)" type="number" inputMode="decimal" value={o.estaturaCm ?? ""} onChange={(e) => set({ estaturaCm: num(e.target.value) })} />
            <Field label="Peso (kg)" type="number" inputMode="decimal" value={o.pesoKg ?? ""} onChange={(e) => set({ pesoKg: num(e.target.value) })} />
          </div>
          <Segmented
            label="Tipo de cuerpo"
            value={o.tipoCuerpo}
            onChange={(tipoCuerpo) => set({ tipoCuerpo })}
            options={[
              { id: "delgado", label: "Delgado" },
              { id: "promedio", label: "Promedio" },
              { id: "robusto", label: "Robusto" },
            ]}
          />
        </section>
      )}

      {paso === 2 && (
        <section className="flex flex-col gap-5">
          <header className="flex flex-col gap-1">
            <h1 className="font-display text-[28px] font-extrabold leading-tight">Tu salud primero</h1>
            <p className="text-muted">Cuestionario PAR-Q+. Responde con honestidad.</p>
          </header>
          {PARQ_PREGUNTAS.map((p) => (
            <fieldset key={p.id} className="flex flex-col gap-3 rounded-2xl bg-surface-3 p-4">
              <legend className="sr-only">{p.texto}</legend>
              <p className="text-[15px] text-text" aria-hidden>
                {p.texto}
              </p>
              <div className="flex gap-2">
                {[
                  { v: true, l: "Sí" },
                  { v: false, l: "No" },
                ].map(({ v, l }) => {
                  const active = o.parq[p.id] === v;
                  return (
                    <button
                      key={l}
                      type="button"
                      aria-pressed={active}
                      onClick={() => set({ parq: { ...o.parq, [p.id]: v } })}
                      className={`min-h-[44px] flex-1 rounded-xl text-sm font-semibold ${
                        active ? "border-[1.5px] border-text text-text" : "border border-line text-muted"
                      }`}
                    >
                      {l}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          ))}
          <p className="rounded-xl border border-accent p-4 text-sm text-accent" role="note">
            Si marcas algún «Sí», activamos solo el modo manual y te sugerimos consultar a un profesional.
          </p>
          <label className="flex min-h-[44px] items-start gap-3 text-sm text-text">
            <input
              type="checkbox"
              checked={o.consentimiento}
              onChange={(e) => set({ consentimiento: e.target.checked })}
              className="mt-0.5 size-5 accent-[var(--accent)]"
            />
            <span>
              Autorizo el tratamiento de mis datos de salud, que son datos sensibles, según la Ley 1581 de 2012 y la{" "}
              <a href="/privacidad" target="_blank" rel="noopener" className="underline underline-offset-4">política de tratamiento de datos</a>. Puedo borrar mi cuenta y mis datos cuando quiera.
            </span>
          </label>
        </section>
      )}

      {paso === 3 && (
        <section className="flex flex-col gap-6">
          <h1 className="font-display text-[28px] font-extrabold leading-tight">Nivel y metas</h1>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-sm font-medium text-text">Nivel</legend>
            {NIVELES.map((n) => {
              const active = o.nivel === n.id;
              return (
                <button
                  key={n.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => set({ nivel: n.id })}
                  className={`min-h-[56px] rounded-xl bg-surface-3 px-4 py-3 text-left ${active ? "border-[1.5px] border-text" : "border border-line"}`}
                >
                  <span className="block font-display font-bold text-text">{n.label}</span>
                  <span className="text-sm text-muted">{n.desc}</span>
                </button>
              );
            })}
          </fieldset>
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-text">Objetivos</legend>
            <p className="mb-3 text-xs text-muted">El primero que elijas es el principal. Hasta {MAX_METAS}.</p>
            <div className="flex flex-wrap gap-2">
              {METAS.map((m) => (
                <Chip key={m.id} active={o.metas.includes(m.id)} onClick={() => set({ metas: toggle(o.metas, m.id, MAX_METAS) })}>
                  {o.metas[0] === m.id ? `★ ${m.label}` : m.label}
                </Chip>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend className="mb-3 text-sm font-medium text-text">Equipo disponible</legend>
            <div className="flex flex-wrap gap-2">
              {EQUIPOS.map((m) => (
                <Chip key={m.id} active={o.equipo.includes(m.id)} onClick={() => set({ equipo: toggle(o.equipo, m.id) })}>
                  {m.label}
                </Chip>
              ))}
            </div>
          </fieldset>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Días por semana" type="number" inputMode="numeric" min={1} max={7} value={o.diasSemana} onChange={(e) => set({ diasSemana: Number(e.target.value) })} />
            <Field label="Minutos por sesión" type="number" inputMode="numeric" min={10} max={180} step={5} value={o.minSesion} onChange={(e) => set({ minSesion: Number(e.target.value) })} />
          </div>
        </section>
      )}

      <div className="mt-auto flex flex-col gap-3 pt-4">
        {error && (
          <p role="alert" className="text-sm text-text">
            ⚠ {error}
          </p>
        )}
        {paso < TOTAL ? (
          <Button disabled={!valido} onClick={() => setPaso(paso + 1)}>
            Siguiente
          </Button>
        ) : (
          <Button disabled={!valido || guardando} onClick={terminar}>
            {guardando ? "Guardando…" : editando ? "Guardar cambios" : riesgo ? "Armar mi rutina manualmente" : "Generar mi rutina"}
          </Button>
        )}
      </div>
    </main>
  );
}
