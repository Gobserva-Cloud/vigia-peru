import type { Metadata } from "next";
import { PieProducto } from "@/components/gobserva/MarcoProducto";
import { FUENTES_NATURALEZA } from "@/lib/naturaleza/fuentes";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/pixel/iconosPixel";
import { Caja, Tablero } from "@/components/naturaleza/piezas/ui";
import { EstadoFuentes } from "@/components/naturaleza/piezas/Cifra";
import Link from "next/link";
import { baseFija, rutaEn, urlCanonica } from "@/lib/gobserva";
import { alertas, diaMes, perdida } from "@/lib/naturaleza/datos";
import { anp, incendios, metas, normas, sanciones } from "@/lib/naturaleza/resumen";
import { especies } from "@/lib/naturaleza/especies";
import { mineria } from "@/lib/naturaleza/mineria";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Fuentes",
  description: "De dónde sale cada mapa, capa y cifra de Gobserva Naturaleza, con su fecha y su licencia.",
  alternates: { canonical: urlCanonica("naturaleza", "/fuentes") },
};

export const revalidate = 3600;

const fecha = (iso: string) => `${diaMes(iso)} de ${iso.slice(0, 4)}`;

/**
 * De dónde sale cada cosa (Gobserva Naturaleza; en cajas desde el 2026-11-27, el usuario: «¿por qué sigue habiendo texto
 * plano con fondo plano?»): en la barra, el índice de los temas; a la derecha, cada tema en su caja y cada fuente en una
 * tarjeta con qué usamos, hasta qué fecha y con qué licencia.
 */
export default async function FuentesNaturaleza(props: { searchParams?: Promise<{ tema?: string }> }) {
  const searchParams = await props.searchParams;
  const base = baseFija("naturaleza");
  const grupos: { id: string; icono: NombreIconoPixel; titulo: string; fuentes: { nombre: string; url: string; que: string; fecha: string; licencia: string }[] }[] = [
    {
      id: "bosques",
      icono: "deforestacion",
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
      id: "satelite",
      icono: "satelite",
      titulo: "Imagen de satélite",
      fuentes: [
        {
          nombre: "NASA GIBS (Worldview)",
          url: "https://www.earthdata.nasa.gov/data/tools/worldview",
          que: "El mosaico Blue Marble; la imagen de cada día desde 2000 (MODIS, 250 m, y VIIRS, 375 m); HLS, Landsat y Sentinel-2 armonizados (30 m), desde 2013; y los mosaicos anuales de Landsat (WELD, 30 m) de 1985, 1990 y 2000. Qué días pasó cada satélite sobre un lugar, y con cuánta nube, lo dice el catálogo CMR de la NASA.",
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
      id: "flora",
      icono: "flora",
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
      id: "areas",
      icono: "areas",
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
      id: "mineria",
      icono: "mineria",
      titulo: "Minería",
      fuentes: [
        {
          nombre: mineria.amw.fuente.nombre,
          url: mineria.amw.fuente.url,
          que: `Las cicatrices de minería en la Amazonía peruana, año por año, para el mapa de minería. ${mineria.amw.nota}`,
          fecha: `Consultado el ${fecha(mineria.consultado)}.`,
          licencia: "CC BY 4.0.",
        },
        {
          nombre: mineria.reinfo.fuente.nombre,
          url: mineria.reinfo.fuente.url,
          que: "Cuántas inscripciones vigentes hay en el proceso de formalización, por departamento (una persona o empresa puede tener varias). Nunca mostramos un DNI; las personas, con un apellido tapado.",
          fecha: mineria.reinfo.actualizado ? `Actualizado el ${fecha(mineria.reinfo.actualizado)}.` : `Consultado el ${fecha(mineria.consultado)}.`,
          licencia: "Servicio abierto del Estado: lo citamos y enlazamos.",
        },
      ],
    },
    {
      id: "sanciones",
      icono: "quien",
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
      id: "normas",
      icono: "normas",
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
  const total = grupos.reduce((n, g) => n + g.fuentes.length, 0);
  const elegido = grupos.find((g) => g.id === searchParams?.tema) ?? grupos[0];
  return (
    <>
      <Tablero
      ruta="/fuentes"
      base={base}
        icono="fuentes"
        titulo="Fuentes"
        bajada="Cada mapa, capa y cifra de Gobserva Naturaleza sale de una fuente abierta, con su fecha y su licencia."
        cifras={[
          { valor: total, etiqueta: "fuentes abiertas", tono: "acento" },
          { valor: 0, etiqueta: "piden una cuenta o una clave" },
        ]}
        navTitulo="Temas"
        nav={grupos.map((g) => ({ href: rutaEn(base, `/fuentes?tema=${g.id}#fuentes`), texto: g.titulo, icono: g.icono, cuenta: g.fuentes.length, activa: g.id === elegido.id }))}
        lateralAlFinal
        lateral={
          <div className="rounded-xl border border-line bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">
            Gobserva no es una entidad del Estado: ordena datos públicos y enlaza siempre a la fuente. {perdida.nota}
          </div>
        }
      >
        <div className="space-y-5">
          <EstadoFuentes />
          <nav aria-label="Elige un tema" className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
            {grupos.map((g) => {
              const activo = g.id === elegido.id;
              return (
                <Link key={g.id} href={rutaEn(base, `/fuentes?tema=${g.id}#fuentes`)} scroll={false} aria-current={activo ? "true" : undefined} className={cn("nat-boton gs-mira flex min-h-20 flex-col justify-between rounded-xl border p-2.5", activo ? "border-granate bg-granate text-paper" : "border-line bg-paper text-ink hover:border-granate/60")}>
                  <span className="flex items-center justify-between gap-2">
                    <IconoPixel nombre={g.icono} tamano={16} className={activo ? "" : "text-granate"} />
                    <span className={cn("font-mono text-micro tabular-nums", activo ? "text-paper/80" : "text-inkSoft")}>{g.fuentes.length}</span>
                  </span>
                  <span className="mt-2 text-micro font-semibold leading-tight">{g.titulo}</span>
                </Link>
              );
            })}
          </nav>
          {[elegido].map((g) => (
            <Caja key={g.id} id="fuentes" className="nat-entra scroll-mt-24" icono={g.icono} titulo={g.titulo} meta={g.fuentes.length === 1 ? "1 fuente" : `${g.fuentes.length} fuentes`}>
              <ul className="grid gap-3 lg:grid-cols-2">
                {g.fuentes.map((f, i) => (
                  <li
                    key={f.nombre}
                    className={cn("flex min-w-0 flex-col rounded-xl border border-line bg-paperSoft p-4", i === g.fuentes.length - 1 && g.fuentes.length % 2 === 1 && "lg:col-span-2")}
                  >
                    <a href={f.url} target="_blank" rel="noopener noreferrer" className="group inline-flex items-start gap-2 text-cuerpo font-semibold leading-snug text-ink hover:text-granate">
                      <span className="min-w-0">{f.nombre}</span>
                      <IconoPixel nombre="flecha" tamano={11} className="mt-1.5 shrink-0 text-granate transition-transform duration-rapido group-hover:translate-x-0.5" />
                      <span className="sr-only"> (se abre en otra pestaña)</span>
                    </a>
                    <p className="mt-2 flex-1 text-dato leading-relaxed text-inkSoft">{f.que}</p>
                    <dl className="mt-3 grid gap-2 border-t border-line pt-3 sm:grid-cols-2">
                      <div className="min-w-0">
                        <dt className="text-micro font-semibold text-inkSoft">Fecha</dt>
                        <dd className="mt-0.5 font-mono text-micro leading-relaxed text-ink">{f.fecha}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-micro font-semibold text-inkSoft">Licencia</dt>
                        <dd className="mt-0.5 text-micro leading-relaxed text-ink">{f.licencia}</dd>
                      </div>
                    </dl>
                  </li>
                ))}
              </ul>
            </Caja>
          ))}
        </div>
      </Tablero>
      <PieProducto producto="naturaleza" fuentes={FUENTES_NATURALEZA} />
    </>
  );
}
