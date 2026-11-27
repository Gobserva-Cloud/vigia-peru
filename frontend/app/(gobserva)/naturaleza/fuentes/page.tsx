import type { Metadata } from "next";
import { ArrowUpRight } from "lucide-react";
import { Migas } from "@/components/patrones/Migas";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { alertas, diaMes, perdida } from "@/lib/naturaleza-datos";
import { anp, incendios, metas, normas, sanciones } from "@/lib/naturaleza-resumen";
import { especies } from "@/lib/naturaleza-especies";

export const metadata: Metadata = {
  title: "Fuentes",
  description: "De dónde sale cada mapa, capa y cifra de Gobserva Naturaleza, con su fecha y su licencia.",
  alternates: { canonical: urlCanonica("naturaleza", "/fuentes") },
};

export const revalidate = 3600;

const fecha = (iso: string) => `${diaMes(iso)} de ${iso.slice(0, 4)}`;

/** De dónde sale cada cosa (Gobserva Naturaleza): qué usamos de cada fuente, hasta qué fecha y con qué licencia. */
export default function FuentesNaturaleza() {
  const base = baseProducto("naturaleza");
  const grupos: { titulo: string; fuentes: { nombre: string; url: string; que: string; fecha: string; licencia: string }[] }[] = [
    {
      titulo: "Bosques y deforestación",
      fuentes: [
        {
          nombre: "Geobosques, Ministerio del Ambiente",
          url: alertas.fuente.url,
          que: "Las alertas de pérdida de bosque de 2026 (cifras por región y distrito, y el mapa en cuadros), el bosque húmedo de 2025 y la pérdida de cada año desde 2001.",
          fecha: `Alertas hasta el ${fecha(alertas.ultima.hasta)}; consultado el ${fecha(alertas.consultado)}.`,
          licencia: "Servicio abierto del Estado, sin licencia declarada: lo citamos y enlazamos.",
        },
        {
          nombre: "Global Forest Watch",
          url: "https://www.globalforestwatch.org/map/country/PER/",
          que: "En el satélite: la pérdida de bosque por año de la Universidad de Maryland (Hansen y otros) y las alertas integradas de los últimos días (GLAD y RADD).",
          fecha: "Pérdida hasta 2025; alertas diarias.",
          licencia: "CC BY 4.0.",
        },
      ],
    },
    {
      titulo: "Imagen de satélite",
      fuentes: [
        {
          nombre: "NASA GIBS (Worldview)",
          url: "https://www.earthdata.nasa.gov/data/tools/worldview",
          que: "El mosaico Blue Marble; la imagen de cada día desde 2000 (MODIS, 250 m, y VIIRS, 375 m); HLS, Sentinel-2 y Landsat armonizados (30 m), desde 2015; y los mosaicos anuales de Landsat (WELD, 30 m) de 1985, 1990 y 2000. Qué días pasó cada satélite sobre un lugar, y con cuánta nube, lo dice el catálogo CMR de la NASA.",
          fecha: "Diaria; los mosaicos Landsat, de 1985 a 2000.",
          licencia: "Datos abiertos de la NASA; Sentinel-2 es del programa Copernicus de la Unión Europea.",
        },
        {
          nombre: "NASA FIRMS",
          url: incendios.fuente.url,
          que: "Los focos de calor VIIRS de los últimos 7 días en el Perú.",
          fecha: `Hasta el ${fecha(incendios.ultimo_foco.slice(0, 10))}, ${incendios.ultimo_foco.slice(11)}.`,
          licencia: "Datos abiertos de la NASA.",
        },
      ],
    },
    {
      titulo: "Flora y fauna",
      fuentes: [
        {
          nombre: especies.oficiales.fuente.nombre,
          url: especies.oficiales.fuente.url,
          que: "Cuántas especies de aves, anfibios, mamíferos y plantas se conocen en el país.",
          fecha: "Publicado en diciembre de 2019.",
          licencia: "Publicación oficial del Estado.",
        },
        {
          nombre: "iNaturalist",
          url: especies.fuente.url,
          que: "Las especies que la gente registró en el Perú con observaciones confirmadas: las más vistas, las amenazadas y las endémicas, con su estado de conservación (del Perú o de la UICN), un resumen de Wikipedia y una foto.",
          fecha: `Consultado el ${fecha(especies.consultado)}.`,
          licencia: "Fotos con licencia CC0, CC BY o CC BY-SA, con el nombre de su autor; resúmenes de Wikipedia, CC BY-SA.",
        },
      ],
    },
    {
      titulo: "Áreas protegidas",
      fuentes: [
        {
          nombre: "SERNANP, geoservicios",
          url: anp.fuente.url,
          que: "Las áreas naturales protegidas (nacionales, regionales y privadas) con su superficie y su norma, la deforestación que monitorea dentro de ellas y los sitios de minería ilegal.",
          fecha: `Deforestación hasta el ${fecha(anp.totales.deforestacion.hasta)}.`,
          licencia: "Servicio abierto del Estado (©SERNANP): lo citamos y enlazamos.",
        },
      ],
    },
    {
      titulo: "Sanciones",
      fuentes: [sanciones.osinfor, sanciones.serfor, sanciones.oefa].map((f) => ({
        nombre: f.nombre,
        url: f.url,
        que: "Las sanciones a personas jurídicas, con su resolución; las de personas naturales sólo se cuentan.",
        fecha: `${f.antiguo ? "Corte viejo: " : "Hasta el "}${fecha(f.corte)}.`,
        licencia: "Plataforma Nacional de Datos Abiertos, ODC-BY.",
      })),
    },
    {
      titulo: "Normas y metas",
      fuentes: [
        {
          nombre: normas.fuente.nombre,
          url: normas.fuente.url,
          que: "Las normas del sector ambiente y de las entidades del bosque y del agua.",
          fecha: `Del ${fecha(normas.desde)} al ${fecha(normas.actualizado)}.`,
          licencia: "Publicación oficial del Estado.",
        },
        {
          nombre: metas.ndc.fuente.nombre,
          url: metas.ndc.fuente.url,
          que: "Las metas de emisiones del Perú ante la ONU (NDC) y la estimación internacional de sus emisiones.",
          fecha: `NDC presentada el ${fecha(metas.ndc.vigente.presentada)}.`,
          licencia: "CC BY 4.0.",
        },
      ],
    },
  ];
  return (
    <div className="container-page pb-12 pt-5 sm:pt-8">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Fuentes" }]} />
      <h1 className="mt-4 font-display text-seccion font-bold leading-tight text-ink">Fuentes</h1>
      <p className="mt-1 max-w-[70ch] text-dato leading-relaxed text-inkSoft">
        Cada mapa, capa y cifra de Gobserva Naturaleza sale de una fuente abierta, con su fecha. No usamos nada que pida una cuenta o una clave. Gobserva no es
        una entidad del Estado: ordena datos públicos y enlaza siempre a la fuente. {perdida.nota}
      </p>
      {grupos.map((g) => (
        <section key={g.titulo} aria-label={g.titulo} className="mt-8">
          <h2 className="font-display text-bloque font-bold text-ink">{g.titulo}</h2>
          <ul className="mt-3 divide-y divide-line border-y border-line">
            {g.fuentes.map((f) => (
              <li key={f.nombre} className="grid gap-1 py-3 md:grid-cols-[minmax(0,18rem)_minmax(0,1fr)] md:gap-6">
                <a href={f.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1 text-dato font-semibold text-granate hover:underline">
                  {f.nombre} <ArrowUpRight size={13} aria-hidden className="mt-1 shrink-0" />
                </a>
                <div className="min-w-0 text-meta leading-relaxed text-inkSoft">
                  <p className="text-dato text-ink">{f.que}</p>
                  <p>{f.fecha}</p>
                  <p>{f.licencia}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
