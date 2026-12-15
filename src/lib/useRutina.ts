"use client";

import { useEffect, useState } from "react";
import data from "@/data/ejercicios.json";
import type { Ejercicio } from "./catalogo";
import { leerRutina, guardarRutina, type Rutina } from "./rutina";
import { sincronizarUnidades } from "./perfil-nube";
import { cargarRutinaNube } from "./rutina-nube";

const CATALOGO = data as Ejercicio[];
export const POR_ID = new Map(CATALOGO.map((e) => [e.id, e]));

export type EstadoRutina =
  | { cargando: true; rutina: null; rutinaId: null; creadoEn: null; vigenteHasta: null }
  | { cargando: false; rutina: Rutina | null; rutinaId: string | null; creadoEn: string | null; vigenteHasta: string | null };

/**
 * Rutina actual: muestra la del dispositivo y la reemplaza por la de la cuenta
 * (que trae los ids de BD necesarios para registrar la sesión).
 */
export function useRutina(): EstadoRutina {
  const [estado, setEstado] = useState<EstadoRutina>({ cargando: true, rutina: null, rutinaId: null, creadoEn: null, vigenteHasta: null });
  useEffect(() => {
    let vivo = true;
    const local = leerRutina();
    // Las unidades (kg/lb) se sincronizan a la par para que el checklist las tenga listas.
    Promise.all([cargarRutinaNube((id) => POR_ID.get(id)?.tipo_medicion), sincronizarUnidades()])
      .then(([nube]) => {
        if (!vivo) return;
        if (nube) {
          guardarRutina({ nombre: nube.nombre, dias: nube.dias, semana: nube.semana, bloques: nube.bloques });
          setEstado({ cargando: false, rutina: nube, rutinaId: nube.id, creadoEn: nube.creadoEn, vigenteHasta: nube.vigenteHasta });
        } else setEstado({ cargando: false, rutina: local, rutinaId: null, creadoEn: null, vigenteHasta: null });
      })
      .catch(() => vivo && setEstado({ cargando: false, rutina: local, rutinaId: null, creadoEn: null, vigenteHasta: null }));
    return () => {
      vivo = false;
    };
  }, []);
  return estado;
}
