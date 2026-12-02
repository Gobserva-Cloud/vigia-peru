import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Especie } from "@/lib/naturaleza/especies";
import { IconoPixel } from "../pixel/IconoPixel";
import type { NombreIconoPixel } from "../pixel/iconosPixel";

/** El dibujo de un grupo, para cuando falta la foto: un ave, una hoja o una huella. */
export function iconoDeGrupo(g: string | undefined): NombreIconoPixel {
  return g === "aves" || g === "peces" || g === "moluscos" ? "ave" : g === "plantas" || g === "hongos" ? "hoja" : "flora";
}

/**
 * La foto de una especie, o, si no tiene una con licencia libre (el catálogo completo trae unas 10 000 así, 2026-12-01), su
 * grupo dibujado en pixel art y un enlace a sus fotos en iNaturalist. Las clases de tamaño van en `className`.
 */
export function FotoEspecie({ especie, grande, prioridad, className }: { especie: Especie & { claveGrupo?: string }; grande?: boolean; prioridad?: boolean; className?: string }) {
  if (especie.foto.medio) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={grande ? especie.foto.grande : especie.foto.medio} alt={`${especie.nombre} (${especie.cientifico})`} loading={prioridad ? "eager" : "lazy"} decoding="async" className={cn("bg-paperDeep object-cover", className)} />;
  }
  const icono = iconoDeGrupo(especie.claveGrupo);
  return (
    <span role="img" aria-label={`${especie.nombre}: sin foto con licencia libre`} className={cn(className, "grid place-items-center bg-paperDeep text-mute")}>
      <span className="flex flex-col items-center gap-1.5 px-2 text-center">
        <IconoPixel nombre={icono} tamano={grande ? 40 : 26} className="text-granate/70" />
        <span className="text-micro leading-snug">Aún en búsqueda de su foto</span>
      </span>
    </span>
  );
}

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
        <FotoEspecie especie={especie} prioridad={prioridad} className="block aspect-[4/3] w-full sm:aspect-[4/5]" />
        <EstadoEspecie especie={especie} className="absolute left-2 top-2" />
        {f.medio ? (
          <span className="absolute bottom-0 right-0 max-w-full truncate bg-black/60 px-1.5 py-0.5 text-micro text-white/90">
            {f.autor}, {f.licencia}
          </span>
        ) : null}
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
        {/* En el celular, sin el resumen: 25 tarjetas con cuatro líneas cada una eran una página sin fin (2026-12-02). */}
        {larga && especie.resumen ? <span className="mt-2 hidden text-meta leading-relaxed text-inkSoft sm:line-clamp-4">{especie.resumen}</span> : null}
        {larga ? (
          <span className="relative z-10 mt-auto flex flex-wrap gap-x-3 pt-2 text-meta">
            <a href={especie.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-granate hover:underline">
              {especie.observaciones.toLocaleString("es-PE")} {especie.observaciones === 1 ? "registro" : "registros"}
              <ArrowUpRight size={12} aria-hidden className="ml-0.5" />
            </a>
            {especie.wikipedia ? (
              <a href={especie.wikipedia} target="_blank" rel="noopener noreferrer" className="hidden min-h-11 items-center font-semibold text-granate hover:underline sm:inline-flex">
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
              <FotoEspecie especie={e} className="block aspect-[4/3] w-full" />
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
