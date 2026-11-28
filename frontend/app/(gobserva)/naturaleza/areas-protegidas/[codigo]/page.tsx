import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Migas } from "@/components/patrones/Migas";
import { BarrasAnios, hectareas } from "@/components/naturaleza/comun";
import { AntesAhoraLugar } from "@/components/naturaleza/AntesAhoraLugar";
import { IconoPixel } from "@/components/naturaleza/IconoPixel";
import { Caja, Chip, CifraCaja, Fecha } from "@/components/naturaleza/app/ui";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { diaMes } from "@/lib/naturaleza-datos";
import { anp, anpExtra, incendios } from "@/lib/naturaleza-resumen";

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

const fechaLarga = (iso: string) => `${diaMes(iso)} de ${iso.slice(0, 4)}`;

/**
 * La ficha de un área protegida (Gobserva Naturaleza), rehecha el 2026-11-27 con cajas (el usuario: «¿por qué sigue
 * habiendo texto plano con fondo plano?»): el encabezado con su categoría y ámbito, cuatro cifras, el antes y ahora desde el
 * satélite, el bosque perdido adentro año por año, la minería ilegal, los focos de calor y la norma que la creó.
 */
export default function FichaArea({ params }: { params: { codigo: string } }) {
  const base = baseProducto("naturaleza");
  const a = anp.areas.find((x) => x.codigo === params.codigo);
  if (!a) notFound();
  const def = a.deforestacion;
  const extra = anpExtra[a.codigo];
  const anios = def?.por_anio ? Object.entries(def.por_anio).map(([anio, valor]) => ({ anio, valor })) : [];
  const minas = anp.mineria_ilegal.filter((m) => m.area === a.codigo);
  const activas = minas.filter((m) => m.estado === "Activo").length;
  const focos = incendios.por_anp_7d.find((f) => f.codigo === a.codigo)?.n ?? 0;
  const peor = anios.length ? anios.reduce((m, x) => (x.valor > m.valor ? x : m), anios[0]) : null;

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Áreas protegidas", href: rutaEn(base, "/areas-protegidas") }, { etiqueta: a.nombre }]} />

      {/* El encabezado: qué es y dónde, con las acciones. */}
      <header className="mt-4 rounded-2xl border border-line bg-paper p-4 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
          <span aria-hidden className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-granate-50 text-granate">
            <IconoPixel nombre="areas" tamano={28} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap gap-1.5">
              <Chip tono="acento">{a.categoria}</Chip>
              <Chip>{AMBITO[a.ambito] ?? a.ambito}</Chip>
              {a.departamentos.map((d) => (
                <Chip key={d}>{d}</Chip>
              ))}
            </div>
            <h1 className="mt-2.5 text-balance font-display text-cifra font-bold leading-tight tracking-[-0.02em] text-ink sm:text-titulo">{a.nombre}</h1>
            {a.norma ? (
              <p className="mt-1.5 flex flex-wrap items-center gap-2 text-meta text-inkSoft">
                Creada por <span className="font-semibold text-ink">{a.norma}</span>
                {a.fecha_norma ? <Fecha>{fechaLarga(a.fecha_norma)}</Fecha> : null}
              </p>
            ) : null}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col">
            <Link
              href={rutaEn(base, `/satelite?anp=${a.codigo}`)}
              className="nat-boton inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-granate px-4 text-dato font-bold text-paper"
            >
              <IconoPixel nombre="satelite" tamano={15} /> Ver en el satélite
            </Link>
            <Link
              href={rutaEn(base, `/areas-protegidas?area=${a.codigo}`)}
              className="nat-boton inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line px-4 text-dato font-semibold text-ink hover:bg-paperSoft"
            >
              <IconoPixel nombre="explorar" tamano={15} className="text-granate" /> En el mapa
            </Link>
          </div>
        </div>
      </header>

      {/* La foto y qué es, si Wikipedia y Commons la tienen. */}
      {extra?.imagen || extra?.wikipedia ? (
        <div className="mt-4 grid overflow-hidden rounded-2xl border border-line bg-paper md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          {extra.imagen ? (
            <figure className="relative min-h-[12rem]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={extra.imagen.url} alt={a.nombre} className="absolute inset-0 h-full w-full object-cover" />
              <figcaption className="absolute bottom-0 right-0 max-w-full truncate bg-black/60 px-2 py-0.5 text-micro text-white/90">
                <a href={extra.imagen.pagina} target="_blank" rel="noopener noreferrer" className="hover:underline">
                  Foto: {extra.imagen.autor}, {extra.imagen.licencia}
                </a>
              </figcaption>
            </figure>
          ) : null}
          {extra.wikipedia ? (
            <div className="p-4 sm:p-6">
              <h2 className="font-display text-bloque font-bold text-ink">Qué protege</h2>
              <p className="mt-2 max-w-[70ch] text-cuerpo leading-relaxed text-inkSoft">{extra.wikipedia.resumen}</p>
              <a href={extra.wikipedia.url} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex min-h-11 items-center gap-2 text-dato font-semibold text-granate hover:underline">
                Seguir leyendo en Wikipedia <IconoPixel nombre="flecha" tamano={12} />
              </a>
            </div>
          ) : null}
        </div>
      ) : null}

      {/* Las cuatro cifras. */}
      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <CifraCaja icono="areas" valor={hectareas(a.hectareas)} etiqueta="de superficie protegida" />
        <CifraCaja
          icono="deforestacion"
          tono={def?.ha_desde_2001 ? "perdida" : "neutro"}
          valor={def?.ha_desde_2001 != null ? hectareas(def.ha_desde_2001) : "Sin datos"}
          etiqueta="de bosque perdido adentro desde 2001"
          nota={def ? `${hectareas(def.ha)} en ${def.anio}` : undefined}
        />
        <CifraCaja icono="mineria" tono={minas.length ? "oro" : "neutro"} valor={minas.length ? numero(minas.length) : "Ninguno"} etiqueta="sitios de minería ilegal" nota={minas.length ? `${numero(activas)} ${activas === 1 ? "activo" : "activos"}` : undefined} />
        <CifraCaja icono="incendios" tono={focos ? "fuego" : "neutro"} valor={numero(focos)} etiqueta="focos de calor en 7 días" />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="min-w-0 space-y-4">
          <Caja icono="satelite" titulo="Desde el satélite" meta="El centro del área en 2000 y en la imagen de 30 m más clara de los últimos meses.">
            <AntesAhoraLugar
              lon={a.centro[0]}
              lat={a.centro[1]}
              ayer={new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10)}
              nombre={a.nombre}
              enlaceVisor={rutaEn(base, `/satelite?anp=${a.codigo}`)}
            />
          </Caja>
          <Caja
            icono="deforestacion"
            tono="perdida"
            titulo="Bosque perdido adentro, año por año"
            meta={peor && peor.valor > 0 ? `El peor año: ${peor.anio}, con ${hectareas(peor.valor)}.` : "Monitoreo del SERNANP desde 2001."}
          >
            {anios.length ? (
              <BarrasAnios
                valores={anios}
                unidad="hectáreas"
                ultimoParcial={def ? `${def.anio}: ${hectareas(def.ha)} hasta el ${diaMes(def.ultima_fecha ?? anp.totales.deforestacion.hasta)}; el año aún no termina.` : undefined}
              />
            ) : (
              <p className="rounded-xl bg-paperSoft p-4 text-meta leading-relaxed text-inkSoft">
                El SERNANP no reporta deforestación dentro de esta área en su monitoreo, que cubre {numero(anp.totales.deforestacion.areas_monitoreadas)} áreas.
              </p>
            )}
          </Caja>
        </div>

        <div className="min-w-0 space-y-4">
          <Caja icono="mineria" tono="oro" titulo="Minería ilegal" meta={minas.length ? `${numero(minas.length)} ${minas.length === 1 ? "sitio registrado" : "sitios registrados"}, ${numero(activas)} ${activas === 1 ? "activo" : "activos"}.` : "Registro del SERNANP."} cuerpo={minas.length ? "p-0" : undefined}>
            {minas.length ? (
              <ul className="divide-y divide-line">
                {minas.slice(0, 10).map((m, i) => (
                  <li key={i} className="flex min-h-14 items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
                    <span className="min-w-0">
                      <span className="block truncate text-dato font-semibold text-ink">{m.lugar ?? "Sin nombre"}</span>
                      <span className="block truncate text-micro text-inkSoft">{m.tipo}</span>
                    </span>
                    <Chip tono={m.estado === "Activo" ? "fuego" : "neutro"}>{m.estado}</Chip>
                  </li>
                ))}
                {minas.length > 10 ? <li className="px-4 py-2.5 text-micro text-inkSoft sm:px-5">Y {numero(minas.length - 10)} sitios más.</li> : null}
              </ul>
            ) : (
              <p className="rounded-xl bg-paperSoft p-4 text-meta text-inkSoft">El SERNANP no tiene sitios de minería ilegal registrados dentro de esta área.</p>
            )}
          </Caja>

          <Caja icono="incendios" tono="fuego" titulo="Focos de calor" meta="Últimos 7 días, NASA FIRMS.">
            {focos ? (
              <div className="flex items-center justify-between gap-3">
                <p className="text-meta leading-relaxed text-inkSoft">
                  <b className="font-display text-bloque font-bold text-[rgb(var(--nat-fuego))]">{numero(focos)}</b> focos dentro del área. Un foco puede ser un incendio forestal o una quema.
                </p>
                <Link href={rutaEn(base, "/incendios?ver=areas")} className="nat-boton inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-xl border border-line px-3 text-dato font-semibold text-ink hover:bg-paperSoft">
                  Incendios <IconoPixel nombre="flecha" tamano={11} />
                </Link>
              </div>
            ) : (
              <p className="rounded-xl bg-paperSoft p-4 text-meta text-inkSoft">Ningún foco de calor dentro del área en los últimos 7 días.</p>
            )}
          </Caja>

          <Caja icono="normas" titulo="Cómo se creó">
            <dl className="grid gap-2.5 text-meta">
              <div className="flex items-start justify-between gap-3">
                <dt className="text-inkSoft">Categoría</dt>
                <dd className="text-right font-semibold text-ink">{a.categoria}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-inkSoft">Ámbito</dt>
                <dd className="text-right font-semibold text-ink">{AMBITO[a.ambito] ?? a.ambito}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-inkSoft">Norma</dt>
                <dd className="text-right font-semibold text-ink">{a.norma ?? "Sin dato"}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-inkSoft">Fecha</dt>
                <dd className="text-right font-mono text-ink">{a.fecha_norma ? fechaLarga(a.fecha_norma) : "Sin dato"}</dd>
              </div>
              <div className="flex items-start justify-between gap-3">
                <dt className="text-inkSoft">Código SERNANP</dt>
                <dd className="text-right font-mono text-ink">{a.codigo_sernanp}</dd>
              </div>
            </dl>
          </Caja>

          <p className="rounded-2xl border border-line bg-paper px-4 py-3 text-micro leading-relaxed text-mute">
            Fuente:{" "}
            <a href={anp.fuente.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
              SERNANP, geoservicios
            </a>
            . Datos al {fechaLarga(anp.actualizado)}.
          </p>
        </div>
      </div>
    </div>
  );
}
