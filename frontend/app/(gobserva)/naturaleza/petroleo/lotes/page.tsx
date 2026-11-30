import type { Metadata } from "next";
import Link from "next/link";
import { Migas } from "@/components/patrones/Migas";
import { FormaMapa } from "@/components/naturaleza/fichas/FormaMapa";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { Chip, CifraCaja } from "@/components/naturaleza/piezas/ui";
import { RecordarVista } from "@/components/naturaleza/piezas/Volver";
import { FuenteDato, hectareas } from "@/components/naturaleza/marco/comun";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { etapa, petroleo } from "@/lib/naturaleza/petroleo";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Los lotes de petróleo y gas del Perú, uno por uno",
  description: "Cada lote con contrato: quién lo opera, en qué etapa está, cuánto mide y cuántas comunidades y áreas protegidas tiene adentro.",
  alternates: { canonical: urlCanonica("naturaleza", "/petroleo/lotes") },
};

export const revalidate = 86400;

const ORDENES = [
  { clave: "comunidades", texto: "Más comunidades adentro" },
  { clave: "grandes", texto: "Los más grandes" },
  { clave: "areas", texto: "Sobre áreas protegidas" },
] as const;
const POR_PAGINA = 12;

/** Todos los lotes (v2): una tarjeta por lote con su forma, ordenadas por lo que se elija y paginadas de a doce. */
export default async function PaginaLotes(props: { searchParams?: Promise<{ orden?: string; pagina?: string }> }) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const orden = ORDENES.find((o) => o.clave === searchParams?.orden)?.clave ?? "comunidades";
  const lista = [...petroleo.lotes]
    .filter((l) => orden !== "areas" || l.areas.length > 0)
    .sort((a, b) => (orden === "grandes" ? b.ha - a.ha : orden === "areas" ? b.areas.length - a.areas.length || b.ha - a.ha : b.nativas + b.campesinas - (a.nativas + a.campesinas) || b.ha - a.ha));
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const pagina = Math.min(paginas, Math.max(1, Number.parseInt(searchParams?.pagina ?? "1", 10) || 1));
  const visibles = lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const ruta = (pg: number, o: string = orden) => rutaEn(base, `/petroleo/lotes?orden=${o}${pg > 1 ? `&pagina=${pg}` : ""}`);
  const pildora = (activa: boolean) => cn("nat-boton inline-flex min-h-10 items-center rounded-xl border px-3 text-meta font-semibold", activa ? "border-granate bg-granate text-paper" : "border-line bg-paperSoft text-ink hover:border-granate/60");
  const operadores = new Set(petroleo.lotes.map((l) => l.operador).filter(Boolean)).size;

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Petróleo y gas", href: rutaEn(base, "/petroleo") }, { etiqueta: "Todos los lotes" }]} />
      <RecordarVista />
      <header className="mt-4 rounded-2xl border border-line bg-paper p-4 sm:p-6">
        <Chip tono="acento">Petróleo y gas</Chip>
        <h1 className="mt-2.5 font-display text-titulo font-bold leading-tight tracking-[-0.025em] text-ink sm:text-portada">Los lotes, uno por uno</h1>
        <p className="mt-2 max-w-[66ch] text-destacado leading-relaxed text-inkSoft">Cada lote con contrato para explorar o sacar petróleo o gas. Toca uno para ver su contrato, lo que tiene adentro y su imagen de satélite.</p>
        <nav aria-label="Orden" className="mt-4 flex flex-wrap gap-1.5">
          {ORDENES.map((o) => (
            <Link key={o.clave} href={ruta(1, o.clave)} aria-current={orden === o.clave ? "page" : undefined} className={pildora(orden === o.clave)}>
              {o.texto}
            </Link>
          ))}
        </nav>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CifraCaja icono="satelite" tono="acento" valor={numero(petroleo.lotes.length)} etiqueta="lotes con contrato" />
        <CifraCaja icono="quien" valor={numero(operadores)} etiqueta="empresas operadoras" />
        <CifraCaja icono="lugar" tono="oro" valor={numero(petroleo.lotes.filter((l) => l.nativas + l.campesinas > 0).length)} etiqueta="tienen comunidades indígenas adentro" />
        <CifraCaja icono="areas" tono="oro" valor={numero(petroleo.lotes.filter((l) => l.areas.length).length)} etiqueta="se cruzan con un área protegida" />
      </div>

      <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" start={(pagina - 1) * POR_PAGINA + 1}>
        {visibles.map((l) => {
          const com = l.nativas + l.campesinas;
          return (
            <li key={l.lote} className="min-w-0">
              <Link href={rutaEn(base, `/petroleo/lotes/${encodeURIComponent(l.lote)}`)} className="nat-boton group flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-line bg-paper hover:border-granate/60">
                <FormaMapa anillos={l.anillos} minimo={4} descripcion={`El límite del lote ${l.lote}`} className="aspect-[2/1] w-full border-b border-line" />
                <span className="flex min-w-0 flex-1 flex-col p-3.5">
                  <span className="flex flex-wrap gap-1.5">
                    {l.contrato ? <Chip tono={/explot/i.test(l.contrato) ? "oro" : "neutro"}>{etapa(l.contrato)}</Chip> : null}
                    {com ? (
                      <Chip tono="fuego">
                        {numero(com)} {com === 1 ? "comunidad" : "comunidades"}
                      </Chip>
                    ) : null}
                    {l.areas.length ? (
                      <Chip tono="oro">
                        {l.areas.length} {l.areas.length === 1 ? "área" : "áreas"}
                      </Chip>
                    ) : null}
                  </span>
                  <span className="mt-2 block font-display text-bloque font-bold leading-tight text-ink group-hover:text-granate">Lote {l.lote}</span>
                  <span className="mt-0.5 block truncate text-micro text-inkSoft">{l.operador ?? "Sin operador en el registro"}</span>
                  <span className="mt-auto flex items-center justify-between gap-2 pt-2 text-meta text-inkSoft">
                    <span className="font-mono tabular-nums">{hectareas(l.ha)}</span>
                    <IconoPixel nombre="flecha" tamano={12} className="text-granate" />
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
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

      <p className="mt-4 rounded-2xl border border-line bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">Tener un lote no es contaminar: un lote no tiene pozos en toda su superficie. El cruce dice dónde coinciden un contrato y un territorio.</p>
      <FuenteDato className="mt-2" nombre={petroleo.fuente.nombre} url={petroleo.fuente.url} fecha={petroleo.consultado} />
    </div>
  );
}
