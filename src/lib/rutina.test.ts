import { describe, expect, it } from "vitest";
import data from "../data/ejercicios.json";
import type { Ejercicio } from "./catalogo";
import {
  alternarSemana,
  sesionDeHoy,
  crearBloque,
  duracionBloque,
  duracionTotalMin,
  etiquetaDia,
  mover,
  normalizarRutina,
  ordenarPorSeccion,
  quitarDia,
  siguienteDia,
  type Bloque,
} from "./rutina";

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

describe("rutina por días", () => {
  const b = (uid: string, dia: number, seccion: Bloque["seccion"] = "principal") =>
    ({ uid, dia, seccion, ejercicio_id: "X", tipo: "fuerza", series: 3, reps: 10, descanso_s: 60, trabajo_s: null, duracion_s: null }) as Bloque;

  it("una rutina antigua sin días queda toda en el Día 1", () => {
    const r = normalizarRutina({ nombre: "Vieja", bloques: [{ uid: "a" }, { uid: "b" }] as Partial<Bloque>[] });
    expect(r.dias).toEqual([""]);
    expect(r.bloques.map((x) => x.dia)).toEqual([1, 1]);
  });

  it("asegura tantos días como el mayor usado", () => {
    expect(normalizarRutina({ dias: ["Pierna"], bloques: [b("a", 3)] }).dias).toEqual(["Pierna", "", ""]);
  });

  it("ordena por día y luego por sección", () => {
    const orden = ordenarPorSeccion([b("x", 2), b("y", 1, "vuelta_calma"), b("z", 1, "calentamiento")]);
    expect(orden.map((x) => x.uid)).toEqual(["z", "y", "x"]);
  });

  it("mover no salta a otro día", () => {
    const lista = [b("a", 1), b("b", 2), b("c", 2)];
    expect(mover(lista, "b", -1).map((x) => x.uid)).toEqual(["a", "b", "c"]);
    expect(mover(lista, "b", 1).map((x) => x.uid)).toEqual(["a", "c", "b"]);
  });

  it("quitar un día borra sus ejercicios y corre los siguientes", () => {
    const r = quitarDia({ nombre: "R", dias: ["A", "B", "C"], bloques: [b("a", 1), b("b", 2), b("c", 3)] }, 2);
    expect(r.dias).toEqual(["A", "C"]);
    expect(r.bloques.map((x) => `${x.uid}${x.dia}`)).toEqual(["a1", "c2"]);
  });

  it("rota al siguiente día y vuelve al primero", () => {
    expect(siguienteDia(3, null)).toBe(1);
    expect(siguienteDia(3, 1)).toBe(2);
    expect(siguienteDia(3, 3)).toBe(1);
    expect(siguienteDia(2, 5)).toBe(2);
  });

  it("etiqueta con nombre opcional", () => {
    expect(etiquetaDia(["Pierna", ""], 1)).toBe("Día 1 · Pierna");
    expect(etiquetaDia(["Pierna", ""], 2)).toBe("Día 2");
  });
});

describe("calendario semanal", () => {
  const r3 = (semana: number[]) => ({
    nombre: "x",
    dias: ["Pierna", "Empuje", ""],
    semana,
    bloques: [crearBloque(e("PIE-002"), 1), crearBloque(e("PIE-002"), 2)], // el Día 3 está vacío
  });
  //               D  L  M  X  J  V  S
  const semana = [0, 1, 2, 0, 1, 2, 3];

  it("asigna y quita un día de la semana; sin ninguno vuelve a rotación", () => {
    let s = alternarSemana([], 1, 1, 2);
    expect(s).toEqual([0, 1, 0, 0, 0, 0, 0]);
    s = alternarSemana(s, 1, 2, 2); // el lunes pasa al Día 2
    expect(s[1]).toBe(2);
    expect(alternarSemana(s, 1, 2, 2)).toEqual([]);
  });

  it("manda el día de la semana; sin asignar o día vacío es descanso", () => {
    expect(sesionDeHoy(r3(semana), 4, null)).toEqual({ tipo: "programada", dia: 1 }); // jueves
    expect(sesionDeHoy(r3(semana), 3, null)).toEqual({ tipo: "descanso", siguiente: { dia: 1, diaSemana: 4 } });
    expect(sesionDeHoy(r3(semana), 6, null)).toEqual({ tipo: "descanso", siguiente: { dia: 1, diaSemana: 1 } }); // sábado = Día 3 vacío
  });

  it("sin calendario rota como antes", () => {
    expect(sesionDeHoy(r3([]), 4, 1)).toEqual({ tipo: "rotacion", dia: 2 });
  });

  it("quitar un día lo saca del calendario y corre los siguientes", () => {
    expect(quitarDia(r3(semana), 1).semana).toEqual([0, 0, 1, 0, 0, 1, 2]);
  });
});
