import { cn } from "@/lib/utils";
import { CriaturaPixel } from "./CriaturaPixel";

/**
 * Obi trabajando (Gobserva Naturaleza, 2026-12-01; el usuario: «mejores animaciones, pixel art más detallado»): lo que se
 * ve mientras algo llega (los barcos, los titulares, el expediente del INGEMMET). Obi, el satélite que observa, flota con
 * su haz encendido sobre un suelo de cuadros que corre a pasos: lo que pasa de verdad es que se está mirando algo desde
 * arriba. El texto dice qué se trae. Con movimiento reducido, todo quieto. Server-safe: sirve en cualquier lado.
 */
export function ObiBuscando({ texto, detalle, grande, className }: { texto: string; detalle?: string; grande?: boolean; className?: string }) {
  return (
    <div role="status" aria-live="polite" className={cn("flex items-center gap-3 rounded-xl border border-line bg-paperSoft", grande ? "flex-col p-6 text-center" : "p-2.5", className)}>
      <span aria-hidden className={cn("nat-obi-escena relative block shrink-0 overflow-hidden rounded-lg", grande ? "h-28 w-40" : "h-16 w-20")}>
        <span className="nat-obi-suelo absolute inset-x-0 bottom-0 h-3" />
        <span className={cn("absolute left-1/2 -translate-x-1/2", grande ? "top-[2.6rem]" : "top-[1.8rem]")}>
          <CriaturaPixel nombre="haz" escala={grande ? 2.5 : 1.5} duracion={700} className="opacity-80" />
        </span>
        <span className={cn("absolute left-1/2 -translate-x-1/2", grande ? "top-2" : "top-1")}>
          <CriaturaPixel nombre="obi" escala={grande ? 3 : 2} duracion={1800} className="nat-flota" />
        </span>
      </span>
      <span className="min-w-0">
        <span className={cn("block font-semibold text-ink", grande ? "font-display text-bloque" : "text-meta")}>
          {texto}
          <span aria-hidden className="nat-puntos-carga" />
        </span>
        {detalle ? <span className={cn("mt-0.5 block text-inkSoft", grande ? "text-meta" : "text-micro")}>{detalle}</span> : null}
      </span>
    </div>
  );
}
