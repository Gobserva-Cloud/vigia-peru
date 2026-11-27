import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Flame, Pickaxe } from "lucide-react";
import { Migas } from "@/components/patrones/Migas";
import { Pixel } from "@/components/pixel/Pixel";
import { BarrasAnios, FuenteDato, hectareas } from "@/components/naturaleza/comun";
import { AntesAhoraLugar } from "@/components/naturaleza/AntesAhoraLugar";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { diaMes } from "@/lib/naturaleza-datos";
import { anp, incendios } from "@/lib/naturaleza-resumen";

export const revalidate = 3600;

const AMBITO: Record<string, string> = { nacional: "Área nacional", regional: "Área de conservación regional", privada: "Área de conservación privada", zona_reservada: "Zona reservada" };

export function generateMetadata({ params }: { params: { codigo: string } }): Metadata {
  const a = anp.areas.find((x) => x.codigo === params.codigo);
  if (!a) return { title: "Área protegida" };
  return {
    title: a.nombre,
    description: `${a.categoria} en ${a.departamentos.join(", ")}: ${hectareas(a.hectareas)}, la deforestación detectada dentro desde 2001 y la minería ilegal, según el SERNANP.`,
    alternates: { canonical: urlCanonica("naturaleza", `/areas-protegidas/${a.codigo}`) },
  };
}

/** La ficha de un área protegida (Gobserva Naturaleza): qué es, cuánto bosque perdió adentro año por año y qué amenaza tiene. */
export default function FichaArea({ params }: { params: { codigo: string } }) {
  const base = baseProducto("naturaleza");
  const a = anp.areas.find((x) => x.codigo === params.codigo);
  if (!a) notFound();
  const def = a.deforestacion;
  const anios = def?.por_anio ? Object.entries(def.por_anio).map(([anio, valor]) => ({ anio, valor })) : [];
  const minas = anp.mineria_ilegal.filter((m) => m.area === a.codigo);
  const focos = incendios.por_anp_7d.find((f) => f.codigo === a.codigo)?.n ?? 0;

  return (
    <div className="container-page pb-12 pt-5 sm:pt-8">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Áreas protegidas", href: rutaEn(base, "/areas-protegidas") }, { etiqueta: a.nombre }]} />
      <div className="mt-3 flex items-start gap-4">
        <span aria-hidden className="hidden h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-granate-50 p-2 sm:flex">
          <Pixel nombre="letrero" escala={4} acento="accion" />
        </span>
        <div className="min-w-0">
          <h1 className="text-balance font-display text-cifra font-bold leading-tight text-ink sm:text-titulo">{a.nombre}</h1>
          <p className="mt-1 text-dato text-inkSoft">
            {a.categoria}. {AMBITO[a.ambito] ?? a.ambito}, en {a.departamentos.join(", ")}.
          </p>
        </div>
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-3 border-y border-line py-4 sm:grid-cols-4">
        <div>
          <dt className="text-meta text-inkSoft">Superficie</dt>
          <dd className="text-bloque font-bold tabular-nums text-ink">{hectareas(a.hectareas)}</dd>
        </div>
        <div>
          <dt className="text-meta text-inkSoft">Deforestado desde 2001</dt>
          <dd className="text-bloque font-bold tabular-nums text-ink">{def?.ha_desde_2001 != null ? hectareas(def.ha_desde_2001) : "Sin datos"}</dd>
        </div>
        <div>
          <dt className="text-meta text-inkSoft">Minería ilegal</dt>
          <dd className="text-bloque font-bold tabular-nums text-ink">{minas.length ? `${numero(minas.length)} sitios` : "Ninguno registrado"}</dd>
        </div>
        <div>
          <dt className="text-meta text-inkSoft">Focos de calor, 7 días</dt>
          <dd className="text-bloque font-bold tabular-nums text-ink">{numero(focos)}</dd>
        </div>
      </dl>
      {a.norma ? (
        <p className="mt-2 text-meta text-inkSoft">
          Creada por {a.norma}
          {a.fecha_norma ? <>, el {diaMes(a.fecha_norma)} de {a.fecha_norma.slice(0, 4)}</> : null}.
        </p>
      ) : null}

      <section aria-label="Desde el satélite" className="mt-6">
        <AntesAhoraLugar
          lon={a.centro[0]}
          lat={a.centro[1]}
          ayer={new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10)}
          nombre={a.nombre}
          enlaceVisor={rutaEn(base, `/satelite?anp=${a.codigo}`)}
        />
      </section>

      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <section aria-labelledby="def-t">
          <h2 id="def-t" className="font-display text-seccion font-bold leading-tight text-ink">Bosque perdido adentro, año por año</h2>
          {anios.length ? (
            <div className="mt-4">
              <BarrasAnios
                valores={anios}
                unidad="hectáreas"
                ultimoParcial={def ? `${def.anio}: ${hectareas(def.ha)} hasta el ${diaMes(def.ultima_fecha ?? anp.totales.deforestacion.hasta)}, el año aún no termina.` : undefined}
              />
            </div>
          ) : (
            <p className="mt-2 max-w-[60ch] text-dato text-inkSoft">
              El SERNANP no reporta deforestación dentro de esta área en su monitoreo (que cubre {numero(anp.totales.deforestacion.areas_monitoreadas)} áreas).
            </p>
          )}
        </section>

        <section aria-labelledby="min-t">
          <h2 id="min-t" className="flex items-center gap-2 font-display text-seccion font-bold leading-tight text-ink">
            <Pickaxe size={20} aria-hidden className="text-granate" /> Minería ilegal
          </h2>
          {minas.length ? (
            <ul className="mt-3 divide-y divide-line border-y border-line">
              {minas.slice(0, 10).map((m, i) => (
                <li key={i} className="flex min-h-12 items-center justify-between gap-3 py-2 text-dato">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-ink">{m.lugar ?? "Sin nombre"}</span>
                    <span className="block text-meta text-inkSoft">{m.tipo}</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-rotulo font-semibold ${m.estado === "Activo" ? "bg-[rgb(var(--nat-fuego)/0.15)] text-ink" : "bg-paperSoft text-inkSoft"}`}>
                    {m.estado}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-dato text-inkSoft">El SERNANP no tiene sitios de minería ilegal registrados dentro de esta área.</p>
          )}
          {minas.length > 10 ? <p className="mt-2 text-meta text-inkSoft">Y {numero(minas.length - 10)} sitios más.</p> : null}
          {focos ? (
            <p className="mt-4 flex items-center gap-2 text-dato text-ink">
              <Flame size={16} aria-hidden className="text-[rgb(var(--nat-fuego))]" /> {numero(focos)} focos de calor en los últimos 7 días.{" "}
              <Link href={rutaEn(base, "/incendios?ver=areas")} className="font-semibold text-granate hover:underline">
                Ver incendios
              </Link>
            </p>
          ) : null}
        </section>
      </div>
      <FuenteDato className="mt-8" nombre="SERNANP, geoservicios" url={anp.fuente.url} fecha={diaMes(anp.actualizado)} />
    </div>
  );
}
