import type { Metadata } from "next";
import Link from "next/link";
import { Migas } from "@/components/patrones/Migas";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { Chip } from "@/components/naturaleza/piezas/ui";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { fechaCorta } from "@/lib/naturaleza/datos";
import { NOVEDADES_SITIO } from "@/lib/naturaleza/novedades-sitio";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Qué hay de nuevo en Gobserva Naturaleza",
  description: "Lo que el sitio sumó: mapas, datos y herramientas nuevas para vigilar el bosque, el mar, la minería y los territorios del Perú.",
  alternates: { canonical: urlCanonica("naturaleza", "/novedades") },
};

export const revalidate = 86400;

const TEMAS = ["Todo", ...new Set(NOVEDADES_SITIO.map((n) => n.tema))];

/** «Qué hay de nuevo» (v2): lo que el sitio sumó, en tarjetas que llevan a verlo; se filtra por tema. */
export default async function PaginaNovedades(props: { searchParams?: Promise<{ tema?: string }> }) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const tema = TEMAS.includes(searchParams?.tema ?? "") ? (searchParams!.tema as string) : "Todo";
  const lista = NOVEDADES_SITIO.filter((n) => tema === "Todo" || n.tema === tema);
  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Qué hay de nuevo" }]} />
      <header className="mt-4 rounded-2xl border border-line bg-paper p-4 sm:p-6">
        <h1 className="font-display text-titulo font-bold leading-tight tracking-[-0.025em] text-ink sm:text-portada">Qué hay de nuevo</h1>
        <p className="mt-2 max-w-[62ch] text-destacado leading-relaxed text-inkSoft">Lo que ahora puedes hacer en el sitio y antes no. La última vez se sumó algo el {fechaCorta(NOVEDADES_SITIO[0].fecha)}.</p>
        <nav aria-label="Tema" className="mt-4 flex flex-wrap gap-1.5">
          {TEMAS.map((t) => (
            <Link key={t} href={rutaEn(base, t === "Todo" ? "/novedades" : `/novedades?tema=${encodeURIComponent(t)}`)} aria-current={t === tema ? "page" : undefined} className={cn("nat-boton inline-flex min-h-10 items-center rounded-xl border px-3 text-meta font-semibold", t === tema ? "border-granate bg-granate text-paper" : "border-line bg-paperSoft text-ink hover:border-granate/60")}>
              {t}
            </Link>
          ))}
        </nav>
      </header>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {lista.map((n) => (
          <li key={n.titulo}>
            <Link href={rutaEn(base, n.ruta)} className="nat-boton group flex h-full flex-col rounded-2xl border border-line bg-paper p-4 hover:border-granate/60">
              <span className="flex items-center gap-2.5">
                <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-granate-50 text-granate">
                  <IconoPixel nombre={n.icono} tamano={18} />
                </span>
                <span className="flex min-w-0 flex-wrap items-center gap-1.5">
                  <Chip tono="acento">{n.tema}</Chip>
                  <span className="font-mono text-micro text-mute">{fechaCorta(n.fecha)}</span>
                </span>
              </span>
              <span className="mt-3 block font-display text-bloque font-bold leading-tight text-ink group-hover:text-granate">{n.titulo}</span>
              <span className="mt-1.5 block text-meta leading-relaxed text-inkSoft">{n.texto}</span>
              <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-meta font-semibold text-granate">
                {n.enlace} <IconoPixel nombre="flecha" tamano={11} className="transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
