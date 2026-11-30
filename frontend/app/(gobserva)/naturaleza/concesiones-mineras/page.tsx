import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { ConcesionesDelDistrito } from "@/components/naturaleza/fichas/ConcesionesDelDistrito";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { Caja, Tablero } from "@/components/naturaleza/piezas/ui";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { catastro } from "@/lib/naturaleza/catastro";
import { codigoValido } from "@/lib/naturaleza/catastro-minero";
import { distrito as fichaDistrito } from "@/lib/naturaleza/distritos";
import { fechaCorta } from "@/lib/naturaleza/datos";
import { hectareas } from "@/lib/naturaleza/formato";
import { DEPARTAMENTOS } from "@/lib/naturaleza/regiones";
import { lugarDe } from "@/lib/naturaleza/ubigeos";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Concesiones mineras",
  description: "Las concesiones mineras del Perú según el catastro del INGEMMET: los distritos con más, cuándo llegaron los pedidos y cada concesión con su ficha. Sin nombres de titulares.",
  alternates: { canonical: urlCanonica("naturaleza", "/concesiones-mineras") },
};

export const revalidate = 86400;
const TOPE = 12;

/**
 * Concesiones mineras (Gobserva Naturaleza, 2026-11-30; el usuario: «una plataforma detallada y con datos»). En la barra, el
 * país en cifras y un buscador por código que lleva a la ficha. En el contenido, los distritos con más hectáreas
 * concesionadas (filtrables por región) y, del elegido, sus concesiones una por una con el año de cada pedido
 * (components/naturaleza/fichas/ConcesionesDelDistrito.tsx, que pregunta al catastro desde el navegador).
 */
export default async function ConcesionesMineras(props: { searchParams?: Promise<{ codigo?: string; region?: string; distrito?: string }> }) {
  const sp = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const codigo = (sp?.codigo ?? "").trim().toUpperCase();
  if (codigo && codigoValido(codigo)) redirect(rutaEn(base, `/concesiones-mineras/${codigo}?desde=concesiones-mineras`));
  const ruta = rutaEn(base, "/concesiones-mineras");
  const p = catastro.pais;
  const region = sp?.region && DEPARTAMENTOS[sp.region] ? sp.region : null;
  const filas = catastro.distritos
    .filter((d) => !region || d[0].startsWith(region))
    .map(([ubigeo, tituladas, haTit, tramite, haTram]) => ({ ubigeo, tituladas, haTit, tramite, haTram, ha: haTit + haTram, ...lugarDe(ubigeo) }))
    .sort((a, b) => b.ha - a.ha);
  const elegido = filas.find((f) => f.ubigeo === sp?.distrito) ?? filas[0] ?? null;
  const max = Math.max(1, ...filas.slice(0, TOPE).map((f) => f.ha));
  const url = (q: Record<string, string | null | undefined>) => {
    const s = new URLSearchParams(Object.entries(q).filter((x): x is [string, string] => !!x[1]));
    return s.size ? `${ruta}?${s}` : ruta;
  };
  const regiones = catastro.departamentos.filter((d) => d.tituladas + d.en_tramite > 0).sort((a, b) => b.tituladas_ha + b.en_tramite_ha - (a.tituladas_ha + a.en_tramite_ha));
  const ficha = elegido ? fichaDistrito(elegido.ubigeo) : null;

  return (
    <Tablero
      ruta="/concesiones-mineras"
      base={base}
      icono="mineria"
      titulo="Concesiones mineras"
      bajada="Los derechos mineros del catastro del INGEMMET: dónde hay más, desde cuándo y cada uno con su ficha."
      cifras={[
        { valor: numero(p.tituladas), etiqueta: `tituladas, ${hectareas(p.tituladas_ha)}`, tono: "oro" },
        { valor: numero(p.en_tramite), etiqueta: `pedidos en trámite, ${hectareas(p.en_tramite_ha)}`, tono: "acento" },
        { valor: numero(p.extinguidas), etiqueta: "extinguidas en el catastro" },
        { valor: numero(catastro.distritos.length), etiqueta: "distritos con alguna" },
      ]}
      navTitulo="Por región"
      nav={[
        { href: url({}), texto: "Todo el país", icono: "explorar", activa: !region },
        ...regiones.slice(0, 10).map((d) => ({ href: url({ region: d.ubigeo }), texto: d.nombre, icono: "lugar" as const, cuenta: hectareas(d.tituladas_ha + d.en_tramite_ha), activa: region === d.ubigeo })),
      ]}
      lateral={
        <form action={ruta} method="get" role="search" className="rounded-xl border border-line bg-paperSoft p-3">
          <label htmlFor="codigo" className="block text-micro font-semibold text-inkSoft">
            Abrir una concesión por su código
          </label>
          <div className="mt-1.5 flex gap-1.5">
            <input id="codigo" name="codigo" inputMode="numeric" defaultValue={codigo} placeholder="580012225" className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 font-mono text-destacado text-ink placeholder:text-mute focus:border-granate focus:outline-none" />
            <button type="submit" aria-label="Abrir la ficha" className="nat-boton grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-granate text-paper">
              <Search size={17} aria-hidden />
            </button>
          </div>
          {codigo && !codigoValido(codigo) ? <p className="mt-2 text-micro text-[rgb(var(--nat-fuego))]">Ese no es un código: son nueve a doce cifras.</p> : null}
          <p className="mt-2 text-micro leading-relaxed text-inkSoft">El código sale al tocar una concesión en el mapa de minería.</p>
        </form>
      }
      pie={
        <>
          Catastro del INGEMMET, consultado el {fechaCorta(catastro.consultado)}. Sin nombres de titulares ni de concesiones.
        </>
      }
    >
      <div className="space-y-5">
        <div>
          <h2 className="font-display text-titulo font-bold leading-tight tracking-[-0.02em] text-ink">{region ? `Los distritos de ${DEPARTAMENTOS[region]}` : "Los distritos con más concesiones"}</h2>
          <p className="mt-1 max-w-[70ch] text-meta leading-relaxed text-inkSoft">Por hectáreas tituladas y pedidas. Elige uno para ver sus concesiones una por una y cuándo llegaron los pedidos.</p>
        </div>

        <div className="grid gap-4 xl:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
          <nav aria-label="Distritos" className="min-w-0 rounded-2xl border border-line bg-paper p-2">
            <ol className="space-y-1">
              {filas.slice(0, TOPE).map((f, i) => {
                const on = f.ubigeo === elegido?.ubigeo;
                return (
                  <li key={f.ubigeo}>
                    <Link href={url({ region, distrito: f.ubigeo }) + "#concesiones"} scroll={false} aria-current={on ? "true" : undefined} className={cn("nat-boton gs-mira block rounded-xl border px-2.5 py-2", on ? "border-granate bg-granate-50" : "border-transparent hover:border-line hover:bg-paperSoft")}>
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="min-w-0 truncate text-meta font-semibold text-ink">
                          <span className="mr-1.5 font-mono text-micro text-inkSoft">{i + 1}</span>
                          {f.distrito ?? f.ubigeo}
                        </span>
                        <span className="shrink-0 font-mono text-micro tabular-nums text-ink">{hectareas(f.ha)}</span>
                      </span>
                      <span className="mt-0.5 block truncate text-micro text-inkSoft">
                        {[f.provincia, f.region].filter(Boolean).join(", ")}: {numero(f.tituladas)} tituladas, {numero(f.tramite)} en trámite
                      </span>
                      <span aria-hidden className="mt-1.5 flex h-1.5 overflow-hidden rounded-sm bg-paperDeep">
                        <span className="h-full bg-[rgb(var(--nat-oro))]" style={{ width: `${(f.haTit / max) * 100}%` }} />
                        <span className="h-full bg-granate" style={{ width: `${(f.haTram / max) * 100}%` }} />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-2 pb-1 text-micro text-inkSoft">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="h-2.5 w-2.5 rounded-[2px] bg-[rgb(var(--nat-oro))]" /> tituladas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="h-2.5 w-2.5 rounded-[2px] bg-granate" /> en trámite
              </span>
              <span>De {numero(filas.length)} distritos con alguna.</span>
            </p>
          </nav>

          {elegido ? (
            <Caja
              id="concesiones"
              className="scroll-mt-24"
              icono="mineria"
              tono="oro"
              titulo={`${elegido.distrito ?? elegido.ubigeo}, concesión por concesión`}
              meta={`${[elegido.provincia, elegido.region].filter(Boolean).join(", ")}. ${numero(elegido.tituladas)} tituladas (${hectareas(elegido.haTit)}) y ${numero(elegido.tramite)} en trámite (${hectareas(elegido.haTram)}).`}
              accion={
                ficha ? (
                  <Link href={rutaEn(base, `/distritos/${elegido.ubigeo}?desde=concesiones-mineras`)} className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
                    Ficha del distrito <IconoPixel nombre="flecha" tamano={10} />
                  </Link>
                ) : (
                  <Link href={rutaEn(base, `/regiones/${elegido.ubigeo.slice(0, 2)}?desde=concesiones-mineras`)} className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
                    Su región <IconoPixel nombre="flecha" tamano={10} />
                  </Link>
                )
              }
            >
              <ConcesionesDelDistrito key={elegido.ubigeo} ubigeo={elegido.ubigeo} lugar={elegido.distrito ?? "este distrito"} base={base} />
            </Caja>
          ) : (
            <p className="text-meta text-inkSoft">No hay distritos con concesiones en esta región.</p>
          )}
        </div>

        <Caja icono="alerta" tono="neutro" nivel={3} titulo="Antes de sacar conclusiones">
          <ul className="grid gap-3 text-meta leading-relaxed text-inkSoft md:grid-cols-3">
            <li>
              <b className="block font-semibold text-ink">Una concesión no es una mina.</b> Es un derecho a explorar o explotar; para operar hacen falta permisos ambientales y el acuerdo con el dueño del terreno.
            </li>
            <li>
              <b className="block font-semibold text-ink">Un pedido no da derechos.</b> Un petitorio en trámite es una solicitud que el INGEMMET evalúa; muchas no llegan a titularse.
            </li>
            <li>
              <b className="block font-semibold text-ink">La minería ilegal no está aquí.</b> Opera sin concesión o fuera de ella. Para verla, el mapa de minería muestra lo que ve el satélite.
            </li>
          </ul>
          <Link href={rutaEn(base, "/mineria-ilegal?desde=concesiones-mineras")} className="nat-boton mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
            Abrir el mapa de minería <IconoPixel nombre="flecha" tamano={11} />
          </Link>
        </Caja>
      </div>
    </Tablero>
  );
}
