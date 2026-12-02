import type { Metadata } from "next";
import Link from "next/link";
import { Search } from "lucide-react";
import { Ayuda, Cifra, EncabezadoPagina, EstadoVacio, FuenteDato, Migas, Pagina } from "@/components/patrones";
import { Paginacion } from "@/components/ui/Paginacion";
import { TarjetaCongresista } from "@/components/congreso/TarjetaCongresista";
import { chipPeriodo, getIndiceCongreso, type PersonaIndice } from "@/lib/congreso";
import { numero } from "@/lib/formato";
import { canonica } from "@/lib/seo";
import { cn, uno } from "@/lib/utils";

export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Congreso",
  description:
    "Las y los congresistas del Perú desde el año 2000, y los senadores y diputados 2026-2031: sus periodos, partidos, proyectos de ley, visitas recibidas y lo que otros registros públicos dicen de cada uno.",
  alternates: canonica("/app/congreso"),
};

const TAM = 10;
/** El nombre corto de cada fuente del índice, en su orden (fichas.py). */
const FUENTE_CORTA = ["Congresistas por periodo", "Senado", "Cámara de Diputados", "Proyectos de ley", "Registro de visitas"];
const ORDENES = [
  { valor: "apellido", texto: "Por apellido" },
  { valor: "periodos", texto: "Más periodos" },
  { valor: "proyectos", texto: "Más proyectos" },
  { valor: "visitas", texto: "Más visitas" },
  { valor: "votos", texto: "Más votos" },
] as const;
type Orden = (typeof ORDENES)[number]["valor"];

const norm = (t: string) => t.toUpperCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^A-Z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const CAMPO = "h-11 w-full rounded-xl border border-line bg-paper px-3 text-destacado text-ink hover:border-paperEdge focus:border-granate sm:h-10 sm:text-dato";

/**
 * Congreso: todas las personas que pasaron por el Congreso desde el año 2000 (seis periodos del Congreso unicameral) y
 * el Senado y la Cámara de Diputados 2026-2031, con lo que Vigía puede vincular a cada una. Filtros en la URL (periodo,
 * nombre, partido, distrito, sólo con cruces y orden), de diez en diez. El servidor lee el índice estático
 * (public/congreso/indice.json) y manda sólo las diez tarjetas.
 */
export default async function CongresoPage(props: { searchParams?: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await props.searchParams;
  const indice = await getIndiceCongreso();
  if (!indice) {
    return (
      <Pagina>
        <EstadoVacio titulo="El Congreso no cargó">No pudimos leer la lista. Vuelve a intentarlo en unos minutos.</EstadoVacio>
      </Pagina>
    );
  }
  const periodo = indice.periodos.find((p) => p.clave === uno(sp?.periodo))?.clave;
  const q = (uno(sp?.q) ?? "").slice(0, 80);
  const del = periodo ? indice.personas.filter((p) => p.p.some((x) => x.clave === periodo)) : indice.personas;
  const pasoDe = (p: PersonaIndice) => (periodo ? p.p.find((x) => x.clave === periodo) : p.p[0]);
  const partidos = [...new Set(del.map((p) => pasoDe(p)?.partido ?? pasoDe(p)?.bancada).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, "es"));
  const distritos = [...new Set(del.map((p) => pasoDe(p)?.distrito).filter((x): x is string => !!x))].sort((a, b) => a.localeCompare(b, "es"));
  const partido = partidos.find((x) => x === uno(sp?.partido));
  const distrito = distritos.find((x) => x === uno(sp?.distrito));
  const cruces = uno(sp?.cruces) === "1";
  const orden: Orden = ORDENES.find((o) => o.valor === uno(sp?.orden))?.valor ?? "apellido";

  const palabras = norm(q).split(" ").filter((w) => w.length >= 2);
  let lista = del.filter((p) => {
    if (palabras.length && !palabras.every((w) => norm(p.nombre).split(" ").some((x) => x.startsWith(w)))) return false;
    const paso = pasoDe(p);
    if (partido && (paso?.partido ?? paso?.bancada) !== partido) return false;
    if (distrito && paso?.distrito !== distrito) return false;
    if (cruces && !p.senales.length) return false;
    return true;
  });
  const por: Record<Orden, (a: PersonaIndice, b: PersonaIndice) => number> = {
    apellido: (a, b) => a.orden.localeCompare(b.orden),
    periodos: (a, b) => b.p.length - a.p.length || a.orden.localeCompare(b.orden),
    proyectos: (a, b) => b.proyectos - a.proyectos || a.orden.localeCompare(b.orden),
    visitas: (a, b) => b.visitas - a.visitas || a.orden.localeCompare(b.orden),
    votos: (a, b) => (pasoDe(b)?.votos ?? 0) - (pasoDe(a)?.votos ?? 0) || a.orden.localeCompare(b.orden),
  };
  lista = [...lista].sort(por[orden]);
  const paginas = Math.max(1, Math.ceil(lista.length / TAM));
  const pagina = Math.min(paginas, Math.max(1, Math.floor(Number(uno(sp?.pagina))) || 1));
  // recorte: la página pedida, de diez en diez.
  const visibles = lista.slice((pagina - 1) * TAM, pagina * TAM);
  const query = { periodo, q: q || undefined, partido, distrito, cruces: cruces ? "1" : undefined, orden: orden === "apellido" ? undefined : orden };
  const enlace = (cambios: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...query, ...cambios })) if (v) u.set(k, v);
    const s = u.toString();
    return `/app/congreso${s ? `?${s}` : ""}`;
  };
  const p = indice.periodos.find((x) => x.clave === periodo);
  const t = indice.totales;
  const proyectos2021 = t.proyectos["2021-C"] ?? 0;
  const proyectos2026 = (t.proyectos["2026-S"] ?? 0) + (t.proyectos["2026-D"] ?? 0);

  return (
    <Pagina className="space-y-5">
      <Migas items={[{ etiqueta: "Inicio", href: "/app" }, { etiqueta: "Congreso", href: periodo ? "/app/congreso" : undefined }, ...(p ? [{ etiqueta: p.nombre }] : [])]} />
      <EncabezadoPagina
        titulo="Congreso"
        bajada="Quiénes pasaron por el Congreso desde el año 2000, y el Senado y la Cámara de Diputados de 2026-2031: sus periodos, sus proyectos, quién pidió verlos y lo que otros registros dicen de cada uno."
        ayuda={
          <Ayuda titulo="¿De dónde sale esto?">
            <span className="block">
              La lista y la ficha de cada periodo, del portal del Congreso; 2026-2031, de las webs del Senado y de la Cámara de Diputados. Los proyectos de ley, del
              portal de proyectos (desde 2021) y las visitas, de su registro (desde 2020).
            </span>
            <span className="mt-2 block">
              Las candidaturas y los cruces con empresas, órdenes y familiares, de lo que Vigía ya cargó del JNE, el RNP, el OECE y las declaraciones juradas. Un cruce es
              un hecho para revisar, no una acusación.
            </span>
            <span className="mt-2 block text-mute">Congresistas, senadores y diputados son autoridades electas: van con su nombre completo. Nunca mostramos un DNI.</span>
          </Ayuda>
        }
      />

      <section aria-label="El Congreso en cifras" className="grid grid-cols-2 gap-x-4 gap-y-5 rounded-2xl border border-line bg-paper p-4 sm:p-5 lg:grid-cols-4">
        <Cifra valor={numero(t.personas)} etiqueta="Personas" contexto={`en ${indice.periodos.length} periodos desde el año 2000`} />
        <Cifra valor={numero(t.repiten)} etiqueta="Repitieron" contexto="estuvieron en más de un periodo" />
        <Cifra valor={numero(proyectos2021 + proyectos2026)} etiqueta="Proyectos de ley" contexto={`${numero(proyectos2021)} en 2021-2026 y ${numero(proyectos2026)} desde 2026`} />
        <Cifra valor={numero(t.visitas)} etiqueta="Visitas a sus despachos" contexto="registradas desde 2020" />
      </section>

      <nav aria-label="Periodos" className="flex flex-wrap gap-1.5">
        <Link
          href={enlace({ periodo: undefined, partido: undefined, distrito: undefined, pagina: undefined })}
          aria-current={!periodo ? "page" : undefined}
          className={cn("inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-meta font-semibold", !periodo ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink hover:border-granate/50")}
        >
          Todos <span className={cn("font-mono text-micro tabular-nums", !periodo ? "text-paper/80" : "text-mute")}>{numero(t.personas)}</span>
        </Link>
        {indice.periodos.map((x) => {
          const activo = x.clave === periodo;
          return (
            <Link
              key={x.clave}
              href={enlace({ periodo: x.clave, partido: undefined, distrito: undefined, pagina: undefined })}
              aria-current={activo ? "page" : undefined}
              className={cn("inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-meta font-semibold", activo ? "border-ink bg-ink text-paper" : "border-line bg-paper text-ink hover:border-granate/50")}
            >
              {chipPeriodo(x.clave)} <span className={cn("font-mono text-micro tabular-nums", activo ? "text-paper/80" : "text-mute")}>{x.personas}</span>
            </Link>
          );
        })}
      </nav>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          <form method="get" action="/app/congreso" className="grid gap-3 rounded-2xl border border-line bg-paper p-4 sm:grid-cols-3 sm:items-end">
            {periodo ? <input type="hidden" name="periodo" value={periodo} /> : null}
            <label className="block space-y-1 sm:col-span-3">
              <span className="text-rotulo font-semibold text-ink">Nombre</span>
              <span className="relative block">
                <Search size={16} aria-hidden className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-mute" />
                <input name="q" type="search" defaultValue={q} placeholder="Por ejemplo, Acuña o Keiko" className={cn(CAMPO, "pl-9")} />
              </span>
            </label>
            <label className="block space-y-1">
              <span className="text-rotulo font-semibold text-ink">Partido o bancada</span>
              <select name="partido" defaultValue={partido ?? ""} className={CAMPO}>
                <option value="">Todos</option>
                {partidos.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-rotulo font-semibold text-ink">Distrito electoral</span>
              <select name="distrito" defaultValue={distrito ?? ""} className={CAMPO}>
                <option value="">Todos</option>
                {distritos.map((x) => (
                  <option key={x} value={x}>
                    {x}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-rotulo font-semibold text-ink">Orden</span>
              <select name="orden" defaultValue={orden} className={CAMPO}>
                {ORDENES.map((o) => (
                  <option key={o.valor} value={o.valor}>
                    {o.texto}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-3">
              <label className="flex min-h-10 items-center gap-2 text-meta text-ink">
                <input type="checkbox" name="cruces" value="1" defaultChecked={cruces} className="h-4 w-4 accent-granate" />
                Sólo quienes tienen cruces (empresas, órdenes o familiares en el Estado)
              </label>
              <button type="submit" className="h-11 rounded-full bg-ink px-6 text-dato font-semibold text-paper hover:bg-ink/90 sm:h-10">
                Buscar
              </button>
            </div>
          </form>

          <div data-paginado className="space-y-3">
            <p className="text-meta text-inkSoft" aria-live="polite">
              {lista.length === del.length && !q && !partido && !distrito && !cruces
                ? `${numero(lista.length)} ${lista.length === 1 ? "persona" : "personas"}${p ? ` en ${p.nombre}` : " desde el año 2000"}.`
                : `${numero(lista.length)} de ${numero(del.length)} ${del.length === 1 ? "persona" : "personas"} con esos filtros.`}{" "}
              {lista.length !== del.length || q ? (
                <Link href={enlace({ q: undefined, partido: undefined, distrito: undefined, cruces: undefined, pagina: undefined })} className="font-semibold text-granate hover:underline">
                  Quitar filtros
                </Link>
              ) : null}
            </p>
            {visibles.length ? (
              <ol className="space-y-2">
                {visibles.map((x) => (
                  <TarjetaCongresista key={x.id} p={x} periodo={periodo} />
                ))}
              </ol>
            ) : (
              <EstadoVacio titulo="Nadie con esos filtros" compacto>Prueba con otro nombre o quita un filtro.</EstadoVacio>
            )}
            {paginas > 1 ? (
              <Paginacion actual={pagina} paginas={paginas} total={lista.length} tam={TAM} navegacion="url" cargando={false} nombre="personas" hrefBase="/app/congreso" query={query} subir />
            ) : null}
          </div>
        </div>

        <aside className="min-w-0 space-y-4">
          {p ? (
            <section className="tarjeta space-y-3 rounded-2xl border border-line bg-paper p-4">
              <h2 className="font-display text-bloque font-bold text-ink">Cómo se repartió</h2>
              <p className="text-meta text-inkSoft">
                {p.nombre}: {numero(p.personas)} personas con ficha (titulares y quienes los reemplazaron). {numero(p.repiten)} estuvieron también en otro periodo.
              </p>
              <ol className="space-y-1.5">
                {/* recorte: los diez grupos más grandes; el resto sigue en el filtro de partido. */}
                {p.partidos.slice(0, 10).map((x) => (
                  <li key={x.nombre}>
                    <Link href={enlace({ partido: x.nombre, pagina: undefined })} className="group block rounded-lg px-1 py-1 hover:bg-paperSoft">
                      <span className="flex items-baseline justify-between gap-2 text-meta">
                        <span className="min-w-0 truncate text-ink group-hover:text-granate">{x.nombre}</span>
                        <span className="shrink-0 font-mono text-micro tabular-nums text-inkSoft">{x.n}</span>
                      </span>
                      <span aria-hidden className="mt-1 block h-1.5 rounded-full bg-paperDeep">
                        <span className="block h-1.5 rounded-full bg-granate" style={{ width: `${Math.max(3, (x.n / p.partidos[0].n) * 100)}%` }} />
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          ) : (
            <section className="tarjeta space-y-3 rounded-2xl border border-line bg-paper p-4">
              <h2 className="font-display text-bloque font-bold text-ink">Los periodos</h2>
              <ol className="space-y-2">
                {indice.periodos.map((x) => (
                  <li key={x.clave}>
                    <Link href={enlace({ periodo: x.clave, pagina: undefined })} className="group flex items-baseline justify-between gap-2 rounded-lg px-1 py-1 text-meta hover:bg-paperSoft">
                      <span className="text-ink group-hover:text-granate">{x.nombre}</span>
                      <span className="shrink-0 text-micro text-inkSoft">
                        {x.personas} personas, {x.repiten} repiten
                      </span>
                    </Link>
                  </li>
                ))}
              </ol>
            </section>
          )}
          <section className="tarjeta space-y-2 rounded-2xl border border-line bg-paper p-4">
            <h2 className="font-display text-bloque font-bold text-ink">Cómo leer una ficha</h2>
            <p className="text-meta leading-relaxed text-inkSoft">
              Cada persona tiene su línea de tiempo: elecciones, periodos, proyectos, votos y visitas. Un cruce (una empresa suya que le vendió al Estado, un familiar
              declarado en una entidad) es un hecho público para revisar, no una acusación.
            </p>
          </section>
          <FuenteDato
            fuente="Congreso de la República, JNE y registros cargados en Vigía"
            fecha={indice.consultado}
            enlaces={indice.fuentes.slice(0, 5).map((f, i) => ({ texto: FUENTE_CORTA[i] ?? f.nombre, href: f.url }))}
          />
        </aside>
      </div>
    </Pagina>
  );
}
