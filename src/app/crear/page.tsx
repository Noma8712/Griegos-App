"use client";

import Image from "next/image";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { TabBar } from "@/components/TabBar";
import { Button, Chip, Stepper } from "@/components/ui";
import data from "@/data/ejercicios.json";
import { advertencias, type Ejercicio } from "@/lib/catalogo";
import type { Pilar } from "@/lib/domain";
import { miniatura } from "@/lib/miniaturas";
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
  alternarSemana,
  normalizarSemana,
  SEMANA,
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
  const [vista, setVista] = useState<"biblioteca" | "rutina">("biblioteca");
  const [pilar, setPilar] = useState<Pilar>("fuerza");
  const [busqueda, setBusqueda] = useState("");
  const [grupo, setGrupo] = useState<string | null>(null);
  const [nombre, setNombre] = useState(inicial?.nombre ?? "Mi rutina");
  const [bloques, setBloques] = useState<Bloque[]>(inicial?.bloques ?? []);
  // Cada día es una sesión distinta; lo que se agrega va al día seleccionado.
  const [dias, setDias] = useState<string[]>(inicial?.dias ?? [""]);
  const [dia, setDia] = useState(1);
  const [semana, setSemana] = useState<number[]>(inicial?.semana ?? []);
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
    const r = quitarDia({ nombre, dias, bloques }, dia);
    setDias(r.dias);
    setSemana(r.semana ?? []);
    setBloques(r.bloques);
    setDia(Math.min(dia, r.dias.length));
    setAviso(null);
  }
  function vaciarDia() {
    if (delDia.length === 0) return;
    if (!window.confirm(`¿Borrar ${delDia.length === 1 ? "el ejercicio" : `los ${delDia.length} ejercicios`} del ${etiqueta} y empezar de cero?`)) return;
    cambiar(bloques.filter((b) => b.dia !== dia));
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

  /** Vuelve a la biblioteca con el día actual ya seleccionado, desde arriba. */
  function irABiblioteca() {
    setVista("biblioteca");
    window.scrollTo({ top: 0 });
  }

  async function guardar() {
    const rutina = {
      nombre: nombre.trim() || "Mi rutina",
      dias: dias.map((d) => d.trim()),
      semana: normalizarSemana(semana, dias.length),
      bloques,
    };
    guardarRutina(rutina);
    setGuardando(true);
    const r = await guardarRutinaNube(rutina);
    setGuardando(false);
    setAviso(
      r === "guardada"
        ? "Rutina guardada en tu cuenta."
        : r === "sin_sesion"
          ? "Rutina guardada en este dispositivo. Ingresa para tenerla en tu cuenta."
          : "Se guardó en este dispositivo, pero no en tu cuenta. Revisa tu conexión e inténtalo de nuevo.",
    );
  }

  const pie = (
    <div className="sticky bottom-[calc(56px+env(safe-area-inset-bottom))] flex items-center gap-2 border-t border-surface bg-black px-6 py-3">
      {vista === "biblioteca" ? (
        <button
          type="button"
          onClick={() => setVista("rutina")}
          className="min-h-[52px] flex-1 rounded-[14px] border border-line px-3 text-left"
        >
          <span className="block font-display font-bold text-text">{etiqueta} · {contarEjercicios(delDia.length)}</span>
          <span className="block whitespace-nowrap text-xs text-muted">≈ {minutos} min · <span className="text-accent">Ver y editar</span></span>
        </button>
      ) : (
        <div className="flex-1">
          <span className="block font-display font-bold text-text">{etiqueta} · {contarEjercicios(delDia.length)}</span>
          <span className="text-xs text-muted">≈ {minutos} min estimados</span>
        </div>
      )}
      <button
        type="button"
        onClick={vaciarDia}
        disabled={delDia.length === 0}
        aria-label={`Borrar los ejercicios del ${etiqueta}`}
        title="Borrar lo seleccionado"
        className="grid size-12 shrink-0 place-items-center rounded-[14px] border border-line text-text disabled:text-faint"
      >
        <IconoPapelera />
      </button>
      <div className="w-28">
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
            <h1 className="font-display text-[28px] font-extrabold">Crear rutina</h1>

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
                const img = miniatura(e.id);
                return (
                  <li key={e.id} className="flex items-stretch overflow-hidden rounded-[14px] bg-surface-3">
                    <div className="relative w-[84px] shrink-0 bg-surface-2" aria-hidden>
                      {img ? (
                        <Image src={img} alt="" fill sizes="84px" className="object-cover" />
                      ) : (
                        <span className="absolute inset-0 grid place-items-center text-faint">
                          <IconoFigura />
                        </span>
                      )}
                    </div>
                    <div className="flex min-w-0 flex-1 items-center gap-3 p-4">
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
                    </div>
                  </li>
                );
              })}
              {visibles.length === 0 && <li className="py-8 text-center text-muted">No hay ejercicios con ese filtro.</li>}
            </ul>
          </>
        ) : (
          <>
            <button type="button" onClick={irABiblioteca} className="min-h-[44px] self-start text-sm font-semibold text-text">
              ← Agregar ejercicios
            </button>
            <div className="flex flex-col gap-2">
              <label htmlFor="nombre" className="text-sm font-medium text-text">Nombre de la rutina</label>
              <input
                id="nombre"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                className="min-h-[52px] rounded-xl border border-line bg-surface-2 px-4 font-display text-lg font-bold text-text focus:border-[1.5px] focus:border-accent focus:outline-none"
              />
            </div>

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

            <fieldset className="flex flex-col gap-2">
              <legend className="mb-2 text-sm font-medium text-text">¿Qué días de la semana toca el Día {dia}? (opcional)</legend>
              <div className="grid grid-cols-7 gap-1">
                {SEMANA.map((d) => {
                  const asignado = semana[d.id] ?? 0;
                  const propio = asignado === dia;
                  const otro = asignado > 0 && !propio;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      aria-pressed={propio}
                      aria-label={`${d.label}${otro ? `, ahora en el ${etiquetaDia(dias, asignado)}` : ""}`}
                      onClick={() => {
                        setSemana(alternarSemana(semana, d.id, dia, dias.length));
                        setAviso(null);
                      }}
                      className={`flex min-h-[48px] flex-col items-center justify-center rounded-xl border text-sm font-semibold ${
                        propio ? "border-accent text-accent" : otro ? "border-line-soft text-faint" : "border-line text-text"
                      }`}
                    >
                      {d.corto}
                      {otro && <span className="text-[10px] font-normal leading-none">D{asignado}</span>}
                    </button>
                  );
                })}
              </div>
              <p className="text-xs text-muted">
                {semana.length
                  ? "Los días sin asignar son de descanso. Hoy te mostrará la sesión que toca."
                  : "Si no asignas días, Hoy te propone los días en orden: 1, 2, 3…"}
              </p>
            </fieldset>

            {delDia.length === 0 && (
              <div className="flex flex-col gap-4 rounded-[14px] bg-surface-3 p-5">
                <p className="text-text">El {etiqueta} aún no tiene ejercicios. Elígelos en la biblioteca y toca «+».</p>
                <Button variant="secondary" onClick={irABiblioteca}>
                  + Agregar ejercicios al Día {dia}
                </Button>
              </div>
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
  // Que el día seleccionado siempre se vea, aunque la fila tenga que desplazarse.
  const fila = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const activo = fila.current?.querySelector<HTMLElement>('[aria-selected="true"]');
    activo?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [dia, dias.length]);

  return (
    <div ref={fila} className="-mx-6 flex gap-2 overflow-x-auto px-6 pb-1" role="tablist" aria-label="Días de la rutina">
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

function IconoPapelera() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3" />
    </svg>
  );
}

/** Espacio para los ejercicios que aún no tienen miniatura. */
function IconoFigura() {
  return (
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <circle cx="12" cy="5" r="2" />
      <path d="M12 7v7M8 10l4-2 4 2M9 21l3-7 3 7" />
    </svg>
  );
}
