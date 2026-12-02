"use client";

import { Children, useId, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

const TAM = 10;

/**
 * Una lista larga de la ficha de un congresista (proyectos, votos, empresas, organizaciones que lo visitaron) en páginas
 * de diez: «Anteriores», «11 a 20 de 37» y «Siguientes». No crece hacia abajo (2026-12-02, el usuario: «que no haya
 * scroll infinito»); al cambiar de página, el comienzo de la lista vuelve a la vista. Los elementos llegan ya dibujados
 * por el servidor.
 */
export function DeDiezEnDiez({
  children,
  etiqueta,
  como = "ol",
  className,
}: {
  children: ReactNode;
  /** El nombre de la lista para el lector de pantalla. */
  etiqueta: string;
  como?: "ol" | "ul";
  className?: string;
}) {
  const items = Children.toArray(children);
  const [pagina, setPagina] = useState(0);
  const id = useId();
  const paginas = Math.max(1, Math.ceil(items.length / TAM));
  const Lista = como;
  const ir = (p: number) => {
    setPagina(p);
    requestAnimationFrame(() => {
      const el = document.getElementById(id);
      const r = el?.getBoundingClientRect();
      if (el && r && r.top < 64) el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    });
  };
  const boton =
    "inline-flex min-h-10 items-center gap-1 rounded-full border border-line bg-paper px-3.5 text-meta font-semibold text-ink hover:border-granate/50 focus-visible:border-granate disabled:pointer-events-none disabled:opacity-40";
  return (
    <div id={id} className="scroll-mt-28">
      <Lista aria-label={etiqueta} className={cn("space-y-2", className)}>
        {/* recorte: de diez en diez, con sus páginas abajo. */}
        {items.slice(pagina * TAM, (pagina + 1) * TAM)}
      </Lista>
      {paginas > 1 ? (
        <nav aria-label={`Páginas de ${etiqueta.toLowerCase()}`} className="mt-3 flex items-center justify-between gap-2">
          <button type="button" disabled={pagina === 0} onClick={() => ir(pagina - 1)} className={boton}>
            <ChevronLeft size={15} aria-hidden /> Anteriores
          </button>
          <span className="font-mono text-micro tabular-nums text-inkSoft" aria-live="polite">
            {pagina * TAM + 1} a {Math.min(items.length, (pagina + 1) * TAM)} de {items.length}
          </span>
          <button type="button" disabled={pagina >= paginas - 1} onClick={() => ir(pagina + 1)} className={boton}>
            Siguientes <ChevronRight size={15} aria-hidden />
          </button>
        </nav>
      ) : null}
    </div>
  );
}
