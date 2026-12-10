"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

const CLAVE = "griegos:portada-vista";
// Rutas a las que se llega a mitad de un flujo (login, enlace del correo, perfilado, borrado): no se interrumpen.
const SIN_PORTADA = ["/login", "/auth", "/perfilado", "/privacidad"];

/**
 * La portada sale siempre al abrir la app: si la primera pantalla de esta apertura no es «/»,
 * se redirige a la portada. sessionStorage se borra al cerrar la app o la pestaña, así que
 * navegar dentro de la app no la vuelve a mostrar.
 */
export function PortadaAlAbrir() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    try {
      if (sessionStorage.getItem(CLAVE)) return;
      sessionStorage.setItem(CLAVE, "1");
    } catch {
      return; // Sin almacenamiento (modo privado estricto): no se fuerza nada.
    }
    const enFlujo = SIN_PORTADA.some((r) => pathname === r || pathname.startsWith(`${r}/`));
    const desdeEnlace = new URLSearchParams(location.search).has("entrada");
    if (pathname !== "/" && !enFlujo && !desdeEnlace) router.replace("/");
    // Solo en la primera carga de esta apertura.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
