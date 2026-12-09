"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/hoy", label: "Hoy", d: "M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" },
  { href: "/calendario", label: "Calendario", d: "M4 6h16v14H4zM4 10h16M8 3v4M16 3v4" },
  { href: "/crear", label: "Rutina", d: "M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12" },
  { href: "/perfil", label: "Perfil", d: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" },
];

/** Barra de pestañas (4). Activo = lima; inactivo = text-faint. */
export function TabBar() {
  const path = usePathname();
  return (
    <nav
      aria-label="Principal"
      className="sticky bottom-0 z-10 grid grid-cols-4 border-t border-surface bg-black pb-[env(safe-area-inset-bottom)]"
    >
      {TABS.map((t) => {
        const activo = path.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={activo ? "page" : undefined}
            className={`flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] font-medium ${activo ? "text-accent" : "text-faint"}`}
          >
            <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
              <path d={t.d} />
            </svg>
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}

export function Proximamente({ titulo }: { titulo: string }) {
  return (
    <>
      <main className="flex flex-1 flex-col gap-3 px-6 py-10">
        <h1 className="font-display text-[28px] font-extrabold">{titulo}</h1>
        <p className="text-muted">Esta pantalla está en construcción.</p>
      </main>
      <TabBar />
    </>
  );
}
