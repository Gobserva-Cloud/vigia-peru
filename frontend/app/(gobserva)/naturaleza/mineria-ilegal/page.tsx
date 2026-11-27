import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Satellite } from "lucide-react";
import { Migas } from "@/components/patrones/Migas";
import { EscenaMineria } from "@/components/naturaleza/EscenaMineria";
import { MapaPixeles } from "@/components/naturaleza/MapaPixeles";
import { BarraCuadros, FuenteDato, hectareas } from "@/components/naturaleza/comun";
import { GIBS, mesCorto as mesDeImagen, tesela } from "@/components/naturaleza/fechasSatelite";
import { Pixel } from "@/components/pixel/Pixel";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { alertas, diaMes, mapa } from "@/lib/naturaleza-datos";
import { mineria, nombreLugar } from "@/lib/naturaleza-mineria";

export const metadata: Metadata = {
  title: "Minería ilegal",
  description:
    "Cuánta selva se comió la minería en el Perú, año por año, desde el satélite; dónde están las minas, cuáles entraron a áreas protegidas y cuántos mineros esperan formalizarse.",
  alternates: { canonical: urlCanonica("naturaleza", "/mineria-ilegal") },
};

export const revalidate = 3600;

const fecha = (iso: string | null) => (iso ? `${diaMes(iso)} de ${iso.slice(0, 4)}` : "");

/**
 * Minería ilegal (Gobserva Naturaleza, 2026-11-27, el usuario: «más imágenes, más interacciones, pixel art, minería
 * ilegal»): el río que se come la minería en pixel art (se mueve con los datos), la minería año por año en el mapa en cuadros,
 * los lugares con más minería desde el cielo (2000 y este mes), las áreas protegidas con minería (SERNANP) y el registro
 * de formalización (REINFO, sólo conteos).
 */
export default function MineriaIlegal() {
  const base = baseProducto("naturaleza");
  const a = mineria.amw;
  const s = mineria.sernanp;
  const r = mineria.reinfo;
  const primero = a.anios[0];
  const ultimo = a.anios[a.anios.length - 1];
  const crecio = ultimo.ha_acumuladas - primero.ha_acumuladas;
  const deps = a.por_departamento.map((d) => ({ ...d, nombre: nombreLugar(d.nombre) }));
  const md = deps[0];
  const cuadros = a.capas.map((c, k) => ({
    corto: `’${String(c.anio).slice(2)}`,
    largo: String(c.anio),
    valor: a.anios[k]?.ha_nuevas ?? null,
    capa: c.capa,
  }));
  // Cada lugar, por el distrito más cercano de los que tienen alertas de Geobosques (sólo hay límites de provincia): «cerca
  // de Huepetuhe». Sin repetir distrito.
  const vistos = new Set<string>();
  const lugares = a.lugares
    .filter((l) => l.imagen)
    .map((l) => {
      const cerca = alertas.anio.distritos.reduce((m, d) => {
        const dist = Math.hypot(d.centro[0] - l.centro[0], d.centro[1] - l.centro[1]);
        return dist < m.dist ? { d, dist } : m;
      }, { d: null as (typeof alertas.anio.distritos)[number] | null, dist: 0.35 }).d;
      return { l, distrito: cerca?.distrito ?? nombreLugar(l.provincia) };
    })
    .filter(({ distrito }) => (vistos.has(distrito) ? false : (vistos.add(distrito), true)))
    .slice(0, 3)
    .map(({ l, distrito }) => {
      const [x, y] = tesela(l.centro[0], l.centro[1], 12);
      return {
        ...l,
        nombre: `Cerca de ${distrito}`,
        donde: `${nombreLugar(l.provincia)}, ${nombreLugar(l.departamento)}`,
        antes: `${GIBS}/Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual/default/2000-12-01/GoogleMapsCompatible_Level12/12/${y}/${x}.jpg`,
        ahora: `${GIBS}/HLS_${l.imagen!.sensor}_Nadir_BRDF_Adjusted_Reflectance/default/${l.imagen!.fecha}/GoogleMapsCompatible_Level12/12/${y}/${x}.png`,
        rotuloAhora: mesDeImagen(l.imagen!.fecha),
        enlace: rutaEn(base, `/satelite?c=${l.centro[0]},${l.centro[1]},12&v=hls-${l.imagen!.fecha}-${l.imagen!.sensor}&a=landsat-2000`),
      };
    });
  const maxReinfo = Math.max(1, ...r.por_departamento.map((d) => d.n));
  const maxArea = Math.max(1, ...s.por_area.map((x) => x.sitios));

  return (
    <div className="pb-16">
      <div className="container-page pt-5 sm:pt-8">
        <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Minería ilegal" }]} />
        <section aria-labelledby="min-t" className="mt-4 grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
          <div className="min-w-0">
            <div aria-hidden className="flex items-end gap-2">
              <Pixel nombre="pepita" escala={4} acento="accion" />
              <Pixel nombre="draga" escala={4} acento="accion" />
            </div>
            <h1 id="min-t" className="mt-3 text-balance font-display text-portada font-bold leading-[1.02] tracking-[-0.025em] text-ink sm:text-vitrina">
              El oro que se come la selva
            </h1>
            <p className="mt-4 max-w-[54ch] text-destacado leading-relaxed text-inkSoft">
              Los satélites ven <b className="font-semibold text-ink">{hectareas(ultimo.ha_acumuladas)}</b> de minería en la Amazonía peruana: {hectareas(primero.ha_acumuladas)} que
              ya había en {primero.anio} y {hectareas(crecio)} más desde entonces, unas {numero(Math.round(crecio / (ultimo.anio - primero.anio)))} por año. El{" "}
              {Math.round((md.ha / a.ha) * 100)} % está en {md.nombre}.
            </p>
            <p className="mt-3 max-w-[54ch] text-meta leading-relaxed text-inkSoft">
              Es la minería de oro artesanal y de pequeña escala que rastrea Amazon Mining Watch: tumba el bosque, deja pozas y enturbia los ríos. Arrastra el año para ver
              lo que avanza.
            </p>
          </div>
          <EscenaMineria anios={a.anios.map((x) => ({ anio: x.anio, ha_acumuladas: x.ha_acumuladas }))} />
        </section>
      </div>

      <section aria-labelledby="mapa-t" className="container-page mt-16 lg:mt-20">
        <h2 id="mapa-t" className="text-balance font-display text-titulo font-bold leading-[1.05] tracking-[-0.02em] text-ink sm:text-vitrina">
          Dónde, año por año
        </h2>
        <p className="mt-3 max-w-[62ch] text-destacado leading-relaxed text-inkSoft">
          El sureste del Perú, donde está casi toda: cada cuadro mide 16 km y, adentro, en dorado, crece la minería que apareció hasta ese año.{" "}
          {primero.anio} trae toda la que ya había.
        </p>
        <MapaPixeles
          className="mt-8"
          grilla={mapa.grilla}
          celdas={mapa.celdas}
          departamento={mapa.departamento}
          bosque={mapa.bosque}
          cuadros={cuadros}
          departamentos={deps.map((d) => ({ codigo: Number(d.ubigeo), nombre: d.nombre, total: d.ha }))}
          unidad="hectáreas"
          tono="oro"
          vista={{ oeste: -73.8, norte: -10.2, este: -68.6, sur: -15.4 }}
          descripcion={`Mapa del Perú en cuadros con la minería detectada por satélite de ${primero.anio} a ${ultimo.anio}: casi toda en ${deps
            .slice(0, 3)
            .map((d) => d.nombre)
            .join(", ")}.`}
          ranking={deps.slice(0, 3).map((d) => ({ codigo: Number(d.ubigeo), nombre: d.nombre, valor: d.ha }))}
          rankingTitulo="Hectáreas de minería, por región"
        />
        <FuenteDato className="mt-4" nombre={a.fuente.nombre} url={a.fuente.url} />
        <p className="mt-1 max-w-[70ch] text-meta text-inkSoft">{a.nota} Es la estimación de un modelo sobre imágenes de satélite: puede diferir de otras fuentes.</p>
      </section>

      {lugares.length ? (
        <section aria-labelledby="lug-t" className="container-page mt-16 lg:mt-20">
          <h2 id="lug-t" className="text-balance font-display text-titulo font-bold leading-[1.05] tracking-[-0.02em] text-ink sm:text-vitrina">
            Desde el cielo
          </h2>
          <p className="mt-3 max-w-[62ch] text-destacado leading-relaxed text-inkSoft">
            Los lugares con más minería, en el año 2000 y este mes. Cada uno se abre en el satélite, con todas sus fechas.
          </p>
          <ul className="mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible">
            {lugares.map((l) => (
              <li key={l.centro.join()} className="w-[85%] shrink-0 snap-start md:w-auto">
                <Link href={l.enlace} className="group block">
                  <span className="grid grid-cols-2 gap-1 overflow-hidden rounded-xl border border-line">
                    {[
                      { src: l.antes, rotulo: "2000", alt: `${l.nombre} desde el satélite en el año 2000` },
                      { src: l.ahora, rotulo: l.rotuloAhora, alt: `${l.nombre} desde el satélite en ${l.rotuloAhora}` },
                    ].map((f) => (
                      <span key={f.rotulo} className="relative block">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={f.src} alt={f.alt} loading="lazy" width={256} height={256} className="block aspect-square w-full bg-paperDeep object-cover [image-rendering:pixelated]" />
                        <span className="absolute left-1.5 top-1.5 rounded bg-black/70 px-1.5 py-0.5 text-rotulo font-semibold text-white">{f.rotulo}</span>
                      </span>
                    ))}
                  </span>
                  <span className="mt-3 flex items-start justify-between gap-3">
                    <span className="min-w-0">
                      <span className="block truncate font-display text-bloque font-bold text-ink group-hover:text-granate">{l.nombre}</span>
                      <span className="block text-meta text-inkSoft">
                        {l.donde}. Con minería desde {l.desde === 2018 ? "antes de 2018" : l.desde}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-dato font-semibold tabular-nums text-ink">
                      {numero(l.ha)}
                      <span className="block text-micro font-normal text-inkSoft">hectáreas</span>
                    </span>
                  </span>
                  <span className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-dato font-semibold text-granate group-hover:underline">
                    <Satellite size={15} aria-hidden /> Comparar en el satélite
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="anp-t" className="container-page mt-16 lg:mt-20">
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="min-w-0">
            <div aria-hidden>
              <Pixel nombre="letrero" escala={4} acento="accion" />
            </div>
            <h2 id="anp-t" className="mt-3 text-balance font-display text-cifra font-bold leading-tight text-ink sm:text-titulo">
              Dentro de las áreas protegidas
            </h2>
            <p className="mt-3 max-w-[56ch] text-cuerpo leading-relaxed text-inkSoft">
              El SERNANP tiene registrados <b className="font-semibold text-ink">{numero(s.sitios)} sitios de minería ilegal</b>, {numero(s.dentro)} dentro de áreas
              protegidas; {numero(s.activos)} siguen activos.
            </p>
            <ol className="mt-4 divide-y divide-line border-y border-line">
              {s.por_area.slice(0, 8).map((x) => (
                <li key={x.codigo}>
                  <Link href={rutaEn(base, `/areas-protegidas/${x.codigo}`)} className="grid min-h-12 grid-cols-[minmax(0,1fr)_auto_3.5rem] items-center gap-3 py-2 hover:bg-paperSoft">
                    <span className="min-w-0">
                      <span className="block truncate text-dato font-semibold text-ink">{x.nombre}</span>
                      <span className="block truncate text-meta text-inkSoft">
                        {Object.entries(x.tipos)
                          .map(([t, n]) => `${n} ${t.toLowerCase().replace("minería ", "").replace("socavon", "socavón")}`)
                          .join(", ")}
                        {x.activos ? `. ${x.activos} activos` : ""}
                      </span>
                    </span>
                    <BarraCuadros valor={x.sitios} maximo={maxArea} color="--nat-oro" />
                    <span className="text-right text-dato font-semibold tabular-nums text-ink">{numero(x.sitios)}</span>
                  </Link>
                </li>
              ))}
            </ol>
            <FuenteDato className="mt-3" nombre="SERNANP" url={s.fuente.url} fecha={fecha(s.actualizado)} />
          </div>

          <div className="min-w-0">
            <div aria-hidden>
              <Pixel nombre="documento" escala={4} acento="accion" />
            </div>
            <h2 className="mt-3 text-balance font-display text-cifra font-bold leading-tight text-ink sm:text-titulo">Los que esperan formalizarse</h2>
            <p className="mt-3 max-w-[56ch] text-cuerpo leading-relaxed text-inkSoft">
              El REINFO es el registro de los mineros pequeños y artesanales en proceso de formalización. Tiene{" "}
              <b className="font-semibold text-ink">{numero(r.total)} inscripciones</b>
              {r.actualizado ? <>, al {fecha(r.actualizado)}</> : null}. No nombramos a nadie: sólo contamos.
            </p>
            <ul className="mt-4 grid gap-1.5">
              {r.por_departamento.slice(0, 8).map((d) => (
                <li key={d.nombre} className="grid grid-cols-[8.5rem_auto_minmax(0,1fr)] items-center gap-3 text-meta">
                  <span className="truncate text-inkSoft">{nombreLugar(d.nombre)}</span>
                  <BarraCuadros valor={d.n} maximo={maxReinfo} color="--nat-oro" />
                  <span className="tabular-nums text-ink">{numero(d.n)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-meta text-inkSoft">
              {r.por_persona.map((x) => `${numero(x.n)} ${x.tipo.toLowerCase().includes("jur") ? "empresas" : x.tipo.toLowerCase().includes("nat") ? "personas" : x.tipo.toLowerCase()}`).join(" y ")}.
            </p>
            <FuenteDato className="mt-3" nombre={r.fuente.nombre} url={r.fuente.url} />
          </div>
        </div>
      </section>

      <div className="container-page mt-12">
        <Link href={rutaEn(base, "/satelite?c=-70.05,-12.95,11&v=hls-2026-11-14-S30&a=landsat-2000")} className="inline-flex min-h-11 items-center gap-1.5 text-cuerpo font-semibold text-granate hover:underline">
          Mira Madre de Dios desde el satélite, de 1985 a hoy <ArrowRight size={16} aria-hidden />
        </Link>
      </div>
    </div>
  );
}
