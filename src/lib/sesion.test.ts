import { describe, expect, it } from "vitest";
import { aKg } from "./perfil-nube";
import { aplicarDescansos, cambiosDescanso, estadoSesion, formatoReloj, inicioSemana, racha, sesionesSemana } from "./sesion";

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

describe("descansos ajustables", () => {
  const bloques = [
    { uid: "a", descanso_s: 90 },
    { uid: "b", descanso_s: 60 },
    { uid: "c", descanso_s: null },
  ];
  it("aplica solo los descansos ajustados", () => {
    expect(aplicarDescansos(bloques, { a: 120 })).toEqual([
      { uid: "a", descanso_s: 120 },
      { uid: "b", descanso_s: 60 },
      { uid: "c", descanso_s: null },
    ]);
  });
  it("detecta cambios e ignora los que volvieron al valor original", () => {
    expect(cambiosDescanso(bloques, { a: 120, b: 60, c: 30 })).toEqual([
      { uid: "a", descanso_s: 120 },
      { uid: "c", descanso_s: 30 },
    ]);
  });
});

describe("unidades de carga", () => {
  it("guarda en kg: libras se convierten y kilos quedan igual", () => {
    expect(aKg(100, "lb")).toBe(45.4);
    expect(aKg(45, "lb")).toBe(20.4);
    expect(aKg(60, "kg")).toBe(60);
  });
});
