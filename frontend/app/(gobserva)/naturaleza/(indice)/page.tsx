import { NovedadesPortada } from "@/components/naturaleza/portada/NovedadesPortada";
import { novedades } from "@/lib/naturaleza/hoy";
import { imagenRadar, mar } from "@/lib/naturaleza/mar";
import { concesiones } from "@/lib/naturaleza/concesiones";
import { territorios } from "@/lib/naturaleza/territorios";
import petroleoJson from "@/data/naturaleza/petroleo.json";
import { EnElMapa, type PuertaMapa } from "@/components/naturaleza/portada/EnElMapa";
import { ResumenFrescura } from "@/components/naturaleza/piezas/Cifra";
import { perdidaHa } from "@/lib/naturaleza/bosque";
import type { CSSProperties } from "react";
import type { Metadata } from "next";
import votacionesJson from "@/data/naturaleza/votaciones.json";
import { PieNaturaleza } from "@/components/naturaleza/marco/PieNaturaleza";
import { FUENTES_NATURALEZA } from "@/lib/naturaleza/fuentes";
import Link from "next/link";
import { CriaturaPixel } from "@/components/naturaleza/pixel/CriaturaPixel";
import { TarjetaEspecie } from "@/components/naturaleza/fichas/Especie";
import { EmpiezaAqui } from "@/components/naturaleza/portada/EmpiezaAqui";
import { Explora, type PuertaFoto } from "@/components/naturaleza/portada/Explora";
import { HeroeSatelite, type AnioImagen } from "@/components/naturaleza/satelite/HeroeSatelite";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/pixel/iconosPixel";
import { MapaPixeles } from "@/components/naturaleza/pixel/MapaPixeles";
import { FuenteDato, hectareas } from "@/components/naturaleza/marco/comun";
import portadaJson from "@/data/naturaleza/portada.json";
import siluetaJson from "@/data/naturaleza/silueta.json";
import { rutaEn } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { alertas, diaMes, fechaCorta, mapa, mesCorto, nombreMes, rangoFechas } from "@/lib/naturaleza/datos";
import { CONJUNTOS } from "@/lib/naturaleza/conjuntos";
import { especies, especiesDestacadas } from "@/lib/naturaleza/especies";
import { anp, incendios, normas, sanciones } from "@/lib/naturaleza/resumen";
import { mineria } from "@/lib/naturaleza/mineria";

export const metadata: Metadata = {
  title: { absolute: "Gobserva Naturaleza: la naturaleza del Perú, vigilada y a la vista de todos" },
  description: "Satélites, radares y registros del Estado en un solo mapa: el bosque que se tala, el oro que se saca, el fuego, el mar y quién tiene derechos sobre cada territorio del Perú. Abierto, sin cuenta y con la fuente de cada cifra.",
  alternates: { canonical: "https://naturaleza.gobserva.cloud/" },
};

export const revalidate = 3600;

const TERRITORIO_HA = 128_521_560; // superficie del Perú (INEI)

interface Portada {
  consultado: string;
  lugar: { nombre: string; detalle: string; centro: [number, number]; z: number; x0: number; y0: number; columnas: number; filas: number };
  anios: AnioImagen[];
  fotos: Record<"biodiversidad" | "areas" | "incendios" | "mineria" | "deforestacion", PuertaFoto["foto"]>;
}
const portada = portadaJson as unknown as Portada;
const silueta = siluetaJson as unknown as { ancho: number; alto: number; camino: string; lugar: [number, number] };

/**
 * La portada de Gobserva Naturaleza (rehecha el 2026-11-27 con la referencia y el brief «Nature Intelligence» del usuario:
 * «no me crees cosas genéricas»). Corta, en cuatro tiempos:
 *   1. El héroe: Madre de Dios desde el satélite a toda la pantalla, de 1985 a hoy, con la cortina y la línea del tiempo.
 *   2. Explora: las puertas a cada capítulo, con fotos reales y la cifra viva.
 *   3. «Cada cambio deja una huella»: el Perú en cuadros con las alertas de Geobosques, mes a mes.
 *   4. «Un territorio extraordinario»: las especies, con el jaguar que cruza en pixel art.
 * Y al final, de dónde sale cada dato, con su fecha.
 */
export default async function PortadaNaturaleza() {
  const base = await baseProducto("naturaleza");
  // Esta semana: bosque, fuego, la última sanción y la última norma, en ese orden.
  const semana = ["bosque", "fuego", "sanciones", "normas"].flatMap((k) => novedades().filter((n) => n.clave === k));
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
  const ultimoMes = nombreMes(a.por_mes[a.por_mes.length - 1]?.mes ?? 1);

  const anpHa = Object.values(anp.totales.por_ambito).reduce((s, x) => s + x.hectareas, 0);
  const totalSanciones = sanciones.osinfor.total + sanciones.serfor.total + sanciones.oefa.resoluciones;
  const f = portada.fotos;
  const puertas: PuertaFoto[] = [
    {
      ruta: "/flora-y-fauna",
      titulo: "Biodiversidad",
      icono: "flora",
      cifra: `${numero(o.aves)} especies de aves`,
      texto: `Y ${numero(o.mamiferos)} de mamíferos, ${numero(o.anfibios)} de anfibios y más de ${numero(o.plantas)} plantas: uno de los países con más vida del planeta.`,
      foto: f.biodiversidad,
      encuadre: "center 40%",
    },
    { ruta: "/deforestacion", titulo: "Deforestación", icono: "deforestacion", cifra: `${numero(a.alertas)} alertas en ${a.anio}`, texto: "Lo que ven los satélites cada semana, por región y distrito.", foto: f.deforestacion },
    { ruta: "/mineria-ilegal", titulo: "Minería ilegal", icono: "mineria", cifra: hectareas(mineria.amw.ha), texto: "De minería de oro en la Amazonía, y cómo avanza año a año.", foto: f.mineria },
    { ruta: "/incendios", titulo: "Incendios forestales", icono: "incendios", cifra: `${numero(incendios.total_7d)} focos en 7 días`, texto: `${numero(incendios.dentro_de_anp_7d)} de ellos dentro de áreas protegidas.`, foto: f.incendios },
    {
      ruta: "/areas-protegidas",
      titulo: "Áreas protegidas",
      icono: "areas",
      cifra: `${numero(anp.totales.areas)} áreas, ${Math.round((anpHa / TERRITORIO_HA) * 100)} % del país`,
      texto: `En ${anp.totales.deforestacion.anio} se perdieron ${hectareas(anp.totales.deforestacion.ha)} de bosque dentro de ${numero(anp.totales.deforestacion.areas_con_hallazgos)} de ellas.`,
      foto: f.areas,
    },
  ];

  const destacadas = especiesDestacadas(8);
  const fuentes: { nombre: string; que: string; fecha: string; icono: NombreIconoPixel; url: string }[] = [
    { nombre: "Geobosques (MINAM)", que: "alertas y pérdida de bosque", fecha: alertas.consultado, icono: "deforestacion", url: alertas.fuente.url },
    { nombre: "NASA GIBS", que: "imágenes Landsat y Sentinel-2", fecha: portada.consultado, icono: "satelite", url: "https://www.earthdata.nasa.gov/data/tools/worldview" },
    { nombre: "NASA FIRMS", que: "focos de calor", fecha: incendios.consultado, icono: "incendios", url: incendios.fuente.url },
    { nombre: "SERNANP", que: "áreas protegidas y minería ilegal adentro", fecha: anp.consultado, icono: "areas", url: anp.fuente.url },
    { nombre: "Amazon Mining Watch", que: "minería de oro", fecha: mineria.consultado, icono: "mineria", url: "https://amazonminingwatch.org" },
    { nombre: "iNaturalist", que: "especies y fotos con licencia libre", fecha: especies.consultado, icono: "flora", url: especies.fuente.url },
    { nombre: "OSINFOR, SERFOR y OEFA", que: "sanciones a empresas", fecha: sanciones.consultado, icono: "quien", url: sanciones.fuente.url },
    { nombre: "El Peruano", que: "normas del sector ambiente", fecha: normas.consultado, icono: "normas", url: normas.fuente.url },
  ];

  return (
    <>
    <div className="pb-8">
      <HeroeSatelite
        lugar={portada.lugar}
        anios={portada.anios}
        silueta={silueta}
        cifras={[
          { n: a.alertas, etiqueta: "alertas de deforestación", icono: "deforestacion" },
          { n: o.aves, etiqueta: "especies de aves", icono: "ave" },
          { n: o.plantas, antes: "+", etiqueta: "especies de plantas", icono: "hoja" },
        ]}
        notaCifras={`Alertas de Geobosques (MINAM), de enero a ${ultimoMes} de ${a.anio}. Especies: MINAM.`}
        resumen={{
          serie: a.por_mes.map((m) => ({ mes: mesCorto(m.mes), n: m.alertas })),
          titulo: `Alertas de pérdida de bosque por mes, de enero a ${ultimoMes} de ${a.anio}`,
          filas: [
            { icono: "deforestacion", valor: numero(u.alertas), etiqueta: `alertas ${rangoFechas(u.desde, u.hasta)}` },
            { icono: "incendios", valor: numero(incendios.total_7d), etiqueta: `focos de calor en 7 días, ${numero(incendios.dentro_de_anp_7d)} en áreas protegidas`, tono: "fuego" },
            { icono: "mineria", valor: hectareas(mineria.amw.ha), etiqueta: "de minería de oro en la Amazonía", tono: "oro" },
          ],
          enlace: rutaEn(base, "/deforestacion"),
        }}
        enlaces={{ satelite: "#empieza-q", flora: rutaEn(base, "/satelite") }}
      />

      <EmpiezaAqui
        base={base}
        cuenta={`${numero(alertas.anio.distritos.length)} distritos, 25 regiones, ${numero(anp.areas.length)} áreas protegidas y más.`}
        atajos={[
          { texto: "Inambari", tipo: "Distrito", ruta: "/distritos/170102", icono: "deforestacion" },
          { texto: "Ucayali", tipo: "Región", ruta: "/regiones/25", icono: "lugar" },
          { texto: "Tambopata", tipo: "Área protegida", ruta: "/areas-protegidas/rn09", icono: "areas" },
          { texto: "Pingüino de Humboldt", tipo: "Especie", ruta: "/flora-y-fauna/3814", icono: "flora" },
        ]}
      />

      {/* Esta semana: cuatro cifras recientes, cada una con su fecha, que llevan a «Lo último». */}
      <section aria-labelledby="semana-t" className="mx-auto w-full max-w-[1680px] px-4 pt-6 sm:px-6 lg:px-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="semana-t" className="font-display text-cifra font-bold leading-tight tracking-[-0.02em] text-ink sm:text-titulo">
            Lo más reciente
          </h2>
          <Link href={rutaEn(base, "/hoy")} className="nat-boton group inline-flex min-h-11 items-center gap-2 text-cuerpo font-semibold text-granate">
            Todo lo último <IconoPixel nombre="flecha" tamano={12} className="transition-transform duration-rapido group-hover:translate-x-1" />
          </Link>
        </div>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {semana.map((n) => (
            <li key={n.clave} className="min-w-0">
              <Link href={rutaEn(base, `/hoy?ver=${n.clave}`)} className="nat-boton group flex h-full flex-col rounded-2xl border border-line bg-paper p-4 outline-none hover:border-granate/60 focus-visible:ring-2 focus-visible:ring-granate">
                <span className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-meta font-semibold text-inkSoft">
                    <IconoPixel nombre={n.icono} tamano={15} className="text-granate" /> {n.tema}
                  </span>
                  <span className="rounded-md border border-line px-2 py-0.5 font-mono text-micro text-inkSoft">{fechaCorta(n.fecha)}</span>
                </span>
                <span className="mt-2 block font-display text-cifra font-bold leading-none tabular-nums text-ink">{n.cifra}</span>
                <span className="mt-1 block text-meta leading-snug text-inkSoft">{n.cuenta}</span>
                <span className="mt-2 line-clamp-2 block flex-1 text-micro leading-relaxed text-mute">{n.titular}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <EnElMapa puertas={enElMapa(base)} />
      <NovedadesPortada base={base} />

      <Explora
        base={base}
        puertas={puertas}
        extras={[
          {
            ruta: "/normas?ver=votos",
            titulo: "Cómo votó el Congreso",
            para: ["investigo", "aula"],
            cifra: `${votacionesJson.leyes.length} leyes, voto por voto`,
            texto: "El cambio a la Ley Forestal y las ampliaciones de la formalización minera, por bancada y por congresista.",
            icono: "normas",
          },
          {
            ruta: "/hoy",
            titulo: "Lo último, en una página",
            para: ["vecino", "investigo"],
            cifra: `${numero(alertas.ultima.alertas)} alertas nuevas`,
            texto: "Lo más reciente de cada fuente con su fecha, listo para copiar en un informe o un boletín.",
            icono: "alerta",
          },
          {
            ruta: "/regiones",
            titulo: "Tu región, en una ficha",
            para: ["vecino", "estado"],
            cifra: "25 regiones",
            texto: "Bosque, minería, fuego, áreas protegidas y sanciones de cada región, juntos.",
            icono: "lugar",
          },
          {
            ruta: "/deforestacion/hectareas",
            titulo: "El bosque perdido, en hectáreas",
            para: ["aula", "investigo"],
            cifra: `${numero(perdidaHa.pais.ha[perdidaHa.pais.ha.length - 1])} ha en ${perdidaHa.anios[perdidaHa.anios.length - 1]}`,
            texto: `Año por año desde ${perdidaHa.anios[0]}, del país y de cada departamento, para tocar.`,
            icono: "deforestacion",
          },
          {
            ruta: "/regiones/comparar",
            titulo: "Compara dos regiones",
            para: ["vecino", "aula"],
            cifra: "12 medidas, lado a lado",
            texto: "Bosque, minería, fuego, áreas protegidas y sanciones de dos regiones, con el resumen para copiar.",
            icono: "explorar",
          },
          {
            ruta: "/distritos",
            titulo: "Busca tu distrito",
            para: ["vecino", "estado"],
            cifra: `${numero(alertas.anio.distritos.length)} distritos con alertas`,
            texto: "Su puesto en el país, su imagen de satélite de 2000 y de hoy, y lo que hay a 25 km.",
            icono: "lugar",
          },
          {
            ruta: "/datos",
            titulo: "Datos para descargar",
            para: ["investigo", "estado", "programo"],
            cifra: `${CONJUNTOS.length} tablas en CSV`,
            texto: "Para ONG, periodistas e investigadores: cada tabla con su fuente, su licencia y cómo citarla.",
            icono: "fuentes",
          },
          {
            ruta: "/quien-responde",
            titulo: "A quién le toca cada caso",
            para: ["estado", "vecino"],
            cifra: "6 entidades y sus canales",
            texto: "Qué fiscaliza, sanciona o investiga cada una, con su canal oficial de denuncia.",
            icono: "quien",
          },
          {
            ruta: "/mar",
            titulo: "El mar, también",
            para: ["investigo", "aula"],
            cifra: `${numero(mar.manchas.total)} posibles manchas de petróleo`,
            texto: "Quién pesca dentro y junto a las 200 millas, mes a mes y barco por barco, y si tiene permiso. Y las manchas, las áreas marinas y la temperatura.",
            icono: "satelite",
          },
          {
            ruta: "/aprende",
            titulo: "Para el aula",
            para: ["aula"],
            cifra: "8 actividades y un glosario",
            texto: "Clases listas con el satélite y los mapas, cada una con su pregunta para discutir.",
            icono: "play",
          },
          {
            ruta: "/fuentes",
            titulo: "De dónde sale cada dato",
            para: ["programo"],
            cifra: "Cada fuente, con su enlace",
            texto: "El servicio oficial detrás de cada cifra y cada imagen, y hasta qué fecha llega.",
            icono: "normas",
          },
          {
            ruta: "/datos",
            titulo: "Conecta tu asistente",
            para: ["programo"],
            cifra: "Servidor MCP y API JSON",
            texto: "Diecisiete herramientas abiertas para que un asistente consulte estos datos y cite su fuente.",
            icono: "satelite",
          },
        ]}
        quien={{
          ruta: "/quien-incumple",
          cifra: numero(totalSanciones),
          texto: "Las sanciones del OSINFOR, el SERFOR y el OEFA por talar sin permiso, incumplir un plan de manejo o contaminar, con su resolución. Nombramos empresas, no personas.",
        }}
      />

      {/* Cada cambio deja una huella: el Perú en cuadros. */}
      <section aria-labelledby="mapa-t" className="mx-auto w-full max-w-[1680px] px-4 pt-20 sm:px-6 lg:px-10 lg:pt-28">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
          <h2 id="mapa-t" className="text-balance font-display text-titulo font-bold leading-[1.02] tracking-[-0.03em] text-ink sm:text-vitrina lg:text-[clamp(3rem,4vw,4.5rem)]">
            Cada cambio deja una huella.
          </h2>
          <p className="max-w-[48ch] text-destacado leading-relaxed text-inkSoft lg:justify-self-end lg:pb-2">
            Cada cuadro es un pedazo del Perú de 16 km. En verde, el bosque; en tierra, las alertas de pérdida de {a.anio}: ya van{" "}
            <b className="font-semibold text-ink">{numero(a.alertas)}</b>, sobre todo en {cinco}.
          </p>
        </div>
        <MapaPixeles
          className="mt-10"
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
            className="nat-boton group flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-granate px-5 text-cuerpo font-bold text-paper"
          >
            Las cifras por región y distrito <IconoPixel nombre="flecha" tamano={12} className="transition-transform duration-rapido group-hover:translate-x-1" />
          </Link>
        </MapaPixeles>
        <FuenteDato className="mt-4" nombre="Geobosques, Ministerio del Ambiente" url={alertas.fuente.url} fecha={diaMes(u.hasta)} />
      </section>

      {/* Un territorio extraordinario: las especies, con la franja en pixel art donde cruza el jaguar. */}
      <section aria-labelledby="vida-t" className="mx-auto w-full max-w-[1680px] px-4 pt-20 sm:px-6 lg:px-10 lg:pt-28">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
          <h2 id="vida-t" className="text-balance font-display text-titulo font-bold leading-[1.02] tracking-[-0.03em] text-ink sm:text-vitrina lg:text-[clamp(3rem,4vw,4.5rem)]">
            Un territorio extraordinario.
          </h2>
          <p className="max-w-[48ch] text-destacado leading-relaxed text-inkSoft lg:justify-self-end lg:pb-2">
            <b className="font-semibold text-ink">{numero(o.aves)}</b> especies de aves, {numero(o.anfibios)} de anfibios, {numero(o.mamiferos)} de mamíferos y más de{" "}
            {numero(o.plantas)} de plantas. Muchas viven sólo aquí, y varias ya están en peligro.
          </p>
        </div>

        <div aria-hidden className="relative mt-8 h-28 overflow-hidden border-b-2 border-dashed border-line">
          <CriaturaPixel nombre="arbol" escala={3} duracion={2600} className="absolute bottom-0 left-[4%]" />
          <CriaturaPixel nombre="arbol" escala={2} duracion={3100} className="absolute bottom-0 left-[11%] hidden sm:block" />
          <CriaturaPixel nombre="arbol" escala={3} duracion={2900} className="absolute bottom-0 left-[63%] hidden md:block" />
          <CriaturaPixel nombre="arbol" escala={2} duracion={2400} className="absolute bottom-0 right-[3%]" />
          <div className="nat-vuela absolute left-0 top-1" style={{ ["--nat-vuelta" as string]: "34s", animationDelay: "-12s" } as CSSProperties}>
            <CriaturaPixel nombre="guacamayo" escala={2} duracion={540} />
          </div>
          <div className="nat-camina absolute inset-x-0 bottom-0" style={{ ["--nat-vuelta" as string]: "28s", ["--nat-desde" as string]: "-12%", ["--nat-hasta" as string]: "104%" } as CSSProperties}>
            <CriaturaPixel nombre="jaguar" escala={3} duracion={560} />
          </div>
        </div>

        <ul className="mt-6 flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 lg:grid lg:grid-cols-4 lg:overflow-visible xl:grid-cols-6 lg:[&>li:nth-child(n+5)]:hidden xl:[&>li:nth-child(n+5)]:block xl:[&>li:nth-child(n+7)]:hidden">
          {destacadas.map((e, i) => (
            <li key={e.id} className="w-[64%] shrink-0 snap-start sm:w-[38%] lg:w-auto">
              <TarjetaEspecie especie={e} prioridad={i < 2} />
            </li>
          ))}
        </ul>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <Link href={rutaEn(base, "/flora-y-fauna")} className="nat-boton group inline-flex min-h-12 items-center gap-2 rounded-xl border border-line px-5 text-cuerpo font-semibold text-ink hover:border-granate">
            <IconoPixel nombre="flora" tamano={16} className="text-granate" /> Las {numero(especies.especies_registradas)} especies registradas
            <IconoPixel nombre="flecha" tamano={12} className="transition-transform duration-rapido group-hover:translate-x-1" />
          </Link>
          <p className="text-meta text-inkSoft">
            Cifras:{" "}
            <a href={o.fuente.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
              MINAM
            </a>
            . Fotos:{" "}
            <a href={especies.fuente.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
              iNaturalist
            </a>
            , con licencia libre.
          </p>
        </div>
      </section>

      {/* De dónde sale cada dato, con su fecha. */}
      <section aria-labelledby="fuentes-t" className="mx-auto w-full max-w-[1680px] px-4 pt-20 sm:px-6 lg:px-10 lg:pt-28">
        <div className="rounded-3xl border border-line bg-paper p-5 sm:p-8 lg:p-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 id="fuentes-t" className="font-display text-titulo font-bold leading-[1.05] tracking-[-0.025em] text-ink sm:text-vitrina">
              Todo se puede verificar
            </h2>
            <Link href={rutaEn(base, "/fuentes")} className="nat-boton group inline-flex min-h-11 items-center gap-2 text-cuerpo font-semibold text-granate">
              Cómo se arma cada dato <IconoPixel nombre="flecha" tamano={12} className="transition-transform duration-rapido group-hover:translate-x-1" />
            </Link>
          </div>
          <ResumenFrescura base={base} className="mt-6" />
          <ul className="mt-4 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
            {fuentes.map((x) => (
              <li key={x.nombre} className="bg-paper">
                <a href={x.url} target="_blank" rel="noopener noreferrer" className="group flex h-full items-start gap-3 p-4 transition-colors duration-rapido hover:bg-paperSoft">
                  <IconoPixel nombre={x.icono} tamano={18} className="mt-0.5 text-granate" />
                  <span className="min-w-0">
                    <span className="block text-cuerpo font-semibold text-ink group-hover:text-granate">{x.nombre}</span>
                    <span className="block text-meta text-inkSoft">{x.que}</span>
                    <span className="mt-1.5 block font-mono text-rotulo text-mute">{fechaCorta(x.fecha)}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
    <PieNaturaleza
      base={base}
      fuentes={FUENTES_NATURALEZA}
      cifras={[
        { valor: numero(alertas.anio.alertas), texto: `alertas de pérdida de bosque en ${alertas.anio.anio}` },
        { valor: hectareas(mineria.amw.ha), texto: "de minería vista por el satélite en la Amazonía" },
        { valor: numero(incendios.total_7d), texto: "focos de calor en los últimos 7 días" },
        { valor: numero(mar.manchas.total), texto: "posibles manchas de petróleo en el mar" },
      ]}
    />
    </>
  );
}

/** Las cuatro apps de mapa nuevas, cada una con la imagen de satélite de un lugar de sus propios datos. */
function enElMapa(base: string): PuertaMapa[] {
  const petroleo = petroleoJson as unknown as { totales: { lotes: number; comunidades: number; con_comunidades: number }; lotes: { lote: string; lon: number; lat: number }[] };
  // La mancha más grande que tiene imagen de radar.
  const mancha = [...mar.manchas.lista].sort((a, b) => b.km2 - a.km2).find((m) => imagenRadar(m));
  const radar = mancha ? imagenRadar(mancha, 600) : null;
  // La comunidad de polígono más grande, el lote con más comunidades adentro y la concesión más grande.
  const comunidad = territorios.comunidades.reduce((a, b) => (b[8] > a[8] ? b : a));
  const lote = petroleo.lotes[0];
  const concesion = concesiones.concesiones[0];
  const t = territorios.totales;
  return [
    {
      href: rutaEn(base, "/mar?ver=manchas"),
      titulo: "El mar, visto por radar",
      icono: "satelite",
      cifra: `${numero(mar.manchas.total)} posibles manchas de petróleo`,
      texto: "Cada una con su imagen de radar, más los barcos de pesca dentro de las 200 millas.",
      pie: mancha ? `Imagen de radar Sentinel-1 del ${fechaCorta(mancha.fecha)}: la mancha más grande, unos ${numero(Math.round(mancha.km2))} km².` : "Posibles manchas que ve un modelo en imágenes de radar.",
      imagen: radar ? { url: radar } : { lon: -77.2, lat: -12.1 },
    },
    {
      href: rutaEn(base, "/territorios-indigenas"),
      titulo: "Territorios indígenas",
      icono: "lugar",
      cifra: `${numero(t.comunidades)} comunidades, ${numero(t.pueblos)} pueblos`,
      texto: "Cada comunidad con su ficha: su pueblo, su superficie y lo que cae adentro.",
      pie: `Mosaico Landsat de 2000 (NASA) sobre la comunidad ${comunidad[1]}.`,
      imagen: { lon: comunidad[6], lat: comunidad[7] },
    },
    {
      href: rutaEn(base, "/petroleo"),
      titulo: "Petróleo y gas",
      icono: "mineria",
      cifra: `${numero(petroleo.totales.lotes)} lotes y el oleoducto`,
      texto: `${numero(petroleo.totales.comunidades)} comunidades indígenas tienen su centro dentro de ${numero(petroleo.totales.con_comunidades)} lotes.`,
      pie: `Mosaico Landsat de 2000 (NASA) sobre el Lote ${lote.lote}.`,
      imagen: { lon: lote.lon, lat: lote.lat },
    },
    {
      href: rutaEn(base, "/concesiones-forestales"),
      titulo: "Concesiones forestales",
      icono: "deforestacion",
      cifra: `${numero(concesiones.totales.n)} concesiones: ${hectareas(concesiones.totales.ha)}`,
      texto: "El bosque público dado para madera, otros productos, conservación o turismo.",
      pie: "Mosaico Landsat de 2000 (NASA) sobre la concesión más grande del registro.",
      imagen: { lon: concesion[7], lat: concesion[8] },
    },
  ];
}
