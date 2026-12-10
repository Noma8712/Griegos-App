import { describe, expect, it } from "vitest";
import { agruparRegistro, deKg, estadoDia, pendientesMes, semanasDelMes, sesionesMes } from "./calendario";
import type { Bloque, Rutina } from "./rutina";

const bloque = (dia: number): Bloque => ({
  uid: `b${dia}`, dia, ejercicio_id: "PIE-001", seccion: "principal", tipo: "fuerza",
  series: 3, reps: 10, descanso_s: 90, trabajo_s: null, duracion_s: null,
});
// Lunes = Día 1, jueves = Día 2; el resto descanso. Índice por getDay() (0 = domingo).
const rutina: Rutina = { nombre: "R", dias: ["", ""], bloques: [bloque(1), bloque(2)], semana: [0, 1, 0, 0, 2, 0, 0] };

describe("semanasDelMes", () => {
  it("diciembre 2026 empieza en martes y tiene 5 semanas", () => {
    const s = semanasDelMes(2026, 11);
    expect(s).toHaveLength(5);
    expect(s[0][0]).toBeNull();
    expect(s[0][1]).toMatchObject({ fecha: "2026-12-01", dia: 1, diaSemana: 2 });
    expect(s.flat().filter(Boolean)).toHaveLength(31);
    expect(s.every((sem) => sem.length === 7)).toBe(true);
  });
});

describe("estadoDia", () => {
  const base = { hoy: "2026-12-10", entrenadas: new Set(["2026-12-07"]), rutina, primera: "2026-12-07" };
  it("entrenado gana siempre", () => {
    expect(estadoDia({ ...base, fecha: "2026-12-07", diaSemana: 1 })).toBe("entrenado");
  });
  it("programado de hoy en adelante = pendiente; pasado = perdido", () => {
    expect(estadoDia({ ...base, fecha: "2026-12-10", diaSemana: 4 })).toBe("pendiente");
    expect(estadoDia({ ...base, fecha: "2026-12-14", diaSemana: 1 })).toBe("pendiente");
    expect(estadoDia({ ...base, fecha: "2026-12-03", diaSemana: 4 })).toBe("descanso"); // antes de la primera sesión
    expect(estadoDia({ ...base, hoy: "2026-12-11", fecha: "2026-12-10", diaSemana: 4 })).toBe("perdido");
  });
  it("día sin asignar = descanso; sin calendario = libre", () => {
    expect(estadoDia({ ...base, fecha: "2026-12-12", diaSemana: 6 })).toBe("descanso");
    expect(estadoDia({ ...base, rutina: { ...rutina, semana: [] }, fecha: "2026-12-12", diaSemana: 6 })).toBe("libre");
  });
});

describe("totales del mes", () => {
  it("cuenta días distintos del mes", () => {
    expect(sesionesMes(["2026-12-01", "2026-12-01", "2026-12-09", "2026-11-30"], 2026, 11)).toBe(2);
  });
  it("pendientes desde hoy", () => {
    // Lunes y jueves desde el 10 de diciembre: 10, 14, 17, 21, 24, 28, 31 = 7
    expect(pendientesMes(2026, 11, "2026-12-10", rutina, new Set())).toBe(7);
    expect(pendientesMes(2026, 11, "2026-12-10", rutina, new Set(["2026-12-10"]))).toBe(6);
  });
});

describe("agruparRegistro", () => {
  it("junta resumen y series por ejercicio, en orden", () => {
    const g = agruparRegistro([
      { ejercicio_id: "A", serie: null, hecho: true, reps: 8, carga: 40, planificado: null },
      { ejercicio_id: "A", serie: 2, hecho: true, reps: 8, carga: 40, planificado: null },
      { ejercicio_id: "A", serie: 1, hecho: true, reps: 10, carga: 35, planificado: null },
      { ejercicio_id: "B", serie: null, hecho: false, reps: null, carga: null, planificado: null },
    ]);
    expect(g.map((e) => e.ejercicio_id)).toEqual(["A", "B"]);
    expect(g[0].series.map((s) => s.n)).toEqual([1, 2]);
    expect(g[1].hecho).toBe(false);
  });
  it("kg a lb para mostrar", () => {
    expect(deKg(20, "lb")).toBe(44);
    expect(deKg(22.5, "kg")).toBe(22.5);
  });
});
