import type { Metadata } from "next";
import { Capitulo } from "@/components/naturaleza/Capitulo";
import Link from "next/link";
import { Satellite } from "lucide-react";
import { Paginacion } from "@/components/gobserva/ui/Paginacion";
import { BarraCuadros, FuenteDato, Pestanas, hectareas } from "@/components/naturaleza/comun";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { diaMes } from "@/lib/naturaleza-datos";
import { anp, type AreaProtegida } from "@/lib/naturaleza-resumen";

type Params = { ver?: string; ambito?: string; pagina?: string };

export const metadata: Metadata = {
  title: "Áreas protegidas",
  description: "Los parques, reservas y santuarios del Perú (SERNANP), con la deforestación y la minería ilegal que se detectó dentro de cada uno.",
  alternates: { canonical: urlCanonica("naturaleza", "/areas-protegidas") },
};

export const revalidate = 3600;
const TAMANO = 10;

const AMBITOS: { clave: string; texto: string }[] = [
  { clave: "nacional", texto: "Nacionales" },
  { clave: "regional", texto: "Regionales" },
  { clave: "privada", texto: "Privadas" },
  { clave: "zona_reservada", texto: "Zonas reservadas" },
];

/**
 * Áreas protegidas (Gobserva Naturaleza): las 265 de SERNANP, en pestañas: las que tienen deforestación detectada en el año,
 * las que tienen sitios de minería ilegal y todas (por ámbito), de diez en diez; cada una lleva a su ficha.
 */
export default function AreasProtegidas({ searchParams }: { searchParams?: Params }) {
  const base = baseProducto("naturaleza");
  const ver = ["mineria", "todas"].includes(searchParams?.ver ?? "") ? searchParams!.ver! : "deforestacion";
  const ambito = AMBITOS.some((a) => a.clave === searchParams?.ambito) ? searchParams!.ambito! : null;
  const pagina = Math.max(1, Number(searchParams?.pagina) || 1);
  const ruta = rutaEn(base, "/areas-protegidas");
  const url = (p: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries(p).filter((e): e is [string, string] => !!e[1]));
    return q.size ? `${ruta}?${q}` : ruta;
  };
  const t = anp.totales;
  const d = t.deforestacion;

  let lista: AreaProtegida[];
  if (ver === "deforestacion") lista = anp.areas.filter((a) => (a.deforestacion?.ha ?? 0) > 0).sort((a, b) => b.deforestacion!.ha - a.deforestacion!.ha);
  else if (ver === "mineria") lista = anp.areas.filter((a) => (a.mineria_ilegal ?? 0) > 0).sort((a, b) => b.mineria_ilegal! - a.mineria_ilegal!);
  else lista = anp.areas.filter((a) => !ambito || a.ambito === ambito).sort((a, b) => b.hectareas - a.hectareas);
  const paginas = Math.max(1, Math.ceil(lista.length / TAMANO));
  const pag = Math.min(pagina, paginas);
  const visibles = lista.slice((pag - 1) * TAMANO, pag * TAMANO);
  const valor = (a: AreaProtegida) => (ver === "deforestacion" ? a.deforestacion?.ha ?? 0 : ver === "mineria" ? a.mineria_ilegal ?? 0 : a.hectareas);
  const max = Math.max(1, ...lista.map(valor));
  const maxCausa = Math.max(1, ...d.por_causa.map((c) => c.ha));
  const hectareasTotales = Object.values(t.por_ambito).reduce((s, x) => s + x.hectareas, 0);

  return (
    <div className="container-page pb-12 pt-5 sm:pt-8">
      <Capitulo
        migas={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Áreas protegidas" }]}
        icono="areas"
        titulo="Los territorios que debemos proteger."
        cifras={[{ valor: numero(t.areas), etiqueta: "áreas protegidas" }, { valor: hectareas(d.ha), etiqueta: `de bosque perdido adentro en ${d.anio}` }, { valor: numero(t.mineria_ilegal.dentro_de_anp), etiqueta: "sitios de minería ilegal adentro" }]}
        pie={<>SERNANP. Datos al {diaMes(d.hasta)}.</>}
        escena="oso"
        bajada={
          <>
            El Perú tiene {numero(t.areas)} áreas protegidas que cubren {hectareas(hectareasTotales)}. En {d.anio}, el SERNANP detectó{" "}
        <b className="font-semibold text-ink">{hectareas(d.ha)} deforestadas dentro de {numero(d.areas_con_hallazgos)} de ellas</b>, hasta el {diaMes(d.hasta)}, y tiene
        registrados {numero(t.mineria_ilegal.sitios)} sitios de minería ilegal, {numero(t.mineria_ilegal.dentro_de_anp)} adentro.
          </>
        }
      />

      <section aria-labelledby="causas-t" className="mt-6 max-w-2xl">
        <h2 id="causas-t" className="font-display text-bloque font-bold text-ink">Por qué se perdió el bosque adentro, en {d.anio}</h2>
        <ul className="mt-2 grid gap-1.5">
          {d.por_causa
            .filter((c) => c.ha >= 1)
            .map((c) => (
              <li key={c.causa} className="grid grid-cols-[8.5rem_auto_minmax(0,1fr)] items-center gap-3 text-meta">
                <span className="truncate text-inkSoft">{c.causa}</span>
                <BarraCuadros valor={c.ha} maximo={maxCausa} />
                <span className="tabular-nums text-ink">{hectareas(c.ha)}</span>
              </li>
            ))}
        </ul>
      </section>

      <div className="mt-8">
        <Pestanas
          etiqueta="Qué áreas ver"
          activa={ver}
          items={[
            { clave: "deforestacion", texto: `Con deforestación en ${d.anio}`, href: url({}) },
            { clave: "mineria", texto: "Con minería ilegal", href: url({ ver: "mineria" }) },
            { clave: "todas", texto: "Todas", href: url({ ver: "todas" }) },
          ]}
        />
      </div>

      {ver === "todas" ? (
        <div role="group" aria-label="Ámbito" className="mt-3 flex flex-wrap gap-2">
          {[{ clave: "", texto: "Todas" }, ...AMBITOS].map((a) => (
            <Link
              key={a.clave}
              href={url({ ver: "todas", ambito: a.clave || undefined })}
              scroll={false}
              aria-current={(ambito ?? "") === a.clave ? "true" : undefined}
              className={`inline-flex min-h-11 items-center rounded-full border px-4 text-dato ${(ambito ?? "") === a.clave ? "border-granate bg-granate/10 font-semibold text-ink" : "border-line text-inkSoft hover:border-granate/60"}`}
            >
              {a.texto}
            </Link>
          ))}
        </div>
      ) : null}

      <ol className="mt-3 divide-y divide-line border-y border-line">
        {visibles.map((a) => (
          <li key={a.codigo} className="grid min-h-16 grid-cols-[minmax(0,1fr)_auto_2.75rem] items-center gap-3 py-2.5 sm:grid-cols-[minmax(0,1fr)_auto_auto_2.75rem]">
            <Link href={rutaEn(base, `/areas-protegidas/${a.codigo}`)} className="group min-w-0">
              <span className="block truncate text-cuerpo font-semibold text-ink group-hover:text-granate">{a.nombre}</span>
              <span className="block truncate text-meta text-inkSoft">
                {a.categoria}. {a.departamentos.join(", ")}
              </span>
            </Link>
            <BarraCuadros valor={valor(a)} maximo={max} className="hidden sm:inline-flex" />
            <span className="text-right text-dato font-semibold tabular-nums text-ink">
              {ver === "mineria" ? `${numero(a.mineria_ilegal ?? 0)} sitios` : ver === "deforestacion" ? hectareas(a.deforestacion!.ha) : hectareas(a.hectareas)}
            </span>
            <Link
              href={rutaEn(base, `/satelite?anp=${a.codigo}`)}
              aria-label={`Ver ${a.nombre} desde el satélite`}
              className="grid h-11 w-11 place-items-center rounded-lg border border-line text-granate hover:border-granate"
            >
              <Satellite size={16} aria-hidden />
            </Link>
          </li>
        ))}
      </ol>
      <div className="mt-2">
        <Paginacion
          pagina={pag}
          paginas={paginas}
          total={lista.length}
          tamano={TAMANO}
          nombre="áreas"
          href={(n) => url({ ver: ver === "deforestacion" ? undefined : ver, ambito: ambito ?? undefined, pagina: n > 1 ? String(n) : undefined })}
        />
      </div>
      <FuenteDato className="mt-4" nombre="SERNANP, geoservicios" url={anp.fuente.url} fecha={diaMes(anp.actualizado)} />
      <p className="mt-1 max-w-[70ch] text-meta text-inkSoft">{anp.nota}</p>
    </div>
  );
}
