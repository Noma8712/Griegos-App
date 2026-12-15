import { describe, expect, it } from "vitest";
import { planConPendientes, turnosSemana } from "./pendientes";
import type { Bloque, Rutina } from "./rutina";

const b = (dia: number) => ({ uid: `u${dia}`, dia, ejercicio_id: "X", seccion: "principal", tipo: "fuerza", series: 3, reps: 10, descanso_s: 60, trabajo_s: null, duracion_s: null }) as Bloque;
// Lunes = Día 1, miércoles = Día 2, viernes = Día 3 (semana indexada por getDay, domingo = 0).
const rutina: Rutina = { nombre: "R", dias: ["", "", ""], bloques: [b(1), b(2), b(3)], semana: [0, 1, 0, 2, 0, 3, 0] };
// Diciembre 2026: lunes 7, martes 8, miércoles 9, jueves 10, viernes 11, lunes 14.
const INICIO = "2026-12-01";

describe("turnosSemana", () => {
  it("lunes primero y solo días con ejercicios", () => {
    expect(turnosSemana(rutina)).toEqual([
      { diaSemana: 1, dia: 1 },
      { diaSemana: 3, dia: 2 },
      { diaSemana: 5, dia: 3 },
    ]);
  });
  it("sin calendario no hay plan (rotación)", () => {
    expect(planConPendientes({ ...rutina, semana: [] }, [], "2026-12-09", INICIO)).toBeNull();
  });
});

describe("planConPendientes", () => {
  it("al día: hoy toca lo asignado", () => {
    const p = planConPendientes(rutina, [{ fecha: "2026-12-07", dia: 1, hecho: true }], "2026-12-09", INICIO)!;
    expect(p.atrasados).toEqual([]);
    expect([p.siguiente, p.asignadoHoy]).toEqual([2, 2]);
  });

  it("lunes sin entrenar: el martes el Día 1 queda pendiente", () => {
    const p = planConPendientes(rutina, [{ fecha: "2026-12-04", dia: 3, hecho: true }], "2026-12-08", INICIO)!;
    expect(p.atrasados).toEqual([{ fecha: "2026-12-07", dia: 1 }]);
    expect(p.siguiente).toBe(1);
    // Si lo hace, el miércoles toca el Día 1 y el resto se corre.
    expect(p.proximas.slice(0, 3)).toEqual([
      { fecha: "2026-12-09", dia: 1 },
      { fecha: "2026-12-11", dia: 2 },
      { fecha: "2026-12-14", dia: 3 },
    ]);
  });

  it("lo hizo el miércoles: el viernes toca el Día 2 (se corrió) sin preguntar", () => {
    const ev = [
      { fecha: "2026-12-04", dia: 3, hecho: true },
      { fecha: "2026-12-09", dia: 1, hecho: true },
    ];
    const p = planConPendientes(rutina, ev, "2026-12-11", INICIO)!;
    expect(p.atrasados).toEqual([]);
    expect([p.siguiente, p.asignadoHoy]).toEqual([2, 3]);
  });

  it("lo saltó: la secuencia sigue como estaba", () => {
    const ev = [
      { fecha: "2026-12-04", dia: 3, hecho: true },
      { fecha: "2026-12-07", dia: 1, hecho: false },
    ];
    const p = planConPendientes(rutina, ev, "2026-12-09", INICIO)!;
    expect(p.atrasados).toEqual([]);
    expect(p.siguiente).toBe(2);
  });

  it("dos días perdidos: pregunta por el más antiguo primero", () => {
    const p = planConPendientes(rutina, [{ fecha: "2026-12-04", dia: 3, hecho: true }], "2026-12-10", INICIO)!;
    expect(p.atrasados).toEqual([
      { fecha: "2026-12-07", dia: 1 },
      { fecha: "2026-12-09", dia: 2 },
    ]);
  });

  it("nunca entrenó: cuenta desde el inicio de la rutina y empieza por el Día 1", () => {
    const p = planConPendientes(rutina, [], "2026-12-09", "2026-12-07")!;
    expect(p.atrasados).toEqual([{ fecha: "2026-12-07", dia: 1 }]);
  });

  it("ya entrenó hoy: las próximas empiezan mañana", () => {
    const ev = [{ fecha: "2026-12-09", dia: 2, hecho: true }];
    const p = planConPendientes(rutina, ev, "2026-12-09", INICIO)!;
    expect(p.proximas[0]).toEqual({ fecha: "2026-12-11", dia: 3 });
  });
});
