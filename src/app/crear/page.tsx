"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState, useSyncExternalStore } from "react";
import { TabBar } from "@/components/TabBar";
import { Button, Chip, Stepper } from "@/components/ui";
import data from "@/data/ejercicios.json";
import { advertencias, type Ejercicio } from "@/lib/catalogo";
import { resumenDias } from "@/lib/agenda";
import type { Pilar } from "@/lib/domain";
import { leerOnboarding } from "@/lib/onboarding";
import { guardarRutinaNube } from "@/lib/rutina-nube";
import { useRutina } from "@/lib/useRutina";
import type { ParqRespuestas } from "@/lib/parq";
import {
  bloquesDelDia,
  contarEjercicios,
  crearBloque,
  duplicar,
  duracionBloque,
  duracionTotalMin,
  etiquetaDia,
  guardarRutina,
  MAX_DIAS,
  mover,
  ordenarPorSeccion,
  quitarDia,
  SECCIONES,
  type Bloque,
  type Rutina,
} from "@/lib/rutina";

const CATALOGO = data as Ejercicio[];
const POR_ID = new Map(CATALOGO.map((e) => [e.id, e]));

const PILARES: { id: Pilar; label: string }[] = [
  { id: "fuerza", label: "Fuerza" },
  { id: "hiit", label: "HIIT" },
  { id: "cuerpo_mente", label: "Cuerpo y mente" },
];

const RIESGO_LABEL: Record<string, string> = {
  lumbar: "Lumbar", rodilla: "Rodilla", tobillo: "Tobillo", hombro: "Hombro", codo: "Codo",
  muneca: "Muñeca", impacto: "Impacto", isquiotibiales: "Isquiotibiales",
  cardiovascular: "Cardiovascular", equilibrio: "Equilibrio",
};

const sinTildes = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

function resumen(e: Ejercicio): string {
  if (e.tipo_medicion === "flujo")
    return e.duracion_min_s ? `${e.duracion_min_s / 60}–${(e.duracion_max_s ?? e.duracion_min_s) / 60} min` : "Duración libre";
  const rango = (a: number | null, b: number | null) => (a === null ? "" : a === b || b === null ? `${a}` : `${a}–${b}`);
  if (e.tipo_medicion === "intervalos") return `${rango(e.series_min, e.series_max)} rondas · ${rango(e.reps_min, e.reps_max)} s`;
  const reps = rango(e.reps_min, e.reps_max);
  return `${rango(e.series_min, e.series_max)} × ${reps || "al fallo"}`;
}

// La rutina y el PAR-Q viven en el navegador: no renderizar hasta estar en el cliente.
const useEnCliente = () =>
  useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );

export default function Crear() {
  const listo = useEnCliente();
  if (!listo) return null;
  return <ConRutina />;
}

/** Espera la rutina de la cuenta (útil en un dispositivo nuevo) antes de abrir el editor. */
function ConRutina() {
  const { cargando, rutina } = useRutina();
  if (cargando) return <p className="px-6 py-10 text-muted">Cargando tu rutina…</p>;
  return <Constructor inicial={rutina} parq={leerOnboarding()?.parq ?? {}} />;
}

function Constructor({ inicial, parq }: { inicial: Rutina | null; parq: ParqRespuestas }) {
  const router = useRouter();
  // Con rutina guardada se abre "Mi rutina"; sin rutina, la biblioteca para empezar a agregar.
  const [vista, setVista] = useState<"biblioteca" | "rutina">(inicial?.bloques.length ? "rutina" : "biblioteca");
  const [pilar, setPilar] = useState<Pilar>("fuerza");
  const [busqueda, setBusqueda] = useState("");
  const [grupo, setGrupo] = useState<string | null>(null);
  const [nombre, setNombre] = useState(inicial?.nombre ?? "Mi rutina");
  const [bloques, setBloques] = useState<Bloque[]>(inicial?.bloques ?? []);
  // Cada día es una sesión distinta; lo que se agrega va al día seleccionado.
  const [dias, setDias] = useState<string[]>(inicial?.dias ?? [""]);
  const [dia, setDia] = useState(1);
  const [aviso, setAviso] = useState<string | null>(null);

  const grupos = useMemo(() => [...new Set(CATALOGO.filter((e) => e.pilar === pilar).map((e) => e.grupo_muscular))], [pilar]);
  const visibles = useMemo(() => {
    const q = sinTildes(busqueda.trim());
    return CATALOGO.filter(
      (e) =>
        e.pilar === pilar &&
        (!grupo || e.grupo_muscular === grupo) &&
        (!q || sinTildes(`${e.nombre} ${e.nombre_en ?? ""} ${e.musculos.join(" ")}`).includes(q)),
    );
  }, [pilar, grupo, busqueda]);

  // ¿Hay cambios sin guardar respecto a la rutina con la que se abrió?
  const sinGuardar =
    JSON.stringify({ nombre, dias, bloques }) !==
    JSON.stringify({ nombre: inicial?.nombre ?? "Mi rutina", dias: inicial?.dias ?? [""], bloques: inicial?.bloques ?? [] });
  const delDia = bloquesDelDia(bloques, dia);
  const agregados = new Set(delDia.map((b) => b.ejercicio_id));
  const minutos = duracionTotalMin(delDia);
  const etiqueta = etiquetaDia(dias, dia);

  function agregarDia() {
    if (dias.length >= MAX_DIAS) return;
    setDias([...dias, ""]);
    setDia(dias.length + 1);
    setAviso(null);
  }
  function eliminarDia() {
    if (delDia.length > 0 && !window.confirm(`¿Quitar ${etiqueta} y ${delDia.length === 1 ? "su ejercicio" : `sus ${delDia.length} ejercicios`}?`)) return;
    const r = quitarDia({ nombre, dias, diasEntreno: [], bloques }, dia);
    setDias(r.dias);
    setBloques(r.bloques);
    setDia(Math.min(dia, r.dias.length));
    setAviso(null);
  }
  const renombrarDia = (v: string) => {
    setDias(dias.map((d, i) => (i === dia - 1 ? v : d)));
    setAviso(null);
  };

  const cambiar = (nuevos: Bloque[]) => {
    setBloques(ordenarPorSeccion(nuevos));
    setAviso(null);
  };
  const editar = (uid: string, p: Partial<Bloque>) => cambiar(bloques.map((b) => (b.uid === uid ? { ...b, ...p } : b)));

  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    const rutina = { nombre: nombre.trim() || "Mi rutina", dias: dias.map((d) => d.trim()), diasEntreno: inicial?.diasEntreno ?? [], bloques };
    guardarRutina(rutina);
    setGuardando(true);
    const r = await guardarRutinaNube(rutina);
    setGuardando(false);
    // Primera vez: elegir qué días de la semana entrena.
    if (r !== "error" && rutina.diasEntreno.length === 0) return router.push("/agenda?primera=1");
    setAviso(
      r === "guardada"
        ? "Rutina guardada en tu cuenta."
        : r === "sin_sesion"
          ? "Rutina guardada en este dispositivo. Ingresa para tenerla en tu cuenta."
          : "Se guardó en este dispositivo, pero no en tu cuenta. Revisa tu conexión e inténtalo de nuevo.",
    );
  }

  const pie = (
    <div className="sticky bottom-[calc(56px+env(safe-area-inset-bottom))] flex items-center gap-3 border-t border-surface bg-black px-6 py-3">
      {vista === "biblioteca" ? (
        <button
          type="button"
          onClick={() => setVista("rutina")}
          className="min-h-[52px] flex-1 rounded-[14px] border border-line px-3 text-left"
        >
          <span className="block font-display font-bold text-text">{etiqueta} · {contarEjercicios(delDia.length)}</span>
          <span className="text-xs text-muted">≈ {minutos} min · Ver y editar</span>
        </button>
      ) : (
        <div className="flex-1">
          <span className="block font-display font-bold text-text">{etiqueta} · {contarEjercicios(delDia.length)}</span>
          <span className="text-xs text-muted">≈ {minutos} min estimados</span>
        </div>
      )}
      <div className="w-32">
        <Button onClick={guardar} disabled={bloques.length === 0 || guardando}>
          {guardando ? "…" : "Guardar"}
        </Button>
      </div>
    </div>
  );

  return (
    <>
      <main className="flex flex-1 flex-col gap-5 px-6 pt-8 pb-4">
        {vista === "biblioteca" ? (
          <>
            {bloques.length > 0 ? (
              <button type="button" onClick={() => setVista("rutina")} className="min-h-[44px] self-start text-sm font-semibold text-text">
                ← Mi rutina
              </button>
            ) : null}
            <h1 className="font-display text-[28px] font-extrabold">{bloques.length > 0 ? "Agregar ejercicios" : "Crear rutina"}</h1>

            <BarraDias dias={dias} dia={dia} bloques={bloques} onElegir={setDia} onAgregar={agregarDia} />

            <div role="tablist" aria-label="Pilar" className="grid grid-cols-3 border-b border-surface">
              {PILARES.map((p) => {
                const activo = p.id === pilar;
                return (
                  <button
                    key={p.id}
                    role="tab"
                    aria-selected={activo}
                    onClick={() => {
                      setPilar(p.id);
                      setGrupo(null);
                    }}
                    className={`-mb-px min-h-[44px] border-b-2 text-sm font-semibold ${activo ? "border-text text-text" : "border-transparent text-muted"}`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            <label className="sr-only" htmlFor="buscar">Buscar ejercicio</label>
            <input
              id="buscar"
              type="search"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por nombre o músculo"
              className="min-h-[48px] rounded-xl border border-line bg-surface-2 px-4 text-base text-text placeholder:text-faint focus:border-[1.5px] focus:border-accent focus:outline-none"
            />

            {grupos.length > 1 && (
              <div className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1" aria-label="Filtrar por grupo">
                <Chip active={grupo === null} onClick={() => setGrupo(null)}>Todos</Chip>
                {grupos.map((g) => (
                  <Chip key={g} active={grupo === g} onClick={() => setGrupo(grupo === g ? null : g)}>
                    {g}
                  </Chip>
                ))}
              </div>
            )}

            <ul className="flex flex-col gap-2">
              {visibles.map((e) => {
                const dentro = agregados.has(e.id);
                const riesgos = advertencias(e, parq);
                return (
                  <li key={e.id} className="flex items-center gap-3 rounded-[14px] bg-surface-3 p-4">
                    <div className="min-w-0 flex-1">
                      <p className={`font-semibold ${dentro ? "text-accent" : "text-text"}`}>
                        {dentro && <span aria-hidden>✓ </span>}
                        {e.nombre}
                      </p>
                      <p className="text-sm text-muted">
                        {resumen(e)} · {e.nivel[0].toUpperCase() + e.nivel.slice(1)}
                      </p>
                      <p className="truncate text-xs text-faint">{e.equipo_texto}</p>
                      {riesgos.length > 0 && (
                        <p className="mt-1 text-xs text-text">
                          ⚠ Precaución por tu salud: {riesgos.map((r) => RIESGO_LABEL[r]).join(", ")}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        cambiar(
                          dentro
                            ? bloques.filter((b) => !(b.ejercicio_id === e.id && b.dia === dia))
                            : [...bloques, crearBloque(e, dia)],
                        )
                      }
                      aria-label={`${dentro ? "Quitar" : "Agregar"} ${e.nombre} ${dentro ? "de" : "a"}l ${etiqueta}`}
                      className="grid size-11 shrink-0 place-items-center rounded-xl border border-line text-xl text-text"
                    >
                      {dentro ? "−" : "+"}
                    </button>
                  </li>
                );
              })}
              {visibles.length === 0 && <li className="py-8 text-center text-muted">No hay ejercicios con ese filtro.</li>}
            </ul>
          </>
        ) : (
          <>
            <h1 className="font-display text-[28px] font-extrabold">Mi rutina</h1>
            <div className="flex flex-col gap-2">
              <label htmlFor="nombre" className="text-sm font-medium text-text">Nombre de la rutina</label>
              <input
                id="nombre"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="min-h-[52px] rounded-xl border border-line bg-surface-2 px-4 font-display text-lg font-bold text-text focus:border-[1.5px] focus:border-accent focus:outline-none"
              />
            </div>

            {inicial && (
              <Link
                href="/agenda"
                onClick={(ev) => {
                  if (sinGuardar && !window.confirm("Tienes cambios sin guardar en tu rutina. ¿Salir sin guardarlos?")) ev.preventDefault();
                }}
                className="flex min-h-[52px] items-center justify-between rounded-[14px] bg-surface-3 px-4">
                <span className="text-text">
                  <span className="font-semibold">Entrenas: </span>
                  {inicial.diasEntreno.length ? resumenDias(inicial.diasEntreno) : "sin días elegidos"}
                </span>
                <span className="text-sm font-semibold text-accent">Cambiar</span>
              </Link>
            )}

            <BarraDias dias={dias} dia={dia} bloques={bloques} onElegir={setDia} onAgregar={agregarDia} />

            <div className="flex items-end gap-2">
              <div className="flex flex-1 flex-col gap-2">
                <label htmlFor="nombre-dia" className="text-sm font-medium text-text">Nombre del Día {dia} (opcional)</label>
                <input
                  id="nombre-dia"
                  value={dias[dia - 1] ?? ""}
                  onChange={(e) => renombrarDia(e.target.value)}
                  placeholder="Pierna, Empuje, Cardio…"
                  maxLength={30}
                  className="min-h-[48px] rounded-xl border border-line bg-surface-2 px-4 text-base text-text placeholder:text-faint focus:border-[1.5px] focus:border-accent focus:outline-none"
                />
              </div>
              {dias.length > 1 && (
                <button type="button" onClick={eliminarDia} className="min-h-[48px] rounded-xl border border-line px-3 text-sm font-semibold text-text">
                  Quitar día
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setVista("biblioteca")}
              className="min-h-[52px] rounded-[14px] border border-dashed border-line px-4 font-display font-bold text-text"
            >
              + Agregar ejercicios al {etiqueta}
            </button>

            {delDia.length === 0 && (
              <p className="rounded-[14px] bg-surface-3 p-5 text-text">
                El {etiqueta} aún no tiene ejercicios. Vuelve a la biblioteca y toca «+».
              </p>
            )}

            {SECCIONES.map((s) => {
              const lista = delDia.filter((b) => b.seccion === s.id);
              if (lista.length === 0) return null;
              return (
                <section key={s.id} className="flex flex-col gap-2">
                  <h2 className="flex justify-between font-display text-lg font-bold">
                    {s.label}
                    <span className="font-sans text-sm font-normal text-muted">
                      ≈ {Math.round(lista.reduce((t, b) => t + duracionBloque(b), 0) / 60)} min
                    </span>
                  </h2>
                  {lista.map((b, i) => (
                    <BloqueEditor
                      key={b.uid}
                      b={b}
                      parq={parq}
                      primero={i === 0}
                      ultimo={i === lista.length - 1}
                      dias={dias}
                      onEditar={(p) => editar(b.uid, p)}
                      onMover={(d) => cambiar(mover(bloques, b.uid, d))}
                      onDuplicar={() => cambiar([...bloques, duplicar(b)])}
                      onQuitar={() => cambiar(bloques.filter((x) => x.uid !== b.uid))}
                    />
                  ))}
                </section>
              );
            })}
          </>
        )}
        <p role="status" className="text-center text-sm text-text">{aviso}</p>
      </main>
      {pie}
      <TabBar />
    </>
  );
}

function BloqueEditor({
  b, parq, dias, primero, ultimo, onEditar, onMover, onDuplicar, onQuitar,
}: {
  b: Bloque;
  parq: ParqRespuestas;
  dias: string[];
  primero: boolean;
  ultimo: boolean;
  onEditar: (p: Partial<Bloque>) => void;
  onMover: (d: -1 | 1) => void;
  onDuplicar: () => void;
  onQuitar: () => void;
}) {
  const e = POR_ID.get(b.ejercicio_id);
  const nombre = e?.nombre ?? b.ejercicio_id;
  return (
    <article className="flex flex-col gap-3 rounded-[14px] border-l-[3px] border-line bg-surface p-4">
      <h3 className="font-semibold text-text">{nombre}</h3>
      {e && advertencias(e, parq).length > 0 && (
        <p className="-mt-2 text-xs text-text">
          ⚠ Precaución por tu salud: {advertencias(e, parq).map((r) => RIESGO_LABEL[r]).join(", ")}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {b.tipo === "fuerza" && (
          <>
            <Stepper label="Series" valor={b.series} min={1} max={10} onChange={(v) => onEditar({ series: v })} />
            <Stepper label="Reps" valor={b.reps ?? 0} min={1} max={50} onChange={(v) => onEditar({ reps: v })} />
            <Stepper label="Descanso" valor={b.descanso_s ?? 0} min={0} max={300} paso={15} unidad="s" onChange={(v) => onEditar({ descanso_s: v })} />
          </>
        )}
        {b.tipo === "intervalos" && (
          <>
            <Stepper label="Rondas" valor={b.series} min={1} max={20} onChange={(v) => onEditar({ series: v })} />
            <Stepper label="Trabajo" valor={b.trabajo_s ?? 0} min={5} max={300} paso={5} unidad="s" onChange={(v) => onEditar({ trabajo_s: v })} />
            <Stepper label="Descanso" valor={b.descanso_s ?? 0} min={0} max={300} paso={5} unidad="s" onChange={(v) => onEditar({ descanso_s: v })} />
          </>
        )}
        {b.tipo === "flujo" && (
          <Stepper
            label="Duración"
            valor={Math.round((b.duracion_s ?? 0) / 60)}
            min={1}
            max={60}
            unidad="min"
            onChange={(v) => onEditar({ duracion_s: v * 60 })}
          />
        )}
      </div>
      <div className="flex gap-1 border-t border-line-soft pt-2">
        <Accion label={`Subir ${nombre}`} onClick={() => onMover(-1)} disabled={primero}>↑</Accion>
        <Accion label={`Bajar ${nombre}`} onClick={() => onMover(1)} disabled={ultimo}>↓</Accion>
        <Accion label={`Duplicar ${nombre}`} onClick={onDuplicar}>⧉</Accion>
        <span className="flex-1" />
        {dias.length > 1 && (
          <label className="flex items-center">
            <span className="sr-only">Mover {nombre} a otro día</span>
            <select
              value={b.dia}
              onChange={(ev) => onEditar({ dia: Number(ev.target.value) })}
              className="min-h-[44px] max-w-[9rem] rounded-xl border border-line bg-surface-2 px-2 text-sm font-semibold text-text"
            >
              {dias.map((_, i) => (
                <option key={i} value={i + 1}>
                  {i + 1 === b.dia ? "Mover a…" : etiquetaDia(dias, i + 1)}
                </option>
              ))}
            </select>
          </label>
        )}
        <button type="button" onClick={onQuitar} className="min-h-[44px] px-3 text-sm font-semibold text-muted">
          Quitar
        </button>
      </div>
    </article>
  );
}

function Accion({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label.split(" ")[0]}
      onClick={onClick}
      disabled={disabled}
      className="grid size-11 place-items-center rounded-xl text-lg text-text disabled:text-faint"
    >
      {children}
    </button>
  );
}

/** Fila de días de la rutina: cada uno es una sesión distinta. */
function BarraDias({
  dias, dia, bloques, onElegir, onAgregar,
}: {
  dias: string[];
  dia: number;
  bloques: Bloque[];
  onElegir: (d: number) => void;
  onAgregar: () => void;
}) {
  return (
    <div className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1" role="tablist" aria-label="Días de la rutina">
      {dias.map((nombre, i) => {
        const d = i + 1;
        const activo = d === dia;
        const n = bloquesDelDia(bloques, d).length;
        return (
          <button
            key={d}
            type="button"
            role="tab"
            aria-selected={activo}
            onClick={() => onElegir(d)}
            className={`flex min-h-[52px] shrink-0 flex-col items-start justify-center rounded-xl px-4 text-left ${
              activo ? "bg-accent text-black" : "border border-line bg-surface-2 text-text"
            }`}
          >
            <span className="text-sm font-bold">Día {d}</span>
            <span className="max-w-[7rem] truncate text-xs">{nombre.trim() || contarEjercicios(n)}</span>
          </button>
        );
      })}
      {dias.length < MAX_DIAS && (
        <button
          type="button"
          onClick={onAgregar}
          className="min-h-[52px] shrink-0 rounded-xl border border-dashed border-line px-4 text-sm font-semibold text-text"
        >
          + Día
        </button>
      )}
    </div>
  );
}
