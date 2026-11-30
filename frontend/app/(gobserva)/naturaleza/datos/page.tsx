import type { Metadata } from "next";
import { IconoPixel } from "@/components/naturaleza/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/iconosPixel";
import { Caja, Chip, Fecha, Tablero } from "@/components/naturaleza/app/ui";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { CONJUNTOS, type Conjunto } from "@/lib/naturaleza-conjuntos";
import { fechaCorta } from "@/lib/naturaleza-datos";

export const metadata: Metadata = {
  title: "Datos para descargar",
  description:
    "Todos los datos de Gobserva Naturaleza en CSV, listos para Excel: alertas de deforestación, minería, áreas protegidas, focos de calor, sanciones y cómo votó el Congreso. Con su fuente, su licencia y cómo citarlos.",
  alternates: { canonical: urlCanonica("naturaleza", "/datos") },
};

export const revalidate = 3600;

const ICONO: Record<Conjunto["tema"], NombreIconoPixel> = { "Territorios indígenas": "lugar", Mar: "satelite", Bosques: "deforestacion", Minería: "mineria", "Áreas protegidas": "areas", "Flora y fauna": "flora", Incendios: "incendios", Sanciones: "quien", "Leyes y Congreso": "normas" };
const ancla = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z]+/g, "-");

/**
 * Datos para descargar (Gobserva Naturaleza, 2026-11-28, el usuario: «debe ser de utilidad para ONG, docencia»): cada
 * conjunto en CSV con qué trae, cuántas filas, sus columnas, su fuente y su licencia, y cómo citar.
 */
export default async function Datos() {
  const base = await baseProducto("naturaleza");
  const temas = [...new Set(CONJUNTOS.map((c) => c.tema))];
  const conFilas = CONJUNTOS.map((c) => ({ c, n: c.filas().length }));
  const total = conFilas.reduce((t, x) => t + x.n, 0);
  const hoy = new Date().toISOString().slice(0, 10);
  return (
    <Tablero
      ruta="/datos"
      base={base}
      icono="fuentes"
      titulo="Datos para descargar"
      bajada="Todo lo que ves en los mapas, en tablas que abre Excel. Sin cuenta y sin pedir permiso."
      cifras={[
        { valor: CONJUNTOS.length, etiqueta: "conjuntos de datos", tono: "acento" },
        { valor: numero(total), etiqueta: "filas en total" },
      ]}
      navTitulo="Temas"
      nav={temas.map((t) => ({ href: `#${ancla(t)}`, texto: t, icono: ICONO[t], cuenta: CONJUNTOS.filter((c) => c.tema === t).length }))}
      pie={<>Los datos son de sus fuentes; Gobserva sólo los ordena. Revisa la licencia de cada conjunto antes de republicar.</>}
    >
      <div className="space-y-5">
        <Caja icono="normas" titulo="Cómo citar" meta="Para un informe, una tesis, una nota o una clase.">
          <p className="rounded-xl bg-paperSoft p-3 font-mono text-meta leading-relaxed text-ink">
            Gobserva Naturaleza ({hoy.slice(0, 4)}). [Nombre del conjunto de datos]. Con datos de [la fuente]. Consultado el {fechaCorta(hoy)} en https://naturaleza.gobserva.cloud/datos
          </p>
          <ul className="mt-3 grid gap-2 text-meta leading-relaxed text-inkSoft sm:grid-cols-3">
            <li className="rounded-xl border border-line p-3">
              <b className="block font-semibold text-ink">Cita siempre la fuente original</b>Geobosques, SERNANP, la NASA o el Congreso hicieron el dato. Va en cada tarjeta.
            </li>
            <li className="rounded-xl border border-line p-3">
              <b className="block font-semibold text-ink">Mira la fecha</b>Cada conjunto dice hasta cuándo llega. Se actualizan cuando la fuente publica.
            </li>
            <li className="rounded-xl border border-line p-3">
              <b className="block font-semibold text-ink">Lee qué mide</b>Una alerta no es una hectárea y un foco de calor no siempre es un incendio.
            </li>
          </ul>
        </Caja>

        <Caja icono="satelite" titulo="Para programas y agentes" meta="Lo mismo en JSON, con CORS abierto. Es la base para conectar un asistente (MCP).">
          <ul className="grid gap-2 text-meta leading-relaxed text-inkSoft sm:grid-cols-2 xl:grid-cols-4">
            <li className="rounded-xl border border-granate/40 bg-granate-50 p-3">
              <b className="block font-semibold text-ink">Servidor MCP</b>
              Veintiuna herramientas para un asistente: buscar, barcos de pesca uno por uno, sus permisos, humedales Ramsar, derechos sobre el territorio, lo último, qué hay en un punto, bosque perdido, el mar y sus barcos, minería y política, series desde 1985, fichas de región, provincia, distrito, área, especie y sancionado, ley, votación y tablas.
              <a href={rutaEn(base, "/mcp")} className="mt-1 block break-all font-mono text-micro text-granate hover:underline">
                naturaleza.gobserva.cloud/mcp
              </a>
            </li>
            <li className="rounded-xl border border-line p-3">
              <b className="block font-semibold text-ink">El catálogo</b>
              Qué conjuntos hay, sus columnas y las leyes con su historia y sus votaciones.
              <a href={rutaEn(base, "/datos/catalogo")} className="mt-1 block break-all font-mono text-micro text-granate hover:underline">
                naturaleza.gobserva.cloud/datos/catalogo
              </a>
            </li>
            <li className="rounded-xl border border-line p-3">
              <b className="block font-semibold text-ink">La API, descrita</b>
              OpenAPI 3.1: las tablas, qué hay en un punto, los barcos y las novedades, listas para un cliente o un cuaderno.
              <a href={rutaEn(base, "/datos/openapi")} className="mt-1 block break-all font-mono text-micro text-granate hover:underline">
                naturaleza.gobserva.cloud/datos/openapi
              </a>
            </li>
            <li className="rounded-xl border border-line p-3">
              <b className="block font-semibold text-ink">Cada tabla</b>
              Agrega formato=json; pagina con limite y desde.
              <a href={rutaEn(base, "/datos/areas-protegidas?formato=json&limite=5")} className="mt-1 block break-all font-mono text-micro text-granate hover:underline">
                /datos/areas-protegidas?formato=json&limite=5
              </a>
            </li>
          </ul>
        </Caja>

        {temas.map((t) => (
          <Caja key={t} id={ancla(t)} icono={ICONO[t]} titulo={t} meta={`${conFilas.filter((x) => x.c.tema === t).length} conjuntos`} className="scroll-mt-24">
            <ul className="grid gap-3 xl:grid-cols-2">
              {conFilas
                .filter((x) => x.c.tema === t)
                .map(({ c, n }) => (
                  <li key={c.clave} className="flex min-w-0 flex-col rounded-xl border border-line bg-paperSoft p-4">
                    <h3 className="font-display text-cuerpo font-bold leading-snug text-ink">{c.titulo}</h3>
                    <p className="mt-1 text-meta leading-relaxed text-inkSoft">{c.que}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <Chip tono="acento">{numero(n)} filas</Chip>
                      <Chip>{c.columnas.length} columnas</Chip>
                      {c.fecha ? <Fecha>{fechaCorta(c.fecha)}</Fecha> : null}
                    </div>
                    <p className="mt-2.5 break-words font-mono text-micro leading-relaxed text-mute">{c.columnas.join(", ")}</p>
                    <p className="mt-2 text-micro leading-relaxed text-inkSoft">
                      Fuente: {c.fuente}. Licencia: {c.licencia}.
                    </p>
                    {/* Descarga directa: un enlace normal (no navegación de la app). */}
                    <a
                      href={rutaEn(base, `/datos/${c.clave}`)}
                      download
                      className="nat-boton mt-3.5 inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl bg-granate px-4 text-dato font-bold text-paper"
                    >
                      Descargar CSV <IconoPixel nombre="flecha" tamano={11} className="rotate-90" />
                    </a>
                  </li>
                ))}
            </ul>
          </Caja>
        ))}
      </div>
    </Tablero>
  );
}
