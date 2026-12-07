/**
 * data/ejercicios.csv → supabase/seed.sql + src/data/ejercicios.json
 * Uso: npm run seed   (falla si encuentra un valor que no sabe normalizar)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "csv-parse/sync";
import type { EquipoAcceso, Ejercicio, Riesgo, RolSesion } from "../src/lib/catalogo.ts";

type Fila = Record<string, string>;
const filas: Fila[] = parse(readFileSync("data/ejercicios.csv"), { columns: true, bom: true, trim: true });

const errores: string[] = [];
const avisos: string[] = [];
function mapa<T>(campo: string, tabla: Record<string, T>, id: string, v: string): T {
  if (!(v in tabla)) errores.push(`${id}: ${campo} desconocido «${v}»`);
  return tabla[v];
}

const PILAR = { "Fuerza y acondicionamiento": "fuerza", "Alta intensidad y cardio": "hiit", "Cuerpo y mente": "cuerpo_mente" } as const;
const MEDICION = { Fuerza: "fuerza", Intervalos: "intervalos", Flujo: "flujo" } as const;
const NIVEL = { Principiante: "principiante", Intermedio: "intermedio", Avanzado: "avanzado" } as const;
const ROL: Record<string, RolSesion> = {
  Calentamiento: "calentamiento",
  Principal: "principal",
  Accesorio: "accesorio",
  "Vuelta a la calma": "vuelta_calma",
};

// Cada texto de equipo de la hoja, clasificado a mano. Uno nuevo en la hoja = error hasta clasificarlo aquí.
const EQUIPO: Record<string, EquipoAcceso> = {
  "Peso corporal": "peso_corporal",
  Ninguno: "peso_corporal",
  "Ninguno (app recomendada)": "peso_corporal",
  "Colchoneta (opcional)": "peso_corporal",
  "Cajón o step (opcional)": "peso_corporal",
  "Cinta o bicicleta (opcional)": "peso_corporal",
  "Discos o bloques para déficit": "peso_corporal",
  "Máquina de pantorrilla o escalón": "peso_corporal",
  "Máquina de curl femoral (o variante en el suelo)": "peso_corporal",
  Mancuernas: "casa",
  "Mancuerna o barra": "casa",
  "Mancuerna o polea baja": "casa",
  "Mancuernas o cable": "casa",
  "Mancuerna, banco": "casa",
  "Mancuernas, banco plano": "casa",
  "Mancuernas, banco inclinado": "casa",
  "Mancuernas, banco inclinado (30–45°)": "casa",
  "Mancuernas, banco inclinado (45°)": "casa",
  "Barra EZ o mancuernas, banco plano": "casa",
  "Banda gruesa anclada, mancuernas": "casa",
  "Banda elástica": "casa",
  "Banco plano": "casa",
  "Barra de dominadas": "casa",
  "Barra de dominadas, banda elástica": "casa",
  "Barra fija baja o TRX": "casa",
  "Banco GHR o anclaje para los pies": "casa",
  "Máquina de hiperextensión inversa o banco alto": "casa",
  "Barras paralelas": "gimnasio",
  "Barra recta o barra EZ": "gimnasio",
  "Barra o barra hexagonal, discos": "gimnasio",
  "Barra, discos, banco": "gimnasio",
  "Barra, discos, rack": "gimnasio",
  "Máquina de pantorrilla sentado": "gimnasio",
  "Polea alta": "gimnasio",
  "Polea alta con agarre estrecho": "gimnasio",
  "Polea alta con agarre unilateral": "gimnasio",
  "Polea alta con barra ancha": "gimnasio",
  "Polea alta con barra o cuerda": "gimnasio",
  "Polea alta con cuerda": "gimnasio",
  "Polea baja": "gimnasio",
  "Polea baja con agarre ancho": "gimnasio",
  "Poleas altas (cable crossover)": "gimnasio",
  "Poleas bajas, banco inclinado": "gimnasio",
};

// Texto libre de riesgo → etiquetas normalizadas (se evalúa sobre el texto completo, en minúsculas).
const REGLAS_RIESGO: [RegExp, Riesgo[]][] = [
  [/lumbar/, ["lumbar"]],
  [/rodilla/, ["rodilla"]],
  [/tobillo|aquiles/, ["tobillo"]],
  [/hombro/, ["hombro"]],
  [/codo/, ["codo"]],
  [/muñeca/, ["muneca"]],
  [/impacto/, ["impacto"]],
  [/isquiotibiales/, ["isquiotibiales"]],
  [/cardiovascular/, ["cardiovascular"]],
  [/equilibrio|caída/, ["equilibrio"]],
];

const int = (v: string) => (v === "" ? null : Number.parseInt(v, 10));
/** Separa por comas que no estén dentro de paréntesis. */
const lista = (v: string) => (v ? v.split(/,(?![^(]*\))/).map((s) => s.trim()).filter(Boolean).map((s) => s[0].toUpperCase() + s.slice(1)) : []);

const vistos = new Set<string>();
const ejercicios: Ejercicio[] = filas.map((f) => {
  const id = f["ID"];
  if (vistos.has(id)) errores.push(`${id}: ID duplicado`);
  vistos.add(id);

  const tipo = mapa("Tipo de medición", MEDICION, id, f["Tipo de medición"]);
  const riesgoTexto = f["Etiquetas de riesgo"].toLowerCase();
  const etiquetas = [...new Set(REGLAS_RIESGO.filter(([re]) => re.test(riesgoTexto)).flatMap(([, t]) => t))];
  if (riesgoTexto && etiquetas.length === 0) errores.push(`${id}: riesgo sin clasificar «${f["Etiquetas de riesgo"]}»`);

  const notas = f["Notas"].replace(/^'/, "") || null; // apóstrofo de escape de la hoja de cálculo
  let seriesMin = int(f["Series mín"]);
  let seriesMax = int(f["Series máx"]) ?? seriesMin;
  let repsMin = int(f["Reps mín"]);
  let repsMax = int(f["Reps máx"]) ?? repsMin;
  let durMin: number | null = null;
  let durMax: number | null = null;

  if (tipo === "flujo") {
    const m = notas?.match(/Duración:\s*(\d+)(?:\s*-\s*(\d+))?\s*min/);
    if (m) {
      durMin = Number(m[1]) * 60;
      durMax = Number(m[2] ?? m[1]) * 60;
    } else if (repsMin !== null) {
      // HIT-014: la duración vino en Reps (segundos)
      durMin = repsMin;
      durMax = repsMax;
      avisos.push(`${id}: flujo con duración en columna Reps (${repsMin}–${repsMax} s)`);
    } else {
      avisos.push(`${id}: flujo sin duración legible`);
    }
    repsMin = repsMax = null;
    seriesMin = seriesMin ?? 1;
    seriesMax = seriesMax ?? 1;
  }
  if (tipo !== "flujo" && seriesMin === null) avisos.push(`${id}: sin series ni reps`);

  return {
    id,
    nombre: f["Ejercicio"],
    nombre_en: f["Nombre en inglés"] || null,
    grupo_muscular: f["Grupo muscular"],
    rol_sesion: mapa("Rol", ROL, id, f["Rol en la sesión"]),
    pilar: mapa("Pilar", PILAR, id, f["Pilar"]),
    subdisciplina: f["Subdisciplina"],
    tipo_medicion: tipo,
    nivel: mapa("Nivel", NIVEL, id, f["Nivel"]),
    equipo_texto: f["Equipo"],
    equipo_acceso: mapa("Equipo", EQUIPO, id, f["Equipo"]),
    musculos: lista(f["Músculos principales"]),
    etiquetas_riesgo: etiquetas,
    riesgo_texto: f["Etiquetas de riesgo"] || null,
    series_min: seriesMin,
    series_max: seriesMax,
    reps_min: repsMin,
    reps_max: repsMax,
    duracion_min_s: durMin,
    duracion_max_s: durMax,
    intensidad: f["Intensidad"] || null,
    notas,
    estado: f["Estado"] === "Por validar" ? "por_validar" : "validado",
  };
});

// Nombres en inglés repetidos (posibles duplicados de contenido)
const porNombre = new Map<string, string[]>();
for (const e of ejercicios) if (e.nombre_en) porNombre.set(e.nombre_en.toLowerCase(), [...(porNombre.get(e.nombre_en.toLowerCase()) ?? []), e.id]);
for (const [n, ids] of porNombre) if (ids.length > 1) avisos.push(`Posible duplicado «${n}»: ${ids.join(", ")}`);

if (errores.length) {
  console.error("✗ Errores:\n  " + errores.join("\n  "));
  process.exit(1);
}

// SQL
const q = (v: unknown): string =>
  v === null || v === undefined
    ? "null"
    : typeof v === "number"
      ? String(v)
      : Array.isArray(v)
        ? `array[${v.map(q).join(",")}]::text[]`
        : `'${String(v).replaceAll("'", "''")}'`;
const cols = Object.keys(ejercicios[0]) as (keyof Ejercicio)[];
const sql = [
  "-- GENERADO por scripts/build-seed.mts desde data/ejercicios.csv — no editar a mano.",
  `insert into public.ejercicio (${cols.join(", ")}) values`,
  ejercicios.map((e) => `  (${cols.map((c) => q(e[c])).join(", ")})`).join(",\n"),
  `on conflict (id) do update set ${cols.filter((c) => c !== "id").map((c) => `${c} = excluded.${c}`).join(", ")};`,
  "",
].join("\n");

writeFileSync("supabase/seed.sql", sql);
writeFileSync("src/data/ejercicios.json", JSON.stringify(ejercicios, null, 2) + "\n");

const cuenta = (k: keyof Ejercicio) =>
  Object.entries(Object.groupBy(ejercicios, (e) => String(e[k]))).map(([v, l]) => `${v} ${l!.length}`).join(" · ");
console.log(`✓ ${ejercicios.length} ejercicios`);
console.log("  pilar:  ", cuenta("pilar"));
console.log("  equipo: ", cuenta("equipo_acceso"));
console.log("  nivel:  ", cuenta("nivel"));
if (avisos.length) console.log("⚠ Avisos:\n  " + avisos.join("\n  "));
