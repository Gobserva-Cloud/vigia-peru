import type { Metadata } from "next";
import siluetaJson from "@/data/naturaleza/silueta.json";
import Link from "next/link";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { MapaRegiones } from "@/components/naturaleza/apps/MapaRegiones";
import { Caja, Chip, Tablero } from "@/components/naturaleza/piezas/ui";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { alertas, diaMes } from "@/lib/naturaleza/datos";
import { distritos } from "@/lib/naturaleza/distritos";
import { DEPARTAMENTOS } from "@/lib/naturaleza/regiones";

export const metadata: Metadata = {
  title: "Distritos con alertas de pérdida de bosque",
  description: "Los distritos del Perú donde el satélite marcó alertas de pérdida de bosque este año: busca el tuyo por nombre o por región y abre su ficha con lo que hay alrededor.",
  alternates: { canonical: urlCanonica("naturaleza", "/distritos") },
};

export const revalidate = 3600;

const silueta = siluetaJson as unknown as { oeste: number; norte: number; escala: number };
const POR_PAGINA = 10;
const limpia = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();

/**
 * Los distritos (Gobserva Naturaleza, 2026-11-28): el índice de las fichas por distrito. Se busca por nombre o provincia,
 * se filtra por región y la lista va de diez en diez; el mapa pinta cada distrito de la lista filtrada como un cuadro.
 */
export default async function Distritos(
  props: { searchParams?: Promise<{ q?: string; region?: string; pagina?: string }> }
) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const todos = distritos();
  const q = (searchParams?.q ?? "").slice(0, 60);
  const region = /^\d{2}$/.test(searchParams?.region ?? "") && todos.some((d) => d.ubigeoRegion === searchParams!.region) ? searchParams!.region! : "";
  const filtrados = todos.filter((d) => (!region || d.ubigeoRegion === region) && (!q || limpia(`${d.nombre} ${d.provincia ?? ""}`).includes(limpia(q))));
  const paginas = Math.max(1, Math.ceil(filtrados.length / POR_PAGINA));
  const pagina = Math.min(paginas, Math.max(1, Number.parseInt(searchParams?.pagina ?? "1", 10) || 1));
  const lista = filtrados.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const max = Math.max(1, ...filtrados.map((d) => d.alertas));
  const conRegion = [...new Set(todos.map((d) => d.ubigeoRegion))].sort((a, b) => DEPARTAMENTOS[a].localeCompare(DEPARTAMENTOS[b]));
  const cuenta = (u: string) => todos.filter((d) => d.ubigeoRegion === u).length;
  const enlace = (p: number) => {
    const s = new URLSearchParams();
    if (q) s.set("q", q);
    if (region) s.set("region", region);
    if (p > 1) s.set("pagina", String(p));
    const t = s.toString();
    return rutaEn(base, `/distritos${t ? `?${t}` : ""}`);
  };
  const diez = todos.slice(0, 10).reduce((s, d) => s + d.alertas, 0);
  const total = todos.reduce((s, d) => s + d.alertas, 0);

  return (
    <Tablero
      icono="lugar"
      titulo="Distritos"
      bajada={`Donde el satélite marcó pérdida de bosque en ${alertas.anio.anio}.`}
      cifras={[
        { valor: numero(todos.length), etiqueta: "distritos con alertas", tono: "acento" },
        { valor: `${Math.round((diez / Math.max(1, total)) * 100)} %`, etiqueta: "de las alertas, en sólo diez distritos", tono: "perdida" },
      ]}
      lateral={
        <form method="get" action={rutaEn(base, "/distritos")} className="space-y-2">
          <label className="block">
            <span className="mb-1 block px-1 text-micro font-semibold text-inkSoft">Busca tu distrito</span>
            <input type="search" name="q" defaultValue={q} placeholder="Nombre o provincia" maxLength={60} className="min-h-11 w-full rounded-xl border border-line bg-paper px-3 text-dato text-ink placeholder:text-mute" />
          </label>
          <label className="block">
            <span className="mb-1 block px-1 text-micro font-semibold text-inkSoft">Región</span>
            <select name="region" defaultValue={region} className="min-h-11 w-full rounded-xl border border-line bg-paper px-3 text-dato text-ink">
              <option value="">Todas las regiones</option>
              {conRegion.map((u) => (
                <option key={u} value={u}>
                  {DEPARTAMENTOS[u]} ({cuenta(u)})
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="nat-boton inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
            <IconoPixel nombre="explorar" tamano={14} /> Buscar
          </button>
          {q || region ? (
            <Link href={rutaEn(base, "/distritos")} className="inline-flex min-h-10 w-full items-center justify-center rounded-xl border border-line text-meta font-semibold text-ink hover:bg-paperSoft">
              Quitar los filtros
            </Link>
          ) : null}
        </form>
      }
      pie={<>Geobosques, Ministerio del Ambiente. Sólo figuran los distritos con alertas hasta el {diaMes(alertas.anio.hasta)}; una alerta es un punto, no una hectárea.</>}
    >
      <div className="grid gap-5 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <Caja
          icono="deforestacion"
          tono="perdida"
          titulo={region ? `Distritos de ${DEPARTAMENTOS[region]}` : "Todos los distritos"}
          meta={filtrados.length ? `${numero(filtrados.length)} ${filtrados.length === 1 ? "distrito" : "distritos"}${q ? ` con «${q}»` : ""}, por alertas de bosque en ${alertas.anio.anio}. Página ${pagina} de ${paginas}.` : undefined}
          cuerpo="p-2"
        >
          {lista.length ? (
            <ol>
              {lista.map((d) => (
                <li key={d.ubigeo}>
                  <Link href={rutaEn(base, `/distritos/${d.ubigeo}`)} className="group flex min-h-14 items-center gap-3 rounded-xl px-3 py-2 hover:bg-paperSoft">
                    <span className="w-8 shrink-0 text-right font-mono text-micro text-mute">{d.puestoPais}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-dato font-semibold text-ink group-hover:text-granate">{d.nombre}</span>
                      <span className="block truncate text-micro text-inkSoft">{[d.provincia, d.region].filter(Boolean).join(", ")}</span>
                      <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-sm bg-paperDeep">
                        <span className="block h-full bg-[rgb(var(--nat-perdida-2))]" style={{ width: `${Math.max(1.5, (d.alertas / max) * 100)}%` }} />
                      </span>
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block font-mono text-rotulo font-bold tabular-nums text-ink">{numero(d.alertas)}</span>
                      {d.ultima ? <Chip tono="perdida">+{numero(d.ultima)} recientes</Chip> : null}
                    </span>
                    <IconoPixel nombre="flecha" tamano={11} className="shrink-0 text-mute group-hover:text-granate" />
                  </Link>
                </li>
              ))}
            </ol>
          ) : (
            <p className="p-3 text-meta leading-relaxed text-inkSoft">
              Ningún distrito con alertas coincide con «{q}»{region ? ` en ${DEPARTAMENTOS[region]}` : ""}. Si tu distrito no aparece, es que Geobosques no marcó alertas de pérdida de bosque ahí este año: búscalo en el visor satelital.
            </p>
          )}
          {paginas > 1 ? (
            <nav aria-label="Páginas" className="mt-1 flex items-center justify-between gap-2 border-t border-line px-3 pt-2.5">
              {pagina > 1 ? (
                <Link href={enlace(pagina - 1)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
                  <IconoPixel nombre="flecha" tamano={11} className="rotate-180 text-granate" /> Anteriores
                </Link>
              ) : (
                <span />
              )}
              <span className="font-mono text-micro text-inkSoft">
                {pagina} de {paginas}
              </span>
              {pagina < paginas ? (
                <Link href={enlace(pagina + 1)} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
                  Siguientes <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
                </Link>
              ) : (
                <span />
              )}
            </nav>
          ) : null}
        </Caja>

        <Caja icono="lugar" titulo="En el mapa" meta={`Cada cuadro es un distrito de la lista${filtrados.length > 150 ? " (los 150 con más alertas)" : ""}; el tamaño, sus alertas. Toca una región para ver su ficha.`}>
          <MapaRegiones
            base={base}
            elegido={region || undefined}
            nombres={DEPARTAMENTOS}
            // recorte: 150 cuadros como máximo, para que el dibujo siga liviano; la lista los tiene todos.
            puntos={filtrados.slice(0, 150).map((d) => [(d.centro[0] - silueta.oeste) * silueta.escala, (silueta.norte - d.centro[1]) * silueta.escala, 1.5 + Math.sqrt(d.alertas / max) * 4.5])}
            className="mx-auto h-[24rem] w-auto max-w-full xl:h-[30rem]"
          />
        </Caja>
      </div>
    </Tablero>
  );
}
