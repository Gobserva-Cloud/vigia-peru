import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { Paginacion } from "@/components/gobserva/ui/Paginacion";
import { Migas } from "@/components/patrones/Migas";
import { IconoPixel } from "@/components/naturaleza/IconoPixel";
import { Caja, Chip, Fecha, type Tono, Puntos } from "@/components/naturaleza/app/ui";
import { Cifra } from "@/components/naturaleza/app/Cifra";
import { RecordarVista, VolverDesde } from "@/components/naturaleza/app/Volver";
import { fichaEmpresaVigia, rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { fechaCorta } from "@/lib/naturaleza-datos";
import { FUENTES_SANCION, sancionado, type FuenteSancion, type Hecho } from "@/lib/naturaleza-empresas";
import { ubigeoDe } from "@/lib/naturaleza-regiones";
import { sanciones } from "@/lib/naturaleza-resumen";

export const revalidate = 3600;
const TAMANO = 10;

type Props = { params: Promise<{ clave: string }>; searchParams?: Promise<{ pagina?: string }> };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const s = sancionado(decodeURIComponent(params.clave));
  if (!s) return { title: "Sancionado" };
  return {
    title: `${s.nombre}: sanciones ambientales`,
    description: `Las ${numero(s.hechos.length)} sanciones más recientes del OSINFOR, el SERFOR y el OEFA a ${s.nombre}, con su resolución, su multa y su fecha.`,
    alternates: { canonical: urlCanonica("naturaleza", `/quien-incumple/${s.clave}`) },
  };
}

const TONO: Record<FuenteSancion, Tono> = { osinfor: "perdida", serfor: "acento", oefa: "fuego" };
const BARRA: Record<FuenteSancion, string> = { osinfor: "bg-[rgb(var(--nat-perdida-2))]", serfor: "bg-granate", oefa: "bg-[rgb(var(--nat-fuego))]" };
const uit = (n: number) => `${n.toLocaleString("es-PE", { maximumFractionDigits: 2 })} UIT`;
const cuando = (f: string | null) => (!f ? "Sin fecha" : f.length === 4 ? f : fechaCorta(f));
const tonoMedida = (m: string | null): Tono => (!m ? "neutro" : /caducidad|paraliz|clausur/i.test(m) ? "fuego" : /multa/i.test(m) ? "oro" : "neutro");

/**
 * La ficha de un sancionado (Gobserva Naturaleza, 2026-11-28): todas sus sanciones de las tres fuentes en una línea de
 * tiempo, quién lo sancionó y por qué, dónde, y la puerta a sus contratos con el Estado en Vigía si tiene RUC. Sólo
 * personas jurídicas.
 */
export default async function FichaSancionado(props: Props) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const s = sancionado(decodeURIComponent(params.clave));
  if (!s) notFound();
  const base = await baseProducto("naturaleza");
  const ruta = rutaEn(base, `/quien-incumple/${s.clave}`);
  const paginas = Math.max(1, Math.ceil(s.hechos.length / TAMANO));
  const pag = Math.min(Math.max(1, Number(searchParams?.pagina) || 1), paginas);
  const visibles = s.hechos.slice((pag - 1) * TAMANO, pag * TAMANO);
  const fuentes = (Object.keys(FUENTES_SANCION) as FuenteSancion[]).filter((f) => s.porFuente[f] > 0);
  const maxFuente = Math.max(1, ...fuentes.map((f) => s.porFuente[f]));
  const vigia = fichaEmpresaVigia(s.ruc);
  const medidas = new Map<string, number>();
  for (const h of s.hechos) if (h.medida) medidas.set(h.medida, (medidas.get(h.medida) ?? 0) + 1);
  const caducidad = s.hechos.some((h) => /caducidad/i.test(h.medida ?? ""));
  // Por año, para la barra de tiempo.
  const porAnio = new Map<string, number>();
  for (const h of s.hechos) if (h.fecha) porAnio.set(h.fecha.slice(0, 4), (porAnio.get(h.fecha.slice(0, 4)) ?? 0) + 1);
  const anios = [...porAnio.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const maxAnio = Math.max(1, ...anios.map((a) => a[1]));
  const masEnRegistro = !!s.enRegistro && s.enRegistro.total > s.hechos.length;
  const total = masEnRegistro ? s.enRegistro!.total : s.hechos.length;

  const frase =
    `${s.nombre} figura con ${numero(s.hechos.length)} ${s.hechos.length === 1 ? "sanción" : "sanciones"} entre las más recientes de ${fuentes.map((f) => FUENTES_SANCION[f].sigla).join(", ").replace(/, ([^,]*)$/, " y $1")}` +
    (s.ultima ? `, la última ${s.ultima.length === 4 ? "de" : "del"} ${cuando(s.ultima)}` : "") +
    (s.multaUit > 0 ? `. Sus multas suman ${uit(s.multaUit)}` : "") +
    (s.enRegistro && s.enRegistro.total > s.hechos.length ? `. En todo el registro acumula ${numero(s.enRegistro.total)}.` : ".");

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Quién incumple", href: rutaEn(base, "/quien-incumple") }, { etiqueta: s.nombre }]} />
      <VolverDesde className="mt-3" />
      <RecordarVista />

      <header className="mt-4 rounded-2xl border border-line bg-paper p-4 sm:p-6">
        <div className="flex flex-wrap gap-1.5">
          <Chip tono="acento">{s.tipo}</Chip>
          {fuentes.map((f) => (
            <Chip key={f} tono={TONO[f]}>
              {FUENTES_SANCION[f].sigla}
            </Chip>
          ))}
          {caducidad ? <Chip tono="fuego">Perdió un permiso</Chip> : null}
          {s.enRegistro ? <Chip tono="oro">Entre los que más se repiten</Chip> : null}
        </div>
        <h1 className="mt-2.5 break-words font-display text-titulo font-bold leading-tight tracking-[-0.025em] text-ink sm:text-portada">{s.nombre}</h1>
        {s.ruc ? <p className="mt-1 font-mono text-meta text-inkSoft">RUC {s.ruc}</p> : null}
        <p className="mt-3 max-w-[72ch] text-destacado leading-relaxed text-inkSoft">{frase}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          {vigia ? (
            <a href={vigia} target="_blank" rel="noopener noreferrer" className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
              ¿Contrata con el Estado? Ver en Vigía <ArrowUpRight size={14} aria-hidden />
            </a>
          ) : null}
          <Link href={rutaEn(base, "/quien-incumple")} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
            Todas las sanciones
          </Link>
          <Link href={rutaEn(base, "/quien-incumple?ver=repiten")} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft">
            Los que más se repiten
          </Link>
        </div>
      </header>

      <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Cifra base={base} procedencia="sanciones" icono="quien" tono="fuego" valor={numero(total)} etiqueta={masEnRegistro ? "sanciones en todo el registro" : total === 1 ? "sanción reciente" : "sanciones recientes"} nota={masEnRegistro ? `${numero(s.hechos.length)} con detalle aquí` : undefined} />
        <Cifra base={base} procedencia="sanciones" icono="mineria" tono={s.multaUit ? "oro" : "neutro"} valor={s.multaUit ? uit(s.multaUit) : "Sin multa"} etiqueta="en multas, en estas sanciones" nota={s.multaUit ? "UIT: la unidad con que el Estado fija multas" : "El SERFOR no publica el monto"} />
        <Cifra base={base} procedencia="sanciones" icono="normas" tono="acento" valor={numero(fuentes.length)} etiqueta={fuentes.length === 1 ? "entidad la sancionó" : "entidades la sancionaron"} nota={fuentes.map((f) => FUENTES_SANCION[f].sigla).join(", ")} />
        <Cifra base={base} procedencia="sanciones" icono="lugar" valor={s.primera && s.ultima && s.primera.slice(0, 4) !== s.ultima.slice(0, 4) ? `${s.primera.slice(0, 4)} a ${s.ultima.slice(0, 4)}` : s.ultima ? s.ultima.slice(0, 4) : "Sin fecha"} etiqueta="años de sus sanciones" nota={s.departamentos.length ? s.departamentos.slice(0, 3).join(", ") : undefined} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="min-w-0 space-y-4">
          <Caja
            id="sanciones"
            icono="quien"
            tono="fuego"
            titulo="Sus sanciones, de la más reciente a la más antigua"
            meta={`${numero(s.hechos.length)} en las listas más recientes de las tres entidades${paginas > 1 ? `, de diez en diez` : ""}.`}
            cuerpo="p-3 sm:p-4"
          >
            <ol className="relative space-y-3 before:absolute before:bottom-2 before:left-[0.9375rem] before:top-2 before:w-px before:bg-line">
              {visibles.map((h: Hecho, i) => (
                <li key={`${h.resolucion}-${i}`} className="relative pl-10">
                  <span aria-hidden className={`absolute left-[0.5625rem] top-4 h-3.5 w-3.5 rounded-[3px] border-2 border-paper ${BARRA[h.fuente]}`} />
                  <article className="rounded-xl border border-line bg-paperSoft p-3.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Fecha>{cuando(h.fecha)}</Fecha>
                      <Chip tono={TONO[h.fuente]}>{FUENTES_SANCION[h.fuente].sigla}</Chip>
                      {h.medida ? <Chip tono={tonoMedida(h.medida)}>{h.medida}</Chip> : null}
                      {h.infracciones > 1 ? <Chip tono="fuego">{h.infracciones} infracciones</Chip> : null}
                      {h.multaUit ? <span className="ml-auto font-display text-cuerpo font-bold tabular-nums text-ink">{uit(h.multaUit)}</span> : null}
                    </div>
                    {h.infraccion ? <p className="mt-2 text-meta leading-relaxed text-ink">{h.infraccion}</p> : null}
                    <dl className="mt-2 space-y-1 text-micro">
                      {h.detalle.length ? (
                        <div className="flex gap-2">
                          <dt className="shrink-0 font-semibold text-inkSoft">{h.fuente === "osinfor" ? "Permiso" : h.fuente === "oefa" ? "Sector y unidad" : "La impuso"}</dt>
                          <dd className="min-w-0 break-words text-ink">{h.detalle.join(". ")}</dd>
                        </div>
                      ) : null}
                      {h.departamento ? (
                        <div className="flex gap-2">
                          <dt className="shrink-0 font-semibold text-inkSoft">Dónde</dt>
                          <dd className="text-ink">{h.departamento}</dd>
                        </div>
                      ) : null}
                      {h.resolucion ? (
                        <div className="flex gap-2">
                          <dt className="shrink-0 font-semibold text-inkSoft">Resolución</dt>
                          <dd className="min-w-0 break-all font-mono text-ink">{h.resolucion}</dd>
                        </div>
                      ) : null}
                    </dl>
                  </article>
                </li>
              ))}
            </ol>
            {paginas > 1 ? (
              <div className="mt-3 border-t border-line px-1 pt-3">
                <Paginacion pagina={pag} paginas={paginas} total={s.hechos.length} tamano={TAMANO} nombre="sanciones" href={(n) => (n > 1 ? `${ruta}?pagina=${n}#sanciones` : `${ruta}#sanciones`)} />
              </div>
            ) : null}
          </Caja>

          <Caja icono="alerta" tono="neutro" nivel={3} titulo="Cómo leer esta ficha">
            <Puntos columnas={1}>
              <li><b>Puede haber cambiado</b> Una sanción puede haber sido apelada, rebajada o anulada después. La resolución es el dato para comprobarlo en la entidad.</li>
              <li>Aquí están las {numero(sanciones.osinfor.empresas.length)} sanciones más recientes de cada entidad a personas jurídicas, no su historia completa.</li>
              <li><b>Comunidades nativas</b> En sus permisos la sanción recae en la comunidad titular, aunque la tala la haya hecho un tercero.</li>
              <li><b>Nombres parecidos</b> Las sanciones se juntan por el nombre tal como lo escribe cada entidad: dos razones sociales parecidas pueden ser empresas distintas.</li>
            </Puntos>
          </Caja>
        </div>

        <div className="min-w-0 space-y-4">
          <Caja icono="normas" titulo="Quién la sancionó" meta="Cada entidad vigila una cosa distinta.">
            <ul className="space-y-3">
              {fuentes.map((f) => (
                <li key={f} className="rounded-xl border border-line p-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-dato font-semibold text-ink">{FUENTES_SANCION[f].sigla}</span>
                    <span className="font-mono text-rotulo tabular-nums text-ink">{numero(s.porFuente[f])}</span>
                  </div>
                  <span aria-hidden className="mt-1.5 block h-2 overflow-hidden rounded-sm bg-paperDeep">
                    <span className={`block h-full ${BARRA[f]}`} style={{ width: `${Math.max(4, (s.porFuente[f] / maxFuente) * 100)}%` }} />
                  </span>
                  <p className="mt-2 text-micro leading-relaxed text-inkSoft">{FUENTES_SANCION[f].que}</p>
                  <a href={sanciones[f].url} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-9 items-center gap-1 text-micro font-semibold text-granate hover:underline">
                    El registro oficial, corte del {fechaCorta(sanciones[f].corte)} <ArrowUpRight size={12} aria-hidden />
                  </a>
                </li>
              ))}
            </ul>
          </Caja>

          {anios.length > 1 ? (
            <Caja icono="fuentes" tono="oro" titulo="Año por año" meta="Cuántas de estas sanciones son de cada año.">
              <ol className="flex h-28 items-end gap-1.5">
                {anios.map(([a, n]) => (
                  <li key={a} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
                    <span className="font-mono text-micro tabular-nums text-ink">{n}</span>
                    <span aria-hidden className="w-full rounded-sm bg-[rgb(var(--nat-oro))]" style={{ height: `${Math.max(6, (n / maxAnio) * 64)}px` }} />
                    <span className="font-mono text-micro text-inkSoft">{anios.length > 6 ? a.slice(2) : a}</span>
                  </li>
                ))}
              </ol>
            </Caja>
          ) : null}

          {medidas.size ? (
            <Caja icono="quien" tono="oro" titulo="Qué le impusieron">
              <ul className="flex flex-wrap gap-1.5">
                {[...medidas.entries()].sort((a, b) => b[1] - a[1]).map(([m, n]) => (
                  <li key={m}>
                    <Chip tono={tonoMedida(m)}>
                      {m} <span className="font-mono">{n}</span>
                    </Chip>
                  </li>
                ))}
              </ul>
            </Caja>
          ) : null}

          <Caja icono="explorar" titulo="Sigue desde aquí">
            <ul className="space-y-2">
              {s.departamentos.slice(0, 3).map((d) => {
                const u = ubigeoDe(d);
                return u ? (
                  <li key={d}>
                    <Link href={rutaEn(base, `/regiones/${u}?desde=sanciones`)} className="nat-boton group flex min-h-12 items-center gap-3 rounded-xl border border-line bg-paperSoft px-3.5 py-2 hover:border-granate/50">
                      <IconoPixel nombre="lugar" tamano={16} className="shrink-0 text-granate" />
                      <span className="min-w-0 flex-1 text-dato font-semibold text-ink">Qué pasa en {d}</span>
                      <IconoPixel nombre="flecha" tamano={11} className="shrink-0 text-granate transition-transform group-hover:translate-x-1" />
                    </Link>
                  </li>
                ) : null;
              })}
              <li>
                <Link href={rutaEn(base, "/datos#sanciones")} className="nat-boton group flex min-h-12 items-center gap-3 rounded-xl border border-line bg-paperSoft px-3.5 py-2 hover:border-granate/50">
                  <IconoPixel nombre="fuentes" tamano={16} className="shrink-0 text-granate" />
                  <span className="min-w-0 flex-1 text-dato font-semibold text-ink">Bajar las sanciones en CSV</span>
                  <IconoPixel nombre="flecha" tamano={11} className="shrink-0 text-granate transition-transform group-hover:translate-x-1" />
                </Link>
              </li>
            </ul>
          </Caja>
        </div>
      </div>
    </div>
  );
}
