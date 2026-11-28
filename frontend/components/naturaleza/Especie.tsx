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

export function TarjetaEspecie({ especie, larga = false, prioridad = false, href }: { especie: Especie; larga?: boolean; prioridad?: boolean; /** Su ficha en el sitio. */ href?: string }) {
  const f = especie.foto;
  return (
    <figure className={cn("group relative flex h-full min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-paper", href && "transition-colors duration-rapido hover:border-granate/50")}>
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
        {href ? (
          <a href={href} className="font-display text-cuerpo font-bold leading-snug text-ink underline-offset-2 after:absolute after:inset-0 hover:text-granate hover:underline">
            {especie.nombre}
          </a>
        ) : (
          <span className="font-display text-cuerpo font-bold leading-snug text-ink">{especie.nombre}</span>
        )}
        <span className="text-meta italic text-inkSoft">{especie.cientifico}</span>
        {larga && especie.resumen ? <span className="mt-2 line-clamp-4 text-meta leading-relaxed text-inkSoft">{especie.resumen}</span> : null}
        {larga ? (
          <span className="relative z-10 mt-auto flex flex-wrap gap-x-3 pt-2 text-meta">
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

/**
 * Especies en miniatura, cada una con su foto, su estado si está amenazada y cuántos registros tiene en ese lugar; llevan a
 * su ficha. Para las fichas de región y de área protegida («qué se ha visto aquí»).
 */
export function MiniaturasEspecies({ items, href }: { items: { especie: Especie; n: number }[]; href: (id: number) => string }) {
  return (
    <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
      {items.map(({ especie: e, n }) => (
        <li key={e.id} className="min-w-0">
          <a href={href(e.id)} className="group block h-full overflow-hidden rounded-xl border border-line bg-paperSoft transition-colors duration-rapido hover:border-granate/50">
            <span className="relative block">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={e.foto.medio} alt={`${e.nombre} (${e.cientifico})`} loading="lazy" className="block aspect-[4/3] w-full bg-paperDeep object-cover" />
              <EstadoEspecie especie={e} className="absolute left-1.5 top-1.5" />
            </span>
            <span className="block p-2.5">
              <span className="block truncate text-dato font-semibold text-ink group-hover:text-granate">{e.nombre}</span>
              <span className="block truncate text-micro italic text-inkSoft">{e.cientifico}</span>
              <span className="mt-0.5 block font-mono text-micro text-mute">
                {n.toLocaleString("es-PE")} {n === 1 ? "registro" : "registros"} aquí
              </span>
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
