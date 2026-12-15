"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { TabBar } from "@/components/TabBar";
import { ButtonLink } from "@/components/ui";
import {
  agruparRegistro,
  deKg,
  diaProgramado,
  estadoDia,
  pendientesMes,
  rangoMes,
  semanasDelMes,
  sesionesMes,
  type EjercicioHecho,
  type EstadoDia,
} from "@/lib/calendario";
import { inicioPendientes, planConPendientes } from "@/lib/pendientes";
import { leerUnidadesLocal, type Unidad } from "@/lib/perfil-nube";
import { bloquesDelDia, contarEjercicios, duracionTotalMin, etiquetaDia, SEMANA, type Rutina } from "@/lib/rutina";
import { fechaLocal, formatoReloj, racha, sesionesSemana } from "@/lib/sesion";
import { cargarHistorial, cargarSesionesRango, type Historial, type SesionDelDia } from "@/lib/sesion-nube";
import { useEnCliente } from "@/lib/useEnCliente";
import { POR_ID, useRutina } from "@/lib/useRutina";

const aFecha = (f: string) => {
  const [a, m, d] = f.split("-").map(Number);
  return new Date(a, m - 1, d);
};
const fmtMes = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric" });
const fmtMesCorto = new Intl.DateTimeFormat("es-CO", { month: "long" });
const fmtDia = new Intl.DateTimeFormat("es-CO", { weekday: "long", day: "numeric", month: "long" });
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

const ESTADO_LABEL: Record<EstadoDia, string> = {
  entrenado: "entrenado",
  pendiente: "sesión programada",
  perdido: "no entrenado",
  saltado: "saltado",
  descanso: "descanso",
  libre: "sin sesión",
};

export default function Calendario() {
  const listo = useEnCliente();
  return listo ? <CalendarioCliente /> : <TabBar />;
}

function CalendarioCliente() {
  const hoy = fechaLocal();
  const { cargando, rutina, rutinaId, creadoEn } = useRutina();
  const [hist, setHist] = useState<Historial | null>(null);
  const [mesVisto, setMesVisto] = useState(() => {
    const d = new Date();
    return { anio: d.getFullYear(), mes: d.getMonth() };
  });
  const [sesiones, setSesiones] = useState<{ clave: string; lista: SesionDelDia[] | null } | null>(null);
  const [elegido, setElegido] = useState(hoy);
  const unidad = useMemo(() => leerUnidadesLocal(), []);

  useEffect(() => {
    let vivo = true;
    cargarHistorial().then((h) => vivo && setHist(h));
    return () => {
      vivo = false;
    };
  }, []);

  const { anio, mes } = mesVisto;
  const clave = `${anio}-${mes}`;
  useEffect(() => {
    let vivo = true;
    const { desde, hasta } = rangoMes(anio, mes);
    cargarSesionesRango(desde, hasta).then((lista) => vivo && setSesiones({ clave: `${anio}-${mes}`, lista }));
    return () => {
      vivo = false;
    };
  }, [anio, mes]);

  const delMes = useMemo(() => (sesiones?.clave === clave ? (sesiones.lista ?? []) : []), [sesiones, clave]);
  const fechas = useMemo(
    () => [...new Set([...(hist?.fechasEntrenadas ?? []), ...delMes.map((s) => s.fecha)])],
    [hist, delMes],
  );
  const entrenadas = useMemo(() => new Set(fechas), [fechas]);
  const primera = fechas.length ? fechas.reduce((a, b) => (a < b ? a : b)) : null;
  const semanas = semanasDelMes(anio, mes);
  const nombreMes = fmtMesCorto.format(new Date(anio, mes, 1));

  function cambiarMes(delta: -1 | 1) {
    const d = new Date(anio, mes + delta, 1);
    setMesVisto({ anio: d.getFullYear(), mes: d.getMonth() });
    // Al volver al mes actual se elige hoy; en otro mes, el primer día.
    setElegido(d.getFullYear() === new Date().getFullYear() && d.getMonth() === new Date().getMonth() ? hoy : fechaLocal(d));
  }

  // Días saltados y próximas sesiones ya corridas por los días pendientes.
  const eventos = useMemo(() => (hist?.eventos ?? []).filter((e) => e.rutinaId === rutinaId), [hist, rutinaId]);
  const saltadas = useMemo(() => new Set(eventos.filter((e) => !e.hecho).map((e) => e.fecha)), [eventos]);
  const proximas = useMemo(() => {
    const plan = rutina && hist && creadoEn ? planConPendientes(rutina, eventos, hoy, inicioPendientes(creadoEn, hoy), 40) : null;
    return new Map((plan?.proximas ?? []).map((p) => [p.fecha, p.dia]));
  }, [rutina, hist, creadoEn, eventos, hoy]);

  const estadoDe = (fecha: string, diaSemana: number) =>
    estadoDia({ fecha, diaSemana, hoy, entrenadas, rutina, primera, saltadas });

  return (
    <>
      <main className="flex flex-1 flex-col gap-6 px-6 pt-8 pb-6">
        <header>
          <h1 className="font-display text-[28px] font-extrabold leading-tight">Calendario</h1>
          <p className="text-text">Tu historial y tu plan del mes.</p>
        </header>

        <section className="grid grid-cols-3 gap-3" aria-label="Estadísticas">
          <Dato valor={racha(fechas)} texto="días seguidos" />
          <Dato valor={sesionesSemana(fechas)} texto="esta semana" />
          <Dato valor={sesionesMes(fechas, anio, mes)} texto={`en ${nombreMes}`} />
        </section>

        <section aria-labelledby="mes" className="flex flex-col gap-3 rounded-[18px] bg-surface-3 p-4">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => cambiarMes(-1)}
              aria-label="Mes anterior"
              className="grid size-11 place-items-center rounded-full text-text active:bg-surface"
            >
              <Flecha dir="izq" />
            </button>
            <h2 id="mes" className="font-display text-lg font-bold" aria-live="polite">
              {capital(fmtMes.format(new Date(anio, mes, 1)))}
            </h2>
            <button
              type="button"
              onClick={() => cambiarMes(1)}
              aria-label="Mes siguiente"
              className="grid size-11 place-items-center rounded-full text-text active:bg-surface"
            >
              <Flecha dir="der" />
            </button>
          </div>

          <table className="w-full table-fixed border-separate border-spacing-y-1 text-center">
            <thead>
              <tr>
                {SEMANA.map((d) => (
                  <th key={d.id} scope="col" className="pb-1 text-xs font-semibold text-muted">
                    <abbr title={d.label} className="no-underline">
                      {d.corto}
                    </abbr>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {semanas.map((sem, i) => (
                <tr key={i}>
                  {sem.map((c, j) => (
                    <td key={j} className="p-0">
                      {c && (
                        <DiaBoton
                          dia={c.dia}
                          fecha={c.fecha}
                          estado={estadoDe(c.fecha, c.diaSemana)}
                          esHoy={c.fecha === hoy}
                          elegido={c.fecha === elegido}
                          onClick={() => setElegido(c.fecha)}
                        />
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>

          <Leyenda conSemana={!!rutina?.semana?.length} />
          {rutina?.semana?.length ? (
            <p className="text-sm text-text">
              {pendientesMes(anio, mes, hoy, rutina, entrenadas) === 1
                ? "Te queda 1 sesión programada este mes."
                : `Te quedan ${pendientesMes(anio, mes, hoy, rutina, entrenadas)} sesiones programadas este mes.`}
            </p>
          ) : null}
        </section>

        <DetalleDia
          fecha={elegido}
          hoy={hoy}
          estado={estadoDe(elegido, aFecha(elegido).getDay())}
          sesiones={delMes.filter((s) => s.fecha === elegido)}
          cargandoSesiones={hist !== null && sesiones?.clave !== clave}
          rutina={cargando ? null : rutina}
          diaPrevisto={proximas.get(elegido)}
          unidad={unidad}
        />

        {!hist && !cargando && (
          <p className="text-xs text-faint">Ingresa con tu cuenta para guardar y ver tu historial de sesiones.</p>
        )}
      </main>
      <TabBar />
    </>
  );
}

function Dato({ valor, texto }: { valor: number; texto: string }) {
  return (
    <div className="rounded-2xl bg-surface-3 p-4">
      <p className="font-display text-3xl font-extrabold">{valor}</p>
      <p className="text-sm text-muted">{texto}</p>
    </div>
  );
}

function Flecha({ dir }: { dir: "izq" | "der" }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d={dir === "izq" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
    </svg>
  );
}

const ESTILO_DIA: Record<EstadoDia, string> = {
  entrenado: "bg-accent text-black font-bold",
  pendiente: "border-[1.5px] border-text/70 text-text font-semibold",
  perdido: "text-faint line-through",
  saltado: "border border-dashed border-muted text-muted",
  descanso: "text-muted",
  libre: "text-text",
};

function DiaBoton(props: { dia: number; fecha: string; estado: EstadoDia; esHoy: boolean; elegido: boolean; onClick: () => void }) {
  const { dia, fecha, estado, esHoy, elegido, onClick } = props;
  const etiqueta = `${fmtDia.format(aFecha(fecha))}, ${ESTADO_LABEL[estado]}${esHoy ? ", hoy" : ""}`;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={etiqueta}
      aria-pressed={elegido}
      className={`mx-auto grid size-11 place-items-center rounded-full text-[15px] ${ESTILO_DIA[estado]} ${
        elegido ? "ring-2 ring-text ring-offset-2 ring-offset-surface-3" : esHoy && estado !== "entrenado" ? "ring-2 ring-accent" : ""
      }`}
    >
      {dia}
    </button>
  );
}

function Leyenda({ conSemana }: { conSemana: boolean }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-text" aria-label="Leyenda">
      <li className="flex items-center gap-1.5">
        <span aria-hidden className="size-3 rounded-full bg-accent" /> Entrenado
      </li>
      {conSemana && (
        <>
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="size-3 rounded-full border-[1.5px] border-text/70" /> Programado
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="text-faint line-through">00</span> No entrenado
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="size-3 rounded-full border border-dashed border-muted" /> Saltado
          </li>
          <li className="flex items-center gap-1.5">
            <span aria-hidden className="text-muted">00</span> Descanso
          </li>
        </>
      )}
    </ul>
  );
}

function DetalleDia(props: {
  fecha: string;
  hoy: string;
  estado: EstadoDia;
  sesiones: SesionDelDia[];
  cargandoSesiones: boolean;
  rutina: Rutina | null;
  /** Día de la rutina que toca esa fecha si los pendientes corrieron la secuencia. */
  diaPrevisto?: number;
  unidad: Unidad;
}) {
  const { fecha, hoy, estado, sesiones, cargandoSesiones, rutina, diaPrevisto, unidad } = props;
  const f = aFecha(fecha);
  const dias = rutina?.dias ?? [];
  const programado = (estado === "pendiente" && diaPrevisto) || diaProgramado(rutina, f.getDay());
  const bloquesProg = rutina ? bloquesDelDia(rutina.bloques, programado) : [];

  return (
    <section aria-labelledby="detalle" aria-live="polite" className="flex flex-col gap-3">
      <h2 id="detalle" className="text-xs font-semibold tracking-[0.12em] text-text uppercase">
        {fecha === hoy ? "Hoy · " : ""}
        {fmtDia.format(f)}
      </h2>

      {sesiones.length > 0 ? (
        sesiones.map((s) => <TarjetaSesion key={s.id} sesion={s} dias={dias} unidad={unidad} />)
      ) : cargandoSesiones ? (
        <p className="text-muted">Cargando…</p>
      ) : estado === "pendiente" ? (
        <div className="flex flex-col gap-3 rounded-2xl bg-surface-3 p-4">
          <p className="text-sm text-muted">{fecha === hoy ? "Te toca hoy" : "Programado"}</p>
          <p className="font-display text-xl font-bold">{etiquetaDia(dias, programado)}</p>
          <p className="text-text">
            {contarEjercicios(bloquesProg.length)} · ≈ {duracionTotalMin(bloquesProg)} min
          </p>
          {fecha === hoy && <ButtonLink href={`/sesion?dia=${programado}`}>Empezar sesión</ButtonLink>}
        </div>
      ) : estado === "saltado" ? (
        <div className="rounded-2xl bg-surface-3 p-4">
          <p className="text-text">Saltaste este día. Tocaba {etiquetaDia(dias, diaProgramado(rutina, f.getDay()))}.</p>
        </div>
      ) : estado === "perdido" ? (
        <div className="rounded-2xl bg-surface-3 p-4">
          <p className="text-text">No registraste sesión. Tocaba {etiquetaDia(dias, programado)}.</p>
        </div>
      ) : estado === "descanso" ? (
        <div className="rounded-2xl bg-surface-3 p-4">
          <p className="font-display text-lg font-bold">Día de descanso</p>
          <p className="text-text">El músculo crece cuando descansas.</p>
        </div>
      ) : (
        <div className="flex flex-col gap-2 rounded-2xl bg-surface-3 p-4">
          <p className="text-text">{fecha < hoy ? "No registraste sesión este día." : "Sin sesión programada."}</p>
          {fecha >= hoy && rutina && (
            <p className="text-sm text-text">
              Asigna días de la semana a tu rutina en{" "}
              <Link href="/crear" className="font-semibold text-accent underline underline-offset-2">
                Crear
              </Link>{" "}
              para ver tu plan en el calendario.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function TarjetaSesion({ sesion, dias, unidad }: { sesion: SesionDelDia; dias: string[]; unidad: Unidad }) {
  const ejercicios = agruparRegistro(sesion.registro);
  const hechos = ejercicios.filter((e) => e.hecho).length;
  return (
    <article className="flex flex-col gap-3 rounded-2xl bg-surface-3 p-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="font-display text-xl font-bold">{etiquetaDia(dias, sesion.diaRutina)}</h3>
          <p className="text-sm text-text">
            {hechos} de {ejercicios.length} ejercicios
            {sesion.duracionS ? ` · ${formatoReloj(sesion.duracionS)} min` : ""}
          </p>
        </div>
        <span className="shrink-0 rounded-full border border-line px-3 py-1 text-xs font-semibold text-text">
          {sesion.estado === "completa" ? "Completa" : "Parcial"}
        </span>
      </div>
      <ul className="flex flex-col divide-y divide-line-soft">
        {ejercicios.map((e) => (
          <FilaEjercicio key={e.ejercicio_id} e={e} unidad={unidad} />
        ))}
      </ul>
    </article>
  );
}

function FilaEjercicio({ e, unidad }: { e: EjercicioHecho; unidad: Unidad }) {
  const ej = POR_ID.get(e.ejercicio_id);
  const nombre = ej?.nombre ?? e.ejercicio_id;
  const carga = (kg: number | null) => (kg ? ` · ${deKg(kg, unidad)} ${unidad}` : "");
  const p = e.planificado;

  let resumen: string;
  if (e.series.length) resumen = "";
  else if (!e.hecho) resumen = "No hecho";
  else if (ej?.tipo_medicion === "flujo") resumen = p?.duracion_s ? `Hecho · ${Math.round(p.duracion_s / 60)} min` : "Hecho";
  else if (ej?.tipo_medicion === "intervalos")
    resumen = p?.series ? `Hecho · ${p.series} rondas${p.trabajo_s ? ` de ${p.trabajo_s} s` : ""}` : "Hecho";
  else resumen = `Hecho${e.reps ? ` · ${p?.series ?? 1} × ${e.reps} reps` : ""}${carga(e.carga)}`;

  return (
    <li className="flex flex-col gap-1 py-2.5">
      <p className={`font-semibold ${e.hecho ? "text-text" : "text-muted"}`}>{nombre}</p>
      {resumen && <p className={`text-sm ${e.hecho ? "text-text" : "text-muted"}`}>{resumen}</p>}
      {e.series.length > 0 && (
        <ol className="flex flex-col gap-0.5 text-sm text-text">
          {e.series.map((s) => (
            <li key={s.n} className="flex gap-3">
              <span className="w-14 text-muted">Serie {s.n}</span>
              <span>
                {s.reps ?? "–"} reps{carga(s.carga)}
              </span>
            </li>
          ))}
        </ol>
      )}
    </li>
  );
}
