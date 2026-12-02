import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Search } from "lucide-react";
import { ConcesionesDelDistrito } from "@/components/naturaleza/fichas/ConcesionesDelDistrito";
import { QuienPideAqui } from "@/components/naturaleza/fichas/QuienPideAqui";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { Caja, Tablero } from "@/components/naturaleza/piezas/ui";
import { baseFija, rutaEn, urlCanonica } from "@/lib/gobserva";
import { numero } from "@/lib/formato";
import { catastro } from "@/lib/naturaleza/catastro";
import { codigoValido } from "@/lib/naturaleza/catastro-minero";
import { distrito as fichaDistrito } from "@/lib/naturaleza/distritos";
import { fechaCorta } from "@/lib/naturaleza/datos";
import { hectareas } from "@/lib/naturaleza/formato";
import { DEPARTAMENTOS } from "@/lib/naturaleza/regiones";
import { lugarDe } from "@/lib/naturaleza/ubigeos";
import { cn } from "@/lib/utils";
import titularesJson from "@/data/naturaleza/mineria_titulares.json";

const titulares = titularesJson as unknown as { totales: { titulares: number; empresas: number; personas: number; familias: number; personas_en_familias: number }; empresas: { id: number; nombre: string; n: number; tituladas: number; en_tramite: number }[]; personas: { id: number; nombre: string; n: number }[]; familias: { id: number; rotulo: string; personas: number; n: number }[] };

export const metadata: Metadata = {
  title: "Concesiones mineras",
  description: "Las concesiones mineras del Perú según el catastro del INGEMMET: los distritos con más, cuándo llegaron los pedidos y cada concesión con su ficha. Las empresas, con su nombre; las personas, con un apellido tapado.",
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
  const base = baseFija("naturaleza");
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
  // Los pedidos por año, del país o de la región elegida: [año, tituladas, en trámite, extinguidas, otras].
  const serie = (region ? catastro.por_anio_departamento?.[region] : catastro.por_anio) ?? [];
  const totalAnio = (f: (typeof serie)[number]) => f[1] + f[2] + f[3] + f[4];
  const maxPedidos = Math.max(1, ...serie.map(totalAnio));
  const pico = [...serie].sort((a, b) => totalAnio(b) - totalAnio(a))[0];
  const ultimo = serie[serie.length - 1];
  const previos = serie.filter((f) => f[0] >= (ultimo?.[0] ?? 0) - 6 && f[0] <= (ultimo?.[0] ?? 0) - 2);
  const promedioPrevio = previos.length ? Math.round(previos.reduce((s, f) => s + totalAnio(f), 0) / previos.length) : 0;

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
          Catastro del INGEMMET, consultado el {fechaCorta(catastro.consultado)}. Las personas titulares salen con un apellido tapado.
        </>
      }
    >
      <div className="space-y-5">
        {serie.length ? (
          <section aria-labelledby="t-anios" className="rounded-2xl border border-line bg-paper p-4 sm:p-5">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <h2 id="t-anios" className="font-display text-seccion font-bold leading-tight text-ink">
                  Cuántas se pidieron cada año{region ? ` en ${DEPARTAMENTOS[region]}` : ""}
                </h2>
                <p className="mt-1 max-w-[70ch] text-meta leading-relaxed text-inkSoft">
                  {pico ? `${pico[0]} es el año con más pedidos: ${numero(totalAnio(pico))}.` : ""}
                  {ultimo && promedioPrevio ? ` En ${ultimo[0]} van ${numero(totalAnio(ultimo))}, frente a unos ${numero(promedioPrevio)} por año entre ${ultimo[0] - 6} y ${ultimo[0] - 2}; ${numero(ultimo[2])} siguen en trámite.` : ""}
                </p>
              </div>
              <ul className="flex flex-wrap gap-x-4 gap-y-1 text-micro text-inkSoft">
                {(
                  [
                    ["bg-[rgb(255_200_60)]", "tituladas hoy"],
                    ["bg-[rgb(120_200_255)]", "en trámite"],
                    ["bg-inkSoft/40", "extinguidas u otras"],
                  ] as const
                ).map(([c, t]) => (
                  <li key={t} className="inline-flex items-center gap-1.5">
                    <span aria-hidden className={cn("h-2.5 w-2.5 rounded-[2px]", c)} /> {t}
                  </li>
                ))}
              </ul>
            </div>
            <ol aria-label="Pedidos de concesión por año" className="mt-4 flex h-44 items-end gap-px">
              {serie.map((f) => {
                const t = totalAnio(f);
                return (
                  <li key={f[0]} className="group relative flex h-full min-w-0 flex-1 flex-col justify-end" title={`${f[0]}: ${numero(t)} pedidos (${numero(f[1])} tituladas hoy, ${numero(f[2])} en trámite)`}>
                    <span className="sr-only">
                      {f[0]}: {numero(t)} pedidos
                    </span>
                    <span aria-hidden className="flex w-full flex-col-reverse overflow-hidden rounded-t-[2px] group-hover:ring-1 group-hover:ring-ink" style={{ height: `${Math.max(1, (t / maxPedidos) * 100)}%` }}>
                      <span className="block w-full bg-[rgb(255_200_60)]" style={{ height: `${(f[1] / Math.max(1, t)) * 100}%` }} />
                      <span className="block w-full bg-[rgb(120_200_255)]" style={{ height: `${(f[2] / Math.max(1, t)) * 100}%` }} />
                      <span className="block w-full bg-inkSoft/40" style={{ height: `${((f[3] + f[4]) / Math.max(1, t)) * 100}%` }} />
                    </span>
                  </li>
                );
              })}
            </ol>
            <div aria-hidden className="mt-1 flex justify-between font-mono text-micro tabular-nums text-inkSoft">
              <span>{serie[0][0]}</span>
              <span>{serie[Math.floor(serie.length / 2)][0]}</span>
              <span>{serie[serie.length - 1][0]}</span>
            </div>
            <p className="mt-2 text-micro leading-relaxed text-mute">Por el año en que se formuló el pedido, pintado según el estado de hoy. Las concesiones viejas que ya no están en el catastro no se cuentan.</p>
          </section>
        ) : null}

        {region ? <QuienPideAqui ubigeo={region} lugar={DEPARTAMENTOS[region]} base={base} className="bg-paper" /> : null}

        {!region ? (
        <section aria-labelledby="t-quien" className="rounded-2xl border border-line bg-paper p-4 sm:p-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h2 id="t-quien" className="font-display text-seccion font-bold leading-tight text-ink">
                Quién pide más
              </h2>
              <p className="mt-1 max-w-[70ch] text-meta leading-relaxed text-inkSoft">
                {numero(titulares.totales.titulares)} titulares: {numero(titulares.totales.empresas)} empresas o entidades y {numero(titulares.totales.personas)} personas. {numero(titulares.totales.personas_en_familias)} personas comparten los dos apellidos con otras titulares: {numero(titulares.totales.familias)} familias.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href={rutaEn(base, "/mineria-ilegal?p=buscar&desde=catastro")} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
                <IconoPixel nombre="explorar" tamano={13} /> Buscar una empresa o persona en el mapa
              </Link>
              <Link href={rutaEn(base, "/concesiones-mineras/titulares")} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-4 text-meta font-semibold text-ink hover:bg-paperSoft">
                Ver todos los titulares <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
              </Link>
            </div>
          </div>
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            {(
              [
                // Sólo quien tiene alguna concesión titulada o en trámite: las 1,317 del Ministerio de Transportes figuran con otro estado
                // en el catastro (ni tituladas, ni en trámite, ni extinguidas) y lo ponían primero (auditoría del 2026-12-02).
                ["Empresas y entidades", titulares.empresas.filter((x) => x.tituladas + x.en_tramite > 0).slice(0, 5).map((x) => ({ id: x.id, nombre: x.nombre, n: x.n, href: `/concesiones-mineras/titulares?t=${x.id}` }))],
                ["Personas (apellido materno tapado)", titulares.personas.slice(0, 5).map((x) => ({ id: x.id, nombre: x.nombre, n: x.n, href: `/concesiones-mineras/titulares?ver=personas&t=${x.id}` }))],
                ["Familias", titulares.familias.slice(0, 5).map((x) => ({ id: x.id, nombre: `${x.rotulo} (${x.personas} personas)`, n: x.n, href: `/concesiones-mineras/titulares?f=${x.id}` }))],
              ] as const
            ).map(([titulo, filas]) => (
              <div key={titulo} className="min-w-0">
                <p className="text-micro font-semibold text-inkSoft">{titulo}</p>
                <ol className="mt-1.5 space-y-1">
                  {filas.map((x, i) => (
                    <li key={x.id}>
                      <Link href={rutaEn(base, x.href)} className="nat-boton gs-mira group flex min-h-10 items-center gap-2 rounded-lg border border-line px-2.5 py-1.5 hover:border-granate/60">
                        <span className="font-mono text-micro text-inkSoft">{i + 1}</span>
                        <span className="min-w-0 flex-1 truncate text-meta font-semibold text-ink group-hover:text-granate">{x.nombre}</span>
                        <span className="shrink-0 font-mono text-micro font-bold tabular-nums text-ink">{numero(x.n)}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
          <p className="mt-3 text-micro leading-relaxed text-mute">El número es cuántas concesiones tiene en el catastro (tituladas, en trámite y extinguidas); sólo entran quienes tienen alguna titulada o en trámite. Tener concesiones es legal.</p>
        </section>
        ) : null}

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
                        <span className="h-full bg-[rgb(255_200_60)]" style={{ width: `${(f.haTit / max) * 100}%` }} />
                        <span className="h-full bg-[rgb(120_200_255)]" style={{ width: `${(f.haTram / max) * 100}%` }} />
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ol>
            <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 px-2 pb-1 text-micro text-inkSoft">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="h-2.5 w-2.5 rounded-[2px] bg-[rgb(255_200_60)]" /> tituladas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="h-2.5 w-2.5 rounded-[2px] bg-[rgb(120_200_255)]" /> en trámite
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
