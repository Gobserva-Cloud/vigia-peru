import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { Migas } from "@/components/patrones/Migas";
import { Paginacion } from "@/components/gobserva/ui/Paginacion";
import { FuenteDato, Pestanas } from "@/components/naturaleza/comun";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { alertas, diaMes } from "@/lib/naturaleza-datos";
import { metas, normas } from "@/lib/naturaleza-resumen";

type Params = { ver?: string; entidad?: string; todas?: string; pagina?: string };

export const metadata: Metadata = {
  title: "Normas y metas",
  description: "Lo que el Perú prometió frente al cambio climático y la deforestación, las normas ambientales que publica El Peruano y las leyes clave del bosque.",
  alternates: { canonical: urlCanonica("naturaleza", "/normas") },
};

export const revalidate = 3600;
const TAMANO = 10;
const POR_CUADRO = 5; // MtCO2e por cuadro en la comparación de emisiones

const fecha = (iso: string) => `${diaMes(iso)} de ${iso.slice(0, 4)}`;

/** Una fila de cuadros: cada uno, POR_CUADRO MtCO2e; los primeros `tierra`, en el color de la pérdida de bosque. */
function Cuadros({ total, tierra = 0, tono }: { total: number; tierra?: number; tono: string }) {
  const n = Math.round(total / POR_CUADRO);
  const t = Math.round(tierra / POR_CUADRO);
  return (
    <span aria-hidden className="flex flex-wrap gap-[3px]">
      {Array.from({ length: n }, (_, i) => (
        <span key={i} className="h-3.5 w-3.5" style={{ background: `rgb(var(${i < t ? "--nat-perdida-2" : tono}))` }} />
      ))}
    </span>
  );
}

/**
 * Normas y metas (Gobserva Naturaleza): «Metas», lo que el Perú prometió (NDC, deforestación neta cero, neutralidad) frente a
 * lo que emite; «Normas», las del sector ambiente publicadas en El Peruano (sin designaciones ni renuncias, salvo que se
 * pidan), de diez en diez y por entidad; «Leyes», las leyes clave del bosque y el clima.
 */
export default function NormasYMetas({ searchParams }: { searchParams?: Params }) {
  const base = baseProducto("naturaleza");
  const ver = ["normas", "leyes"].includes(searchParams?.ver ?? "") ? searchParams!.ver! : "metas";
  const ruta = rutaEn(base, "/normas");
  const url = (p: Record<string, string | undefined>) => {
    const s = new URLSearchParams(Object.entries(p).filter((e): e is [string, string] => !!e[1]));
    return s.size ? `${ruta}?${s}` : ruta;
  };
  const n = metas.ndc;
  const em = metas.emisiones;
  const meta = n.vigente.meta.maximo_mtco2e;
  const recorte = Math.round((1 - meta / em.total) * 100);

  const todas = searchParams?.todas === "1";
  const base_ = normas.normas.filter((x) => todas || !x.personal);
  const entidades = [...new Set(base_.map((x) => x.entidad))]
    .map((e) => ({ e, n: base_.filter((x) => x.entidad === e).length }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 8);
  const entidad = entidades.some((x) => x.e === searchParams?.entidad) ? searchParams!.entidad! : null;
  const lista = base_.filter((x) => !entidad || x.entidad === entidad);
  const paginas = Math.max(1, Math.ceil(lista.length / TAMANO));
  const pag = Math.min(Math.max(1, Number(searchParams?.pagina) || 1), paginas);
  const visibles = lista.slice((pag - 1) * TAMANO, pag * TAMANO);

  return (
    <div className="container-page pb-12 pt-5 sm:pt-8">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Normas y metas" }]} />
      <h1 className="mt-3 font-display text-cifra font-bold leading-tight text-ink sm:text-titulo">Normas y metas</h1>
      <p className="mt-1 max-w-[70ch] text-dato leading-relaxed text-inkSoft">Lo que el Perú prometió, lo que publica cada día sobre el ambiente y las leyes que protegen el bosque.</p>

      <div className="mt-5">
        <Pestanas
          etiqueta="Qué ver"
          activa={ver}
          items={[
            { clave: "metas", texto: "Lo que el Perú prometió", href: ruta },
            { clave: "normas", texto: "Normas recientes", href: url({ ver: "normas" }) },
            { clave: "leyes", texto: "Leyes clave", href: url({ ver: "leyes" }) },
          ]}
        />
      </div>

      {ver === "metas" ? (
        <div className="mt-6 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <section aria-labelledby="ndc-t">
            <h2 id="ndc-t" className="font-display text-seccion font-bold leading-tight text-ink">
              No pasar de {numero(meta)} millones de toneladas de CO2 en {n.vigente.meta.anio}
            </h2>
            <p className="mt-2 max-w-[60ch] text-dato leading-relaxed text-inkSoft">
              {n.vigente.texto} Es su compromiso ante la ONU ({n.vigente.nombre}, presentada el {fecha(n.vigente.presentada)}). {n.cambio}
            </p>
            <figure className="mt-5">
              <div className="grid gap-4">
                <div>
                  <p className="text-meta font-semibold text-ink">
                    Lo que emitió en {em.ultimo_anio}: {numero(Math.round(em.total))} millones de toneladas
                  </p>
                  <div className="mt-1.5">
                    <Cuadros total={em.total} tierra={em.uscuss} tono="--nat-borde" />
                  </div>
                </div>
                <div>
                  <p className="text-meta font-semibold text-ink">
                    La meta para {n.vigente.meta.anio}: {numero(meta)}
                  </p>
                  <div className="mt-1.5">
                    <Cuadros total={meta} tono="--nat-bosque-3" />
                  </div>
                </div>
              </div>
              <figcaption className="mt-3 max-w-[60ch] text-meta leading-relaxed text-inkSoft">
                Cada cuadro, {POR_CUADRO} millones de toneladas. En tierra, lo que sale de cambiar el uso de la tierra y de los bosques: el {em.uscuss_pct} % de lo que
                emite el Perú. Para llegar a la meta tendría que emitir un {recorte} % menos. Las emisiones son una estimación internacional (Climate Watch), no
                el inventario oficial.
              </figcaption>
            </figure>
          </section>

          <section aria-labelledby="bosque-t">
            <h2 id="bosque-t" className="font-display text-seccion font-bold leading-tight text-ink">
              Deforestación neta cero
            </h2>
            <p className="mt-2 max-w-[60ch] text-dato leading-relaxed text-inkSoft">{n.bosques?.texto}</p>
            <p className="mt-3 max-w-[60ch] text-dato leading-relaxed text-ink">
              En {alertas.anio.anio}, Geobosques ya va {numero(alertas.anio.alertas)} alertas de pérdida de bosque, hasta el {diaMes(alertas.anio.hasta)}.
            </p>
            <Link href={rutaEn(base, "/deforestacion")} className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-dato font-semibold text-granate hover:underline">
              Dónde se pierde <ArrowRight size={15} aria-hidden />
            </Link>
            {n.neutralidad_co2 ? (
              <>
                <h3 className="mt-6 text-bloque font-bold text-ink">Cero emisiones netas de CO2 en {n.neutralidad_co2.anio}</h3>
                <p className="mt-1 max-w-[60ch] text-dato leading-relaxed text-inkSoft">{n.neutralidad_co2.texto}</p>
              </>
            ) : null}
            <FuenteDato className="mt-6" nombre={n.fuente.nombre} url={n.fuente.url} />
          </section>
        </div>
      ) : ver === "normas" ? (
        <>
          <div role="group" aria-label="Entidad" className="mt-4 flex flex-wrap gap-2">
            {[{ e: "", n: base_.length }, ...entidades].map((x) => (
              <Link
                key={x.e || "todas"}
                href={url({ ver: "normas", entidad: x.e || undefined, todas: todas ? "1" : undefined })}
                scroll={false}
                aria-current={(entidad ?? "") === x.e ? "true" : undefined}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-3.5 text-dato ${(entidad ?? "") === x.e ? "border-granate bg-granate/10 font-semibold text-ink" : "border-line text-inkSoft hover:border-granate/60"}`}
              >
                {x.e || "Todas"} <span className="tabular-nums text-mute">{numero(x.n)}</span>
              </Link>
            ))}
          </div>
          <ol className="mt-4 divide-y divide-line border-y border-line">
            {visibles.map((x) => (
              <li key={x.url}>
                <a href={x.url} target="_blank" rel="noopener noreferrer" className="group grid gap-1 py-3 sm:grid-cols-[8.5rem_minmax(0,1fr)] sm:gap-4">
                  <span className="text-meta tabular-nums text-inkSoft">{fecha(x.fecha)}</span>
                  <span className="min-w-0">
                    <span className="block text-cuerpo leading-snug text-ink group-hover:text-granate">{x.sumilla}</span>
                    <span className="mt-0.5 block text-meta text-inkSoft">
                      {x.tipo} {x.numero}, {x.entidad}
                      <ArrowUpRight size={12} aria-hidden className="ml-0.5 inline align-[-1px]" />
                    </span>
                  </span>
                </a>
              </li>
            ))}
          </ol>
          <div className="mt-2">
            <Paginacion
              pagina={pag}
              paginas={paginas}
              total={lista.length}
              tamano={TAMANO}
              nombre="normas"
              href={(p) => url({ ver: "normas", entidad: entidad ?? undefined, todas: todas ? "1" : undefined, pagina: p > 1 ? String(p) : undefined })}
            />
          </div>
          <p className="mt-3 text-meta text-inkSoft">
            Desde el {fecha(normas.desde)}.{" "}
            {todas ? (
              <Link href={url({ ver: "normas", entidad: entidad ?? undefined })} className="font-semibold text-granate hover:underline">
                Quitar designaciones, renuncias y viajes
              </Link>
            ) : (
              <Link href={url({ ver: "normas", entidad: entidad ?? undefined, todas: "1" })} className="font-semibold text-granate hover:underline">
                Ver también designaciones, renuncias y viajes
              </Link>
            )}
          </p>
          <FuenteDato className="mt-2" nombre={normas.fuente.nombre} url={normas.fuente.url} fecha={fecha(normas.actualizado)} />
        </>
      ) : (
        <>
          <ol className="mt-4 divide-y divide-line border-y border-line">
            {metas.leyes.map((l) => (
              <li key={l.numero} className="py-4">
                <a href={l.url} target="_blank" rel="noopener noreferrer" className="group inline-flex items-center gap-1 text-cuerpo font-semibold text-ink hover:text-granate">
                  {l.numero}: {l.nombre} <ArrowUpRight size={14} aria-hidden />
                </a>
                <p className="mt-0.5 text-meta text-inkSoft">{fecha(l.fecha)}</p>
                <p className="mt-1 max-w-[70ch] text-dato leading-relaxed text-inkSoft">{l.que_dice}</p>
              </li>
            ))}
          </ol>
          <FuenteDato className="mt-3" nombre="El Peruano, gob.pe y el archivo del Congreso" url="https://busquedas.elperuano.pe" />
        </>
      )}
    </div>
  );
}
