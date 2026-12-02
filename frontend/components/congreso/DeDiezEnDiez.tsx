"use client";

import { Children, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Una lista que muestra diez y crece de diez en diez con «Ver N más» (las listas largas de la ficha de un congresista:
 * proyectos, organizaciones que lo visitaron). Los elementos llegan ya dibujados por el servidor.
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
  const [hasta, setHasta] = useState(10);
  const Lista = como;
  const faltan = items.length - hasta;
  return (
    <div>
      <Lista aria-label={etiqueta} className={cn("space-y-2", className)}>
        {/* recorte: de diez en diez, con «Ver más» abajo. */}
        {items.slice(0, hasta)}
      </Lista>
      {faltan > 0 ? (
        <button
          type="button"
          onClick={() => setHasta((h) => h + 10)}
          className="mt-3 inline-flex min-h-10 items-center rounded-full border border-line bg-paper px-4 text-meta font-semibold text-ink hover:border-granate/50 focus-visible:border-granate"
        >
          Ver {Math.min(10, faltan)} más <span className="ml-1 font-normal text-mute">(quedan {faltan})</span>
        </button>
      ) : null}
    </div>
  );
}
