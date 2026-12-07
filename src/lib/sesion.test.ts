import { describe, expect, it } from "vitest";
import { estadoSesion, formatoReloj, inicioSemana, racha, sesionesSemana } from "./sesion";

describe("estadoSesion", () => {
  it("completa / parcial / no realizada", () => {
    expect(estadoSesion(6, 6)).toBe("completa");
    expect(estadoSesion(3, 6)).toBe("parcial");
    expect(estadoSesion(0, 6)).toBe("no_realizada");
  });
});

describe("racha", () => {
  it("cuenta días seguidos hasta hoy", () => {
    expect(racha(["2026-12-05", "2026-12-06", "2026-12-07"], "2026-12-07")).toBe(3);
  });
  it("si hoy no entrenó, la racha de ayer sigue viva", () => {
    expect(racha(["2026-12-05", "2026-12-06"], "2026-12-07")).toBe(2);
  });
  it("un día sin entrenar la rompe", () => {
    expect(racha(["2026-12-04", "2026-12-07"], "2026-12-07")).toBe(1);
    expect(racha(["2026-12-04"], "2026-12-07")).toBe(0);
  });
  it("cruza meses y años", () => {
    expect(racha(["2026-12-31", "2027-01-01"], "2027-01-01")).toBe(2);
  });
});

describe("semana", () => {
  it("la semana empieza el lunes", () => {
    expect(inicioSemana("2026-12-07")).toBe("2026-12-07"); // lunes
    expect(inicioSemana("2026-12-13")).toBe("2026-12-07"); // domingo
  });
  it("cuenta días distintos con sesión desde el lunes", () => {
    expect(sesionesSemana(["2026-12-06", "2026-12-07", "2026-12-07", "2026-12-09"], "2026-12-09")).toBe(2);
  });
});

it("formatoReloj", () => {
  expect(formatoReloj(0)).toBe("0:00");
  expect(formatoReloj(95)).toBe("1:35");
});
