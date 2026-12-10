"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Button, ButtonLink, ProgressBar, Stepper } from "@/components/ui";
import { PILAR_LABEL } from "@/lib/domain";
import {
  bloquesDelDia,
  duracionBloque,
  etiquetaDia,
  guardarRutina,
  guardarUltimoDia,
  leerUltimoDia,
  siguienteDia,
  type Bloque,
  type Rutina,
} from "@/lib/rutina";
import {
  alternarSerie,
  aplicarDescansos,
  cambiosDescanso,
  estadoSesion,
  formatoReloj,
  seriesHechas,
  todasLasSeries,
  type Descansos,
  type EstadoSesion,
  type Series,
} from "@/lib/sesion";
import { actualizarDescansos, guardarSesion, type Resultado } from "@/lib/sesion-nube";
import { aKg, leerUnidadesLocal } from "@/lib/perfil-nube";
import { POR_ID, useRutina } from "@/lib/useRutina";

type Fase = { nombre: "Trabajo" | "Descanso" | "Práctica"; s: number; ronda?: number; rondas?: number };
type Temporizador = { titulo: string; fases: Fase[]; idx: number; finFase: number };

function fasesDe(b: Bloque, soloDescanso: boolean): Fase[] {
  if (b.tipo === "flujo") return [{ nombre: "Práctica", s: b.duracion_s ?? 300 }];
  if (soloDescanso || b.tipo === "fuerza") return [{ nombre: "Descanso", s: b.descanso_s ?? 0 }];
  const fases: Fase[] = [];
  for (let r = 1; r <= b.series; r++) {
    fases.push({ nombre: "Trabajo", s: b.trabajo_s ?? 30, ronda: r, rondas: b.series });
    if (r < b.series && (b.descanso_s ?? 0) > 0) fases.push({ nombre: "Descanso", s: b.descanso_s!, ronda: r, rondas: b.series });
  }
  return fases;
}

function planificado(b: Bloque): string {
  if (b.tipo === "flujo") return `${Math.round((b.duracion_s ?? 0) / 60)} min`;
  if (b.tipo === "intervalos") return `${b.series} rondas · ${b.trabajo_s} s trabajo / ${b.descanso_s} s descanso`;
  return `${b.series} × ${b.reps ?? "—"} · descanso ${b.descanso_s ?? 0} s`;
}

const vibrar = (p: number | number[]) => {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(p);
};

export default function Sesion() {
  return (
    <Suspense fallback={null}>
      <SesionDelDia />
    </Suspense>
  );
}

function SesionDelDia() {
  const pedido = Number(useSearchParams().get("dia"));
  const { cargando, rutina, rutinaId } = useRutina();
  if (cargando) return <p className="px-6 py-10 text-muted">Preparando tu sesión…</p>;
  if (!rutina || rutina.bloques.length === 0)
    return (
      <main className="flex flex-1 flex-col gap-4 px-6 py-10">
        <h1 className="font-display text-[28px] font-extrabold">Sin rutina</h1>
        <p className="text-text">Primero arma tu sesión en el constructor.</p>
        <ButtonLink href="/crear">Crear mi rutina</ButtonLink>
      </main>
    );
  // Día pedido desde Hoy (?dia=N); si no viene, el siguiente de la rotación.
  const total = rutina.dias.length;
  const dia = pedido >= 1 && pedido <= total ? pedido : siguienteDia(total, leerUltimoDia());
  if (bloquesDelDia(rutina.bloques, dia).length === 0)
    return (
      <main className="flex flex-1 flex-col gap-4 px-6 py-10">
        <h1 className="font-display text-[28px] font-extrabold">{etiquetaDia(rutina.dias, dia)}</h1>
        <p className="text-text">Este día aún no tiene ejercicios.</p>
        <ButtonLink href="/crear">Agregar ejercicios</ButtonLink>
        <ButtonLink href="/hoy" variant="secondary">Volver a Hoy</ButtonLink>
      </main>
    );
  return <Checklist key={dia} rutina={rutina} rutinaId={rutinaId} dia={dia} />;
}

function Checklist({ rutina, rutinaId, dia }: { rutina: Rutina; rutinaId: string | null; dia: number }) {
  const router = useRouter();
  // Descansos ajustados en esta sesión (el usuario decide al final si los guarda en su rutina).
  const [descansos, setDescansos] = useState<Descansos>({});
  // La carga se muestra en la unidad del perfil y se guarda siempre en kg.
  const [unidad] = useState(leerUnidadesLocal);
  const [recordarDescansos, setRecordarDescansos] = useState(true);
  const delDia = bloquesDelDia(rutina.bloques, dia);
  const bloques = aplicarDescansos(delDia, descansos);
  const cambios = cambiosDescanso(delDia, descansos);
  const [inicio] = useState(() => Date.now());
  const [ahora, setAhora] = useState(inicio);
  const [res, setRes] = useState<Record<string, Resultado>>(() =>
    Object.fromEntries(bloques.map((b) => [b.uid, { hecho: false, reps: b.reps, carga: null }])),
  );
  const [timer, setTimer] = useState<Temporizador | null>(null);
  const [cerrando, setCerrando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  // Reloj de la sesión y del temporizador (por marca de tiempo: no se atrasa en segundo plano).
  useEffect(() => {
    const id = setInterval(() => {
      const t = Date.now();
      setAhora(t);
      setTimer((tm) => {
        if (!tm || t < tm.finFase) return tm;
        const sig = tm.idx + 1;
        if (sig >= tm.fases.length) {
          vibrar([200, 100, 200, 100, 400]);
          return null;
        }
        vibrar(300);
        return { ...tm, idx: sig, finFase: t + tm.fases[sig].s * 1000 };
      });
    }, 250);
    return () => clearInterval(id);
  }, []);

  const hechos = bloques.filter((b) => res[b.uid]?.hecho).length;
  const activo = bloques.find((b) => !res[b.uid]?.hecho)?.uid ?? null;
  const estado = estadoSesion(hechos, bloques.length);
  const pilares = [...new Set(bloques.map((b) => POR_ID.get(b.ejercicio_id)?.pilar).filter(Boolean))];

  const set = (uid: string, p: Partial<Resultado>) => setRes((r) => ({ ...r, [uid]: { ...r[uid], ...p } }));
  const iniciar = (titulo: string, fases: Fase[]) =>
    setTimer({ titulo, fases, idx: 0, finFase: ahora + fases[0].s * 1000 });

  /**
   * Tocar un círculo de serie: la marca con los reps y la carga en pantalla y arranca
   * el descanso. Al marcar la última el ejercicio queda hecho. Tocarla otra vez la desmarca.
   */
  function marcarSerie(b: (typeof bloques)[number], n: number) {
    const r = res[b.uid];
    const marcando = !(n in (r.series ?? {}));
    const series = alternarSerie(r.series ?? {}, n, { reps: r.reps, carga: r.carga });
    const completo = todasLasSeries(series, b.series);
    set(b.uid, { series, hecho: completo || (r.hecho && marcando) });
    if (!marcando) return;
    vibrar(completo ? [60, 60, 60] : 40);
    if ((b.descanso_s ?? 0) > 0) iniciar(`${POR_ID.get(b.ejercicio_id)?.nombre ?? ""} · serie ${n} de ${b.series}`, fasesDe(b, true));
  }

  const kg = (c: number | null) => (c == null ? null : aKg(c, unidad));
  const seriesEnKg = (s: Series | undefined): Series | undefined =>
    s && Object.fromEntries(Object.entries(s).map(([n, x]) => [n, { ...x, carga: kg(x.carga) }]));

  async function terminar() {
    setGuardando(true);
    const r = rutinaId
      ? await guardarSesion({
          rutinaId,
          dia,
          bloques,
          // El historial guarda la carga en kg, sin importar la unidad en pantalla.
          resultados: Object.fromEntries(
            Object.entries(res).map(([uid, x]) => [uid, { ...x, carga: kg(x.carga), series: seriesEnKg(x.series) }]),
          ),
          estado,
          duracionS: (ahora - inicio) / 1000,
        })
      : "sin_sesion";
    if (r === "error") {
      setGuardando(false);
      return setAviso("No pudimos guardar la sesión. Revisa tu conexión e inténtalo de nuevo.");
    }
    if (recordarDescansos && cambios.length) {
      guardarRutina({ ...rutina, bloques: aplicarDescansos(rutina.bloques, descansos) });
      if ((await actualizarDescansos(cambios)) === "error") {
        setGuardando(false);
        // La sesión ya quedó guardada: no se reintenta, solo se avisa.
        setRecordarDescansos(false);
        return setAviso("Tu sesión quedó guardada, pero no pudimos actualizar los descansos de tu rutina. Puedes ajustarlos en Crear.");
      }
    }
    // La rotación avanza solo si de verdad se entrenó.
    if (estado !== "no_realizada") guardarUltimoDia(dia);
    setGuardando(false);
    router.push("/hoy");
  }

  return (
    <>
      <header className="sticky top-0 z-10 flex flex-col gap-3 border-b border-surface bg-black px-6 pt-5 pb-4">
        <div className="flex items-center justify-between">
          <Link href="/hoy" aria-label="Salir de la sesión" className="grid size-11 place-items-center rounded-xl text-xl text-text">
            ×
          </Link>
          <p className="text-sm font-semibold text-muted">
            {pilares.map((p) => PILAR_LABEL[p!]).join(" · ")}
          </p>
          <p className="min-w-11 text-right font-display font-bold tabular-nums text-text" aria-label="Tiempo de sesión">
            {formatoReloj((ahora - inicio) / 1000)}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <ProgressBar step={hechos} total={bloques.length} />
          <span className="shrink-0 text-sm font-semibold text-text">
            {hechos}/{bloques.length}
          </span>
        </div>
      </header>

      <main className="flex flex-1 flex-col gap-2 px-6 py-4">
        <h1 className="font-display text-xl font-bold">{etiquetaDia(rutina.dias, dia)}</h1>
        {bloques.map((b) => {
          const e = POR_ID.get(b.ejercicio_id);
          const r = res[b.uid];
          const esActivo = b.uid === activo;
          return (
            <article
              key={b.uid}
              aria-current={esActivo ? "step" : undefined}
              className={`flex flex-col gap-3 rounded-[14px] p-4 ${esActivo ? "border-[1.5px] border-accent bg-surface" : "bg-surface-3"}`}
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={r.hecho}
                  aria-label={`${e?.nombre ?? b.ejercicio_id}: ${r.hecho ? "hecho" : "pendiente"}`}
                  onClick={() => {
                    set(b.uid, { hecho: !r.hecho });
                    if (!r.hecho) vibrar(40);
                  }}
                  className={`grid size-11 shrink-0 place-items-center rounded-full border-2 text-lg font-bold ${
                    r.hecho ? "border-accent bg-accent text-black" : "border-line text-transparent"
                  }`}
                >
                  ✓
                </button>
                <div className="min-w-0 flex-1 pt-1">
                  <h2 className={`font-semibold ${r.hecho ? "text-muted line-through" : "text-text"}`}>{e?.nombre ?? b.ejercicio_id}</h2>
                  <p className="text-sm text-muted">
                    {planificado(b)}
                    {b.tipo === "fuerza" && seriesHechas(r.series) > 0 && ` · ${seriesHechas(r.series)}/${b.series} series`}
                  </p>
                </div>
              </div>

              {esActivo && (
                <div className="flex flex-col gap-3">
                  {e?.notas && <p className="pl-14 text-sm text-text">{e.notas}</p>}
                  {b.tipo !== "flujo" && (
                    <div className="flex flex-wrap gap-2">
                      {b.tipo === "fuerza" && (
                        <>
                          <Stepper label="Reps" valor={r.reps ?? 0} min={0} max={100} onChange={(v) => set(b.uid, { reps: v })} />
                          <Stepper label="Carga" valor={r.carga ?? 0} min={0} max={unidad === "lb" ? 1100 : 500} paso={unidad === "lb" ? 5 : 2.5} unidad={unidad} onChange={(v) => set(b.uid, { carga: v || null })} />
                        </>
                      )}
                      <Stepper
                        label="Descanso"
                        valor={b.descanso_s ?? 0}
                        min={0}
                        max={300}
                        paso={b.tipo === "fuerza" ? 15 : 5}
                        unidad="s"
                        onChange={(v) => setDescansos((d) => ({ ...d, [b.uid]: v }))}
                      />
                      {b.tipo === "fuerza" && b.series > 0 && (
                        <CirculosSeries total={b.series} series={r.series} onMarcar={(n) => marcarSerie(b, n)} />
                      )}
                    </div>
                  )}
                  <div className="flex flex-wrap gap-2">
                    {b.tipo === "fuerza" && (b.descanso_s ?? 0) > 0 && (
                      <button type="button" onClick={() => iniciar(e?.nombre ?? "", fasesDe(b, true))} className="min-h-[44px] rounded-[20px] border border-line px-4 text-sm font-semibold text-text">
                        ⏱ Descanso {b.descanso_s} s
                      </button>
                    )}
                    {b.tipo !== "fuerza" && (
                      <button type="button" onClick={() => iniciar(e?.nombre ?? "", fasesDe(b, false))} className="min-h-[44px] rounded-[20px] border border-line px-4 text-sm font-semibold text-text">
                        ▶ {b.tipo === "intervalos" ? "Iniciar intervalos" : "Iniciar temporizador"} ·{" "}
                        {formatoReloj(duracionBloque(b) - 30)}
                      </button>
                    )}
                    <button type="button" onClick={() => set(b.uid, { hecho: true })} className="min-h-[44px] rounded-[20px] border border-text px-4 text-sm font-semibold text-text">
                      Marcar hecho
                    </button>
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </main>

      <div className="sticky bottom-0 border-t border-surface bg-black px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <Button onClick={() => setCerrando(true)}>Terminar sesión</Button>
      </div>

      {timer && <PanelTemporizador timer={timer} ahora={ahora} onCerrar={() => setTimer(null)} onSumar={(s) => setTimer({ ...timer, finFase: Math.max(ahora + 1000, timer.finFase + s * 1000) })} />}

      {cerrando && (
        <div role="dialog" aria-modal aria-labelledby="cierre-titulo" className="fixed inset-0 z-30 flex items-end justify-center bg-black/70">
          <div className="flex w-full max-w-[480px] flex-col gap-4 rounded-t-2xl bg-surface p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
            <h2 id="cierre-titulo" className="font-display text-xl font-bold">
              {TEXTO_CIERRE[estado].titulo}
            </h2>
            <p className="text-text">
              {hechos} de {bloques.length} ejercicios en {formatoReloj((ahora - inicio) / 1000)}. {TEXTO_CIERRE[estado].cuerpo}
            </p>
            {cambios.length > 0 && (
              <label className="flex min-h-[44px] items-center gap-3 text-text">
                <input
                  type="checkbox"
                  checked={recordarDescansos}
                  onChange={(ev) => setRecordarDescansos(ev.target.checked)}
                  className="size-5 shrink-0 accent-[var(--color-accent)]"
                />
                Usar estos descansos en mi rutina ({cambios.length} {cambios.length === 1 ? "ejercicio" : "ejercicios"})
              </label>
            )}
            {!rutinaId && <p className="text-sm text-text">Ingresa con tu cuenta para guardar tu historial y tu racha.</p>}
            {aviso && <p role="alert" className="text-sm text-text">⚠ {aviso}</p>}
            <Button onClick={terminar} disabled={guardando}>
              {guardando ? "Guardando…" : "Guardar y terminar"}
            </Button>
            <Button variant="secondary" onClick={() => setCerrando(false)}>
              Seguir entrenando
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

/** Fila de círculos numerados, uno por serie: se marcan al tocarlos. */
function CirculosSeries({ total, series, onMarcar }: { total: number; series: Series | undefined; onMarcar: (n: number) => void }) {
  return (
    <div role="group" aria-label={`Series: ${seriesHechas(series)} de ${total} hechas`} className="flex items-center gap-0.5 rounded-xl border border-line bg-surface-2 px-1">
      {Array.from({ length: total }, (_, i) => i + 1).map((n) => {
        const s = series?.[n];
        return (
          <button
            key={n}
            type="button"
            aria-pressed={!!s}
            aria-label={s ? `Serie ${n} hecha (${s.reps ?? 0} reps). Toca para desmarcar` : `Marcar serie ${n}`}
            onClick={() => onMarcar(n)}
            className="grid size-11 place-items-center"
          >
            <span
              className={`grid size-9 place-items-center rounded-full border-2 font-display text-sm font-bold tabular-nums ${
                s ? "border-accent bg-accent text-black" : "border-line text-text"
              }`}
            >
              {n}
            </span>
          </button>
        );
      })}
    </div>
  );
}

const TEXTO_CIERRE: Record<EstadoSesion, { titulo: string; cuerpo: string }> = {
  completa: { titulo: "Sesión completa", cuerpo: "El trabajo está hecho. Descansa como un filósofo." },
  parcial: { titulo: "Sesión parcial", cuerpo: "Lo pendiente queda para tu próxima sesión." },
  no_realizada: { titulo: "Sin ejercicios marcados", cuerpo: "La registraremos como no realizada." },
};

function PanelTemporizador({ timer, ahora, onCerrar, onSumar }: { timer: Temporizador; ahora: number; onCerrar: () => void; onSumar: (s: number) => void }) {
  const fase = timer.fases[timer.idx];
  const restante = (timer.finFase - ahora) / 1000;
  return (
    <div role="dialog" aria-modal aria-label={`Temporizador: ${fase.nombre}`} className="fixed inset-0 z-20 flex items-end justify-center bg-black/70">
      <div className="flex w-full max-w-[480px] flex-col items-center gap-2 rounded-t-2xl bg-surface p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <p className="text-sm text-muted">{timer.titulo}</p>
        <p className="font-display text-lg font-bold text-text">
          {fase.nombre}
          {fase.ronda ? ` · ronda ${fase.ronda} de ${fase.rondas}` : ""}
        </p>
        <p className="font-display text-7xl font-extrabold tabular-nums text-text" aria-live="off">
          {formatoReloj(restante)}
        </p>
        <div className="mt-4 grid w-full grid-cols-3 gap-3">
          <Button variant="secondary" onClick={() => onSumar(-15)} aria-label="Quitar 15 segundos">
            −15 s
          </Button>
          <Button variant="secondary" onClick={() => onSumar(15)} aria-label="Sumar 15 segundos">
            +15 s
          </Button>
          <Button variant="secondary" onClick={onCerrar}>
            Saltar
          </Button>
        </div>
      </div>
    </div>
  );
}
