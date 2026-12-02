import { RamsarLugar } from "@/components/naturaleza/fichas/RamsarLugar";
import { Insertar } from "@/components/naturaleza/fichas/Insertar";
import { DerechosLugar } from "@/components/naturaleza/fichas/DerechosLugar";
import { ConcesionesRegion } from "@/components/naturaleza/fichas/ConcesionesRegion";
import { AQuienAcudir } from "@/components/naturaleza/fichas/AQuienAcudir";
import type { Metadata } from "next";
import mapaJson from "@/data/naturaleza/regiones_mapa.json";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Migas } from "@/components/patrones/Migas";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/pixel/iconosPixel";
import { MapaRegiones } from "@/components/naturaleza/apps/MapaRegiones";
import { PerdidaAnual } from "@/components/naturaleza/apps/PerdidaAnual";
import { Caja, Chip } from "@/components/naturaleza/piezas/ui";
import { Cifra, PieProcedencia } from "@/components/naturaleza/piezas/Cifra";
import { RecordarVista, VolverDesde } from "@/components/naturaleza/piezas/Volver";
import { hectareas } from "@/components/naturaleza/marco/comun";
import { catastroDe } from "@/lib/naturaleza/catastro";
import { baseFija, rutaEn, urlCanonica } from "@/lib/gobserva";
import { numero } from "@/lib/formato";
import { perdidaDe, perdidaHa, resumenPerdida } from "@/lib/naturaleza/bosque";
import { alertas, diaMes } from "@/lib/naturaleza/datos";
import { MiniaturasEspecies } from "@/components/naturaleza/fichas/Especie";
import { AntesAhoraLugar } from "@/components/naturaleza/satelite/AntesAhoraLugar";
import { distritos } from "@/lib/naturaleza/distritos";
import { especiesDeRegion } from "@/lib/naturaleza/especies";
import { DEPARTAMENTOS, anioMineriaPais, region, regiones } from "@/lib/naturaleza/regiones";

export const revalidate = 3600;

export function generateStaticParams() {
  return Object.keys(DEPARTAMENTOS).map((ubigeo) => ({ ubigeo }));
}

export async function generateMetadata(props: { params: Promise<{ ubigeo: string }> }): Promise<Metadata> {
  const params = await props.params;
  const r = region(params.ubigeo);
  if (!r) return { title: "Región" };
  return {
    title: `${r.nombre}: bosque, minería, fuego y áreas protegidas`,
    description: `${r.nombre} en datos: ${numero(r.alertas)} alertas de pérdida de bosque en ${alertas.anio.anio}, ${hectareas(r.mineriaPaisHa)} de minería vista por el satélite, ${numero(r.focos7d)} focos de calor esta semana y ${numero(r.areas.length)} áreas protegidas.`,
    alternates: { canonical: urlCanonica("naturaleza", `/regiones/${r.ubigeo}`), types: { "application/atom+xml": urlCanonica("naturaleza", `/regiones/${r.ubigeo}/hoy.xml`) } },
  };
}

const puesto = (n: number | null) => (n ? `${n}.º del país` : undefined);

/**
 * La ficha de una región (Gobserva Naturaleza, 2026-11-28): todo lo que el sitio sabe de un departamento, junto, y desde
 * cada bloque la puerta al mapa de ese tema ya encuadrado en la región (con su «volver»).
 */
export default async function FichaRegion(props: { params: Promise<{ ubigeo: string }> }) {
  const params = await props.params;
  const r = region(params.ubigeo);
  if (!r) notFound();
  const cat = catastroDe(r.ubigeo);
  const base = baseFija("naturaleza");
  const todas = regiones();
  const vecinas = [...todas].sort((a, b) => a.nombre.localeCompare(b.nombre));
  const k = vecinas.findIndex((x) => x.ubigeo === r.ubigeo);
  const anterior = vecinas[(k + vecinas.length - 1) % vecinas.length];
  const siguiente = vecinas[(k + 1) % vecinas.length];
  const maxDis = Math.max(1, ...r.distritos.map((d) => d.alertas));
  const conPerdida = r.areas.filter((a) => a.perdidaHa > 0).length;
  const caja = (mapaJson as unknown as { regiones: Record<string, { caja: [number, number, number, number] }> }).regiones[r.ubigeo]?.caja;
  const sinNada = !r.alertas && !r.mineriaHa && !r.mineriaPaisHa && !r.focos7d;
  const vida = especiesDeRegion(r.ubigeo);
  // Para la imagen de satélite: su distrito con más alertas.
  const peor = distritos().find((d) => d.ubigeoRegion === r.ubigeo) ?? null;
  const perdida = perdidaDe(r.ubigeo);
  const rp = perdida ? resumenPerdida(perdida.ha) : null;
  const otra = perdidaHa.departamentos.find((d) => d.ubigeo !== r.ubigeo)!.ubigeo;

  const puertas: { ruta: string; texto: string; cifra: string; icono: NombreIconoPixel }[] = [
    { ruta: `/deforestacion?departamento=${r.ubigeo}&desde=regiones`, texto: "Sus alertas en el mapa, distrito por distrito", cifra: `${numero(r.alertas)} alertas`, icono: "deforestacion" },
    { ruta: `/satelite?desde=regiones${caja ? `&c=${((caja[0] + caja[2]) / 2).toFixed(3)},${((caja[1] + caja[3]) / 2).toFixed(3)},7` : ""}`, texto: "Su territorio desde el satélite, de 1985 a hoy", cifra: "40 años de imágenes", icono: "satelite" },
    { ruta: `/regiones/comparar?a=${r.ubigeo}&b=${otra}`, texto: "Comparar con otra región", cifra: "Las mismas medidas, lado a lado", icono: "explorar" },
    { ruta: `/quien-incumple?desde=regiones`, texto: "Las empresas sancionadas", cifra: `${numero(r.sancionesOsinfor + r.sancionesOefa)} sanciones`, icono: "quien" },
  ];

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Regiones", href: rutaEn(base, "/regiones") }, { etiqueta: r.nombre }]} />
      <VolverDesde className="mt-3" />
      <RecordarVista />

      <header className="mt-4 grid overflow-hidden rounded-2xl border border-line bg-paper md:grid-cols-[minmax(0,1fr)_14rem]">
        <div className="p-4 sm:p-6">
          <div className="flex flex-wrap gap-1.5">
            <Chip tono="acento">Región</Chip>
            {r.puesto.alertas ? <Chip tono="perdida">{r.puesto.alertas}.ª en alertas de bosque</Chip> : null}
            {r.puesto.mineria ? <Chip tono="oro">{r.puesto.mineria}.ª en minería</Chip> : null}
          </div>
          <h1 className="mt-2.5 font-display text-titulo font-bold leading-tight tracking-[-0.025em] text-ink sm:text-portada">{r.nombre}</h1>
          <p className="mt-2 max-w-[68ch] text-destacado leading-relaxed text-inkSoft">
            {sinNada
              ? `Aquí no hay alertas de pérdida de bosque amazónico ni minería vista por el satélite. Tiene ${numero(r.areas.length)} áreas protegidas.`
              : `En ${alertas.anio.anio} el satélite marcó ${numero(r.alertas)} alertas de pérdida de bosque en ${r.nombre}${r.mineriaHa ? `, donde además ve ${hectareas(r.mineriaHa)} de minería en su Amazonía` : r.mineriaPaisHa ? `, donde además ve ${hectareas(r.mineriaPaisHa)} de minería (MapBiomas, ${anioMineriaPais})` : ""}. Tiene ${numero(r.areas.length)} áreas protegidas${conPerdida ? `, y ${numero(conPerdida)} perdieron bosque adentro este año` : ""}.`}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href={rutaEn(base, `/regiones/${anterior.ubigeo}`)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
              <IconoPixel nombre="flecha" tamano={11} className="rotate-180 text-granate" /> {anterior.nombre}
            </Link>
            <Link href={rutaEn(base, `/regiones/${siguiente.ubigeo}`)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
              {siguiente.nombre} <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
            </Link>
            <Link href={rutaEn(base, "/regiones")} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
              Las 25 regiones
            </Link>
            <a href={rutaEn(base, `/regiones/${r.ubigeo}/hoy.xml`)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
              Seguir por RSS
            </a>
          </div>
        </div>
        <div className="grid place-items-center border-t border-line bg-paperSoft p-4 md:border-l md:border-t-0">
          <MapaRegiones base={base} elegido={r.ubigeo} nombres={DEPARTAMENTOS} className="h-52 w-auto" />
        </div>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra base={base} procedencia="alertas" icono="deforestacion" tono={r.alertas ? "perdida" : "neutro"} valor={numero(r.alertas)} etiqueta={`alertas de bosque en ${alertas.anio.anio}`} nota={r.alertas ? `${puesto(r.puesto.alertas)}; ${numero(r.alertasUltima)} en la última entrega` : "Sin bosque amazónico monitoreado"} />
        <Cifra base={base} procedencia="mineria-satelite" icono="mineria" tono={r.mineriaHa ? "oro" : "neutro"} valor={hectareas(r.mineriaHa)} etiqueta="de minería en la Amazonía, vista por el satélite" nota={`${r.mineriaPaisHa ? `En todo ${r.nombre}, ${hectareas(r.mineriaPaisHa)} en ${anioMineriaPais} (MapBiomas)${r.puesto.mineria ? `, ${puesto(r.puesto.mineria)}` : ""}. ` : ""}${cat ? `${numero(cat.tituladas)} concesiones mineras tituladas (INGEMMET).` : ""}`} />
        <Cifra base={base} procedencia="focos" icono="incendios" tono={r.focos7d ? "fuego" : "neutro"} valor={numero(r.focos7d)} etiqueta="focos de calor en 7 días" nota={puesto(r.puesto.focos)} />
        <Cifra base={base} procedencia="areas" icono="areas" tono="acento" valor={numero(r.areas.length)} etiqueta="áreas protegidas" nota={r.areas.length ? `Hasta ${hectareas(r.hectareasProtegidas)}` : undefined} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="min-w-0 space-y-4">
          <Caja
            icono="deforestacion"
            tono="perdida"
            titulo="Dónde se pierde bosque"
            meta={r.distritos.length ? `Sus distritos con más alertas en ${alertas.anio.anio}, hasta el ${diaMes(alertas.anio.hasta)}.` : "Geobosques sólo vigila el bosque amazónico."}
            accion={
              r.alertas ? (
                <Link href={rutaEn(base, `/deforestacion?departamento=${r.ubigeo}&desde=regiones`)} className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
                  En el mapa <IconoPixel nombre="flecha" tamano={10} />
                </Link>
              ) : undefined
            }
          >
            {r.distritos.length ? (
              <ol className="space-y-2.5">
                {r.distritos.map((d) => (
                  <li key={d.ubigeo}>
                    <Link href={rutaEn(base, `/distritos/${d.ubigeo}?desde=regiones`)} className="group block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-granate">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate text-dato font-semibold text-ink group-hover:text-granate">
                        {d.nombre}
                        {d.provincia ? <span className="font-normal text-inkSoft">, {d.provincia}</span> : null}
                      </span>
                      <span className="shrink-0 font-mono text-rotulo tabular-nums text-ink">{numero(d.alertas)}</span>
                    </div>
                    <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-sm bg-paperDeep">
                      <span className="block h-full bg-[rgb(var(--nat-perdida-2))]" style={{ width: `${Math.max(2, (d.alertas / maxDis) * 100)}%` }} />
                    </span>
                    </Link>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-meta leading-relaxed text-inkSoft">Esta región no tiene bosque húmedo amazónico en el monitoreo de alertas. Su naturaleza se ve mejor en sus áreas protegidas, abajo.</p>
            )}
          </Caja>

          {perdida && rp ? (
            <Caja
              icono="deforestacion"
              tono="perdida"
              titulo="Bosque perdido, en hectáreas"
              meta={`${hectareas(rp.total)} de ${perdidaHa.anios[0]} a ${rp.ultimo.anio}; el año más alto fue ${rp.pico.anio}. Toca un año.`}
              accion={
                <Link href={rutaEn(base, `/deforestacion/hectareas?departamento=${r.ubigeo}&desde=regiones`)} className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
                  Todo el país <IconoPixel nombre="flecha" tamano={10} />
                </Link>
              }
            >
              <PerdidaAnual anios={perdidaHa.anios} series={[{ clave: r.ubigeo, nombre: r.nombre, ha: perdida.ha, bosque: perdida.bosque_2024 }]} />
              <PieProcedencia clave="bosque-ha" base={base} que={`Bosque húmedo amazónico perdido en ${r.nombre}, por año`} valor={`${hectareas(rp.total)} de ${perdidaHa.anios[0]} a ${rp.ultimo.anio}`} className="mt-2" />
            </Caja>
          ) : null}

          <Caja icono="areas" titulo="Sus áreas protegidas" meta={r.areas.length ? `${numero(r.areas.length)} áreas; ${numero(conPerdida)} perdieron bosque adentro este año y hay ${numero(r.sitiosMineriaIlegal)} sitios de minería ilegal registrados.` : undefined} cuerpo="p-2">
            {r.areas.length ? (
              <ul>
                {/* recorte: las diez más grandes; el enlace de abajo abre todas en el mapa. */}
                {r.areas.slice(0, 10).map((a) => (
                  <li key={a.codigo}>
                    <Link href={rutaEn(base, `/areas-protegidas/${a.codigo}?desde=regiones`)} className="group flex min-h-12 items-center gap-3 rounded-xl px-3 py-2 hover:bg-paperSoft">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-dato font-semibold text-ink group-hover:text-granate">{a.nombre}</span>
                        <span className="block truncate text-micro text-inkSoft">{a.categoria}</span>
                      </span>
                      {a.perdidaHa > 0 ? <Chip tono="perdida">{hectareas(a.perdidaHa)} perdidas</Chip> : null}
                      {a.mineria > 0 ? <Chip tono="oro">{a.mineria} de minería</Chip> : null}
                      <span className="hidden shrink-0 font-mono text-micro text-inkSoft sm:block">{hectareas(a.hectareas)}</span>
                    </Link>
                  </li>
                ))}
                {r.areas.length > 10 ? <li className="px-3 py-2 text-micro text-inkSoft">Y {numero(r.areas.length - 10)} áreas más.</li> : null}
              </ul>
            ) : (
              <p className="p-3 text-meta text-inkSoft">El SERNANP no registra áreas protegidas en esta región.</p>
            )}
          </Caja>

          {vida.length ? (
            <Caja
              icono="flora"
              titulo="Flora y fauna vistas aquí"
              meta={`${numero(vida.length)} de las especies con ficha tienen registros confirmados en ${r.nombre}; primero las amenazadas.`}
              accion={
                <Link href={rutaEn(base, "/flora-y-fauna?desde=regiones")} className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
                  Todas <IconoPixel nombre="flecha" tamano={10} />
                </Link>
              }
              cuerpo="p-3 sm:p-4"
            >
              {/* recorte: ocho especies; el enlace «Todas» abre el catálogo. */}
              <MiniaturasEspecies items={vida.slice(0, 8)} href={(id) => rutaEn(base, `/flora-y-fauna/${id}?desde=regiones`)} />
            </Caja>
          ) : null}
        </div>

        <div className="min-w-0 space-y-4">
          {peor ? (
            <Caja icono="satelite" titulo="Desde el satélite" meta={`Su distrito con más alertas, ${peor.nombre}, en 2000 y en la imagen de 30 m más clara de los últimos meses. Arrastra la cortina.`}>
              <AntesAhoraLugar lon={peor.centro[0]} lat={peor.centro[1]} ayer={new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10)} nombre={r.nombre} enlaceVisor={rutaEn(base, `/satelite?c=${peor.centro[0].toFixed(3)},${peor.centro[1].toFixed(3)},11&desde=regiones`)} />
            </Caja>
          ) : null}
          <Caja icono="explorar" titulo="Sigue en los mapas" meta="Cada puerta abre el tema ya en esta región, y desde ahí puedes volver.">
            <ul className="space-y-2">
              {puertas.map((p) => (
                <li key={p.ruta}>
                  <Link href={rutaEn(base, p.ruta)} className="nat-boton group flex min-h-14 items-center gap-3 rounded-xl border border-line bg-paperSoft px-3.5 py-2.5 hover:border-granate/50">
                    <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-granate-50 text-granate">
                      <IconoPixel nombre={p.icono} tamano={18} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-dato font-semibold text-ink">{p.texto}</span>
                      <span className="block font-mono text-micro text-inkSoft">{p.cifra}</span>
                    </span>
                    <IconoPixel nombre="flecha" tamano={12} className="shrink-0 text-granate transition-transform group-hover:translate-x-1" />
                  </Link>
                </li>
              ))}
            </ul>
          </Caja>

          <Caja icono="mineria" tono="oro" titulo="Minería" meta="Lo que ve el satélite y lo que está en trámite.">
            <dl className="grid gap-2.5 text-meta">
              {[
                [`Toda la minería, formal e ilegal (MapBiomas, ${anioMineriaPais})`, r.mineriaPaisHa ? hectareas(r.mineriaPaisHa) : "Sin registro"],
                ["Minería en la Amazonía (Amazon Mining Watch)", hectareas(r.mineriaHa)],
                ["Sitios de minería ilegal en sus áreas protegidas (SERNANP)", numero(r.sitiosMineriaIlegal)],
                ["Inscripciones vigentes en el REINFO", r.reinfo ? `${numero(r.reinfo)}${r.puesto.reinfo ? `, ${r.puesto.reinfo}.º del país` : ""}` : "Sin registro"],
              ].map(([k2, v]) => (
                <div key={k2} className="flex items-start justify-between gap-3">
                  <dt className="text-inkSoft">{k2}</dt>
                  <dd className="shrink-0 text-right font-semibold text-ink">{v}</dd>
                </div>
              ))}
            </dl>
            {r.mineriaHa || r.mineriaPaisHa ? (
              <Link href={rutaEn(base, `/mineria-ilegal?desde=regiones`)} className="mt-3 inline-flex min-h-11 items-center gap-1.5 text-dato font-semibold text-granate hover:underline">
                Ver la minería en el mapa <IconoPixel nombre="flecha" tamano={11} />
              </Link>
            ) : null}
          </Caja>

          <Caja icono="quien" titulo="Sanciones ambientales" meta="A empresas, comunidades y asociaciones de la región.">
            <dl className="grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-line bg-paperSoft px-3 py-2.5">
                <dd className="font-display text-bloque font-bold tabular-nums text-ink">{numero(r.sancionesOsinfor)}</dd>
                <dt className="mt-0.5 text-micro text-inkSoft">del OSINFOR, por el bosque</dt>
              </div>
              <div className="rounded-xl border border-line bg-paperSoft px-3 py-2.5">
                <dd className="font-display text-bloque font-bold tabular-nums text-ink">{numero(r.sancionesOefa)}</dd>
                <dt className="mt-0.5 text-micro text-inkSoft">del OEFA, por contaminar</dt>
              </div>
            </dl>
            <p className="mt-2.5 text-micro leading-relaxed text-mute">Sólo cuentan las regiones que cada entidad lista entre las de más sanciones; un cero puede ser «no figura».</p>
          </Caja>
        </div>
      </div>

      <DerechosLugar className="mt-4" ubigeo={r.ubigeo} lugar={r.nombre} base={base} desde="regiones" />
      <ConcesionesRegion className="mt-4" ubigeo={r.ubigeo} nombre={r.nombre} base={base} />
      <RamsarLugar className="mt-4" region={r.nombre} base={base} />
      <AQuienAcudir className="mt-4" ubigeo={r.ubigeo} region={r.nombre} base={base} />
      <Insertar className="mt-4" ruta={`/embeber/region/${r.ubigeo}`} titulo={r.nombre} />
    </div>
  );
}
