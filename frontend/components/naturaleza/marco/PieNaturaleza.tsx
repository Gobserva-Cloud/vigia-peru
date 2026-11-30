import Link from "next/link";
import { BotonModo } from "@/components/ui/BotonModo";
import { MarcaGobserva } from "@/components/gobserva/MarcaGobserva";
import { CORREO_GOBSERVA, otrosProductos, rutaEn } from "@/lib/gobserva";
import { GRUPOS_MENU, PIE_MENU } from "@/lib/naturaleza/menu";
import { IconoPixel } from "../pixel/IconoPixel";
import { PaisajePeru } from "../pixel/PaisajePeru";

/**
 * El pie de Gobserva Naturaleza (2026-11-29, el usuario: «mejora el footer»): arriba, el Perú de lado en pixel art; después,
 * qué es el sitio en dos líneas y la puerta al mapa; el mapa del sitio en sus cinco grupos; y al final de dónde salen los
 * datos, cómo seguirlo sin entrar (RSS, datos, MCP) y los otros productos. Reemplaza al pie común en la portada.
 */
export function PieNaturaleza({ base, fuentes, cifras }: { base: string; fuentes: { nombre: string; url: string }[]; cifras: { valor: string; texto: string }[] }) {
  const otros = otrosProductos("naturaleza");
  const enlace = "inline-flex min-h-9 items-center text-dato text-white/75 underline-offset-2 hover:text-white hover:underline";
  return (
    <footer className="mt-20 bg-[rgb(var(--nat-negro))] text-white">
      <PaisajePeru base={base} />

      <div className="mx-auto w-full max-w-[1680px] px-4 sm:px-6 lg:px-10">
        {/* Qué es y por dónde empezar. */}
        <div className="grid gap-8 border-b border-white/10 py-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
          <div>
            <MarcaGobserva producto="naturaleza" />
            <p className="mt-4 max-w-[30ch] text-balance font-display text-cifra font-bold leading-tight tracking-[-0.02em] sm:text-titulo">Vigilar la naturaleza es cosa de todos.</p>
            <p className="mt-3 max-w-[52ch] text-cuerpo leading-relaxed text-white/75">
              Juntamos lo que ven los satélites y lo que publica el Estado sobre el bosque, la minería, el fuego y el mar del Perú, y lo dejamos abierto: sin cuenta, sin pagar y con la fuente de cada cifra.
            </p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <Link href={rutaEn(base, "/satelite")} className="nat-boton inline-flex min-h-12 items-center gap-2.5 rounded-xl bg-[rgb(var(--nat-pixel))] px-5 text-cuerpo font-bold text-[rgb(var(--nat-negro))]">
                <IconoPixel nombre="satelite" tamano={16} /> Abrir el mapa
              </Link>
              <Link href={rutaEn(base, "/que-hacer")} className="nat-boton inline-flex min-h-12 items-center gap-2.5 rounded-xl border border-white/25 px-5 text-cuerpo font-semibold text-white hover:border-white/60">
                <IconoPixel nombre="alerta" tamano={15} /> Qué hacer si ves algo
              </Link>
            </div>
          </div>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
            {cifras.map((c) => (
              <div key={c.texto} className="rounded-2xl border border-white/12 bg-white/[0.04] p-4">
                <dd className="font-mono text-bloque font-bold tabular-nums text-[rgb(var(--nat-pixel))]">{c.valor}</dd>
                <dt className="mt-1 text-micro leading-snug text-white/70">{c.texto}</dt>
              </div>
            ))}
          </dl>
        </div>

        {/* El mapa del sitio, en sus cinco grupos. */}
        <nav aria-label="Todo el sitio" className="grid grid-cols-2 gap-x-6 gap-y-8 border-b border-white/10 py-10 md:grid-cols-3 xl:grid-cols-5">
          {GRUPOS_MENU.map((g) => (
            <div key={g.clave} className="min-w-0">
              <p className="flex items-center gap-2 font-display text-dato font-bold text-white">
                <IconoPixel nombre={g.icono} tamano={14} className="text-[rgb(var(--nat-pixel))]" /> {g.titulo}
              </p>
              <ul className="mt-2">
                {g.entradas.map((e) => (
                  <li key={e.ruta}>
                    <Link href={rutaEn(base, e.ruta)} className={enlace}>
                      {e.etiqueta}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>

        {/* De dónde sale, cómo seguirlo y quién lo hace. */}
        <div className="grid gap-8 py-10 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="font-display text-dato font-bold">De dónde salen los datos</p>
            <ul className="mt-2">
              {/* recorte: las seis primeras; el enlace de abajo lleva a todas las fuentes. */}
              {fuentes.slice(0, 6).map((f) => (
                <li key={f.url}>
                  <a href={f.url} target="_blank" rel="noopener noreferrer" className={enlace}>
                    {f.nombre}
                  </a>
                </li>
              ))}
              <li>
                <Link href={rutaEn(base, "/fuentes")} className={`${enlace} font-semibold text-white`}>
                  Todas las fuentes y su fecha
                </Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="font-display text-dato font-bold">Para seguirlo y reutilizarlo</p>
            <ul className="mt-2">
              <li>
                <a href={rutaEn(base, "/hoy.xml")} className={enlace}>
                  Canal RSS de lo último
                </a>
              </li>
              <li>
                <Link href={rutaEn(base, "/novedades")} className={enlace}>
                  Qué hay de nuevo en el sitio
                </Link>
              </li>
              {PIE_MENU.filter((x) => !x.ruta.includes("#")).map((x) => (
                <li key={x.ruta}>
                  <Link href={rutaEn(base, x.ruta)} className={enlace}>
                    {x.etiqueta}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-display text-dato font-bold">Más de Gobserva</p>
            <ul className="mt-2">
              {otros.map((o) => (
                <li key={o.clave}>
                  <a href={`https://${o.host}`} className={enlace}>
                    {o.titulo}
                  </a>
                </li>
              ))}
              <li>
                <a href="https://vigia.gobserva.cloud" className={enlace}>
                  Vigía, la vigilancia cívica
                </a>
              </li>
            </ul>
          </div>
          <div>
            <p className="font-display text-dato font-bold">Escríbenos</p>
            <a href={`mailto:${CORREO_GOBSERVA}`} className="mt-2 inline-flex min-h-11 items-center break-all font-mono text-dato text-white/85 underline-offset-2 hover:text-white hover:underline">
              {CORREO_GOBSERVA}
            </a>
            <p className="mt-2 text-micro leading-relaxed text-white/55">
              Gobserva no es una entidad del Estado. Una alerta, un foco o una mancha en el radar es un indicio, no una acusación: la denuncia corresponde a la autoridad.
            </p>
          </div>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex w-full max-w-[1680px] flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-6 lg:px-10">
          <a href="#top" className="nat-boton inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/20 px-3 text-meta font-semibold text-white hover:border-white/60">
            <IconoPixel nombre="arriba" tamano={12} /> Volver arriba
          </a>
          <BotonModo />
        </div>
        <p className="mx-auto w-full max-w-[1680px] px-4 py-4 text-micro text-white/50 sm:px-6 lg:px-10">© {new Date().getFullYear()} Gobserva. Datos públicos del Estado peruano y de satélites abiertos. Pixel art propio.</p>
      </div>
    </footer>
  );
}
