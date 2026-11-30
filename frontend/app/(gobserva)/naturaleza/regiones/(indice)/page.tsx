import type { Metadata } from "next";
import Link from "next/link";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { MapaRegiones } from "@/components/naturaleza/apps/MapaRegiones";
import { Caja, Tablero } from "@/components/naturaleza/piezas/ui";
import { hectareas } from "@/components/naturaleza/marco/comun";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { alertas } from "@/lib/naturaleza/datos";
import { DEPARTAMENTOS, regiones } from "@/lib/naturaleza/regiones";

export const metadata: Metadata = {
  title: "Las regiones del Perú",
  description:
    "Cada región del Perú en una ficha: sus alertas de pérdida de bosque, la minería que ve el satélite, sus focos de calor, sus áreas protegidas y las sanciones ambientales.",
  alternates: { canonical: urlCanonica("naturaleza", "/regiones") },
};

export const revalidate = 3600;

type Orden = "alertas" | "mineria" | "focos" | "areas";
const ORDENES: { clave: Orden; texto: string; icono: "deforestacion" | "mineria" | "incendios" | "areas" }[] = [
  { clave: "alertas", texto: "Por alertas de bosque", icono: "deforestacion" },
  { clave: "mineria", texto: "Por minería", icono: "mineria" },
  { clave: "focos", texto: "Por focos de calor", icono: "incendios" },
  { clave: "areas", texto: "Por áreas protegidas", icono: "areas" },
];

/**
 * Las regiones (Gobserva Naturaleza, 2026-11-28): el eje común del sitio. Cada sección corta el país a su manera; aquí
 * todo se junta por departamento, con el mapa para elegir y una lista que se ordena por tema.
 */
export default async function Regiones(props: { searchParams?: Promise<{ orden?: string }> }) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const orden: Orden = ORDENES.some((o) => o.clave === searchParams?.orden) ? (searchParams!.orden as Orden) : "alertas";
  const valor = (r: ReturnType<typeof regiones>[number]) => (orden === "alertas" ? r.alertas : orden === "mineria" ? r.mineriaHa : orden === "focos" ? r.focos7d : r.areas.length);
  const lista = [...regiones()].sort((a, b) => valor(b) - valor(a) || a.nombre.localeCompare(b.nombre));
  const max = Math.max(1, ...lista.map(valor));
  const valores = Object.fromEntries(lista.map((r) => [r.ubigeo, Math.sqrt(valor(r) / max)]));
  const texto = (r: (typeof lista)[number]) =>
    orden === "alertas" ? `${numero(r.alertas)} alertas` : orden === "mineria" ? hectareas(r.mineriaHa) : orden === "focos" ? `${numero(r.focos7d)} focos` : `${numero(r.areas.length)} áreas`;

  return (
    <Tablero
      icono="lugar"
      titulo="Regiones"
      bajada="Todo lo que sabemos de cada región, en una sola ficha."
      cifras={[
        { valor: 25, etiqueta: "regiones", tono: "acento" },
        { valor: numero(lista.filter((r) => r.alertas > 0).length), etiqueta: `con alertas de bosque en ${alertas.anio.anio}` },
      ]}
      navTitulo="Ordenar"
      nav={ORDENES.map((o) => ({ href: rutaEn(base, o.clave === "alertas" ? "/regiones" : `/regiones?orden=${o.clave}`), texto: o.texto, icono: o.icono, activa: o.clave === orden }))}
      lateral={
        <div className="space-y-2">
          <Link href={rutaEn(base, "/regiones/comparar")} className="nat-boton flex min-h-11 items-center justify-between gap-2 rounded-xl bg-granate px-3 text-meta font-semibold text-paper">
            Comparar dos regiones <IconoPixel nombre="flecha" tamano={11} />
          </Link>
          <Link href={rutaEn(base, "/distritos")} className="nat-boton flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
            Buscar un distrito <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
          </Link>
          <Link href={rutaEn(base, "/deforestacion/hectareas")} className="nat-boton flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
            Bosque perdido en hectáreas <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
          </Link>
        </div>
      }
      pie={<>Geobosques, Amazon Mining Watch, NASA FIRMS y SERNANP. Un área protegida que cruza dos regiones cuenta en las dos.</>}
    >
      <div className="grid gap-5 xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <Caja icono="lugar" titulo="Elige en el mapa" meta={`Más oscuro, ${orden === "alertas" ? "más alertas de bosque" : orden === "mineria" ? "más minería" : orden === "focos" ? "más focos de calor" : "más áreas protegidas"}.`}>
          <MapaRegiones base={base} valores={valores} nombres={DEPARTAMENTOS} className="mx-auto h-[26rem] w-auto max-w-full xl:h-[34rem]" />
        </Caja>
        <Caja icono={ORDENES.find((o) => o.clave === orden)!.icono} titulo={ORDENES.find((o) => o.clave === orden)!.texto.replace("Por ", "Las 25, por ")} cuerpo="p-2">
          <ol>
            {lista.map((r, i) => (
              <li key={r.ubigeo}>
                <Link href={rutaEn(base, `/regiones/${r.ubigeo}`)} className="group flex min-h-12 items-center gap-3 rounded-xl px-3 py-2 hover:bg-paperSoft">
                  <span className="w-6 shrink-0 text-right font-mono text-micro text-mute">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-dato font-semibold text-ink group-hover:text-granate">{r.nombre}</span>
                    <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-sm bg-paperDeep">
                      <span className="block h-full bg-[rgb(var(--nat-perdida-2))]" style={{ width: `${valor(r) ? Math.max(2, (valor(r) / max) * 100) : 0}%` }} />
                    </span>
                  </span>
                  <span className="shrink-0 text-right font-mono text-rotulo tabular-nums text-ink">{valor(r) ? texto(r) : "Sin registro"}</span>
                  <IconoPixel nombre="flecha" tamano={11} className="shrink-0 text-mute group-hover:text-granate" />
                </Link>
              </li>
            ))}
          </ol>
        </Caja>
      </div>
    </Tablero>
  );
}
