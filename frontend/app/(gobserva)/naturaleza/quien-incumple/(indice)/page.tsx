import type { Metadata } from "next";
import { Responsables } from "@/components/naturaleza/app/Responsables";
import { RESPONSABLES } from "@/lib/naturaleza-responsables";
import Link from "next/link";
import { Search } from "lucide-react";
import { Paginacion } from "@/components/gobserva/ui/Paginacion";
import { IconoPixel } from "@/components/naturaleza/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/iconosPixel";
import { Caja, Chip, Fecha, Tablero, type Tono } from "@/components/naturaleza/app/ui";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { diaMes, fechaCorta } from "@/lib/naturaleza-datos";
import { claveSancionado } from "@/lib/naturaleza-empresas";
import { sanciones } from "@/lib/naturaleza-resumen";

type Params = { ver?: string; q?: string; pagina?: string; dep?: string; anio?: string; sector?: string; orden?: string };

export const metadata: Metadata = {
  title: "Quién incumple",
  description: "Las empresas, comunidades y municipios sancionados por OSINFOR, SERFOR y OEFA por talar sin permiso, no cumplir su plan de manejo o contaminar.",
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
}

/**
 * Quién incumple (Gobserva Naturaleza), rehecha como app el 2026-11-27 (el usuario: «¿por qué sigue habiendo texto plano
 * con fondo plano?»): a la izquierda las tres fuentes con su cifra, las vistas con su cuenta y el buscador; a la derecha,
 * qué sanciona cada una y dónde (en cajas con barras) y las sanciones como tarjetas, de diez en diez. Sólo se nombran
 * personas jurídicas; las personas naturales sólo se cuentan. Búsqueda por nombre o RUC.
 */
export default async function QuienIncumple(props: { searchParams?: Promise<Params> }) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const ver: Vista = VISTAS.includes(searchParams?.ver as Vista) ? (searchParams!.ver as Vista) : "bosques";
  const q = (searchParams?.q ?? "").trim().slice(0, 80);
  const pagina = Math.max(1, Number(searchParams?.pagina) || 1);
  const ruta = rutaEn(base, "/quien-incumple");
  const url = (p: Record<string, string | undefined>) => {
    const s = new URLSearchParams(Object.entries(p).filter((e): e is [string, string] => !!e[1]));
    return s.size ? `${ruta}?${s}` : ruta;
  };
  const ficha = (nombre: string) => {
    const k = claveSancionado(nombre);
    return k ? rutaEn(base, `/quien-incumple/${k}?desde=sanciones`) : null;
  };
  const { osinfor: o, serfor: s, oefa: e } = sanciones;
  const coincide = (nombre: string, ruc?: string | null) => !q || normal(nombre).includes(normal(q)) || (!!ruc && ruc.includes(q));

  // Los filtros de la lista: región, año, sector (sólo el OEFA) y el orden. Sólo valen los valores que existen en los datos.
  const anioDe = (x: { anio?: number | string | null; fecha?: string | null }) => (x.anio ? String(x.anio) : x.fecha ? x.fecha.slice(0, 4) : null);
  const opciones = (valores: (string | null | undefined)[]) => [...new Set(valores.filter((v): v is string => !!v))];
  const fuenteLista = ver === "forestal" ? s.empresas : ver === "contaminacion" ? e.empresas : o.empresas;
  const regiones = opciones(fuenteLista.map((x) => ("departamento" in x ? x.departamento : x.ambito))).sort((a, b) => a.localeCompare(b, "es"));
  const anios = opciones(fuenteLista.map(anioDe)).sort().reverse();
  const sectores = ver === "contaminacion" ? opciones(e.empresas.map((x) => x.sector)).sort((a, b) => a.localeCompare(b, "es")) : [];
  const dep = regiones.includes(searchParams?.dep ?? "") ? (searchParams!.dep as string) : "";
  const anio = anios.includes(searchParams?.anio ?? "") ? (searchParams!.anio as string) : "";
  const sector = sectores.includes(searchParams?.sector ?? "") ? (searchParams!.sector as string) : "";
  const porMulta = searchParams?.orden === "multa" && ver !== "forestal";
  const filtros = { dep: dep || undefined, anio: anio || undefined, sector: sector || undefined, orden: porMulta ? "multa" : undefined };
  const hayFiltros = !!(dep || anio || sector || porMulta);
  const pasa = (x: { departamento?: string | null; ambito?: string | null; anio?: number | string | null; fecha?: string | null; sector?: string | null }) =>
    (!dep || (x.departamento ?? x.ambito) === dep) && (!anio || anioDe(x) === anio) && (!sector || x.sector === sector);
  const ordenar = <T extends { multa_uit?: number | null }>(lista: T[]) => (porMulta ? [...lista].sort((a, b) => (b.multa_uit ?? 0) - (a.multa_uit ?? 0)) : lista);

  const deBosques = ordenar(o.empresas.filter((x) => coincide(x.nombre, x.ruc) && (ver !== "bosques" || pasa(x))));
  const deForestal = s.empresas.filter((x) => coincide(x.nombre, x.ruc) && (ver !== "forestal" || pasa(x)));
  const deContaminacion = ordenar(e.empresas.filter((x) => coincide(x.nombre, x.ruc) && (ver !== "contaminacion" || pasa(x))));
  const deRepiten = [...sanciones.ranking, ...sanciones.ranking_forestal.filter((r) => !sanciones.ranking.some((x) => x.nombre === r.nombre))]
    .filter((x) => coincide(x.nombre, x.ruc))
    .sort((a, b) => b.total - a.total);

  let tarjetas: Tarjeta[] = [];
  if (ver === "bosques") {
    tarjetas = deBosques.map((x, i) => ({
      clave: `${x.resolucion}-${i}`,
      nombre: x.nombre,
      cifra: uit(x.multa_uit),
      cifraEtiqueta: x.multa_uit ? "de multa" : undefined,
      chips: [
        ...(x.medida ? [{ texto: x.medida, tono: tonoMedida(x.medida) }] : []),
        ...(x.titulo ? [{ texto: x.titulo }] : []),
        ...(x.departamento ? [{ texto: x.departamento }] : []),
      ],
      fecha: x.anio ? String(x.anio) : null,
      lineas: [
        ...(x.infraccion ? [{ etiqueta: "Infracción", texto: x.infraccion }] : []),
        ...(x.resolucion ? [{ etiqueta: "Resolución", texto: x.resolucion, mono: true }] : []),
      ],
    }));
  } else if (ver === "forestal") {
    tarjetas = deForestal.map((x, i) => ({
      clave: `${x.resolucion}-${i}`,
      nombre: x.nombre,
      cifra: null,
      chips: [...(x.organo ? [{ texto: x.organo, tono: "acento" as Tono }] : []), ...(x.ambito ? [{ texto: x.ambito }] : [])],
      fecha: x.fecha ? fechaCorta(x.fecha) : null,
      lineas: [...(x.ruc ? [{ etiqueta: "RUC", texto: x.ruc, mono: true }] : []), ...(x.resolucion ? [{ etiqueta: "Resolución", texto: x.resolucion, mono: true }] : [])],
    }));
  } else if (ver === "contaminacion") {
    tarjetas = deContaminacion.map((x, i) => ({
      clave: `${x.resolucion}-${i}`,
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
      lineas: [
        ...(x.infraccion ? [{ etiqueta: "Infracción", texto: x.infraccion }] : []),
        ...(x.ruc ? [{ etiqueta: "RUC", texto: x.ruc, mono: true }] : []),
        ...(x.resolucion ? [{ etiqueta: "Resolución", texto: x.resolucion, mono: true }] : []),
      ],
    }));
  } else {
    tarjetas = deRepiten.map((x) => ({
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

  const vistas: { clave: Vista; texto: string; icono: NombreIconoPixel; n: number; titulo: string; que: string }[] = [
    { clave: "bosques", texto: "Bosques (OSINFOR)", icono: "deforestacion", n: deBosques.length, titulo: "Bosques: las sanciones del OSINFOR", que: "Concesiones, permisos y predios forestales que no cumplieron su plan de manejo o talaron sin permiso." },
    { clave: "forestal", texto: "Infractores (SERFOR)", icono: "normas", n: deForestal.length, titulo: "El registro de infractores del SERFOR", que: "Sanciones forestales y de fauna de los gobiernos regionales, el SERFOR, el SERNANP y el OSINFOR." },
    { clave: "contaminacion", texto: "Contaminación (OEFA)", icono: "alerta", n: deContaminacion.length, titulo: "Contaminación: las sanciones del OEFA", que: "Empresas que contaminaron o no cumplieron sus compromisos ambientales." },
    { clave: "repiten", texto: "Los que más se repiten", icono: "quien", n: deRepiten.length, titulo: "Los que más se repiten", que: "Las sanciones de las tres fuentes a la misma empresa, sumadas por su RUC o su nombre." },
  ];
  const activa = vistas.find((v) => v.clave === ver)!;
  const fuenteActiva = ver === "bosques" ? o : ver === "forestal" ? s : ver === "contaminacion" ? e : null;
  const naturales = o.sanciones_a_personas_naturales + s.sanciones_a_personas_naturales + e.sanciones_a_personas_naturales;

  const barras = (filas: { nombre: string; n: number }[], tono: "perdida" | "fuego" | "oro" | "acento" = "perdida") => {
    const max = Math.max(1, ...filas.map((f) => f.n));
    const color = tono === "fuego" ? "bg-[rgb(var(--nat-fuego))]" : tono === "oro" ? "bg-[rgb(var(--nat-oro))]" : tono === "acento" ? "bg-granate" : "bg-[rgb(var(--nat-perdida-2))]";
    return (
      <ul className="space-y-2.5">
        {filas.map((f) => (
          <li key={f.nombre}>
            <div className="flex items-baseline justify-between gap-3 text-meta">
              <span className="min-w-0 truncate text-ink">{f.nombre}</span>
              <span className="shrink-0 font-semibold tabular-nums text-ink">{numero(f.n)}</span>
            </div>
            <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-sm bg-paperDeep">
              <span className={`block h-full rounded-sm ${color}`} style={{ width: `${Math.max(2, Math.round((f.n / max) * 100))}%` }} />
            </span>
          </li>
        ))}
      </ul>
    );
  };

  // Qué sanciona cada fuente y dónde: sólo sin búsqueda (con búsqueda, lo que importa son las tarjetas).
  const contexto =
    q || ver === "repiten" ? null : ver === "bosques" ? (
      <div className="grid gap-4 xl:grid-cols-3">
        <Caja titulo="Dónde sanciona más" icono="lugar" tono="perdida" meta="Sanciones por departamento">
          {barras(o.por_departamento.slice(0, 6).map((d) => ({ nombre: d.departamento, n: d.n })))}
        </Caja>
        <Caja titulo="A qué permisos" icono="deforestacion" tono="perdida" meta="Por tipo de título habilitante">
          {barras(o.por_titulo.slice(0, 6).map((d) => ({ nombre: d.titulo, n: d.n })), "acento")}
        </Caja>
        <Caja titulo="Con qué sanción" icono="quien" tono="oro" meta={`${numero(Math.round(o.multa_total_uit))} UIT en multas`}>
          {barras(o.por_tipo.map((d) => ({ nombre: d.tipo, n: d.n })), "oro")}
          <p className="mt-4 rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">
            {numero(o.caducidades)} terminaron con la caducidad del permiso o la concesión. Muchas sancionadas son comunidades nativas: la sanción recae en el titular del
            permiso, aunque la tala la haya hecho otro.
          </p>
        </Caja>
      </div>
    ) : ver === "forestal" ? (
      <div className="grid gap-4 lg:grid-cols-2">
        <Caja titulo="Quién sancionó" icono="normas" meta="Por órgano que impuso la sanción">
          {barras(s.por_organo.slice(0, 6).map((d) => ({ nombre: d.organo, n: d.n })), "acento")}
        </Caja>
        <Caja titulo="Dónde" icono="lugar" tono="perdida" meta="Por oficina o gobierno regional">
          {barras(s.por_ambito.slice(0, 6).map((d) => ({ nombre: d.ambito, n: d.n })))}
        </Caja>
      </div>
    ) : (
      <div className="grid gap-4 xl:grid-cols-3">
        <Caja titulo="Por sector" icono="alerta" tono="fuego" meta="Infracciones y multas por sector" className="xl:col-span-2">
          <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
            {e.sectores.slice(0, 6).map((x) => {
              const max = Math.max(1, ...e.sectores.map((y) => y.infracciones));
              return (
                <li key={x.sector} className="rounded-xl border border-line p-3">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate text-dato font-semibold text-ink">{x.sector}</span>
                    <span className="shrink-0 font-mono text-micro text-inkSoft">{numero(Math.round(x.multa_uit))} UIT</span>
                  </div>
                  <span aria-hidden className="mt-2 block h-2 overflow-hidden rounded-sm bg-paperDeep">
                    <span className="block h-full rounded-sm bg-[rgb(var(--nat-fuego))]" style={{ width: `${Math.max(2, Math.round((x.infracciones / max) * 100))}%` }} />
                  </span>
                  <p className="mt-1.5 text-micro text-inkSoft">
                    {numero(x.infracciones)} infracciones en {numero(x.resoluciones)} resoluciones
                  </p>
                </li>
              );
            })}
          </ul>
        </Caja>
        <Caja titulo="Dónde" icono="lugar" tono="fuego" meta="Infracciones por departamento">
          {barras(e.por_departamento.slice(0, 6).map((d) => ({ nombre: d.departamento, n: d.n })), "fuego")}
        </Caja>
      </div>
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
      nav={vistas.map((v) => ({
        href: url({ ver: v.clave === "bosques" ? undefined : v.clave, q: q || undefined }),
        texto: v.texto,
        icono: v.icono,
        cuenta: numero(v.n),
        activa: v.clave === ver,
      }))}
      lateral={
        <div className="space-y-3">
          <form action={ruta} method="get" role="search" className="rounded-xl border border-line bg-paperSoft p-3">
            {ver !== "bosques" ? <input type="hidden" name="ver" value={ver} /> : null}
            <label htmlFor="q-sanciones" className="block text-micro font-semibold text-inkSoft">
              Buscar una empresa
            </label>
            <div className="mt-1.5 flex gap-1.5">
              <input
                id="q-sanciones"
                type="search"
                name="q"
                defaultValue={q}
                placeholder="Nombre o RUC"
                className="h-11 min-w-0 flex-1 rounded-lg border border-line bg-paper px-3 text-destacado text-ink placeholder:text-mute focus:border-granate focus:outline-none"
              />
              <button type="submit" aria-label="Buscar" className="nat-boton grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-granate text-paper">
                <Search size={17} aria-hidden />
              </button>
            </div>
            {q ? (
              <a href={url({ ver: ver === "bosques" ? undefined : ver })} className="mt-2 inline-flex min-h-9 items-center text-micro font-semibold text-granate hover:underline">
                Quitar la búsqueda «{q}»
              </a>
            ) : null}
          </form>
          <div className="flex gap-2.5 rounded-xl border border-line p-3">
            <IconoPixel nombre="alerta" tamano={15} className="mt-0.5 text-granate" />
            <p className="text-micro leading-relaxed text-inkSoft">
              Sólo nombramos personas jurídicas. Otras {numero(naturales)} sanciones a personas naturales se cuentan, sin nombre.
            </p>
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
      {/* En el celular, las sanciones antes que el resumen de dónde y qué (en la computadora, el resumen arriba). */}
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-titulo font-bold leading-tight tracking-[-0.02em] text-ink">{activa.titulo}</h2>
            <p className="mt-1 max-w-[70ch] text-meta leading-relaxed text-inkSoft">{activa.que}</p>
          </div>
          {fuenteActiva?.antiguo ? <Chip tono="fuego">Datos viejos: el último corte es del {fecha(fuenteActiva.corte)}</Chip> : null}
        </div>

        {contexto ? <div className="order-2 lg:order-none">{contexto}</div> : null}

        <Caja
          className="order-1 lg:order-none"
          titulo={q ? `Resultados para «${q}»` : ver === "repiten" ? "Las que suman más sanciones" : porMulta ? "Las multas más altas" : hayFiltros ? "Las que cumplen el filtro" : "Todas, de la más reciente a la más antigua"}
          icono={q ? "explorar" : activa.icono}
          meta={
            ver === "repiten"
              ? `Las ${numero(tarjetas.length)} con más sanciones sumando las tres listas`
              : q
                ? `${numero(tarjetas.length)} de las ${numero(fuenteActiva === o ? o.empresas.length : fuenteActiva === s ? s.empresas.length : e.empresas.length)} sanciones a personas jurídicas`
                : `${numero(tarjetas.length)} sanciones a personas jurídicas${dep ? `, ${dep}` : ""}${anio ? `, ${anio}` : ""}${sector ? `, ${sector}` : ""}, de diez en diez`
          }
          cuerpo="p-3 sm:p-4"
        >
          {ver !== "repiten" ? (
            <form action={ruta} method="get" className="mb-3 grid grid-cols-2 gap-2 rounded-xl border border-line bg-paperSoft p-3 lg:grid-cols-[repeat(4,minmax(0,1fr))_auto]">
              {ver !== "bosques" ? <input type="hidden" name="ver" value={ver} /> : null}
              {q ? <input type="hidden" name="q" value={q} /> : null}
              <label className="min-w-0 text-micro font-semibold text-inkSoft">
                {ver === "forestal" ? "Quién sancionó" : "Región"}
                <select name="dep" defaultValue={dep} className="mt-1 block h-10 w-full min-w-0 rounded-lg border border-line bg-paper px-2 text-meta font-normal text-ink">
                  <option value="">Todas</option>
                  {regiones.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
              <label className="min-w-0 text-micro font-semibold text-inkSoft">
                Año
                <select name="anio" defaultValue={anio} className="mt-1 block h-10 w-full min-w-0 rounded-lg border border-line bg-paper px-2 text-meta font-normal text-ink">
                  <option value="">Todos</option>
                  {anios.map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </label>
              {sectores.length ? (
                <label className="min-w-0 text-micro font-semibold text-inkSoft">
                  Sector
                  <select name="sector" defaultValue={sector} className="mt-1 block h-10 w-full min-w-0 rounded-lg border border-line bg-paper px-2 text-meta font-normal text-ink">
                    <option value="">Todos</option>
                    {sectores.map((x) => (
                      <option key={x} value={x}>
                        {x}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              {ver !== "forestal" ? (
                <label className="min-w-0 text-micro font-semibold text-inkSoft">
                  Orden
                  <select name="orden" defaultValue={porMulta ? "multa" : ""} className="mt-1 block h-10 w-full min-w-0 rounded-lg border border-line bg-paper px-2 text-meta font-normal text-ink">
                    <option value="">Las más recientes primero</option>
                    <option value="multa">Las multas más altas primero</option>
                  </select>
                </label>
              ) : null}
              <div className="col-span-2 flex items-end gap-2 lg:col-span-1">
                <button type="submit" className="nat-boton h-10 flex-1 rounded-lg bg-granate px-4 text-meta font-semibold text-paper lg:flex-none">
                  Filtrar
                </button>
                {hayFiltros ? (
                  <a href={url({ ver: ver === "bosques" ? undefined : ver, q: q || undefined })} className="nat-boton inline-flex h-10 items-center rounded-lg border border-line bg-paper px-3 text-meta font-semibold text-ink">
                    Quitar
                  </a>
                ) : null}
              </div>
            </form>
          ) : null}
          {visibles.length ? (
            <ol className="grid gap-3 xl:grid-cols-2">
              {visibles.map((t, i) => (
                <li key={t.clave} className="flex min-w-0 flex-col rounded-xl border border-line bg-paper p-4 transition-colors duration-rapido hover:border-granate/40">
                  <div className="flex items-start gap-3">
                    <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-paperSoft font-mono text-micro font-semibold tabular-nums text-inkSoft">
                      {(pag - 1) * TAMANO + i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-display text-cuerpo font-bold leading-snug text-ink">
                        {ficha(t.nombre) ? (
                          <Link href={ficha(t.nombre)!} className="underline-offset-2 hover:text-granate hover:underline">
                            {t.nombre}
                          </Link>
                        ) : (
                          t.nombre
                        )}
                      </h3>
                      {t.chips.length || t.fecha ? (
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {t.chips.map((c) => (
                            <Chip key={c.texto} tono={c.tono}>
                              {c.texto}
                            </Chip>
                          ))}
                          {t.fecha ? <Fecha>{t.fecha}</Fecha> : null}
                        </div>
                      ) : null}
                    </div>
                    {t.cifra ? (
                      <div className="shrink-0 text-right">
                        <p className="font-display text-bloque font-bold leading-none tabular-nums text-ink">{t.cifra}</p>
                        {t.cifraEtiqueta ? <p className="mt-1 text-micro text-inkSoft">{t.cifraEtiqueta}</p> : null}
                      </div>
                    ) : null}
                  </div>
                  {t.fuentes ? (
                    <div className="mt-3 grid grid-cols-3 gap-1.5 sm:pl-11">
                      {t.fuentes.map((f) => (
                        <div key={f.nombre} className={`rounded-lg border px-2.5 py-1.5 ${f.n ? "border-granate/30 bg-granate-50" : "border-line"}`}>
                          <p className={`font-display text-dato font-bold tabular-nums ${f.n ? "text-ink" : "text-mute"}`}>{numero(f.n)}</p>
                          <p className="text-micro text-inkSoft">{f.nombre}</p>
                        </div>
                      ))}
                    </div>
                  ) : null}
                  {t.lineas.length ? (
                    <dl className="mt-3 space-y-1.5 border-t border-line pt-3 sm:pl-11">
                      {t.lineas.map((l) => (
                        <div key={l.etiqueta} className="grid gap-x-3 sm:grid-cols-[6rem_minmax(0,1fr)]">
                          <dt className="text-micro font-semibold text-inkSoft">{l.etiqueta}</dt>
                          <dd className={`min-w-0 break-words text-meta leading-snug ${l.mono ? "font-mono text-micro text-ink" : "text-ink"}`}>{l.texto}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                  {ficha(t.nombre) ? (
                    <Link href={ficha(t.nombre)!} className="mt-auto inline-flex min-h-11 items-center gap-1.5 pt-2 text-meta font-semibold text-granate hover:underline sm:pl-11">
                      Ver todas sus sanciones <IconoPixel nombre="flecha" tamano={10} />
                    </Link>
                  ) : null}
                </li>
              ))}
            </ol>
          ) : (
            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed border-line px-4 py-10 text-center">
              <IconoPixel nombre="explorar" tamano={24} className="text-mute" />
              <p className="text-dato font-semibold text-ink">No hay sanciones a una persona jurídica con ese nombre o RUC en esta lista.</p>
              <p className="text-meta text-inkSoft">Prueba en otra lista de la izquierda o con menos palabras.</p>
            </div>
          )}
          <div className="mt-3 border-t border-line px-1 pt-3">
            <Paginacion
              pagina={pag}
              paginas={paginas}
              total={tarjetas.length}
              tamano={TAMANO}
              nombre={ver === "repiten" ? "sancionados" : "sanciones"}
              href={(n) => url({ ver: ver === "bosques" ? undefined : ver, q: q || undefined, ...filtros, pagina: n > 1 ? String(n) : undefined })}
            />
          </div>
        </Caja>

        <Caja titulo="Quién sanciona y quién investiga" icono="quien" nivel={3} className="order-3 lg:order-none">
          <Responsables lista={RESPONSABLES.sanciones} nota="Tres entidades sancionan por la vía administrativa; los delitos los investiga la fiscalía ambiental." />
        </Caja>
        <Caja titulo="Sobre estos datos" icono="fuentes" tono="neutro" nivel={3} className="order-3 lg:order-none">
          <p className="max-w-[80ch] text-meta leading-relaxed text-inkSoft">
            {fuenteActiva ? `${fuenteActiva.nota} ` : ""}
            {sanciones.nota} Una sanción es una decisión administrativa: puede haber sido apelada o anulada después. El detalle de cada caso está en la
            resolución de la entidad.
          </p>
        </Caja>
      </div>
    </Tablero>
  );
}
