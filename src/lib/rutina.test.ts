import { describe, expect, it } from "vitest";
import data from "../data/ejercicios.json";
import type { Ejercicio } from "./catalogo";
import { alternarSemana, crearBloque, duracionBloque, duracionTotalMin, mover, normalizarRutina, nuevoDia, ordenarPorSeccion, sesionDeHoy } from "./rutina";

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

describe("días de la rutina", () => {
  const conBloque = (i: number, semana: number[] = []) => ({ ...nuevoDia(i, [crearBloque(e("PIE-002"))]), semana });

  it("el formato anterior (una sola sesión) pasa a un Día A", () => {
    const b = crearBloque(e("PIE-002"));
    const r = normalizarRutina({ nombre: "Vieja", bloques: [b] })!;
    expect(r.dias).toHaveLength(1);
    expect(r.dias[0].nombre).toBe("Día A");
    expect(r.dias[0].bloques[0].uid).toBe(b.uid);
  });

  it("un día de la semana solo pertenece a un día de la rutina", () => {
    const [a, b] = [nuevoDia(0), nuevoDia(1)];
    let dias = alternarSemana([a, b], a.uid, 1);
    dias = alternarSemana(dias, b.uid, 1);
    expect(dias[0].semana).toEqual([]);
    expect(dias[1].semana).toEqual([1]);
    expect(alternarSemana(dias, b.uid, 1)[1].semana).toEqual([]);
  });

  it("con días asignados manda el calendario; lo demás es descanso", () => {
    const r = { nombre: "x", dias: [conBloque(0, [1, 4]), conBloque(1, [2, 5])] };
    expect(sesionDeHoy(r, 4, null)).toEqual({ tipo: "programada", indice: 0 }); // jueves
    expect(sesionDeHoy(r, 2, null)).toEqual({ tipo: "programada", indice: 1 }); // martes
    expect(sesionDeHoy(r, 3, null)).toEqual({ tipo: "descanso", siguiente: 0 }); // miércoles → jueves
    expect(sesionDeHoy(r, 6, null)).toEqual({ tipo: "descanso", siguiente: 0 }); // sábado → lunes
  });

  it("sin días asignados rota y salta los días vacíos", () => {
    const r = { nombre: "x", dias: [conBloque(0), nuevoDia(1), conBloque(2)] };
    expect(sesionDeHoy(r, 1, null)).toEqual({ tipo: "rotacion", indice: 0 });
    expect(sesionDeHoy(r, 1, 1)).toEqual({ tipo: "rotacion", indice: 2 });
    expect(sesionDeHoy(r, 1, 3)).toEqual({ tipo: "rotacion", indice: 0 });
    expect(sesionDeHoy({ nombre: "x", dias: [nuevoDia(0)] }, 1, null)).toEqual({ tipo: "vacia" });
  });
});
