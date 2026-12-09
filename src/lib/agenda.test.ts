import { describe, expect, it } from "vitest";
import { cuando, diaSemanaISO, diasPorDefecto, esDiaEntreno, proximaFechaEntreno, resumenDias } from "./agenda";

// 2026-12-07 es lunes.
const fecha = (d: number) => new Date(2026, 11, d);

describe("agenda semanal", () => {
  it("día de la semana ISO (lunes = 1, domingo = 7)", () => {
    expect(diaSemanaISO(fecha(7))).toBe(1);
    expect(diaSemanaISO(fecha(13))).toBe(7);
  });

  it("sugiere días según cuántos entrena por semana", () => {
    expect(diasPorDefecto(3)).toEqual([1, 3, 5]);
    expect(diasPorDefecto(null)).toEqual([1, 3, 5]);
    expect(diasPorDefecto(5)).toEqual([1, 2, 3, 4, 5]);
  });

  it("sin agenda, todos los días son de entreno", () => {
    expect(esDiaEntreno([], fecha(8))).toBe(true);
    expect(esDiaEntreno([1, 3, 5], fecha(8))).toBe(false);
  });

  it("próxima fecha de entreno", () => {
    expect(proximaFechaEntreno([1, 3, 5], fecha(8)).getDate()).toBe(9); // martes → miércoles
    expect(proximaFechaEntreno([1, 3, 5], fecha(9)).getDate()).toBe(9); // miércoles incluido
    expect(proximaFechaEntreno([1, 3, 5], fecha(9), false).getDate()).toBe(11); // después del miércoles → viernes
    expect(proximaFechaEntreno([1], fecha(8)).getDate()).toBe(14); // siguiente lunes
  });

  it("textos", () => {
    expect(resumenDias([5, 1, 3])).toBe("L · Mi · V");
    expect(cuando(fecha(8), fecha(8))).toBe("hoy");
    expect(cuando(fecha(9), fecha(8))).toBe("mañana");
    expect(cuando(fecha(11), fecha(8))).toBe("el viernes");
  });
});
