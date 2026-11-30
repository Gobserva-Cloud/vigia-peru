import type { Metadata } from "next";
import { Responsables } from "@/components/naturaleza/piezas/Responsables";
import { RESPONSABLES } from "@/lib/naturaleza/responsables";
import Link from "next/link";
import { Search } from "lucide-react";
import { Paginacion } from "@/components/gobserva/ui/Paginacion";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/pixel/iconosPixel";
import { Elegir } from "@/components/naturaleza/piezas/Elegir";
import { Caja, Chip, Fecha, Tablero, type Tono } from "@/components/naturaleza/piezas/ui";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { diaMes, fechaCorta } from "@/lib/naturaleza/datos";
import { claveSancionado } from "@/lib/naturaleza/empresas";
import { sanciones } from "@/lib/naturaleza/resumen";
import { enSoles, partir } from "@/lib/naturaleza/sancion";
import { cn } from "@/lib/utils";

type Params = { ver?: string; q?: string; pagina?: string; dep?: string; anio?: string; sector?: string; tipo?: string; orden?: string; s?: string };

export const metadata: Metadata = {
  title: "Quién incumple",
  description: "Las empresas, comunidades y municipios sancionados por OSINFOR, SERFOR y OEFA por talar sin permiso, no cumplir su plan de manejo o contaminar. Por región, por año y por tipo de sanción.",
  alternates: { canonical: urlCanonica("naturaleza", "/quien-incumple") },
};

export const revalidate = 3600;
const TAMANO = 10;

const VISTAS = ["bosques", "forestal", "contaminacion", "repiten"] as const;
type Vista = (typeof VISTAS)[number];

/** «2026-07-10» → «10 de julio de 2026». */
const fecha = (iso: string | null) => (iso ? `${diaMes(iso)} de ${iso.slice(0, 4)}` : "Sin fecha");
const uit = (n: number | null) => (n != null && n > 0 ? `${n.toLocaleString("es-PE", { maximumFractionDigits: 2 })} UIT` : null);
const normal = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** El tono de la medida: la caducidad (se pierde el permiso) y la multa pesan más que una amonestación. */
const tonoMedida = (m: string | null): Tono => (!m ? "neutro" : /caducidad|paraliz|clausur/i.test(m) ? "fuego" : /multa/i.test(m) ? "oro" : "neutro");

interface Tarjeta {
  clave: string;
  nombre: string;
  /** La cifra al margen: la multa o el total. */
  cifra: string | null;
  cifraEtiqueta?: string;
  chips: { texto: string; tono?: Tono }[];
  fecha?: string | null;
  lineas: { etiqueta: string; texto: string; mono?: boolean }[];
  fuentes?: { nombre: string; n: number }[];
  /** Por qué (OSINFOR): cada numeral citado, con lo que dice y su gravedad. */
  porQue?: { codigo: string; texto: string | null; gravedad: string | null }[];
  /** La multa en soles, con la UIT del año. */
  soles?: string | null;
}

/** Lo que tiene cada sanción para filtrarla: su región, su año y su tipo (la medida, quién sancionó o el sector). */
interface Filtrable {
  region: string | null;
  anio: string | null;
  tipo: string | null;
}

/**
 * Quién incumple (Gobserva Naturaleza; rehecha el 2026-11-30, el usuario: «que dé feedback visual… que permita explorar»).
 * Arriba, tres gráficos que son filtros y se responden entre sí: dónde, cuándo y qué. Tocar una barra filtra la lista y
 * vuelve a contar los otros dos gráficos; tocarla otra vez la suelta. Debajo, las sanciones de diez en diez: a la izquierda
 * la lista, a la derecha la elegida entera. Sólo se nombran personas jurídicas; las naturales sólo se cuentan.
 */
export default async function QuienIncumple(props: { searchParams?: Promise<Params> }) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const ver: Vista = VISTAS.includes(searchParams?.ver as Vista) ? (searchParams!.ver as Vista) : "bosques";
  const q = (searchParams?.q ?? "").trim().slice(0, 80);
  const pagina = Math.max(1, Number(searchParams?.pagina) || 1);
  const ruta = rutaEn(base, "/quien-incumple");
  const ficha = (nombre: string) => {
    const k = claveSancionado(nombre);
    return k ? rutaEn(base, `/quien-incumple/${k}?desde=sanciones`) : null;
  };
  const { osinfor: o, serfor: s, oefa: e } = sanciones;
  const coincide = (nombre: string, ruc?: string | null) => !q || normal(nombre).includes(normal(q)) || (!!ruc && ruc.includes(q));
  const anioDe = (x: { anio?: number | string | null; fecha?: string | null }) => (x.anio ? String(x.anio) : x.fecha ? x.fecha.slice(0, 4) : null);

  // Cada sanción de la lista elegida, con su región, año y tipo para los tres gráficos.
  const filas: (Filtrable & { x: (typeof o.empresas)[number] | (typeof s.empresas)[number] | (typeof e.empresas)[number] })[] =
    ver === "bosques"
      ? o.empresas.filter((x) => coincide(x.nombre, x.ruc)).map((x) => ({ x, region: x.departamento, anio: anioDe(x), tipo: x.medida }))
      : ver === "forestal"
        ? s.empresas.filter((x) => coincide(x.nombre, x.ruc)).map((x) => ({ x, region: x.ambito, anio: anioDe(x), tipo: x.organo }))
        : ver === "contaminacion"
          ? e.empresas.filter((x) => coincide(x.nombre, x.ruc)).map((x) => ({ x, region: x.departamento, anio: anioDe(x), tipo: x.sector }))
          : [];
  const existe = (campo: keyof Filtrable, v: string | undefined) => (v && filas.some((f) => f[campo] === v) ? v : "");
  const dep = existe("region", searchParams?.dep);
  const anio = existe("anio", searchParams?.anio);
  const tipo = existe("tipo", searchParams?.tipo ?? searchParams?.sector);
  const porMulta = searchParams?.orden === "multa" && ver !== "forestal" && ver !== "repiten";
  const hayFiltros = !!(dep || anio || tipo);
  const url = (p: Record<string, string | undefined>) => {
    const sp = new URLSearchParams(Object.entries(p).filter((x): x is [string, string] => !!x[1]));
    return sp.size ? `${ruta}?${sp}` : ruta;
  };
  const estado = { ver: ver === "bosques" ? undefined : ver, q: q || undefined, dep: dep || undefined, anio: anio || undefined, tipo: tipo || undefined, orden: porMulta ? "multa" : undefined };
  const cambia = (k: "dep" | "anio" | "tipo", v: string) => url({ ...estado, [k]: estado[k] === v ? undefined : v });

  const pasa = (f: Filtrable, sin?: keyof Filtrable) => (sin === "region" || !dep || f.region === dep) && (sin === "anio" || !anio || f.anio === anio) && (sin === "tipo" || !tipo || f.tipo === tipo);
  const contar = (campo: keyof Filtrable) => {
    const m = new Map<string, number>();
    for (const f of filas) if (pasa(f, campo) && f[campo]) m.set(f[campo]!, (m.get(f[campo]!) ?? 0) + 1);
    return [...m.entries()].map(([nombre, n]) => ({ nombre, n }));
  };
  const porRegion = contar("region").sort((a, b) => b.n - a.n);
  const porAnio = contar("anio").sort((a, b) => a.nombre.localeCompare(b.nombre)).slice(-16);
  const porTipo = contar("tipo").sort((a, b) => b.n - a.n);
  const enLista = filas.filter((f) => pasa(f));

  let tarjetas: Tarjeta[] = [];
  if (ver === "bosques") {
    const lista = enLista.map((f) => f.x as (typeof o.empresas)[number]);
    tarjetas = (porMulta ? [...lista].sort((a, b) => (b.multa_uit ?? 0) - (a.multa_uit ?? 0)) : lista).map((x, i) => ({
      clave: `${x.resolucion ?? "o"}-${i}`,
      nombre: x.nombre,
      cifra: uit(x.multa_uit),
      cifraEtiqueta: x.multa_uit ? "de multa" : undefined,
      chips: [...(x.medida ? [{ texto: x.medida, tono: tonoMedida(x.medida) }] : []), ...(x.titulo ? [{ texto: x.titulo }] : []), ...(x.departamento ? [{ texto: x.departamento }] : [])],
      fecha: x.anio ? String(x.anio) : null,
      lineas: [...(x.resolucion ? [{ etiqueta: "Resolución", texto: x.resolucion, mono: true }] : []), ...(x.titulo_hab ? [{ etiqueta: "Permiso", texto: `${x.titulo_hab}${x.area_ha ? `, ${x.area_ha.toLocaleString("es-PE")} ha` : ""}`, mono: true }] : [])],
      porQue: partir(x.infraccion).flatMap((n) => n.items),
      soles: x.multa_uit ? (() => {
        const s = enSoles(x.multa_uit, x.anio);
        return s ? `unos S/ ${s.soles.toLocaleString("es-PE")} con la UIT de ${s.anio}` : null;
      })() : null,
    }));
  } else if (ver === "forestal") {
    tarjetas = enLista
      .map((f) => f.x as (typeof s.empresas)[number])
      .map((x, i) => ({
        clave: `${x.resolucion ?? "s"}-${i}`,
        nombre: x.nombre,
        cifra: null,
        chips: [...(x.organo ? [{ texto: x.organo, tono: "acento" as Tono }] : []), ...(x.ambito ? [{ texto: x.ambito }] : [])],
        fecha: x.fecha ? fechaCorta(x.fecha) : null,
        lineas: [...(x.ruc ? [{ etiqueta: "RUC", texto: x.ruc, mono: true }] : []), ...(x.resolucion ? [{ etiqueta: "Resolución", texto: x.resolucion, mono: true }] : [])],
      }));
  } else if (ver === "contaminacion") {
    const lista = enLista.map((f) => f.x as (typeof e.empresas)[number]);
    tarjetas = (porMulta ? [...lista].sort((a, b) => (b.multa_uit ?? 0) - (a.multa_uit ?? 0)) : lista).map((x, i) => ({
      clave: `${x.resolucion ?? "e"}-${i}`,
      nombre: x.nombre,
      cifra: uit(x.multa_uit),
      cifraEtiqueta: x.multa_uit ? "de multa" : undefined,
      chips: [
        ...(x.medida ? [{ texto: x.medida, tono: tonoMedida(x.medida) }] : []),
        ...(x.sector ? [{ texto: x.sector }] : []),
        ...(x.departamento ? [{ texto: x.departamento }] : []),
        ...(x.infracciones > 1 ? [{ texto: `${x.infracciones} infracciones`, tono: "fuego" as Tono }] : []),
      ],
      fecha: x.fecha ? fechaCorta(x.fecha) : null,
      lineas: [...(x.infraccion ? [{ etiqueta: "Infracción", texto: x.infraccion }] : []), ...(x.ruc ? [{ etiqueta: "RUC", texto: x.ruc, mono: true }] : []), ...(x.resolucion ? [{ etiqueta: "Resolución", texto: x.resolucion, mono: true }] : [])],
    }));
  } else {
    tarjetas = [...sanciones.ranking, ...sanciones.ranking_forestal.filter((r) => !sanciones.ranking.some((x) => x.nombre === r.nombre))]
      .filter((x) => coincide(x.nombre, x.ruc))
      .sort((a, b) => b.total - a.total)
      .map((x) => ({
        clave: x.nombre,
        nombre: x.nombre,
        cifra: numero(x.total),
        cifraEtiqueta: x.total === 1 ? "sanción" : "sanciones",
        chips: [],
        lineas: x.ruc ? [{ etiqueta: "RUC", texto: x.ruc, mono: true }] : [],
        fuentes: [
          { nombre: "OSINFOR", n: x.osinfor },
          { nombre: "SERFOR", n: x.serfor },
          { nombre: "OEFA", n: x.oefa },
        ],
      }));
  }
  const paginas = Math.max(1, Math.ceil(tarjetas.length / TAMANO));
  const pag = Math.min(pagina, paginas);
  const visibles = tarjetas.slice((pag - 1) * TAMANO, pag * TAMANO);

  const nRepiten = sanciones.ranking.length + sanciones.ranking_forestal.filter((r) => !sanciones.ranking.some((x) => x.nombre === r.nombre)).length;
  const vistas: { clave: Vista; texto: string; icono: NombreIconoPixel; n: number; titulo: string; que: string }[] = [
    { clave: "bosques", texto: "Bosques (OSINFOR)", icono: "deforestacion", n: o.empresas.length, titulo: "Bosques: las sanciones del OSINFOR", que: "Concesiones, permisos y predios forestales que no cumplieron su plan de manejo o talaron sin permiso." },
    { clave: "forestal", texto: "Infractores (SERFOR)", icono: "normas", n: s.empresas.length, titulo: "El registro de infractores del SERFOR", que: "Sanciones forestales y de fauna de los gobiernos regionales, el SERFOR, el SERNANP y el OSINFOR." },
    { clave: "contaminacion", texto: "Contaminación (OEFA)", icono: "alerta", n: e.empresas.length, titulo: "Contaminación: las sanciones del OEFA", que: "Empresas que contaminaron o no cumplieron sus compromisos ambientales." },
    { clave: "repiten", texto: "Los que más se repiten", icono: "quien", n: nRepiten, titulo: "Los que más se repiten", que: "Las sanciones de las tres fuentes a la misma empresa, sumadas por su RUC o su nombre." },
  ];
  const activa = vistas.find((v) => v.clave === ver)!;
  const fuenteActiva = ver === "bosques" ? o : ver === "forestal" ? s : ver === "contaminacion" ? e : null;
  const naturales = o.sanciones_a_personas_naturales + s.sanciones_a_personas_naturales + e.sanciones_a_personas_naturales;
  const tono = ver === "contaminacion" ? "fuego" : ver === "forestal" ? "acento" : "perdida";
  const COLOR = { perdida: "bg-[rgb(var(--nat-perdida-2))]", fuego: "bg-[rgb(var(--nat-fuego))]", acento: "bg-granate" }[tono];
  const etiquetas =
    ver === "forestal"
      ? { region: "Dónde: oficina o gobierno regional", tipo: "Quién sancionó" }
      : ver === "contaminacion"
        ? { region: "Dónde: región", tipo: "En qué sector" }
        : { region: "Dónde: región", tipo: "Con qué medida" };

  /** Un gráfico de barras que filtra: cada barra es un enlace; la elegida, en el acento; las demás se apagan. */
  const barras = (lista: { nombre: string; n: number }[], campo: "dep" | "tipo", elegido: string, mas: number) => {
    const max = Math.max(1, ...lista.map((f) => f.n));
    return (
      <ul className="space-y-1">
        {lista.slice(0, mas).map((f) => {
          const on = elegido === f.nombre;
          return (
            <li key={f.nombre}>
              <Link
                href={cambia(campo, f.nombre)}
                scroll={false}
                aria-current={on ? "true" : undefined}
                className={cn("nat-boton block rounded-lg border px-2 py-1.5", on ? "border-granate bg-granate-50" : "border-transparent hover:border-line hover:bg-paperSoft", elegido && !on && "opacity-55 hover:opacity-100")}
              >
                <span className="flex items-baseline justify-between gap-3 text-meta">
                  <span className={cn("min-w-0 truncate", on ? "font-semibold text-ink" : "text-ink")}>{f.nombre}</span>
                  <span className="shrink-0 font-mono text-micro font-semibold tabular-nums text-ink">{numero(f.n)}</span>
                </span>
                <span aria-hidden className="mt-1 block h-1.5 overflow-hidden rounded-sm bg-paperDeep">
                  <span className={cn("block h-full rounded-sm", on ? "bg-granate" : COLOR)} style={{ width: `${Math.max(2, Math.round((f.n / max) * 100))}%` }} />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    );
  };
  const maxAnio = Math.max(1, ...porAnio.map((a) => a.n));

  const graficos =
    ver === "repiten" ? null : (
      <section aria-label="Explorar por dónde, cuándo y qué" className="overflow-hidden rounded-2xl border border-line bg-paper">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="flex items-baseline gap-2">
              <span className="font-display text-cifra font-bold leading-none tabular-nums text-ink">{numero(enLista.length)}</span>
              <span className="text-meta text-inkSoft">{enLista.length === 1 ? "sanción" : "sanciones"} a personas jurídicas{q ? ` con «${q}»` : ""}</span>
            </p>
            <p className="mt-1 text-micro text-inkSoft">Toca una barra para filtrar; los otros gráficos se vuelven a contar. Tócala otra vez para soltarla.</p>
          </div>
          {hayFiltros ? (
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  ["dep", dep],
                  ["anio", anio],
                  ["tipo", tipo],
                ] as const
              )
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <Link key={k} href={cambia(k, v)} scroll={false} className="nat-boton inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-granate bg-granate-50 px-2.5 text-micro font-semibold text-ink">
                    {v} <IconoPixel nombre="cerrar" tamano={10} className="text-granate" />
                    <span className="sr-only">Quitar este filtro</span>
                  </Link>
                ))}
              <Link href={url({ ver: estado.ver, q: estado.q, orden: estado.orden })} scroll={false} className="inline-flex min-h-9 items-center px-1.5 text-micro font-semibold text-granate hover:underline">
                Quitar todo
              </Link>
            </div>
          ) : null}
        </header>
        <div className="grid divide-y divide-line lg:grid-cols-3 lg:divide-x lg:divide-y-0">
          <div className="min-w-0 p-3 sm:p-4">
            <p className="mb-2 flex items-center gap-2 px-1 text-dato font-semibold text-ink">
              <IconoPixel nombre="lugar" tamano={14} className="text-granate" /> {etiquetas.region}
            </p>
            {barras(porRegion, "dep", dep, 8)}
            {porRegion.length > 8 ? (
              <form action={ruta} method="get" className="mt-2 flex gap-1.5 px-1">
                {Object.entries({ ...estado, dep: undefined }).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))}
                <label className="sr-only" htmlFor="otra-region">
                  Otra región
                </label>
                <select id="otra-region" name="dep" defaultValue={dep} className="h-9 min-w-0 flex-1 rounded-lg border border-line bg-paper px-2 text-meta text-ink">
                  <option value="">Las {porRegion.length}</option>
                  {[...porRegion].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")).map((r) => (
                    <option key={r.nombre} value={r.nombre}>
                      {r.nombre} ({numero(r.n)})
                    </option>
                  ))}
                </select>
                <button type="submit" className="nat-boton h-9 rounded-lg border border-line bg-paper px-3 text-micro font-semibold text-ink">
                  Ver
                </button>
              </form>
            ) : null}
          </div>
          <div className="min-w-0 p-3 sm:p-4">
            <p className="mb-2 flex items-center gap-2 px-1 text-dato font-semibold text-ink">
              <IconoPixel nombre="alerta" tamano={14} className="text-granate" /> Cuándo: por año
            </p>
            <ol className="flex h-44 items-end gap-1">
              {porAnio.map((a) => {
                const on = anio === a.nombre;
                return (
                  <li key={a.nombre} className="flex h-full min-w-0 flex-1 flex-col justify-end">
                    <Link href={cambia("anio", a.nombre)} scroll={false} aria-current={on ? "true" : undefined} title={`${a.nombre}: ${numero(a.n)} sanciones`} className={cn("nat-boton group flex h-full flex-col items-center justify-end gap-1 rounded-md", anio && !on && "opacity-50 hover:opacity-100")}>
                      {/* Con muchos años, la cifra sólo en el elegido y en el más alto (las demás, al pasar el puntero). */}
                      <span className={cn("font-mono text-micro tabular-nums", on ? "font-bold text-ink" : "text-inkSoft", porAnio.length > 10 && !on && a.n !== maxAnio && "invisible group-hover:visible")}>{a.n >= 1000 ? `${Math.round(a.n / 100) / 10}k` : a.n}</span>
                      <span className={cn("block w-full rounded-t-sm transition-colors", on ? "bg-granate" : `${COLOR} group-hover:bg-granate`)} style={{ height: `${Math.max(3, (a.n / maxAnio) * 100)}%` }} />
                      <span className={cn("font-mono text-micro tabular-nums", on ? "font-bold text-ink" : "text-inkSoft")}>{a.nombre.slice(2)}</span>
                    </Link>
                  </li>
                );
              })}
            </ol>
            <p className="mt-1.5 px-1 text-micro text-mute">Los últimos {porAnio.length} años con sanciones; el año va abreviado (26 es 2026).</p>
          </div>
          <div className="min-w-0 p-3 sm:p-4">
            <p className="mb-2 flex items-center gap-2 px-1 text-dato font-semibold text-ink">
              <IconoPixel nombre="quien" tamano={14} className="text-granate" /> {etiquetas.tipo}
            </p>
            {barras(porTipo, "tipo", tipo, 8)}
          </div>
        </div>
      </section>
    );

  return (
    <Tablero
      ruta="/quien-incumple"
      base={base}
      icono="quien"
      titulo="Quién incumple"
      bajada="Las sanciones del OSINFOR, el SERFOR y el OEFA a empresas, comunidades y municipios."
      cifras={[
        { valor: numero(o.total), etiqueta: `OSINFOR, hasta el ${fechaCorta(o.corte)}`, tono: "perdida" },
        { valor: numero(s.total), etiqueta: `SERFOR, hasta el ${fechaCorta(s.corte)}`, tono: "acento" },
        { valor: numero(e.total), etiqueta: `OEFA, infracciones; datos viejos: ${fechaCorta(e.corte)}`, tono: "fuego" },
      ]}
      navTitulo="Qué sanciones ver"
      nav={vistas.map((v) => ({ href: url({ ver: v.clave === "bosques" ? undefined : v.clave, q: q || undefined }), texto: v.texto, icono: v.icono, cuenta: numero(v.n), activa: v.clave === ver }))}
      lateral={
        <div className="space-y-3">
          <form action={ruta} method="get" role="search" className="rounded-xl border border-line bg-paperSoft p-3">
            {ver !== "bosques" ? <input type="hidden" name="ver" value={ver} /> : null}
            <label htmlFor="q-sanciones" className="block text-micro font-semibold text-inkSoft">
              Buscar una empresa
            </label>
            <div className="mt-1.5 flex gap-1.5">
              <input id="q-sanciones" type="search" name="q" defaultValue={q} placeholder="Nombre o RUC" className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 text-destacado text-ink placeholder:text-mute focus:border-granate focus:outline-none" />
              <button type="submit" aria-label="Buscar" className="nat-boton grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-granate text-paper">
                <Search size={17} aria-hidden />
              </button>
            </div>
            {q ? (
              <a href={url({ ver: estado.ver })} className="mt-2 inline-flex min-h-9 items-center text-micro font-semibold text-granate hover:underline">
                Quitar la búsqueda «{q}»
              </a>
            ) : null}
          </form>
          <div className="flex gap-2.5 rounded-xl border border-line p-3">
            <IconoPixel nombre="alerta" tamano={15} className="mt-0.5 text-granate" />
            <p className="text-micro leading-relaxed text-inkSoft">Sólo nombramos personas jurídicas. Otras {numero(naturales)} sanciones a personas naturales se cuentan, sin nombre.</p>
          </div>
        </div>
      }
      pie={
        fuenteActiva ? (
          <>
            <a href={fuenteActiva.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
              {fuenteActiva.nombre}
            </a>
            . Corte del {fecha(fuenteActiva.corte)}.
          </>
        ) : (
          <>OSINFOR, SERFOR y OEFA, en la Plataforma Nacional de Datos Abiertos.</>
        )
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-titulo font-bold leading-tight tracking-[-0.02em] text-ink">{activa.titulo}</h2>
            <p className="mt-1 max-w-[70ch] text-meta leading-relaxed text-inkSoft">{activa.que}</p>
          </div>
          {fuenteActiva?.antiguo ? <Chip tono="fuego">Datos viejos: el último corte es del {fecha(fuenteActiva.corte)}</Chip> : null}
        </div>

        {graficos}

        <section aria-labelledby="t-lista" className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0">
              <h3 id="t-lista" className="font-display text-seccion font-bold leading-tight text-ink">
                {q ? `Resultados para «${q}»` : ver === "repiten" ? "Las que suman más sanciones" : porMulta ? "Las multas más altas" : hayFiltros ? "Las que cumplen el filtro" : "De la más reciente a la más antigua"}
              </h3>
              <p className="mt-0.5 text-meta text-inkSoft">
                {numero(tarjetas.length)} {ver === "repiten" ? "empresas con más de una sanción" : "sanciones"}, de diez en diez. Elige una para verla entera.
              </p>
            </div>
            {ver === "bosques" || ver === "contaminacion" ? (
              <div role="group" aria-label="Orden" className="grid grid-cols-2 gap-1 rounded-xl border border-line bg-paperSoft p-1">
                {(
                  [
                    [undefined, "Más recientes"],
                    ["multa", "Multas más altas"],
                  ] as const
                ).map(([v, t]) => {
                  const on = (v === "multa") === porMulta;
                  return (
                    <Link key={t} href={url({ ...estado, orden: v })} scroll={false} aria-current={on ? "true" : undefined} className={cn("nat-boton inline-flex min-h-9 items-center justify-center rounded-lg px-3 text-micro font-semibold", on ? "bg-granate text-paper" : "text-ink hover:bg-paper")}>
                      {t}
                    </Link>
                  );
                })}
              </div>
            ) : null}
          </div>

          {visibles.length ? (
            <Elegir
              key={`${ver}-${pag}-${dep}-${anio}-${tipo}-${q}-${porMulta}`}
              param="s"
              inicial={searchParams?.s}
              nombre="Las sanciones de esta página"
              pasos
              claseRaiz="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]"
              claseLista="grid content-start gap-1.5"
              claseDetalle="xl:sticky xl:top-24 xl:self-start"
              opciones={visibles.map((t, i) => ({
                clave: t.clave,
                etiqueta: t.nombre,
                boton: (
                  <span className="flex items-center gap-3 px-3 py-2.5">
                    <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-paperSoft font-mono text-micro font-semibold tabular-nums text-inkSoft group-aria-pressed:bg-granate group-aria-pressed:text-paper">
                      {(pag - 1) * TAMANO + i + 1}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="line-clamp-2 text-meta font-semibold leading-snug text-ink">{t.nombre}</span>
                      <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-micro text-inkSoft">
                        {t.chips[0] ? <span className={cn(t.chips[0].tono === "fuego" && "text-[rgb(var(--nat-fuego))]", t.chips[0].tono === "oro" && "text-[rgb(var(--nat-oro))]")}>{t.chips[0].texto}</span> : null}
                        {t.porQue?.some((n) => n.gravedad === "muy grave") ? <span className="font-semibold text-[rgb(var(--nat-fuego))]">muy grave</span> : null}
                        {t.fecha ? <span className="font-mono">{t.fecha}</span> : null}
                      </span>
                    </span>
                    {t.cifra ? <span className="shrink-0 text-right font-mono text-micro font-bold tabular-nums text-ink">{t.cifra}</span> : null}
                  </span>
                ),
                detalle: (
                  <article className="overflow-hidden rounded-2xl border border-line bg-paper">
                    <div className="p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-3">
                        <h4 className="min-w-0 font-display text-bloque font-bold leading-snug text-ink">
                          {ficha(t.nombre) ? (
                            <Link href={ficha(t.nombre)!} className="underline-offset-2 hover:text-granate hover:underline">
                              {t.nombre}
                            </Link>
                          ) : (
                            t.nombre
                          )}
                        </h4>
                        {t.cifra ? (
                          <div className="shrink-0 text-right">
                            <p className="font-display text-cifra font-bold leading-none tabular-nums text-ink">{t.cifra}</p>
                            {t.cifraEtiqueta ? <p className="mt-1 text-micro text-inkSoft">{t.cifraEtiqueta}</p> : null}
                            {t.soles ? <p className="mt-0.5 text-micro text-inkSoft">{t.soles}</p> : null}
                          </div>
                        ) : null}
                      </div>
                      {t.chips.length || t.fecha ? (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {t.chips.map((c) => (
                            <Chip key={c.texto} tono={c.tono}>
                              {c.texto}
                            </Chip>
                          ))}
                          {t.fecha ? <Fecha>{t.fecha}</Fecha> : null}
                        </div>
                      ) : null}
                      {t.fuentes ? (
                        <div className="mt-4 grid grid-cols-3 gap-2">
                          {t.fuentes.map((f) => (
                            <div key={f.nombre} className={cn("rounded-xl border px-3 py-2", f.n ? "border-granate/30 bg-granate-50" : "border-line")}>
                              <p className={cn("font-display text-bloque font-bold tabular-nums", f.n ? "text-ink" : "text-mute")}>{numero(f.n)}</p>
                              <p className="text-micro text-inkSoft">{f.nombre}</p>
                            </div>
                          ))}
                        </div>
                      ) : null}
                      {t.porQue?.length ? (
                        <div className="mt-4 border-t border-line pt-3">
                          <p className="text-micro font-semibold text-inkSoft">Por qué</p>
                          <ul className="mt-1.5 space-y-1.5">
                            {t.porQue.map((n, k) => (
                              <li key={`${n.codigo}-${k}`} className="flex gap-2 text-meta leading-relaxed text-ink">
                                <span className="mt-0.5 grid h-6 min-w-6 shrink-0 place-items-center rounded-md bg-paperSoft px-1 font-mono text-micro font-bold ring-1 ring-inset ring-line">{n.codigo}</span>
                                <span className="min-w-0">
                                  {n.texto ?? "Numeral sin resumen: está en la norma."}
                                  {n.gravedad ? <span className={cn("ml-1.5 whitespace-nowrap text-micro font-semibold", n.gravedad === "muy grave" ? "text-[rgb(var(--nat-fuego))]" : n.gravedad === "grave" ? "text-[rgb(var(--nat-oro))]" : "text-inkSoft")}>{n.gravedad}</span> : null}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ) : null}
                      {t.lineas.length ? (
                        <dl className="mt-4 space-y-2.5 border-t border-line pt-3">
                          {t.lineas.map((l) => (
                            <div key={l.etiqueta}>
                              <dt className="text-micro font-semibold text-inkSoft">{l.etiqueta}</dt>
                              <dd className={cn("mt-0.5 min-w-0 break-words leading-relaxed", l.mono ? "font-mono text-rotulo text-ink" : "text-dato text-ink")}>{l.texto}</dd>
                            </div>
                          ))}
                        </dl>
                      ) : null}
                      {ficha(t.nombre) ? (
                        <Link href={ficha(t.nombre)!} className="nat-boton group mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
                          Ver todas sus sanciones <IconoPixel nombre="flecha" tamano={11} className="transition-transform duration-150 group-hover:translate-x-0.5" />
                        </Link>
                      ) : null}
                    </div>
                  </article>
                ),
              }))}
            />
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-4 py-10 text-center">
              <IconoPixel nombre="explorar" tamano={24} className="text-mute" />
              <p className="text-dato font-semibold text-ink">No hay sanciones a una persona jurídica con ese nombre, RUC o filtro en esta lista.</p>
              <p className="text-meta text-inkSoft">Prueba en otra lista de la izquierda, con menos palabras o soltando un filtro.</p>
            </div>
          )}
          <div className="rounded-2xl border border-line bg-paper px-4 py-2">
            <Paginacion
              pagina={pag}
              paginas={paginas}
              total={tarjetas.length}
              tamano={TAMANO}
              nombre={ver === "repiten" ? "sancionados" : "sanciones"}
              href={(n) => url({ ...estado, pagina: n > 1 ? String(n) : undefined })}
            />
          </div>
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          <Caja titulo="Quién sanciona y quién investiga" icono="quien" nivel={3}>
            <Responsables lista={RESPONSABLES.sanciones} nota="Tres entidades sancionan por la vía administrativa; los delitos los investiga la fiscalía ambiental." />
          </Caja>
          <Caja titulo="Sobre estos datos" icono="fuentes" tono="neutro" nivel={3}>
            <p className="text-meta leading-relaxed text-inkSoft">
              {fuenteActiva ? `${fuenteActiva.nota} ` : ""}
              {sanciones.nota} Una sanción es una decisión administrativa: puede haber sido apelada o anulada después. El detalle de cada caso está en la resolución de la entidad.
            </p>
            {ver === "bosques" ? (
              <p className="mt-3 rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">
                {numero(o.caducidades)} terminaron con la caducidad del permiso o la concesión; en total suman {numero(Math.round(o.multa_total_uit))} UIT en multas. Muchas sancionadas son comunidades nativas: la sanción recae en el titular del permiso, aunque la tala la haya hecho otro.
              </p>
            ) : null}
          </Caja>
        </div>
      </div>
    </Tablero>
  );
}
