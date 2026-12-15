import { describe, expect, it } from "vitest";
import { finDeMes, mesDeRutina, necesitaRenovar, tocaAjustar } from "./vigencia";

describe("vigencia mensual", () => {
  it("fin de mes, incluido febrero bisiesto y diciembre", () => {
    expect(finDeMes("2026-12-15")).toBe("2026-12-31");
    expect(finDeMes("2028-02-03")).toBe("2028-02-29");
    expect(finDeMes("2027-04-30")).toBe("2027-04-30");
  });
  it("mes de la rutina cruza el año", () => {
    expect(mesDeRutina("2026-12-01", "2026-12-31")).toBe(1);
    expect(mesDeRutina("2026-12-20", "2027-01-02")).toBe(2);
    expect(mesDeRutina("2026-11-05", "2027-03-01")).toBe(5);
  });
  it("pregunta solo cuando ya pasó la vigencia", () => {
    expect(necesitaRenovar("2026-12-31", "2026-12-31")).toBe(false);
    expect(necesitaRenovar("2026-12-31", "2027-01-01")).toBe(true);
    expect(necesitaRenovar(null, "2027-01-01")).toBe(false);
  });
  it("sugiere ajustar después de 3 meses", () => {
    expect([tocaAjustar(2), tocaAjustar(3), tocaAjustar(4)]).toEqual([false, false, true]);
  });
});
