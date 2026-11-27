import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Especie } from "@/lib/naturaleza-especies";

/**
 * Una especie de la flora o la fauna del Perú (Gobserva Naturaleza): su foto real (iNaturalist, licencia libre, con el
 * crédito encima), su nombre, el científico, su estado de conservación si está amenazada y, en la ficha larga, el resumen de
 * Wikipedia. Server-safe.
 */

const TONO: Record<string, string> = {
  CR: "--rust",
  EN: "--rust",
  VU: "--amber",
  NT: "--ink-soft",
  EX: "--rust",
  EW: "--rust",
};

export function EstadoEspecie({ especie, className }: { especie: Especie; className?: string }) {
  const e = especie.estado;
  if (!e || !TONO[e.codigo]) return null;
  return (
    <span
      className={cn("inline-flex items-center gap-1.5 rounded bg-black/75 px-1.5 py-0.5 text-micro font-semibold leading-tight text-white", className)}
      title={`${e.nombre}${e.ambito === "Perú" ? " en el Perú" : " en el mundo (UICN)"}`}
    >
      <span aria-hidden className="h-2 w-2" style={{ background: `rgb(var(${TONO[e.codigo]}))` }} />
      {e.nombre}
    </span>
  );
}

export function TarjetaEspecie({ especie, larga = false, prioridad = false }: { especie: Especie; larga?: boolean; prioridad?: boolean }) {
  const f = especie.foto;
  return (
    <figure className="group flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-paper">
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={f.medio}
          alt={`${especie.nombre} (${especie.cientifico})`}
          loading={prioridad ? "eager" : "lazy"}
          className="block aspect-[4/5] w-full bg-paperDeep object-cover"
        />
        <EstadoEspecie especie={especie} className="absolute left-2 top-2" />
        <span className="absolute bottom-0 right-0 max-w-full truncate bg-black/60 px-1.5 py-0.5 text-micro text-white/90">
          {f.autor}, {f.licencia}
        </span>
      </div>
      <figcaption className="flex flex-1 flex-col p-3">
        <span className="font-display text-cuerpo font-bold leading-snug text-ink">{especie.nombre}</span>
        <span className="text-meta italic text-inkSoft">{especie.cientifico}</span>
        {larga && especie.resumen ? <span className="mt-2 line-clamp-4 text-meta leading-relaxed text-inkSoft">{especie.resumen}</span> : null}
        {larga ? (
          <span className="mt-auto flex flex-wrap gap-x-3 pt-2 text-meta">
            <a href={especie.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-granate hover:underline">
              {especie.observaciones.toLocaleString("es-PE")} registros
              <ArrowUpRight size={12} aria-hidden className="ml-0.5" />
            </a>
            {especie.wikipedia ? (
              <a href={especie.wikipedia} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-granate hover:underline">
                Wikipedia
                <ArrowUpRight size={12} aria-hidden className="ml-0.5" />
              </a>
            ) : null}
          </span>
        ) : null}
      </figcaption>
    </figure>
  );
}
