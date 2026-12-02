"use client";

import { POR_PAGINA } from "@/lib/naturaleza/formato";
import { IconoPixel } from "../pixel/IconoPixel";

const n = (v: number) => v.toLocaleString("es-PE");

/**
 * Las páginas de una lista dentro de un panel o un bloque (sin URL): «Anteriores», «26 a 50 de 120» y «Siguientes», de
 * 25 en 25 (2026-12-02, el usuario: «mostrar de 25 en 25… que no haya scroll infinito»; antes los bloques crecían con
 * «Ver 10 más» sin fin). Con `ancla`, al cambiar de página lleva el comienzo de la lista a la vista.
 */
export function Paginas({ total, pagina, alCambiar, ancla }: { total: number; pagina: number; alCambiar: (p: number) => void; ancla?: string }) {
  const ultima = Math.max(0, Math.ceil(total / POR_PAGINA) - 1);
  if (ultima === 0) return null;
  const ir = (p: number) => {
    alCambiar(p);
    if (!ancla) return;
    requestAnimationFrame(() => {
      const el = document.getElementById(ancla);
      const r = el?.getBoundingClientRect();
      if (el && r && r.top < 56) el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    });
  };
  const boton =
    "nat-boton inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line bg-paper px-3 text-micro font-semibold text-ink hover:border-granate/60 disabled:pointer-events-none disabled:opacity-40";
  return (
    <nav aria-label="Páginas de la lista" className="mt-3 flex items-center justify-between gap-2">
      <button type="button" disabled={pagina === 0} onClick={() => ir(pagina - 1)} className={boton}>
        <IconoPixel nombre="flecha" tamano={9} className="rotate-180" /> Anteriores
      </button>
      <span className="font-mono text-micro tabular-nums text-inkSoft" aria-live="polite">
        {n(pagina * POR_PAGINA + 1)} a {n(Math.min(total, (pagina + 1) * POR_PAGINA))} de {n(total)}
      </span>
      <button type="button" disabled={pagina >= ultima} onClick={() => ir(pagina + 1)} className={boton}>
        Siguientes <IconoPixel nombre="flecha" tamano={9} />
      </button>
    </nav>
  );
}
