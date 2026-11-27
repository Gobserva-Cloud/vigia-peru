import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Leaf, Satellite } from "lucide-react";
import { ComparadorPortada } from "@/components/naturaleza/ComparadorPortada";
import { EscenaMineria } from "@/components/naturaleza/EscenaMineria";
import { TarjetaEspecie } from "@/components/naturaleza/Especie";
import { MapaPixeles } from "@/components/naturaleza/MapaPixeles";
import { GIBS, mesCorto as mesDeImagen, tesela } from "@/components/naturaleza/fechasSatelite";
import { FuenteDato, hectareas } from "@/components/naturaleza/comun";
import { Pixel } from "@/components/pixel/Pixel";
import type { NombreSprite } from "@/components/pixel/sprites";
import { rutaEn } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { alertas, diaMes, mapa, mesCorto, nombreMes, rangoFechas } from "@/lib/naturaleza-datos";
import { especies, especiesDestacadas } from "@/lib/naturaleza-especies";
import { anp, incendios, metas, sanciones } from "@/lib/naturaleza-resumen";
import { mineria } from "@/lib/naturaleza-mineria";

export const metadata: Metadata = {
  title: { absolute: "Gobserva Naturaleza: el bosque que se pierde hoy en el Perú" },
  alternates: { canonical: "https://naturaleza.gobserva.cloud/" },
};

export const revalidate = 3600;

/** El corredor minero de La Pampa y Huepetuhe (Madre de Dios), en teselas de zoom 11: 3 × 2, unos 60 × 40 km. */
const HEROE = { x0: 624, y0: 1097, columnas: 3, filas: 2, fecha: "2026-11-14", sensor: "S30" };
const TERRITORIO_HA = 128_521_560; // superficie del Perú (INEI)

/**
 * La portada de Gobserva Naturaleza (2026-11-27; rehecha el mismo día, el usuario: «se ve como una app de consulta de
 * tablas… debería ser más profesional, mejor pitch, flora, fauna»). Un relato en cinco tiempos, de lo que hay a lo que se
 * pierde y a quién responde:
 *   1. Madre de Dios desde el satélite, a todo lo ancho: el año 2000 y este mes, con una cortina que se arrastra.
 *   2. Lo que está en juego: las especies del país (cifras del MINAM) y fotos reales de su fauna y su flora.
 *   3. El bosque que se pierde hoy: el Perú en cuadros con las alertas de Geobosques, mes a mes.
 *   4. Desde el cielo: los tres distritos con más alertas, en 2000 y este mes.
 *   5. Quién lo cuida y quién lo daña: áreas protegidas, incendios, sanciones y lo que el país prometió.
 */
export default function PortadaNaturaleza() {
  const base = baseProducto("naturaleza");
  const u = alertas.ultima;
  const a = alertas.anio;
  const o = especies.oficiales;
  const cuadros = mapa.alertas.meses.map((m) => {
    const n = Number(m.mes.slice(5, 7));
    return { corto: mesCorto(n), largo: `${nombreMes(n)} de ${m.mes.slice(0, 4)}`, valor: m.alertas, capa: m.capa };
  });
  const ultimaPorDep = new Map(u.por_departamento.map((d) => [d.ubigeo, d.alertas]));
  const departamentos = a.por_departamento.map((d) => ({ codigo: Number(d.ubigeo), nombre: d.nombre, total: d.alertas, ultima: ultimaPorDep.get(d.ubigeo) ?? 0 }));
  const top = u.por_departamento.slice(0, 3).map((d) => d.nombre);
  const nombres = a.por_departamento.slice(0, 5).map((d) => d.nombre);
  const cinco = `${nombres.slice(0, -1).join(", ")} y ${nombres[nombres.length - 1]}`;

  const teselasHeroe = (url: (x: number, y: number) => string) =>
    Array.from({ length: HEROE.filas }, (_, j) => Array.from({ length: HEROE.columnas }, (_, i) => url(HEROE.x0 + i, HEROE.y0 + j))).flat();
  const heroeAntes = teselasHeroe((x, y) => `${GIBS}/Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual/default/2000-12-01/GoogleMapsCompatible_Level12/11/${y}/${x}.jpg`);
  const heroeAhora = teselasHeroe((x, y) => `${GIBS}/HLS_${HEROE.sensor}_Nadir_BRDF_Adjusted_Reflectance/default/${HEROE.fecha}/GoogleMapsCompatible_Level12/11/${y}/${x}.png`);
  const enlaceHeroe = rutaEn(base, `/satelite?c=-70.05,-12.95,11&v=hls-${HEROE.fecha}-${HEROE.sensor}&a=landsat-2000`);

  // Antes y ahora: la tesela de 30 m de cada lugar (zoom 11, unos 20 km) en 2000 y en el día más claro de este mes.
  const pares = u.distritos
    .filter((d) => d.imagenes?.ahora)
    .slice(0, 3)
    .map((d) => {
      const ahora = d.imagenes!.ahora!;
      const [x, y] = tesela(d.centro[0], d.centro[1], 11);
      return {
        ...d,
        antes: `${GIBS}/Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual/default/2000-12-01/GoogleMapsCompatible_Level12/11/${y}/${x}.jpg`,
        ahora: `${GIBS}/HLS_${ahora.sensor}_Nadir_BRDF_Adjusted_Reflectance/default/${ahora.fecha}/GoogleMapsCompatible_Level12/11/${y}/${x}.png`,
        rotuloAhora: mesDeImagen(ahora.fecha),
        enlace: rutaEn(base, `/satelite?c=${d.centro[0]},${d.centro[1]},12&v=hls-${ahora.fecha}-${ahora.sensor}&a=landsat-2000`),
      };
    });

  const destacadas = especiesDestacadas(8);
  const anpHa = Object.values(anp.totales.por_ambito).reduce((s, x) => s + x.hectareas, 0);
  const totalSanciones = sanciones.osinfor.total + sanciones.serfor.total + sanciones.oefa.resoluciones;
  const quien: { sprite: NombreSprite; cifra: string; texto: string; ruta: string; enlace: string }[] = [
    {
      sprite: "letrero",
      cifra: `${numero(anp.totales.areas)} áreas protegidas`,
      texto: `Cubren ${hectareas(anpHa)}, casi la cuarta parte del país (${Math.round((anpHa / TERRITORIO_HA) * 100)} %). En ${anp.totales.deforestacion.anio} se perdieron ${hectareas(anp.totales.deforestacion.ha)} de bosque dentro de ${numero(anp.totales.deforestacion.areas_con_hallazgos)} de ellas.`,
      ruta: "/areas-protegidas",
      enlace: "Las áreas y lo que pasa adentro",
    },
    {
      sprite: "fuego",
      cifra: `${numero(incendios.total_7d)} focos de calor`,
      texto: `En los últimos 7 días, ${numero(incendios.dentro_de_anp_7d)} de ellos dentro de áreas protegidas. Un foco puede ser un incendio forestal o una quema agrícola.`,
      ruta: "/incendios",
      enlace: "Dónde arde",
    },
    {
      sprite: "balanza",
      cifra: `${numero(totalSanciones)} sanciones`,
      texto: "Del OSINFOR, el SERFOR y el OEFA, por talar sin permiso, no cumplir un plan de manejo o contaminar. Nombramos empresas, no personas.",
      ruta: "/quien-incumple",
      enlace: "Quién fue sancionado",
    },
    {
      sprite: "documento",
      cifra: `${numero(metas.ndc.vigente.meta.maximo_mtco2e)} millones de toneladas`,
      texto: `Es lo máximo de gases que el Perú prometió emitir en ${metas.ndc.vigente.meta.anio}. Hoy emite ${numero(Math.round(metas.emisiones.total))}, más de la mitad por el uso de la tierra y los bosques.`,
      ruta: "/normas",
      enlace: "Lo que prometió y lo que publica",
    },
  ];

  return (
    <div className="pb-16">
      {/* 1. Madre de Dios desde el satélite. En el celular la imagen va arriba y el texto debajo; en la computadora, el
          texto va sobre la imagen, en un panel del color del papel. */}
      <section aria-labelledby="nat-t" className="relative">
        <div className="h-[56svh] min-h-[20rem] w-full lg:h-[min(84vh,780px)]">
          <ComparadorPortada
            antes={heroeAntes}
            ahora={heroeAhora}
            columnas={HEROE.columnas}
            rotuloAntes="2000"
            rotuloAhora={mesDeImagen(HEROE.fecha)}
            descripcion="Madre de Dios, el corredor minero de La Pampa y Huepetuhe, desde el satélite"
          />
        </div>
        <div className="container-page lg:pointer-events-none lg:absolute lg:inset-x-0 lg:bottom-10">
          <div className="pt-6 lg:pointer-events-auto lg:max-w-[38rem] lg:rounded-2xl lg:border lg:border-line lg:bg-paper/95 lg:p-8 lg:shadow-[0_18px_40px_-12px_rgb(0_0_0/0.55)]">
            <h1 id="nat-t" className="text-balance font-display text-portada font-bold leading-[1.02] tracking-[-0.025em] text-ink sm:text-vitrina lg:text-cartel">
              El bosque que se pierde hoy
            </h1>
            <p className="mt-3 max-w-[54ch] text-destacado leading-relaxed text-inkSoft">
              El Perú guarda {numero(o.aves)} especies de aves, {numero(o.mamiferos)} de mamíferos y más de {numero(o.plantas)} plantas. Cada semana los satélites
              ven caer otro pedazo de su bosque: <b className="font-semibold text-ink">{numero(u.alertas)} alertas</b> {rangoFechas(u.desde, u.hasta)}.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Link
                href={rutaEn(base, "/satelite")}
                className="inline-flex min-h-12 items-center gap-2 rounded-full bg-granate px-5 text-cuerpo font-bold text-paper transition-colors duration-rapido hover:bg-granate-700"
              >
                <Satellite size={18} aria-hidden /> Míralo desde el satélite
              </Link>
              <Link
                href={rutaEn(base, "/flora-y-fauna")}
                className="inline-flex min-h-12 items-center gap-2 rounded-full border border-line px-5 text-cuerpo font-semibold text-ink transition-colors duration-rapido hover:border-granate"
              >
                <Leaf size={18} aria-hidden /> Su flora y su fauna
              </Link>
            </div>
            <p className="mt-4 text-meta text-inkSoft">
              En la imagen, Madre de Dios en 2000 y en {mesDeImagen(HEROE.fecha)}: arrastra la cortina.{" "}
              <Link href={enlaceHeroe} className="font-semibold text-granate hover:underline">
                Ábrelo en el visor
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      {/* 2. Lo que está en juego. */}
      <section aria-labelledby="vida-t" className="container-page mt-16 lg:mt-24">
        <div aria-hidden className="flex flex-wrap items-end gap-2 sm:gap-3">
          {(["guacamayo", "mono", "rana", "orquidea", "arbol"] as NombreSprite[]).map((n, k) => (
            <Pixel key={n} nombre={n} escala={3} acento="accion" retardo={k * 700} className="sm:h-16 sm:w-auto" />
          ))}
        </div>
        <div className="mt-4 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-end">
          <h2 id="vida-t" className="text-balance font-display text-titulo font-bold leading-[1.05] tracking-[-0.02em] text-ink sm:text-vitrina">
            Uno de los países con más vida del planeta
          </h2>
          <p className="max-w-[58ch] text-destacado leading-relaxed text-inkSoft">
            <b className="font-display text-bloque font-bold text-granate">{numero(o.aves)}</b> especies de aves,{" "}
            <b className="font-display text-bloque font-bold text-granate">{numero(o.anfibios)}</b> de anfibios,{" "}
            <b className="font-display text-bloque font-bold text-granate">{numero(o.mamiferos)}</b> de mamíferos y más de{" "}
            <b className="font-display text-bloque font-bold text-granate">{numero(o.plantas)}</b> de plantas. Muchas viven sólo aquí, y varias ya están en peligro.
          </p>
        </div>
        <ul className="mt-8 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 lg:grid lg:grid-cols-4 lg:overflow-visible">
          {destacadas.map((e, i) => (
            <li key={e.id} className="w-[68%] shrink-0 snap-start sm:w-[40%] lg:w-auto">
              <TarjetaEspecie especie={e} prioridad={i < 2} />
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <Link href={rutaEn(base, "/flora-y-fauna")} className="inline-flex min-h-11 items-center gap-1.5 text-cuerpo font-semibold text-granate hover:underline">
            Las {numero(especies.especies_registradas)} especies registradas, por grupo <ArrowRight size={16} aria-hidden />
          </Link>
          <p className="text-meta text-inkSoft">
            Cifras: <a href={o.fuente.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">MINAM</a>. Fotos:{" "}
            <a href={especies.fuente.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">iNaturalist</a>, con licencia libre.
          </p>
        </div>
      </section>

      {/* 3. El bosque que se pierde hoy: el Perú en cuadros. */}
      <section aria-labelledby="mapa-t" className="container-page mt-16 lg:mt-24">
        <h2 id="mapa-t" className="text-balance font-display text-titulo font-bold leading-[1.05] tracking-[-0.02em] text-ink sm:text-vitrina">
          Dónde cae el bosque, mes a mes
        </h2>
        <p className="mt-3 max-w-[62ch] text-destacado leading-relaxed text-inkSoft">
          Cada cuadro es un pedazo del Perú de 16 km. En verde, el bosque; adentro, en tierra, las alertas de pérdida de {a.anio}. Ya van{" "}
          <b className="font-semibold text-ink">{numero(a.alertas)}</b>; las regiones con más son {cinco}.
        </p>
        <MapaPixeles
          className="mt-8"
          grilla={mapa.grilla}
          celdas={mapa.celdas}
          departamento={mapa.departamento}
          bosque={mapa.bosque}
          cuadros={cuadros}
          ultima={{ capa: mapa.alertas.ultima.capa, etiqueta: rangoFechas(u.desde, u.hasta) }}
          departamentos={departamentos}
          unidad="alertas"
          descripcion={`Mapa del Perú en cuadros: el bosque amazónico en verde y, en tierra, los cuadros con alertas de pérdida de bosque de ${a.anio}. La mayoría de la última entrega cae en ${top.join(", ")}.`}
          enlaceDepartamento={rutaEn(base, "/deforestacion?departamento={codigo}#distritos")}
          ranking={u.por_departamento.slice(0, 3).map((d) => ({ codigo: Number(d.ubigeo), nombre: d.nombre, valor: d.alertas }))}
          rankingTitulo="Dónde más, en la última entrega"
        >
          <Link
            href={rutaEn(base, "/deforestacion")}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-granate px-5 text-cuerpo font-bold text-paper transition-colors duration-rapido hover:bg-granate-700"
          >
            Las cifras por región y distrito <ArrowRight size={16} aria-hidden />
          </Link>
        </MapaPixeles>
        <FuenteDato className="mt-4" nombre="Geobosques, Ministerio del Ambiente" url={alertas.fuente.url} fecha={diaMes(u.hasta)} />
      </section>

      {/* 4. Desde el cielo. */}
      <section aria-labelledby="ahora-t" className="container-page mt-16 lg:mt-24">
        <h2 id="ahora-t" className="text-balance font-display text-titulo font-bold leading-[1.05] tracking-[-0.02em] text-ink sm:text-vitrina">
          Desde el cielo, antes y ahora
        </h2>
        <p className="mt-3 max-w-[62ch] text-destacado leading-relaxed text-inkSoft">
          Los tres distritos con más alertas en la última entrega, en el año 2000 y este mes. Cada uno se abre en el visor, con todas sus fechas.
        </p>
        <ul className="mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible">
          {pares.map((l) => (
            <li key={l.ubigeo} className="w-[85%] shrink-0 snap-start md:w-auto">
              <Link href={l.enlace} className="group block">
                <span className="grid grid-cols-2 gap-1 overflow-hidden rounded-xl border border-line">
                  {[
                    { src: l.antes, rotulo: "2000", alt: `${l.distrito} desde el satélite en el año 2000` },
                    { src: l.ahora, rotulo: l.rotuloAhora, alt: `${l.distrito} desde el satélite en ${l.rotuloAhora}` },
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
                    <span className="block truncate font-display text-bloque font-bold text-ink group-hover:text-granate">{l.distrito}</span>
                    <span className="block truncate text-meta text-inkSoft">
                      {l.provincia}, {l.departamento}
                    </span>
                  </span>
                  <span className="shrink-0 text-right text-dato font-semibold tabular-nums text-ink">
                    {numero(l.alertas)}
                    <span className="block text-micro font-normal text-inkSoft">alertas</span>
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {/* La minería: el río en pixel art, que se mueve con las hectáreas de Amazon Mining Watch. */}
      <section aria-labelledby="oro-t" className="container-page mt-16 lg:mt-24">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center">
          <div className="min-w-0">
            <h2 id="oro-t" className="text-balance font-display text-titulo font-bold leading-[1.05] tracking-[-0.02em] text-ink sm:text-vitrina">
              El oro que se come la selva
            </h2>
            <p className="mt-3 max-w-[54ch] text-destacado leading-relaxed text-inkSoft">
              Los satélites ven <b className="font-semibold text-ink">{hectareas(mineria.amw.ha)}</b> de minería de oro en la Amazonía peruana, y cada año se suman unas{" "}
              {numero(Math.round(mineria.amw.anios.slice(1).reduce((s, x) => s + x.ha_nuevas, 0) / Math.max(1, mineria.amw.anios.length - 1)))}. Hay{" "}
              {numero(mineria.sernanp.dentro)} sitios de minería ilegal dentro de áreas protegidas.
            </p>
            <Link href={rutaEn(base, "/mineria-ilegal")} className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-cuerpo font-semibold text-granate hover:underline">
              Dónde está y cómo avanza <ArrowRight size={16} aria-hidden />
            </Link>
          </div>
          <EscenaMineria anios={mineria.amw.anios.map((x) => ({ anio: x.anio, ha_acumuladas: x.ha_acumuladas }))} />
        </div>
      </section>

      {/* 5. Quién lo cuida y quién lo daña. */}
      <section aria-labelledby="quien-t" className="container-page mt-16 lg:mt-24">
        <h2 id="quien-t" className="text-balance font-display text-titulo font-bold leading-[1.05] tracking-[-0.02em] text-ink sm:text-vitrina">
          Quién lo cuida y quién lo daña
        </h2>
        <ul className="mt-8 grid gap-x-10 border-t border-line md:grid-cols-2">
          {quien.map((q) => (
            <li key={q.ruta} className="border-b border-line">
              <Link href={rutaEn(base, q.ruta)} className="gs-mira group flex gap-4 py-6">
                <span aria-hidden className="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-granate-50 p-1.5">
                  <Pixel nombre={q.sprite} escala={3} acento="accion" className="px-salta max-h-full max-w-full" />
                </span>
                <span className="min-w-0">
                  <span className="block font-display text-cifra font-bold leading-tight tracking-[-0.01em] text-ink">{q.cifra}</span>
                  <span className="mt-1 block max-w-[52ch] text-cuerpo leading-relaxed text-inkSoft">{q.texto}</span>
                  <span className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-dato font-semibold text-granate group-hover:underline">
                    {q.enlace} <ArrowRight size={15} aria-hidden />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-6 max-w-[70ch] text-meta leading-relaxed text-inkSoft">
          Todo sale de datos abiertos del Estado y de la ciencia: Geobosques y el SERNANP, la NASA y Global Forest Watch, el OSINFOR, el SERFOR, el OEFA, El Peruano
          e iNaturalist.{" "}
          <Link href={rutaEn(base, "/fuentes")} className="font-semibold text-granate hover:underline">
            Cada fuente, con su fecha
          </Link>
          .
        </p>
      </section>
    </div>
  );
}
