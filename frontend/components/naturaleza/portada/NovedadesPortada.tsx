import Link from "next/link";
import { rutaEn } from "@/lib/gobserva";
import { fechaCorta } from "@/lib/naturaleza/datos";
import { NOVEDADES_SITIO } from "@/lib/naturaleza/novedades-sitio";
import { IconoPixel } from "../pixel/IconoPixel";

/** «Nuevo en el sitio» (portada): las cuatro cosas más recientes que se pueden hacer, cada una con su enlace. */
export function NovedadesPortada({ base }: { base: string }) {
  return (
    <section aria-labelledby="nuevo-en-el-sitio" className="container-page mt-10">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h2 id="nuevo-en-el-sitio" className="font-display text-titulo font-bold leading-tight tracking-[-0.02em] text-ink">
          Nuevo en el sitio
        </h2>
        <Link href={rutaEn(base, "/novedades")} className="inline-flex min-h-11 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
          Todo lo que se sumó <IconoPixel nombre="flecha" tamano={11} />
        </Link>
      </div>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {/* recorte: las cuatro más recientes; la página de novedades las trae todas. */}
        {NOVEDADES_SITIO.slice(0, 4).map((n) => (
          <li key={n.titulo}>
            <Link href={rutaEn(base, n.ruta)} className="nat-boton group flex h-full flex-col rounded-2xl border border-line bg-paper p-4 hover:border-granate/60">
              <span className="flex items-center gap-2.5">
                <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-granate-50 text-granate">
                  <IconoPixel nombre={n.icono} tamano={18} />
                </span>
                <span className="font-mono text-micro text-mute">
                  {n.tema}, {fechaCorta(n.fecha)}
                </span>
              </span>
              <span className="mt-3 block font-display text-bloque font-bold leading-tight text-ink group-hover:text-granate">{n.titulo}</span>
              <span className="mt-1.5 block text-meta leading-relaxed text-inkSoft">{n.texto}</span>
              <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-meta font-semibold text-granate">
                {n.enlace} <IconoPixel nombre="flecha" tamano={11} className="transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
