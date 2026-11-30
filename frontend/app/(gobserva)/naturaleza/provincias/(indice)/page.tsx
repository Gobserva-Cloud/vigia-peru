import type { Metadata } from "next";
import Link from "next/link";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { PieProcedencia } from "@/components/naturaleza/piezas/Cifra";
import { Caja, Tablero } from "@/components/naturaleza/piezas/ui";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { alertas } from "@/lib/naturaleza/datos";
import { provincias } from "@/lib/naturaleza/provincias";
import { DEPARTAMENTOS } from "@/lib/naturaleza/regiones";

export const metadata: Metadata = {
  title: "Provincias con alertas de pérdida de bosque",
  description: "Las provincias del Perú donde el satélite marcó alertas de pérdida de bosque este año, con sus distritos y sus focos de calor.",
  alternates: { canonical: urlCanonica("naturaleza", "/provincias") },
};

export const revalidate = 3600;

const POR_PAGINA = 10;

/** Las provincias (v2, Fase 2): el índice de sus fichas, por alertas de bosque, con filtro por región y de diez en diez. */
export default async function Provincias(props: { searchParams?: Promise<{ region?: string; pagina?: string }> }) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const todas = provincias();
  const region = /^\d{2}$/.test(searchParams?.region ?? "") && todas.some((p) => p.ubigeoRegion === searchParams!.region) ? searchParams!.region! : "";
  const filtradas = region ? todas.filter((p) => p.ubigeoRegion === region) : todas;
  const paginas = Math.max(1, Math.ceil(filtradas.length / POR_PAGINA));
  const pagina = Math.min(paginas, Math.max(1, Number.parseInt(searchParams?.pagina ?? "1", 10) || 1));
  const lista = filtradas.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const max = Math.max(1, ...filtradas.map((p) => p.alertas));
  const conRegion = [...new Set(todas.map((p) => p.ubigeoRegion))].sort((a, b) => DEPARTAMENTOS[a].localeCompare(DEPARTAMENTOS[b]));
  const enlace = (r: string, p: number) => {
    const s = new URLSearchParams();
    if (r) s.set("region", r);
    if (p > 1) s.set("pagina", String(p));
    const t = s.toString();
    return rutaEn(base, `/provincias${t ? `?${t}` : ""}`);
  };

  return (
    <Tablero
      icono="lugar"
      titulo="Provincias"
      bajada={`Las que tienen alertas de pérdida de bosque en ${alertas.anio.anio}.`}
      cifras={[
        { valor: numero(todas.length), etiqueta: "provincias con alertas", tono: "acento" },
        { valor: numero(conRegion.length), etiqueta: "regiones" },
      ]}
      navTitulo="Región"
      nav={[{ href: enlace("", 1), texto: "Todas", icono: "lugar" as const, cuenta: todas.length, activa: !region }, ...conRegion.map((u) => ({ href: enlace(u, 1), texto: DEPARTAMENTOS[u], icono: "lugar" as const, cuenta: todas.filter((p) => p.ubigeoRegion === u).length, activa: u === region }))]}
      pie={<>Cada provincia suma lo de sus distritos con alertas. Una alerta es un punto, no una hectárea.</>}
    >
      <Caja icono="deforestacion" tono="perdida" titulo={region ? `Provincias de ${DEPARTAMENTOS[region]}` : "Todas las provincias"} meta={`${numero(filtradas.length)} provincias, por alertas de bosque. Página ${pagina} de ${paginas}.`} cuerpo="p-2">
        <ol>
          {lista.map((p) => (
            <li key={p.ubigeo}>
              <Link href={rutaEn(base, `/provincias/${p.ubigeo}`)} className="group flex min-h-14 items-center gap-3 rounded-xl px-3 py-2 hover:bg-paperSoft">
                <span className="w-8 shrink-0 text-right font-mono text-micro text-mute">{p.puestoPais}</span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-dato font-semibold text-ink group-hover:text-granate">{p.nombre}</span>
                  <span className="block truncate text-micro text-inkSoft">
                    {p.region}. {numero(p.distritos.length)} {p.distritos.length === 1 ? "distrito" : "distritos"} con alertas
                  </span>
                  <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-sm bg-paperDeep">
                    <span className="block h-full bg-[rgb(var(--nat-perdida-2))]" style={{ width: `${Math.max(1.5, (p.alertas / max) * 100)}%` }} />
                  </span>
                </span>
                <span className="shrink-0 font-mono text-rotulo font-bold tabular-nums text-ink">{numero(p.alertas)}</span>
                <IconoPixel nombre="flecha" tamano={11} className="shrink-0 text-mute group-hover:text-granate" />
              </Link>
            </li>
          ))}
        </ol>
        {paginas > 1 ? (
          <nav aria-label="Páginas" className="mt-1 flex items-center justify-between gap-2 border-t border-line px-3 pt-2.5">
            {pagina > 1 ? (
              <Link href={enlace(region, pagina - 1)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
                <IconoPixel nombre="flecha" tamano={11} className="rotate-180 text-granate" /> Anteriores
              </Link>
            ) : (
              <span />
            )}
            <span className="font-mono text-micro text-inkSoft">
              {pagina} de {paginas}
            </span>
            {pagina < paginas ? (
              <Link href={enlace(region, pagina + 1)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
                Siguientes <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
              </Link>
            ) : (
              <span />
            )}
          </nav>
        ) : null}
        <div className="px-3 pt-2">
          <PieProcedencia clave="alertas" base={base} />
        </div>
      </Caja>
    </Tablero>
  );
}
