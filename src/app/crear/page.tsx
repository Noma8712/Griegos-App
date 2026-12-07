"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { TabBar } from "@/components/TabBar";
import { Button, Chip } from "@/components/ui";
import data from "@/data/ejercicios.json";
import { advertencias, type Ejercicio } from "@/lib/catalogo";
import type { Pilar } from "@/lib/domain";
import { leerOnboarding } from "@/lib/onboarding";
import { guardarRutinaNube } from "@/lib/rutina-nube";
import type { ParqRespuestas } from "@/lib/parq";
import {
  crearBloque,
  duplicar,
  duracionBloque,
  duracionTotalMin,
  guardarRutina,
  leerRutina,
  mover,
  ordenarPorSeccion,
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
  return <Constructor inicial={leerRutina()} parq={leerOnboarding()?.parq ?? {}} />;
}

function Constructor({ inicial, parq }: { inicial: Rutina | null; parq: ParqRespuestas }) {
  const [vista, setVista] = useState<"biblioteca" | "rutina">("biblioteca");
  const [pilar, setPilar] = useState<Pilar>("fuerza");
  const [busqueda, setBusqueda] = useState("");
  const [grupo, setGrupo] = useState<string | null>(null);
  const [nombre, setNombre] = useState(inicial?.nombre ?? "Mi rutina");
  const [bloques, setBloques] = useState<Bloque[]>(inicial?.bloques ?? []);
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

  const agregados = new Set(bloques.map((b) => b.ejercicio_id));
  const minutos = duracionTotalMin(bloques);

  const cambiar = (nuevos: Bloque[]) => {
    setBloques(ordenarPorSeccion(nuevos));
    setAviso(null);
  };
  const editar = (uid: string, p: Partial<Bloque>) => cambiar(bloques.map((b) => (b.uid === uid ? { ...b, ...p } : b)));

  const [guardando, setGuardando] = useState(false);

  async function guardar() {
    const rutina = { nombre: nombre.trim() || "Mi rutina", bloques };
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
    <div className="sticky bottom-[calc(56px+env(safe-area-inset-bottom))] flex items-center gap-3 border-t border-surface bg-black px-6 py-3">
      {vista === "biblioteca" ? (
        <button
          type="button"
          onClick={() => setVista("rutina")}
          className="min-h-[52px] flex-1 rounded-[14px] border border-line px-3 text-left"
        >
          <span className="block font-display font-bold text-text">Mi rutina · {bloques.length} ejercicios</span>
          <span className="text-xs text-muted">≈ {minutos} min · Ver y editar</span>
        </button>
      ) : (
        <div className="flex-1">
          <span className="block font-display font-bold text-text">{bloques.length} ejercicios</span>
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
            <h1 className="font-display text-[28px] font-extrabold">Crear rutina</h1>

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
                        cambiar(dentro ? bloques.filter((b) => b.ejercicio_id !== e.id) : [...bloques, crearBloque(e)])
                      }
                      aria-label={`${dentro ? "Quitar" : "Agregar"} ${e.nombre}`}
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
            <button type="button" onClick={() => setVista("biblioteca")} className="min-h-[44px] self-start text-sm font-semibold text-text">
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

            {bloques.length === 0 && (
              <p className="rounded-[14px] bg-surface-3 p-5 text-text">Aún no has agregado ejercicios. Vuelve a la biblioteca y toca «+».</p>
            )}

            {SECCIONES.map((s) => {
              const lista = bloques.filter((b) => b.seccion === s.id);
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
  b, parq, primero, ultimo, onEditar, onMover, onDuplicar, onQuitar,
}: {
  b: Bloque;
  parq: ParqRespuestas;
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

function Stepper({
  label, valor, min, max, paso = 1, unidad, onChange,
}: {
  label: string;
  valor: number;
  min: number;
  max: number;
  paso?: number;
  unidad?: string;
  onChange: (v: number) => void;
}) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, v)));
  return (
    <div role="group" aria-label={label} className="flex items-center rounded-xl border border-line bg-surface-2">
      <button type="button" aria-label={`Menos ${label.toLowerCase()}`} onClick={() => set(valor - paso)} disabled={valor <= min} className="size-11 text-lg text-text disabled:text-faint">
        −
      </button>
      <div className="min-w-14 text-center">
        <span className="block text-[11px] leading-none text-muted">{label}</span>
        <span className="font-display font-bold text-text">
          {valor}
          {unidad && <span className="ml-0.5 text-xs font-normal">{unidad}</span>}
        </span>
      </div>
      <button type="button" aria-label={`Más ${label.toLowerCase()}`} onClick={() => set(valor + paso)} disabled={valor >= max} className="size-11 text-lg text-text disabled:text-faint">
        +
      </button>
    </div>
  );
}
