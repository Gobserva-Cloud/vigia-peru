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
import { fichasBarcos, nombreBandera } from "@/lib/naturaleza/mar";
import { permisoDe } from "@/lib/naturaleza/permisos";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "La flota: los barcos de pesca que operan dentro y junto a las 200 millas del Perú",
  description: "Los barcos de pesca con ficha, uno por uno: bandera, horas de pesca dentro y fuera de las 200 millas, encuentros, vacíos de señal y si tienen permiso del Perú.",
  alternates: { canonical: urlCanonica("naturaleza", "/mar/flota") },
};

export const revalidate = 86400;

const POR_PAGINA = 12;
const ORDENES = [
  { clave: "horas", texto: "Más horas de pesca" },
  { clave: "dentro", texto: "Más horas dentro" },
  { clave: "vacios", texto: "Más vacíos de señal" },
  { clave: "encuentros", texto: "Más encuentros" },
] as const;

/** La flota (v2): una tarjeta por barco con ficha; se filtra por bandera, se ordena y se pagina de a doce. */
export default async function PaginaFlota(props: { searchParams?: Promise<{ bandera?: string; orden?: string; pagina?: string }> }) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const todos = fichasBarcos.fichas;
  const cuenta = new Map<string, number>();
  for (const f of todos) cuenta.set(f.bandera ?? "SIN", (cuenta.get(f.bandera ?? "SIN") ?? 0) + 1);
  const banderas = [...cuenta.entries()].sort((a, b) => b[1] - a[1]);
  const bandera = cuenta.has(searchParams?.bandera ?? "") ? (searchParams!.bandera as string) : null;
  const orden = ORDENES.find((o) => o.clave === searchParams?.orden)?.clave ?? "horas";
  const horas = (f: (typeof todos)[number]) => f.horas_dentro + f.horas_franja;
  const lista = todos
    .filter((f) => !bandera || (f.bandera ?? "SIN") === bandera)
    .sort((a, b) => (orden === "dentro" ? b.horas_dentro - a.horas_dentro : orden === "vacios" ? b.apagones.total - a.apagones.total : orden === "encuentros" ? b.encuentros.total - a.encuentros.total : 0) || horas(b) - horas(a));
  const paginas = Math.max(1, Math.ceil(lista.length / POR_PAGINA));
  const pagina = Math.min(paginas, Math.max(1, Number.parseInt(searchParams?.pagina ?? "1", 10) || 1));
  const visibles = lista.slice((pagina - 1) * POR_PAGINA, pagina * POR_PAGINA);
  const ruta = (pg: number, b: string | null = bandera, o: string = orden) => {
    const q = [b ? `bandera=${b}` : "", o !== "horas" ? `orden=${o}` : "", pg > 1 ? `pagina=${pg}` : ""].filter(Boolean).join("&");
    return rutaEn(base, `/mar/flota${q ? `?${q}` : ""}`);
  };
  const pildora = (activa: boolean) => cn("nat-boton inline-flex min-h-10 items-center gap-1.5 rounded-xl border px-3 text-meta font-semibold", activa ? "border-granate bg-granate text-paper" : "border-line bg-paperSoft text-ink hover:border-granate/60");
  const dentro = todos.filter((f) => f.zonas.includes("dentro")).length;

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "El mar", href: rutaEn(base, "/mar") }, { etiqueta: "La flota" }]} />
      <RecordarVista />
      <header className="mt-4 rounded-2xl border border-line bg-paper p-4 sm:p-6">
        <Chip tono="acento">El mar</Chip>
        <h1 className="mt-2.5 font-display text-titulo font-bold leading-tight tracking-[-0.025em] text-ink sm:text-portada">La flota, barco por barco</h1>
        <p className="mt-2 max-w-[66ch] text-destacado leading-relaxed text-inkSoft">Los {numero(todos.length)} barcos de pesca con ficha: los de otra bandera que pescaron dentro de las 200 millas, los peruanos con más horas y los que más pescaron justo afuera.</p>
        <nav aria-label="Bandera" className="mt-4 flex flex-wrap gap-1.5">
          <Link href={ruta(1, null)} aria-current={!bandera ? "page" : undefined} className={pildora(!bandera)}>
            Todas <span className="font-mono opacity-70">{todos.length}</span>
          </Link>
          {/* recorte: las seis banderas con más barcos. */}
          {banderas.slice(0, 6).map(([c, n]) => (
            <Link key={c} href={ruta(1, c)} aria-current={bandera === c ? "page" : undefined} className={pildora(bandera === c)}>
              {nombreBandera(c)} <span className="font-mono opacity-70">{n}</span>
            </Link>
          ))}
        </nav>
        <nav aria-label="Orden" className="mt-2 flex flex-wrap gap-1.5">
          {ORDENES.map((o) => (
            <Link key={o.clave} href={ruta(1, bandera, o.clave)} aria-current={orden === o.clave ? "page" : undefined} className={pildora(orden === o.clave)}>
              {o.texto}
            </Link>
          ))}
        </nav>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CifraCaja icono="satelite" tono="acento" valor={numero(todos.length)} etiqueta="barcos con página propia" />
        <CifraCaja icono="lugar" tono="fuego" valor={numero(dentro)} etiqueta="pescaron dentro de las 200 millas" />
        <CifraCaja icono="alerta" valor={numero(todos.filter((f) => f.apagones.total).length)} etiqueta="tuvieron vacíos de más de 12 horas en su señal" />
        <CifraCaja icono="quien" valor={numero(todos.filter((f) => f.encuentros.total).length)} etiqueta="se encontraron con otro barco en altamar" />
      </div>

      <ol className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3" start={(pagina - 1) * POR_PAGINA + 1}>
        {visibles.map((f) => {
          const p = f.bandera !== "PER" && f.zonas.includes("dentro") ? permisoDe(f.mmsi, f.nombre) : null;
          const tiene = p?.resoluciones.some((r) => r.tipo === "otorga" || r.tipo === "renueva");
          return (
            <li key={f.id} className="min-w-0">
              <Link href={rutaEn(base, `/mar/barcos/${f.id}`)} className="nat-boton group flex h-full min-w-0 flex-col rounded-2xl border border-line bg-paper p-4 hover:border-granate/60">
                <span className="flex flex-wrap gap-1.5">
                  <Chip tono="neutro">{nombreBandera(f.bandera ?? "SIN")}</Chip>
                  {f.zonas.includes("dentro") ? <Chip tono={f.bandera === "PER" ? "acento" : "fuego"}>Pescó dentro</Chip> : <Chip tono="oro">Sólo afuera</Chip>}
                  {p ? <Chip tono={tiene ? "acento" : "oro"}>{tiene ? "Con permiso de PRODUCE" : "Sin resolución hallada"}</Chip> : null}
                </span>
                <span className="mt-2 block truncate font-display text-bloque font-bold leading-tight text-ink group-hover:text-granate">{f.nombre ?? "Barco sin nombre en su señal"}</span>
                <span className="mt-0.5 block truncate text-micro text-inkSoft">{f.arte ?? "Arte de pesca sin dato"}</span>
                <span className="mt-3 grid grid-cols-3 gap-1.5 text-center">
                  {(
                    [
                      [numero(f.horas_dentro), "h dentro"],
                      [numero(f.horas_franja), "h afuera"],
                      [numero(f.apagones.total), "vacíos"],
                    ] as const
                  ).map(([v, e]) => (
                    <span key={e} className="rounded-lg border border-line bg-paperSoft px-1 py-1.5">
                      <b className="block font-display text-dato font-bold tabular-nums text-ink">{v}</b>
                      <span className="block text-micro text-inkSoft">{e}</span>
                    </span>
                  ))}
                </span>
                <span className="mt-auto inline-flex items-center gap-1.5 pt-3 text-meta font-semibold text-granate">
                  Ver su año en el mapa <IconoPixel nombre="flecha" tamano={11} className="transition-transform group-hover:translate-x-1" />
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

      <p className="mt-4 rounded-2xl border border-line bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">Sólo salen los barcos que transmiten su posición. La pesca es aparente: la estima un modelo. Pescar fuera de las 200 millas es legal. Aquí no hay dueños ni armadores.</p>
      <FuenteDato className="mt-2" nombre={`${fichasBarcos.fuente.nombre}. Powered by Global Fishing Watch, licencia CC BY-NC`} url={fichasBarcos.fuente.url} fecha={fichasBarcos.consultado} />
    </div>
  );
}
