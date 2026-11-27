import type { Metadata } from "next";
import { Search } from "lucide-react";
import { Migas } from "@/components/patrones/Migas";
import { Paginacion } from "@/components/gobserva/ui/Paginacion";
import { BarraCuadros, FuenteDato, Pestanas } from "@/components/naturaleza/comun";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { diaMes } from "@/lib/naturaleza-datos";
import { sanciones } from "@/lib/naturaleza-resumen";

type Params = { ver?: string; q?: string; pagina?: string };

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

/**
 * Quién incumple (Gobserva Naturaleza): las sanciones de OSINFOR (títulos habilitantes forestales), del registro nacional
 * de infractores del SERFOR y del OEFA (contaminación; su último corte es de 2024), y las que más se repiten entre las tres.
 * Sólo se nombran personas jurídicas; las personas naturales sólo se cuentan. Búsqueda por nombre o RUC y listas de diez.
 */
export default function QuienIncumple({ searchParams }: { searchParams?: Params }) {
  const base = baseProducto("naturaleza");
  const ver: Vista = VISTAS.includes(searchParams?.ver as Vista) ? (searchParams!.ver as Vista) : "bosques";
  const q = (searchParams?.q ?? "").trim().slice(0, 80);
  const pagina = Math.max(1, Number(searchParams?.pagina) || 1);
  const ruta = rutaEn(base, "/quien-incumple");
  const url = (p: Record<string, string | undefined>) => {
    const s = new URLSearchParams(Object.entries(p).filter((e): e is [string, string] => !!e[1]));
    return s.size ? `${ruta}?${s}` : ruta;
  };
  const { osinfor: o, serfor: s, oefa: e } = sanciones;
  const coincide = (nombre: string, ruc?: string | null) => !q || normal(nombre).includes(normal(q)) || (!!ruc && ruc.includes(q));

  type Fila = { clave: string; nombre: string; detalle: string; dato: string | null; extra: string | null };
  let filas: Fila[] = [];
  if (ver === "bosques") {
    filas = o.empresas
      .filter((x) => coincide(x.nombre, x.ruc))
      .map((x, i) => ({
        clave: `${x.resolucion}-${i}`,
        nombre: x.nombre,
        detalle: [x.titulo, x.departamento, x.anio].filter(Boolean).join(". "),
        dato: [x.medida, uit(x.multa_uit)].filter(Boolean).join(", ") || null,
        extra: [x.infraccion ? `Infracción: ${x.infraccion}` : null, x.resolucion ? `Resolución ${x.resolucion}` : null].filter(Boolean).join(". ") || null,
      }));
  } else if (ver === "forestal") {
    filas = s.empresas
      .filter((x) => coincide(x.nombre, x.ruc))
      .map((x, i) => ({
        clave: `${x.resolucion}-${i}`,
        nombre: x.nombre,
        detalle: [x.ruc ? `RUC ${x.ruc}` : null, x.ambito, fecha(x.fecha)].filter(Boolean).join(". "),
        dato: x.organo,
        extra: x.resolucion,
      }));
  } else if (ver === "contaminacion") {
    filas = e.empresas
      .filter((x) => coincide(x.nombre, x.ruc))
      .map((x, i) => ({
        clave: `${x.resolucion}-${i}`,
        nombre: x.nombre,
        detalle: [x.sector, x.departamento, fecha(x.fecha)].filter(Boolean).join(". "),
        dato: [uit(x.multa_uit), x.infracciones > 1 ? `${x.infracciones} infracciones` : null].filter(Boolean).join(", ") || x.medida,
        extra: [x.infraccion, x.resolucion ? `Resolución ${x.resolucion}` : null].filter(Boolean).join(". ") || null,
      }));
  } else {
    filas = [...sanciones.ranking, ...sanciones.ranking_forestal.filter((r) => !sanciones.ranking.some((x) => x.nombre === r.nombre))]
      .filter((x) => coincide(x.nombre, x.ruc))
      .sort((a, b) => b.total - a.total)
      .map((x) => ({
        clave: x.nombre,
        nombre: x.nombre,
        detalle: [x.ruc ? `RUC ${x.ruc}` : null, [x.osinfor && `OSINFOR ${x.osinfor}`, x.serfor && `SERFOR ${x.serfor}`, x.oefa && `OEFA ${x.oefa}`].filter(Boolean).join(", ")]
          .filter(Boolean)
          .join(". "),
        dato: `${numero(x.total)} sanciones`,
        extra: null,
      }));
  }
  const paginas = Math.max(1, Math.ceil(filas.length / TAMANO));
  const pag = Math.min(pagina, paginas);
  const visibles = filas.slice((pag - 1) * TAMANO, pag * TAMANO);

  const resumen = [
    { nombre: "OSINFOR", que: "Concesiones y permisos forestales", n: o.total, corte: o.corte, antiguo: false },
    { nombre: "SERFOR", que: "Registro nacional de infractores forestales", n: s.total, corte: s.corte, antiguo: false },
    { nombre: "OEFA", que: "Contaminación y daño ambiental", n: e.total, corte: e.corte, antiguo: !!e.antiguo },
  ];
  const maxDep = Math.max(1, ...o.por_departamento.map((d) => d.n));
  const fuenteActiva = ver === "bosques" ? o : ver === "forestal" ? s : ver === "contaminacion" ? e : null;

  return (
    <div className="container-page pb-12 pt-5 sm:pt-8">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Quién incumple" }]} />
      <h1 className="mt-3 font-display text-cifra font-bold leading-tight text-ink sm:text-titulo">Quién incumple</h1>
      <p className="mt-1 max-w-[70ch] text-dato leading-relaxed text-inkSoft">
        Las sanciones que publican el OSINFOR, el SERFOR y el OEFA por talar sin permiso, no cumplir un plan de manejo o contaminar. Sólo nombramos
        empresas, comunidades, asociaciones y municipios; las personas naturales sancionadas se cuentan, sin nombre.
      </p>

      <ul className="mt-5 grid gap-3 sm:grid-cols-3">
        {resumen.map((r) => (
          <li key={r.nombre} className="border-t border-line pt-3">
            <p className="text-meta font-semibold text-inkSoft">
              {r.nombre}: {r.que}
            </p>
            <p className="mt-1 font-display text-cifra font-bold tabular-nums leading-none text-ink">{numero(r.n)}</p>
            <p className={`mt-1 text-meta ${r.antiguo ? "font-semibold text-ink" : "text-inkSoft"}`}>
              {r.antiguo ? "Datos viejos: " : "Hasta el "}
              {fecha(r.corte)}
            </p>
          </li>
        ))}
      </ul>

      <div className="mt-8">
        <Pestanas
          etiqueta="Qué sanciones ver"
          activa={ver}
          items={[
            { clave: "bosques", texto: "Bosques (OSINFOR)", href: url({ q: q || undefined }) },
            { clave: "forestal", texto: "Infractores (SERFOR)", href: url({ ver: "forestal", q: q || undefined }) },
            { clave: "contaminacion", texto: "Contaminación (OEFA)", href: url({ ver: "contaminacion", q: q || undefined }) },
            { clave: "repiten", texto: "Los que más se repiten", href: url({ ver: "repiten", q: q || undefined }) },
          ]}
        />
      </div>

      <form action={ruta} method="get" role="search" className="mt-4 flex max-w-xl gap-2">
        {ver !== "bosques" ? <input type="hidden" name="ver" value={ver} /> : null}
        <label className="min-w-0 flex-1">
          <span className="sr-only">Buscar por nombre o RUC</span>
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Nombre de la empresa o RUC"
            className="h-12 w-full rounded-lg border border-line bg-paper px-3 text-destacado text-ink placeholder:text-mute focus:border-granate focus:outline-none"
          />
        </label>
        <button type="submit" className="inline-flex h-12 items-center gap-1.5 rounded-lg bg-granate px-4 text-dato font-bold text-paper hover:bg-granate-700">
          <Search size={16} aria-hidden /> Buscar
        </button>
      </form>

      {ver === "bosques" && !q ? (
        <div className="mt-5 grid gap-6 lg:grid-cols-2">
          <div>
            <h2 className="font-display text-bloque font-bold text-ink">Dónde sanciona más el OSINFOR</h2>
            <ul className="mt-2 grid gap-1.5">
              {o.por_departamento.slice(0, 6).map((d) => (
                <li key={d.departamento} className="grid grid-cols-[8rem_auto_minmax(0,1fr)] items-center gap-3 text-meta">
                  <span className="truncate text-inkSoft">{d.departamento}</span>
                  <BarraCuadros valor={d.n} maximo={maxDep} />
                  <span className="tabular-nums text-ink">{numero(d.n)}</span>
                </li>
              ))}
            </ul>
          </div>
          <p className="max-w-[60ch] text-meta leading-relaxed text-inkSoft">
            De sus {numero(o.total)} sanciones, {numero(o.por_tipo.find((t) => t.tipo === "Multa")?.n ?? 0)} son multas (en total{" "}
            {numero(Math.round(o.multa_total_uit))} UIT) y {numero(o.caducidades)} terminaron con la caducidad del permiso o la concesión.{" "}
            {numero(o.sanciones_a_personas_naturales)} fueron a personas naturales, que no nombramos. Muchas de las sancionadas son comunidades nativas: la
            sanción recae en el titular del permiso, aunque la tala la haya hecho otro.
          </p>
        </div>
      ) : null}

      <ol className="mt-5 divide-y divide-line border-y border-line">
        {visibles.map((f) => (
          <li key={f.clave} className="grid gap-x-4 gap-y-0.5 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
            <div className="min-w-0">
              <p className="text-cuerpo font-semibold text-ink">{f.nombre}</p>
              <p className="text-meta text-inkSoft">{f.detalle}</p>
              {f.extra ? <p className="mt-0.5 text-meta text-mute">{f.extra}</p> : null}
            </div>
            {f.dato ? <p className="text-dato font-semibold tabular-nums text-ink sm:text-right">{f.dato}</p> : null}
          </li>
        ))}
        {!visibles.length ? <li className="py-6 text-dato text-inkSoft">No hay sanciones a una persona jurídica con ese nombre o RUC en esta lista.</li> : null}
      </ol>
      <div className="mt-2">
        <Paginacion
          pagina={pag}
          paginas={paginas}
          total={filas.length}
          tamano={TAMANO}
          nombre={ver === "repiten" ? "sancionados" : "sanciones"}
          href={(n) => url({ ver: ver === "bosques" ? undefined : ver, q: q || undefined, pagina: n > 1 ? String(n) : undefined })}
        />
      </div>
      {fuenteActiva ? (
        <>
          <FuenteDato className="mt-4" nombre={fuenteActiva.nombre} url={fuenteActiva.url} fecha={fecha(fuenteActiva.corte)} />
          <p className="mt-1 max-w-[70ch] text-meta text-inkSoft">
            {fuenteActiva.nota} Aquí, las {numero(fuenteActiva === o ? o.empresas.length : fuenteActiva === s ? s.empresas.length : e.empresas.length)} más recientes a
            personas jurídicas.
          </p>
        </>
      ) : (
        <p className="mt-4 max-w-[70ch] text-meta text-inkSoft">Suma las sanciones de las tres fuentes a la misma empresa, por su RUC o su nombre. {sanciones.nota}</p>
      )}
    </div>
  );
}
