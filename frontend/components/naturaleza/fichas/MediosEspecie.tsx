import { cn } from "@/lib/utils";
import type { Proteccion } from "@/lib/naturaleza/especies";

/** Una foto de la galería (especies_medios.py): mediana, grande, autor, licencia y su página. */
export interface FotoGaleria {
  m: string;
  g: string;
  a: string | null;
  l: string;
  u: string;
}
/** Una lámina antigua de Wikimedia Commons, de dominio público o con licencia abierta. */
export interface Lamina {
  m: string;
  a: string;
  l: string;
  t: string;
  anio: number | null;
  u: string;
}

/**
 * Lo que se suma a la ficha de una especie (Gobserva Naturaleza, 2026-12-01; el usuario: «busquemos datasets, imágenes,
 * etc. de animales, flora, fauna»): su galería de fotos tomadas en el Perú, las láminas antiguas con que la dibujaron y
 * qué la protege (la ley peruana, CITES y el Libro Rojo). Server-safe. Las imágenes se amplían y se descargan con la lupa
 * de la ficha (`data-ampliar`); cada una lleva su crédito y su licencia.
 */

export function GaleriaEspecie({ fotos, nombre }: { fotos: FotoGaleria[]; nombre: string }) {
  if (!fotos.length) return null;
  return (
    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {fotos.map((f, i) => (
        <li key={f.u} className={cn("group relative min-w-0 overflow-hidden rounded-xl border border-line bg-paperDeep", i === 0 && "col-span-2 row-span-2")}>
          <button
            type="button"
            data-ampliar={f.g}
            data-titulo={`${nombre}, foto de ${f.a ?? "autor sin nombre"} (${f.l})`}
            data-nombre={`${nombre.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${i + 1}`}
            aria-label={`Ampliar la foto ${i + 1} de ${nombre}`}
            className="block w-full cursor-zoom-in"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={f.m} alt="" loading="lazy" decoding="async" className="block aspect-square w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
          </button>
          <a href={f.u} target="_blank" rel="noopener noreferrer" className="absolute inset-x-0 bottom-0 truncate bg-black/60 px-2 py-1 text-micro text-white/90 hover:underline">
            {f.a ?? "Sin nombre"}, {f.l}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function LaminasEspecie({ laminas, nombre }: { laminas: Lamina[]; nombre: string }) {
  if (!laminas.length) return null;
  return (
    <ul className={cn("grid gap-3", laminas.length > 1 ? "sm:grid-cols-2" : "")}>
      {laminas.map((l, i) => (
        <li key={l.u} className={cn("min-w-0", laminas.length === 3 && i === 0 && "sm:col-span-2")}>
          <figure className="overflow-hidden rounded-xl border border-line bg-[rgb(244_236_218)]">
            <button type="button" data-ampliar={l.m} data-titulo={`${nombre}: ${l.t}`} data-nombre={`lamina-${i + 1}`} aria-label={`Ampliar la lámina ${i + 1}`} className="block w-full cursor-zoom-in">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={l.m} alt={`Ilustración antigua de ${nombre}`} loading="lazy" decoding="async" className="block max-h-80 w-full object-contain mix-blend-multiply" />
            </button>
            <figcaption className="border-t border-line bg-paper px-3 py-2 text-micro leading-snug text-inkSoft">
              <b className="font-semibold text-ink">{l.anio ? `${l.anio}. ` : ""}</b>
              {l.a}, {l.l}.{" "}
              <a href={l.u} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
                En Wikimedia Commons
              </a>
            </figcaption>
          </figure>
        </li>
      ))}
    </ul>
  );
}

const QUE_ES: Record<string, string> = {
  CR: "en peligro crítico",
  EN: "en peligro",
  VU: "vulnerable",
  NT: "casi amenazada",
  DD: "con datos insuficientes",
};
const CITES: Record<string, string> = {
  I: "Su comercio entre países está prohibido, salvo casos excepcionales (investigación, por ejemplo).",
  II: "Se puede comerciar entre países sólo con un permiso que pruebe que no la pone en riesgo.",
  III: "Un país pidió que se controle su comercio; se exporta con permiso.",
  "I/II": "Unas poblaciones están en el apéndice I (comercio prohibido) y otras en el II (con permiso).",
};

/** Qué la protege: cada sello con lo que quiere decir, en una línea. */
export function ProteccionEspecie({ p }: { p: Proteccion }) {
  const filas: { sello: string; titulo: string; texto: string; tono: "fuego" | "oro" | "acento" }[] = [];
  if (p.ds)
    filas.push({
      sello: p.ds,
      titulo: `La ley peruana la declara ${QUE_ES[p.ds] ?? p.ds}`,
      texto: `${p.norma === "flora" ? "Decreto Supremo 043-2006-AG, flora silvestre amenazada" : "Decreto Supremo 004-2014-MINAGRI, fauna silvestre amenazada"}. Cazarla, extraerla o comerciarla sin autorización está penado (Código Penal, artículo 308).`,
      tono: p.ds === "CR" || p.ds === "EN" || p.ds === "VU" ? "fuego" : "oro",
    });
  if (p.cites) filas.push({ sello: p.cites, titulo: `CITES, apéndice ${p.cites}`, texto: CITES[p.cites] ?? "Su comercio internacional está regulado.", tono: p.cites.startsWith("I") && !p.cites.startsWith("II") ? "fuego" : "acento" });
  if (p.lr) filas.push({ sello: p.lr, titulo: "En el Libro Rojo de la fauna silvestre", texto: `SERFOR, 2018: la ficha que explica por qué está ${QUE_ES[p.lr] ?? "amenazada"} y qué la amenaza.`, tono: "oro" });
  if (!filas.length) return null;
  return (
    <ul className="space-y-2">
      {filas.map((f) => (
        <li key={f.titulo} className="flex items-start gap-3 rounded-xl border border-line bg-paper p-3">
          <span
            className={cn(
              "grid h-11 min-w-11 shrink-0 place-items-center rounded-lg px-1.5 font-mono text-dato font-bold",
              f.tono === "fuego" ? "bg-[rgb(var(--nat-fuego))] text-paper" : f.tono === "oro" ? "bg-[rgb(var(--nat-oro)/0.25)] text-ink" : "bg-granate text-paper",
            )}
          >
            {f.sello}
          </span>
          <span className="min-w-0">
            <b className="block text-dato font-semibold leading-snug text-ink">{f.titulo}</b>
            <span className="block text-micro leading-relaxed text-inkSoft">{f.texto}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}
