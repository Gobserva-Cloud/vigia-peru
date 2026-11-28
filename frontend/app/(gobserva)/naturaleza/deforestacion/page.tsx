import type { Metadata } from "next";
import { Capitulo } from "@/components/naturaleza/Capitulo";
import Link from "next/link";
import { Satellite, X } from "lucide-react";
import { Paginacion } from "@/components/gobserva/ui/Paginacion";
import { MapaPixeles } from "@/components/naturaleza/MapaPixeles";
import { BarraCuadros, FuenteDato, Pestanas } from "@/components/naturaleza/comun";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { alertas, diaMes, mapa, mesCorto, nombreMes, perdida, rangoFechas } from "@/lib/naturaleza-datos";

type Params = { ver?: string; departamento?: string; pagina?: string };

export const metadata: Metadata = {
  title: "Deforestación",
  description: "Las alertas de pérdida de bosque de Geobosques en 2026, mes a mes, por región y por distrito, y 25 años de bosque perdido en el Perú.",
  alternates: { canonical: urlCanonica("naturaleza", "/deforestacion") },
};

export const revalidate = 3600;
const TAMANO = 10;

/**
 * Deforestación (Gobserva Naturaleza): «2026», las alertas de Geobosques mes a mes en el mapa en cuadros, con el ranking
 * de regiones y los distritos (de una región si se elige, de diez en diez); «25 años», la pérdida de cada año de 2001 a
 * 2025 en el mismo mapa.
 */
export default function Deforestacion({ searchParams }: { searchParams?: Params }) {
  const base = baseProducto("naturaleza");
  const ver = searchParams?.ver === "historia" ? "historia" : "anio";
  const dep = /^\d{2}$/.test(searchParams?.departamento ?? "") ? searchParams!.departamento! : null;
  const pagina = Math.max(1, Number(searchParams?.pagina) || 1);
  const ruta = rutaEn(base, "/deforestacion");
  const url = (p: Record<string, string | undefined>) => {
    const q = new URLSearchParams(Object.entries(p).filter((e): e is [string, string] => !!e[1]));
    return q.size ? `${ruta}?${q}` : ruta;
  };

  const u = alertas.ultima;
  const a = alertas.anio;
  const ultimaPorDep = new Map(u.por_departamento.map((d) => [d.ubigeo, d.alertas]));
  const departamentos = a.por_departamento.map((d) => ({ codigo: Number(d.ubigeo), nombre: d.nombre, total: d.alertas, ultima: ultimaPorDep.get(d.ubigeo) ?? 0 }));
  const nombreDep = dep ? a.por_departamento.find((d) => d.ubigeo === dep)?.nombre ?? null : null;
  const distritos = a.distritos.filter((d) => !dep || d.ubigeo.startsWith(dep));
  const paginas = Math.max(1, Math.ceil(distritos.length / TAMANO));
  const pag = Math.min(pagina, paginas);
  const visibles = distritos.slice((pag - 1) * TAMANO, pag * TAMANO);
  const maxDep = Math.max(...a.por_departamento.map((d) => d.alertas));
  const maxDis = Math.max(1, ...distritos.map((d) => d.alertas));

  const meses = mapa.alertas.meses.map((m) => {
    const n = Number(m.mes.slice(5, 7));
    return { corto: mesCorto(n), largo: `${nombreMes(n)} de ${m.mes.slice(0, 4)}`, valor: m.alertas, capa: m.capa };
  });
  const anios = perdida.anios.map((x) => ({ corto: `’${String(x.anio).slice(2)}`, largo: String(x.anio), valor: null, capa: x.capa }));

  return (
    <div className="container-page pb-12 pt-5 sm:pt-8">
      <Capitulo
        migas={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Deforestación" }]}
        icono="deforestacion"
        titulo="Cada cambio deja una huella."
        cifras={[{ valor: numero(a.alertas), etiqueta: `alertas de pérdida de bosque en ${a.anio}` }, { valor: numero(u.alertas), etiqueta: `en la última entrega, ${rangoFechas(u.desde, u.hasta)}` }]}
        pie={<>Geobosques, Ministerio del Ambiente. Datos al {diaMes(u.hasta)}.</>}
        escena="arboles"
        bajada={
          <>
            En {a.anio}, Geobosques marcó <b className="font-semibold text-ink">{numero(a.alertas)} alertas</b> de pérdida de bosque hasta el {diaMes(a.hasta)}. Cada
        alerta es un punto donde el satélite vio desaparecer el bosque; no es una medida de hectáreas.
          </>
        }
      />

      <div className="mt-5">
        <Pestanas
          etiqueta="Qué ver"
          activa={ver}
          items={[
            { clave: "anio", texto: `${a.anio}, mes a mes`, href: url({ departamento: dep ?? undefined }) },
            { clave: "historia", texto: "25 años de pérdida", href: url({ ver: "historia" }) },
          ]}
        />
      </div>

      {ver === "anio" ? (
        <>
          <MapaPixeles
            className="mt-5"
            grilla={mapa.grilla}
            celdas={mapa.celdas}
            departamento={mapa.departamento}
            bosque={mapa.bosque}
            cuadros={meses}
            ultima={{ capa: mapa.alertas.ultima.capa, etiqueta: rangoFechas(u.desde, u.hasta) }}
            departamentos={departamentos}
            unidad="alertas"
            descripcion={`Mapa del Perú en cuadros con las alertas de pérdida de bosque de ${a.anio}, mes a mes.`}
            enlaceDepartamento={`${ruta}?departamento={codigo}#distritos`}
          />

          <div className="mt-10 grid gap-10 lg:grid-cols-2">
            <section aria-labelledby="regiones-t">
              <h2 id="regiones-t" className="font-display text-seccion font-bold leading-tight text-ink">Por región</h2>
              <ol className="mt-3 divide-y divide-line border-y border-line">
                {a.por_departamento.slice(0, 10).map((d, i) => (
                  <li key={d.ubigeo}>
                    <Link
                      href={`${url({ departamento: d.ubigeo })}#distritos`}
                      scroll={false}
                      aria-current={dep === d.ubigeo ? "true" : undefined}
                      className={`grid min-h-12 grid-cols-[1.5rem_minmax(0,1fr)_auto_auto] items-center gap-3 py-2 hover:bg-paperSoft ${dep === d.ubigeo ? "bg-paperSoft" : ""}`}
                    >
                      <span aria-hidden className="text-right text-dato font-bold tabular-nums text-mute">{i + 1}</span>
                      <span className="truncate text-dato font-semibold text-ink">{d.nombre}</span>
                      <BarraCuadros valor={d.alertas} maximo={maxDep} />
                      <span className="w-20 text-right text-dato font-semibold tabular-nums text-ink">{numero(d.alertas)}</span>
                    </Link>
                  </li>
                ))}
              </ol>
              <p className="mt-2 text-meta text-inkSoft">
                Las demás regiones suman {numero(a.por_departamento.slice(10).reduce((s, d) => s + d.alertas, 0))} alertas.
              </p>
            </section>

            <section aria-labelledby="distritos-t" id="distritos" className="scroll-mt-24">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="distritos-t" className="font-display text-seccion font-bold leading-tight text-ink">
                  {nombreDep ? `Distritos de ${nombreDep}` : "Por distrito"}
                </h2>
                {dep ? (
                  <Link href={`${url({})}#distritos`} scroll={false} className="inline-flex min-h-11 items-center gap-1 text-dato font-semibold text-granate hover:underline">
                    <X size={14} aria-hidden /> Todo el Perú
                  </Link>
                ) : null}
              </div>
              <ol className="mt-3 divide-y divide-line border-y border-line" start={(pag - 1) * TAMANO + 1}>
                {visibles.map((d, i) => (
                  <li key={d.ubigeo} className="grid min-h-14 grid-cols-[1.5rem_minmax(0,1fr)_auto] items-center gap-3 py-2">
                    <span aria-hidden className="text-right text-dato font-bold tabular-nums text-mute">{(pag - 1) * TAMANO + i + 1}</span>
                    <span className="min-w-0">
                      <span className="block truncate text-dato font-semibold text-ink">{d.distrito}</span>
                      <span className="block truncate text-meta text-inkSoft">
                        {d.provincia}, {d.departamento}
                        {d.ultima ? <>. {numero(d.ultima)} en la última entrega</> : null}
                      </span>
                    </span>
                    <span className="flex items-center gap-3">
                      <span className="text-right text-dato font-semibold tabular-nums text-ink">{numero(d.alertas)}</span>
                      <Link
                        href={rutaEn(base, `/satelite?lugar=${d.ubigeo}`)}
                        aria-label={`Ver ${d.distrito} desde el satélite`}
                        className="grid h-11 w-11 place-items-center rounded-lg border border-line text-granate hover:border-granate"
                      >
                        <Satellite size={16} aria-hidden />
                      </Link>
                    </span>
                  </li>
                ))}
              </ol>
              <div className="mt-2">
                <Paginacion
                  pagina={pag}
                  paginas={paginas}
                  total={distritos.length}
                  tamano={TAMANO}
                  nombre="distritos"
                  href={(n) => `${url({ departamento: dep ?? undefined, pagina: n > 1 ? String(n) : undefined })}#distritos`}
                />
              </div>
              <span className="sr-only">Máximo por distrito: {numero(maxDis)}</span>
            </section>
          </div>
          <FuenteDato className="mt-6" nombre="Geobosques, Ministerio del Ambiente" url={alertas.fuente.url} fecha={diaMes(a.hasta)} />
        </>
      ) : (
        <>
          <MapaPixeles
            className="mt-5"
            grilla={mapa.grilla}
            celdas={mapa.celdas}
            departamento={mapa.departamento}
            bosque={mapa.bosque}
            cuadros={anios}
            departamentos={departamentos.map((d) => ({ codigo: d.codigo, nombre: d.nombre, total: d.total }))}
            cifrasDepartamento={false}
            unidad="pérdida"
            descripcion="Mapa del Perú en cuadros con la pérdida de bosque húmedo de cada año, de 2001 a 2025: avanza desde las carreteras y los ríos de la selva central y Ucayali."
          />
          <p className="mt-4 max-w-[70ch] text-meta leading-relaxed text-inkSoft">
            {perdida.nota} En cada cuadro se cuenta qué parte tuvo pérdida, con una muestra de unos 350 m: sirve para ver dónde y cuándo avanzó, no para sumar
            hectáreas. Las cifras oficiales en hectáreas están en Geobosques.
          </p>
          <FuenteDato className="mt-2" nombre="Geobosques, pérdida de bosque húmedo 2001–2025" url={perdida.fuente.url} />
        </>
      )}
    </div>
  );
}
