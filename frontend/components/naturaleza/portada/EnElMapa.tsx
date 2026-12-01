import Link from "next/link";
import { cn } from "@/lib/utils";
import { tesela } from "../satelite/fechasSatelite";
import { IconoPixel } from "../pixel/IconoPixel";
import type { NombreIconoPixel } from "../pixel/iconosPixel";
import { Mira } from "./Explora";

/**
 * «Más capas del mismo territorio» (portada de Gobserva Naturaleza): las apps de mapa nuevas, cada una con una imagen real
 * de satélite de un lugar de sus propios datos. La del mar es la imagen de radar de una posible mancha; las demás, el
 * mosaico Landsat de la NASA sobre el punto que dice su pie. Server-safe.
 */

const GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best";

export interface PuertaMapa {
  href: string;
  titulo: string;
  icono: NombreIconoPixel;
  cifra: string;
  texto: string;
  /** Qué se ve en la imagen, para su pie. */
  pie: string;
  /** Una imagen ya armada (el radar del mar) o el punto del que se arma el mosaico. */
  imagen: { url: string } | { lon: number; lat: number };
}

/** Tres por dos teselas del mosaico Landsat de 2000, zoom 11 (unos 60 km de ancho), alrededor de un punto. */
function Mosaico({ lon, lat }: { lon: number; lat: number }) {
  const [x, y] = tesela(lon, lat, 11);
  return (
    <span aria-hidden className="absolute inset-0 -z-10 grid grid-cols-3 grid-rows-2 transition-transform duration-[1200ms] ease-out group-hover:scale-[1.05]">
      {[y, y + 1].flatMap((yy) =>
        [x - 1, x, x + 1].map((xx) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={`${xx}-${yy}`} src={`${GIBS}/Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual/default/2000-12-01/GoogleMapsCompatible_Level12/11/${yy}/${xx}.jpg`} alt="" loading="lazy" width={256} height={256} className="h-full w-full object-cover" />
        )),
      )}
    </span>
  );
}

export function EnElMapa({ puertas }: { puertas: PuertaMapa[] }) {
  return (
    <section aria-labelledby="enmapa-t" className="mx-auto w-full max-w-[1680px] px-4 pt-16 sm:px-6 lg:px-10 lg:pt-24">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
        <h2 id="enmapa-t" className="text-balance font-display text-titulo font-bold leading-[1.02] tracking-[-0.03em] text-ink sm:text-vitrina">
          Más capas del mismo territorio
        </h2>
        <p className="max-w-[46ch] text-destacado leading-relaxed text-inkSoft lg:justify-self-end lg:pb-2">Cuatro mapas nuevos para ver quién tiene derechos sobre el suelo y el mar, y con qué se cruzan.</p>
      </div>
      <ul className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        {puertas.map((p) => (
          <li key={p.href} className="min-w-0">
            <Link href={p.href} className={cn("nat-boton group relative isolate flex min-h-[19rem] flex-col justify-end overflow-hidden rounded-2xl bg-[rgb(var(--nat-negro))] text-white outline-none focus-visible:ring-2 focus-visible:ring-granate focus-visible:ring-offset-2 focus-visible:ring-offset-fondo")}>
              {"url" in p.imagen ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.imagen.url} alt="" loading="lazy" decoding="async" width={600} height={360} className="absolute inset-0 -z-10 h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.05]" />
              ) : (
                <Mosaico lon={p.imagen.lon} lat={p.imagen.lat} />
              )}
              <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[rgb(var(--nat-negro))] via-[rgb(var(--nat-negro)/0.5)] to-[rgb(var(--nat-negro)/0.05)]" />
              <Mira />
              <span className="absolute left-4 top-4 grid h-10 w-10 place-items-center rounded-xl border border-white/15 bg-[rgb(var(--nat-negro)/0.55)] text-[rgb(var(--nat-pixel))] backdrop-blur-md">
                <IconoPixel nombre={p.icono} tamano={20} />
              </span>
              <span className="block p-5">
                <span className="block font-display text-bloque font-bold leading-tight tracking-[-0.015em]">{p.titulo}</span>
                <span className="mt-1.5 block font-mono text-dato font-semibold text-[rgb(var(--nat-pixel))]">{p.cifra}</span>
                <span className="mt-1 block text-meta leading-relaxed text-white/80">{p.texto}</span>
                <span className="mt-2 block text-micro leading-snug text-white/60">{p.pie}</span>
                <span className="mt-3 inline-flex items-center gap-2 text-dato font-semibold">
                  Abrir el mapa
                  <IconoPixel nombre="flecha" tamano={12} className="transition-transform duration-rapido group-hover:translate-x-1" />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
