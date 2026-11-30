import type { Metadata } from "next";
import Link from "next/link";
import { Migas } from "@/components/patrones/Migas";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { Chip, CifraCaja } from "@/components/naturaleza/piezas/ui";
import { RecordarVista } from "@/components/naturaleza/piezas/Volver";
import { FuenteDato } from "@/components/naturaleza/marco/comun";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { fichasBarcos } from "@/lib/naturaleza/mar";
import { puertos } from "@/lib/naturaleza/puertos";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Puertos a los que entran los barcos de pesca que operan frente al Perú",
  description: "Los puertos del Perú y de otros países a los que entraron los barcos de pesca con ficha en doce meses: cuántas visitas, cuántos barcos y de qué banderas.",
  alternates: { canonical: urlCanonica("naturaleza", "/mar/puertos") },
};

export const revalidate = 86400;

const POR_PAGINA = 12;
const titulo = (t: string) => t.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());

/** Los puertos (v2): una tarjeta por puerto, de más a menos visitas; se filtra por país y se pagina de a doce. */
export default async function PaginaPuertos(props: { searchParams?: Promise<{ pais?: string; pagina?: string }> }) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const todos = puertos();
  const paises = [...new Map(todos.map((p) => [p.pais ?? "SIN", p.paisNombre ?? "Sin país"])).entries()].map(([codigo, nombre]) => ({ codigo, nombre, n: todos.filter((p) => (p.pais ?? "SIN") === codigo).length })).sort((a, b) => b.n - a.n);
  const pais = paises.some((x) => x.codigo === searchParams?.pais) ? (searchParams!.pais as string) : null;
  const lista = todos.filter((p) => !pais || (p.pais ?? "SIN") === pais);
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const pagina = Math.min(paginas, Math.max(1, Number.parseInt(searchParams?.pagina ?? "1", 10) || 1));
  const visibles = lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const max = Math.max(1, todos[0]?.visitas ?? 1);
  const ruta = (pg: number, p: string | null = pais) => rutaEn(base, `/mar/puertos${p || pg > 1 ? "?" : ""}${p ? `pais=${p}` : ""}${p && pg > 1 ? "&" : ""}${pg > 1 ? `pagina=${pg}` : ""}`);
  const pildora = (activa: boolean) => cn("nat-boton inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-meta font-semibold", activa ? "border-granate bg-granate text-paper" : "border-line bg-paperSoft text-ink hover:border-granate/60");

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "El mar", href: rutaEn(base, "/mar") }, { etiqueta: "Puertos" }]} />
      <RecordarVista />
      <header className="mt-4 rounded-2xl border border-line bg-paper p-4 sm:p-6">
        <Chip tono="acento">El mar</Chip>
        <h1 className="mt-2.5 font-display text-titulo font-bold leading-tight tracking-[-0.025em] text-ink sm:text-portada">A qué puertos entran</h1>
        <p className="mt-2 max-w-[66ch] text-destacado leading-relaxed text-inkSoft">Los puertos que tocaron en doce meses los {numero(fichasBarcos.fichas.length)} barcos de pesca con ficha. Toca uno para ver qué barcos entran, de qué bandera y en qué meses.</p>
        <nav aria-label="País" className="mt-4 flex flex-wrap gap-1.5">
          <Link href={ruta(1, null)} aria-current={!pais ? "page" : undefined} className={pildora(!pais)}>
            Todos <span className="font-mono opacity-70">{todos.length}</span>
          </Link>
          {/* recorte: los seis países con más puertos. */}
          {paises.slice(0, 6).map((x) => (
            <Link key={x.codigo} href={ruta(1, x.codigo)} aria-current={pais === x.codigo ? "page" : undefined} className={pildora(pais === x.codigo)}>
              {x.nombre} <span className="font-mono opacity-70">{x.n}</span>
            </Link>
          ))}
        </nav>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CifraCaja icono="lugar" tono="acento" valor={numero(todos.length)} etiqueta="puertos tocados por los barcos con ficha" />
        <CifraCaja icono="satelite" valor={numero(todos.reduce((s, p) => s + p.visitas, 0))} etiqueta="visitas a puerto en doce meses" />
        <CifraCaja icono="quien" valor={numero(todos.filter((p) => p.pais === "PER").length)} etiqueta="de esos puertos están en el Perú" />
        <CifraCaja icono="explorar" tono="oro" valor={numero(paises.length)} etiqueta="países con algún puerto en la lista" />
      </div>

      <ol className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3" start={(pagina - 1) * POR_PAGINA + 1}>
        {visibles.map((p) => (
          <li key={p.id} className="min-w-0">
            <Link href={rutaEn(base, `/mar/puertos/${p.id}`)} className="nat-boton group flex h-full min-w-0 flex-col rounded-2xl border border-line bg-paper p-4 hover:border-granate/60">
              <span className="flex items-start justify-between gap-3">
                <span className="min-w-0">
                  <span className="block truncate font-display text-bloque font-bold leading-tight text-ink group-hover:text-granate">{titulo(p.nombre)}</span>
                  <span className="mt-0.5 block text-micro text-inkSoft">{p.paisNombre ?? "País sin dato"}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block font-display text-bloque font-bold leading-none tabular-nums text-ink">{numero(p.visitas)}</span>
                  <span className="text-micro text-inkSoft">{p.visitas === 1 ? "visita" : "visitas"}</span>
                </span>
              </span>
              <span aria-hidden className="mt-3 block h-2 overflow-hidden rounded-sm bg-paperDeep">
                <span className="block h-full bg-granate" style={{ width: `${Math.max(1.5, (p.visitas / max) * 100)}%` }} />
              </span>
              <span className="mt-2 flex flex-wrap gap-1.5">
                <Chip tono="neutro">
                  {numero(p.barcos.length)} {p.barcos.length === 1 ? "barco" : "barcos"}
                </Chip>
                {/* recorte: las dos banderas con más visitas. */}
                {p.banderas.slice(0, 2).map((b) => (
                  <Chip key={b.bandera} tono={b.bandera === p.pais ? "acento" : "oro"}>
                    {b.nombre}
                  </Chip>
                ))}
              </span>
              <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-meta font-semibold text-granate">
                Ver el puerto <IconoPixel nombre="flecha" tamano={11} className="transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          </li>
        ))}
      </ol>

      {paginas > 1 ? (
        <nav aria-label="Páginas" className="mt-4 flex items-center justify-between gap-3">
          {pagina > 1 ? (
            <Link href={ruta(pagina - 1)} className={pildora(false)}>
              Anteriores
            </Link>
          ) : (
            <span />
          )}
          <span className="font-mono text-micro text-inkSoft">
            {(pagina - 1) * POR_PAGINA + 1} a {Math.min(lista.length, pagina * POR_PAGINA)} de {lista.length}
          </span>
          {pagina < paginas ? (
            <Link href={ruta(pagina + 1)} className={pildora(false)}>
              Siguientes
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}

      <p className="mt-4 rounded-2xl border border-line bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">Es una muestra: sólo cuentan los barcos con ficha y hasta cien visitas de cada uno. El lugar de cada puerto es el promedio de dónde fondearon.</p>
      <FuenteDato className="mt-2" nombre={`${fichasBarcos.fuente.nombre}. Powered by Global Fishing Watch, licencia CC BY-NC`} url={fichasBarcos.fuente.url} fecha={fichasBarcos.consultado} />
    </div>
  );
}
