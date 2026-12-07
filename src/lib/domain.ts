export type Pilar = "fuerza" | "hiit" | "cuerpo_mente";
export type TipoMedicion = "fuerza" | "intervalos" | "flujo";
export type Nivel = "principiante" | "intermedio" | "avanzado";

export const PILAR_LABEL: Record<Pilar, string> = {
  fuerza: "Fuerza y acondicionamiento",
  hiit: "Alta intensidad y cardio",
  cuerpo_mente: "Cuerpo y mente",
};

export const NIVELES: { id: Nivel; label: string; desc: string }[] = [
  { id: "principiante", label: "Principiante", desc: "Menos de 6 meses entrenando o retomando." },
  { id: "intermedio", label: "Intermedio", desc: "Entrenas con regularidad hace más de 6 meses." },
  { id: "avanzado", label: "Avanzado", desc: "Años de práctica, dominas la técnica." },
];

export const METAS = [
  { id: "fuerza", label: "Fuerza" },
  { id: "perder_grasa", label: "Perder grasa" },
  { id: "resistencia", label: "Resistencia" },
  { id: "movilidad", label: "Movilidad" },
  { id: "calma_mental", label: "Calma mental" },
] as const;
export const MAX_METAS = 3; // 1 principal + hasta 2

export const EQUIPOS = [
  { id: "peso_corporal", label: "Peso corporal" },
  { id: "mancuernas", label: "Mancuernas" },
  { id: "gimnasio", label: "Gimnasio" },
] as const;
