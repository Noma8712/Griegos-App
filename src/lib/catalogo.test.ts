import { describe, expect, it } from "vitest";
import data from "../data/ejercicios.json";
import { advertencias, ejerciciosPermitidos, type Ejercicio } from "./catalogo";
import { parqRiesgo } from "./parq";

const catalogo = data as Ejercicio[];
const sinRiesgo = { corazon_presion: false, lesion: false, cirugia_reciente: false, mareos_equilibrio: false, medicacion_cronica: false };
const ids = (l: Ejercicio[]) => new Set(l.map((e) => e.id));

describe("catálogo", () => {
  it("tiene los 110 ejercicios con IDs únicos", () => {
    expect(catalogo).toHaveLength(110);
    expect(ids(catalogo).size).toBe(110);
  });

  it("todo ejercicio de fuerza/intervalos tiene series", () => {
    expect(catalogo.filter((e) => e.tipo_medicion !== "flujo" && e.series_min === null)).toEqual([]);
  });

  it("no hay ejercicios repetidos", () => {
    const nombres = catalogo.map((e) => e.nombre_en?.toLowerCase()).filter(Boolean);
    expect(new Set(nombres).size).toBe(nombres.length);
  });
});

describe("ejerciciosPermitidos", () => {
  it("principiante sin equipo: solo nivel principiante y peso corporal", () => {
    const r = ejerciciosPermitidos(catalogo, { nivel: "principiante", equipo: ["peso_corporal"], parq: sinRiesgo });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((e) => e.nivel === "principiante" && e.equipo_acceso === "peso_corporal")).toBe(true);
    expect(ids(r).has("PIE-002")).toBe(false); // peso muerto: intermedio + gimnasio
  });

  it("avanzado con gimnasio y PAR-Q limpio: todo el catálogo (aunque esté «por validar»)", () => {
    const r = ejerciciosPermitidos(catalogo, { nivel: "avanzado", equipo: ["gimnasio"], parq: sinRiesgo });
    expect(r).toHaveLength(110);
  });

  it("mancuernas da acceso a 'casa' pero no a poleas", () => {
    const r = ids(ejerciciosPermitidos(catalogo, { nivel: "avanzado", equipo: ["mancuernas"], parq: sinRiesgo }));
    expect(r.has("PIE-004")).toBe(true); // zancada con mancuernas
    expect(r.has("TRI-001")).toBe(false); // pushdown en polea
  });

  it("una lesión excluye los ejercicios con carga articular", () => {
    const parq = { ...sinRiesgo, lesion: true };
    const r = ejerciciosPermitidos(catalogo, { nivel: "avanzado", equipo: ["gimnasio"], parq });
    expect(r.some((e) => e.etiquetas_riesgo.includes("rodilla") || e.etiquetas_riesgo.includes("lumbar"))).toBe(false);
    expect(ids(r).has("HIT-007")).toBe(false); // burpees: impacto + muñeca
    expect(ids(r).has("MDF-001")).toBe(true); // respiración: sin riesgo
  });

  it("riesgo cardiovascular excluye el sprint all-out", () => {
    const r = ejerciciosPermitidos(catalogo, { nivel: "avanzado", equipo: ["gimnasio"], parq: { ...sinRiesgo, corazon_presion: true } });
    expect(ids(r).has("HIT-012")).toBe(false);
  });

});

describe("PAR-Q+", () => {
  it("incompleto cuenta como riesgo", () => {
    expect(parqRiesgo({ lesion: false })).toBe(true);
    expect(parqRiesgo(sinRiesgo)).toBe(false);
  });

  it("modo manual marca, no oculta", () => {
    const tai = catalogo.find((e) => e.id === "TCH-003")!;
    expect(advertencias(tai, { ...sinRiesgo, mareos_equilibrio: true })).toEqual(["equilibrio"]);
  });
});
