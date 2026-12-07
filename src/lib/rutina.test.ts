import { describe, expect, it } from "vitest";
import data from "../data/ejercicios.json";
import type { Ejercicio } from "./catalogo";
import { crearBloque, duracionBloque, duracionTotalMin, mover, ordenarPorSeccion } from "./rutina";

const cat = data as Ejercicio[];
const e = (id: string) => cat.find((x) => x.id === id)!;

describe("crearBloque", () => {
  it("fuerza usa el rango de la biblioteca", () => {
    const b = crearBloque(e("PIE-002")); // peso muerto 3x5
    expect([b.seccion, b.series, b.reps, b.descanso_s]).toEqual(["principal", 3, 5, 90]);
  });
  it("intervalos: rondas y segundos de trabajo", () => {
    const b = crearBloque(e("HIT-003")); // 4–8 rondas de 20–30 s
    expect([b.series, b.trabajo_s, b.descanso_s]).toEqual([4, 20, 20]);
  });
  it("flujo: duración mínima recomendada", () => {
    expect(crearBloque(e("MDF-001")).duracion_s).toBe(300);
  });
  it("cada ejercicio del catálogo produce un bloque con duración > 0", () => {
    for (const x of cat) expect(duracionBloque(crearBloque(x))).toBeGreaterThan(30);
  });
});

describe("duración y orden", () => {
  it("suma de una sesión simple", () => {
    // 3x5 peso muerto: 3*5*4 + 2*90 + 30 = 270 s; 4 rondas 20/20: 160 + 30 = 190 s → 460 s ≈ 8 min
    expect(duracionTotalMin([crearBloque(e("PIE-002")), crearBloque(e("HIT-003"))])).toBe(8);
  });
  it("mover solo intercambia dentro de la misma sección", () => {
    const [a, cal, b] = [crearBloque(e("PIE-002")), crearBloque(e("PIE-001")), crearBloque(e("PIE-008"))];
    const lista = ordenarPorSeccion([a, cal, b]); // cal, a, b
    expect(lista.map((x) => x.uid)).toEqual([cal.uid, a.uid, b.uid]);
    expect(mover(lista, a.uid, -1)).toBe(lista); // no cruza al calentamiento
    expect(mover(lista, a.uid, 1).map((x) => x.uid)).toEqual([cal.uid, b.uid, a.uid]);
  });
});
