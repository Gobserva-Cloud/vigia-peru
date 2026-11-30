import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { Paginacion } from "@/components/gobserva/ui/Paginacion";
import { Migas } from "@/components/patrones/Migas";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import { Caja, Chip, Fecha, type Tono, Puntos } from "@/components/naturaleza/piezas/ui";
import { Cifra } from "@/components/naturaleza/piezas/Cifra";
import { CopiarTexto } from "@/components/naturaleza/piezas/CopiarTexto";
import { Elegir } from "@/components/naturaleza/piezas/Elegir";
import { DetalleOefa } from "@/components/naturaleza/fichas/DetalleOefa";
import { RecordarVista, VolverDesde } from "@/components/naturaleza/piezas/Volver";
import { fichaEmpresaVigia, rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { fechaCorta } from "@/lib/naturaleza/datos";
import { FUENTES_SANCION, sancionado, type FuenteSancion, type Hecho } from "@/lib/naturaleza/empresas";
import { ubigeoDe } from "@/lib/naturaleza/regiones";
import { sanciones } from "@/lib/naturaleza/resumen";
import { diccionario, enSoles, medidasDe, partir } from "@/lib/naturaleza/sancion";
import { hectareas } from "@/lib/naturaleza/formato";
import { concesionesDeSancionado } from "@/lib/naturaleza/titulares-servidor";
import { cn } from "@/lib/utils";

export const revalidate = 3600;
const TAMANO = 10;

type Props = { params: Promise<{ clave: string }>; searchParams?: Promise<{ pagina?: string; s?: string }> };

export async function generateMetadata(props: Props): Promise<Metadata> {
  const params = await props.params;
  const s = sancionado(decodeURIComponent(params.clave));
  if (!s) return { title: "Sancionado" };
  return {
    title: `${s.nombre}: sanciones ambientales`,
    description: `Las ${numero(s.hechos.length)} sanciones del OSINFOR, el SERFOR y el OEFA a ${s.nombre}, con su resolución, su multa y su fecha.`,
    alternates: { canonical: urlCanonica("naturaleza", `/quien-incumple/${s.clave}`) },
  };
}

const TONO: Record<FuenteSancion, Tono> = { osinfor: "perdida", serfor: "acento", oefa: "fuego" };
const BARRA: Record<FuenteSancion, string> = { osinfor: "bg-[rgb(var(--nat-perdida-2))]", serfor: "bg-granate", oefa: "bg-[rgb(var(--nat-fuego))]" };
const uit = (n: number) => `${n.toLocaleString("es-PE", { maximumFractionDigits: 2 })} UIT`;
const cuando = (f: string | null) => (!f ? "Sin fecha" : f.length === 4 ? f : fechaCorta(f));
const tonoMedida = (m: string | null): Tono => (!m ? "neutro" : /caducidad|paraliz|clausur/i.test(m) ? "fuego" : /multa/i.test(m) ? "oro" : "neutro");

const soles = (n: number) => `S/ ${n.toLocaleString("es-PE")}`;
const GRAVEDAD: Record<string, string> = { leve: "bg-paperDeep text-ink", grave: "bg-[rgb(var(--nat-oro)/0.18)] text-ink", "muy grave": "bg-[rgb(var(--nat-fuego)/0.16)] text-ink" };

/** Un bloque del detalle: un ícono, un título y lo que va adentro. */
function Parte({ icono, titulo, children }: { icono: "quien" | "normas" | "lugar" | "alerta" | "fuentes" | "mineria"; titulo: string; children: React.ReactNode }) {
  return (
    <section className="border-t border-line px-4 py-3.5 sm:px-5">
      <h4 className="mb-2 flex items-center gap-2 text-dato font-semibold text-ink">
        <IconoPixel nombre={icono} tamano={14} className="text-granate" /> {titulo}
      </h4>
      {children}
    </section>
  );
}

/**
 * Dónde abrir el documento de una resolución (data/naturaleza/infracciones.json → documentos): el OEFA y el SERFOR se
 * buscan por número en gob.pe; el OSINFOR no tiene buscador por número, así que se busca su permiso en el Observatorio
 * (la ficha del plan de manejo con sus resoluciones y su multa) y queda su registro de sanciones firmes, con el PDF.
 */
function Documento({ h }: { h: Hecho }) {
  const doc = diccionario.documentos?.[h.fuente];
  const llenar = (u: string) => u.replace("{resolucion}", encodeURIComponent(h.resolucion ?? "")).replace("{permiso}", encodeURIComponent(h.permiso?.codigo ?? ""));
  const enlaces =
    h.fuente === "osinfor"
      ? [
          ...(h.permiso?.codigo && doc?.urls?.[0] ? [{ texto: `Buscar el permiso ${h.permiso.codigo} en el Observatorio del OSINFOR`, url: llenar(doc.urls[0]), principal: true }] : []),
          ...(doc?.urls?.[1] ? [{ texto: "El registro de sanciones firmes del OSINFOR", url: doc.urls[1], principal: !h.permiso?.codigo }] : []),
        ]
      : doc?.urls?.[0] && h.resolucion
        ? [{ texto: `Buscar la resolución en gob.pe (${FUENTES_SANCION[h.fuente].sigla})`, url: llenar(doc.urls[0]), principal: true }]
        : [];
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {enlaces.map((e) => (
          <a
            key={e.url}
            href={e.url}
            target="_blank"
            rel="noopener noreferrer"
            className={cn("nat-boton inline-flex min-h-11 max-w-full items-center gap-2 rounded-xl px-4 text-meta font-semibold", e.principal ? "bg-granate text-paper" : "border border-line text-ink hover:border-granate/60")}
          >
            <span className="min-w-0 truncate">{e.texto}</span> <ArrowUpRight size={14} aria-hidden className="shrink-0" />
          </a>
        ))}
        {h.resolucion ? (
          <div className="w-52 max-w-full">
            <CopiarTexto texto={h.resolucion} etiqueta="Copiar el número" />
          </div>
        ) : null}
      </div>
      <p className="text-micro leading-relaxed text-inkSoft">{doc?.como ?? "Con el número, la entidad la entrega por su mesa de partes o por transparencia."}</p>
    </div>
  );
}

/** Una sanción entera: qué le impusieron y cuánto es en soles, por qué (cada numeral explicado), el permiso, lo que pasó después y el documento. */
function DetalleHecho({ h, base }: { h: Hecho; base: string }) {
  const medidas = medidasDe(h.medida);
  const anio = h.fecha ? h.fecha.slice(0, 4) : null;
  const plata = h.multaUit ? enSoles(h.multaUit, anio) : null;
  const normas = h.fuente === "osinfor" ? partir(h.infraccion) : [];
  return (
    <article className="overflow-hidden rounded-2xl border border-line bg-paper">
      <header className="px-4 pb-3 pt-4 sm:px-5">
        <div className="flex flex-wrap items-center gap-1.5">
          <Chip tono={TONO[h.fuente]}>{FUENTES_SANCION[h.fuente].sigla}</Chip>
          <Fecha>{cuando(h.fecha)}</Fecha>
          {h.infracciones > 1 ? <Chip tono="fuego">{h.infracciones} infracciones</Chip> : null}
        </div>
        <h3 className="mt-2 break-all font-mono text-bloque font-bold leading-snug text-ink">{h.resolucion ?? "Resolución sin número en el registro"}</h3>
      </header>

      <Parte icono="mineria" titulo="Qué le impusieron">
        {h.multaUit ? (
          <div className="mb-3 flex flex-wrap items-end gap-x-4 gap-y-1 rounded-xl border border-[rgb(var(--nat-oro)/0.45)] bg-[rgb(var(--nat-oro)/0.08)] p-3">
            <p className="font-display text-cifra font-bold leading-none tabular-nums text-ink">{uit(h.multaUit)}</p>
            <p className="text-meta text-inkSoft">
              {plata ? (
                <>
                  unos <b className="font-semibold text-ink">{soles(plata.soles)}</b> con la UIT de {plata.anio} ({soles(plata.uitAnio)}); se paga con la del día del pago
                </>
              ) : (
                "de multa"
              )}
            </p>
          </div>
        ) : null}
        {medidas.length ? (
          <ul className="space-y-2">
            {medidas.map((m) => (
              <li key={m.nombre} className="flex gap-2.5">
                <Chip tono={m.tono}>{m.nombre}</Chip>
                <span className="min-w-0 text-meta leading-relaxed text-inkSoft">{m.que}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-meta text-inkSoft">{h.fuente === "serfor" ? "El registro del SERFOR no dice qué sanción fue ni de cuánto: está en la resolución." : "El registro no dice la medida."}</p>
        )}
      </Parte>

      <Parte icono="normas" titulo="Por qué">
        {h.fuente === "oefa" && h.resolucion ? (
          <DetalleOefa resolucion={h.resolucion} />
        ) : normas.length ? (
          <div className="space-y-3">
            {normas.map((n) => (
              <div key={n.clave}>
                <p className="text-micro font-semibold text-inkSoft">
                  {n.nombre ?? n.clave}
                  {n.fuente ? (
                    <a href={n.fuente} target="_blank" rel="noopener noreferrer" className="ml-1.5 font-semibold text-granate hover:underline">
                      Leer la norma
                    </a>
                  ) : null}
                </p>
                {n.queEs ? <p className="mt-0.5 text-micro leading-relaxed text-inkSoft">{n.queEs}</p> : null}
                <ul className="mt-1.5 space-y-1.5">
                  {n.items.map((it) => (
                    <li key={it.codigo} className="flex gap-2.5 rounded-xl border border-line bg-paperSoft p-2.5">
                      <span className="grid h-7 min-w-7 shrink-0 place-items-center rounded-md bg-paper px-1.5 font-mono text-micro font-bold text-ink ring-1 ring-inset ring-line">{it.codigo}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-meta leading-relaxed text-ink">{it.texto ?? "Este numeral todavía no está en nuestro resumen de la norma: búscalo en su texto oficial."}</span>
                        {it.gravedad || it.multa ? (
                          <span className="mt-1 flex flex-wrap gap-1.5">
                            {it.gravedad ? <span className={cn("rounded-md px-1.5 py-0.5 text-micro font-semibold", GRAVEDAD[it.gravedad] ?? "bg-paperDeep text-ink")}>Infracción {it.gravedad}</span> : null}
                            {it.multa ? <span className="rounded-md bg-paperDeep px-1.5 py-0.5 font-mono text-micro text-ink">{it.multa} UIT</span> : null}
                          </span>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
            {normas.some((n) => n.items.some((i) => i.multa)) ? <p className="text-micro leading-relaxed text-inkSoft">Los rangos de multa son los de la norma para cada infracción. La resolución calcula la multa final con sus criterios de graduación, y por eso puede salir distinta.</p> : null}
          </div>
        ) : h.infraccion ? (
          <p className="text-meta leading-relaxed text-ink">{h.infraccion}</p>
        ) : (
          <p className="text-meta text-inkSoft">El registro {h.fuente === "serfor" ? "del SERFOR" : ""} no dice la infracción: está en la resolución.</p>
        )}
      </Parte>

      {h.permiso?.codigo || h.lugar?.distrito || h.organo || h.sector ? (
        <Parte icono="lugar" titulo={h.fuente === "osinfor" ? "El permiso y dónde" : h.fuente === "oefa" ? "La actividad" : "Quién la impuso"}>
          <dl className="grid gap-x-4 gap-y-2 text-meta sm:grid-cols-2">
            {(
              [
                ["Permiso", h.permiso?.modalidad ?? null],
                ["Código del permiso", h.permiso?.codigo ?? null],
                ["Área otorgada", h.permiso?.areaHa ? hectareas(h.permiso.areaHa) : null],
                ["Supervisado en", h.supervision ? String(h.supervision) : null],
                ["Dónde", [h.lugar?.distrito, h.lugar?.provincia, h.departamento].filter(Boolean).join(", ") || null],
                ["Sector", h.sector ?? null],
                ["Unidad fiscalizada", h.unidad ?? null],
                ["Órgano", h.organo ?? null],
                ["Ámbito", h.ambito ?? null],
              ] as const
            )
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k} className="min-w-0">
                  <dt className="text-micro font-semibold text-inkSoft">{k}</dt>
                  <dd className="break-words text-ink">{v}</dd>
                </div>
              ))}
          </dl>
          {h.lugar?.distrito && h.departamento && ubigeoDe(h.departamento) ? (
            <Link href={rutaEn(base, `/regiones/${ubigeoDe(h.departamento)}?desde=sanciones`)} className="mt-2 inline-flex min-h-9 items-center gap-1.5 text-micro font-semibold text-granate hover:underline">
              Qué pasa en {h.departamento} <IconoPixel nombre="flecha" tamano={10} />
            </Link>
          ) : null}
        </Parte>
      ) : null}

      {h.recursos ? (
        <Parte icono="alerta" titulo="Lo que pasó después">
          <ul className="space-y-1.5 text-meta leading-relaxed text-ink">
            {h.recursos.reconsideracion ? <li>Pidió una reconsideración al OSINFOR, que la resolvió con la <span className="font-mono">{h.recursos.reconsideracion}</span>.</li> : null}
            {h.recursos.apelacion ? <li>Apeló ante el Tribunal Forestal y de Fauna Silvestre, que resolvió con la <span className="font-mono">{h.recursos.apelacion}</span>.</li> : null}
          </ul>
          <p className="mt-1.5 text-micro text-inkSoft">El registro no dice si la sanción se confirmó o se anuló: está en esas resoluciones.</p>
        </Parte>
      ) : null}

      <Parte icono="fuentes" titulo="El documento">
        <Documento h={h} />
      </Parte>
    </article>
  );
}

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
  // ¿También es titular de concesiones mineras? (el catastro del INGEMMET, cruzado por su nombre).
  const minas = concesionesDeSancionado(s.nombres);
  const medidas = new Map<string, number>();
  for (const h of s.hechos) if (h.medida) medidas.set(h.medida, (medidas.get(h.medida) ?? 0) + 1);
  const caducidad = s.hechos.some((h) => /caducidad/i.test(h.medida ?? ""));
  // Por año, para la barra de tiempo.
  const porAnio = new Map<string, number>();
  for (const h of s.hechos) if (h.fecha) porAnio.set(h.fecha.slice(0, 4), (porAnio.get(h.fecha.slice(0, 4)) ?? 0) + 1);
  const anios = [...porAnio.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  const maxAnio = Math.max(1, ...anios.map((a) => a[1]));
  const masEnRegistro = !!s.enRegistro && s.enRegistro.total > s.hechos.length;
  // La suma de las multas en soles, con la UIT del año de cada una (sólo si se conoce la de todos esos años).
  const conMulta = s.hechos.filter((h) => h.multaUit);
  const enSolesLista = conMulta.map((h) => enSoles(h.multaUit!, h.fecha));
  const enSolesTotal = enSolesLista.length && enSolesLista.every(Boolean) ? enSolesLista.reduce((t, x) => t + x!.soles, 0) : null;
  const total = masEnRegistro ? s.enRegistro!.total : s.hechos.length;

  const frase =
    `${s.nombre} figura con ${numero(s.hechos.length)} ${s.hechos.length === 1 ? "sanción" : "sanciones"} en los registros de ${fuentes.map((f) => FUENTES_SANCION[f].sigla).join(", ").replace(/, ([^,]*)$/, " y $1")}` +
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
          {minas ? <Chip tono="oro">Tiene {numero(minas.n)} concesiones mineras</Chip> : null}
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
        <Cifra base={base} procedencia="sanciones" icono="mineria" tono={s.multaUit ? "oro" : "neutro"} valor={s.multaUit ? uit(s.multaUit) : "Sin multa"} etiqueta="en multas, en estas sanciones" nota={s.multaUit ? (enSolesTotal ? `Unos ${soles(enSolesTotal)}, con la UIT de cada año` : "UIT: la unidad con que el Estado fija multas") : "El SERFOR no publica el monto"} />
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
            meta={`${numero(s.hechos.length)} en los registros de las tres entidades${paginas > 1 ? `, de diez en diez` : ""}. Elige una para ver qué le impusieron, por qué y su documento.`}
            cuerpo="p-3 sm:p-4"
          >
            <Elegir
              key={pag}
              param="s"
              inicial={searchParams?.s}
              nombre="Sus sanciones"
              pasos
              claseRaiz="grid gap-3 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.3fr)]"
              claseLista="grid content-start gap-1.5"
              claseDetalle="xl:sticky xl:top-24 xl:self-start"
              opciones={visibles.map((h: Hecho, i) => ({
                clave: `${(pag - 1) * TAMANO + i + 1}`,
                etiqueta: h.resolucion ?? `Sanción ${(pag - 1) * TAMANO + i + 1}`,
                boton: (
                  <span className="flex items-center gap-3 px-3 py-2.5">
                    <span aria-hidden className={`h-3 w-3 shrink-0 rounded-[3px] ${BARRA[h.fuente]}`} />
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-x-2 text-micro text-inkSoft">
                        <span className="font-semibold text-ink">{FUENTES_SANCION[h.fuente].sigla}</span>
                        <span className="font-mono">{cuando(h.fecha)}</span>
                        {h.medida ? <span>{h.medida}</span> : null}
                      </span>
                      <span className="mt-0.5 block truncate font-mono text-micro text-ink">{h.resolucion ?? "Sin número"}</span>
                    </span>
                    {h.multaUit ? <span className="shrink-0 font-mono text-micro font-bold tabular-nums text-ink">{uit(h.multaUit)}</span> : null}
                  </span>
                ),
                detalle: <DetalleHecho h={h} base={base} />,
              }))}
            />
            {paginas > 1 ? (
              <div className="mt-3 border-t border-line px-1 pt-3">
                <Paginacion pagina={pag} paginas={paginas} total={s.hechos.length} tamano={TAMANO} nombre="sanciones" href={(n) => (n > 1 ? `${ruta}?pagina=${n}#sanciones` : `${ruta}#sanciones`)} />
              </div>
            ) : null}
          </Caja>

          <Caja icono="alerta" tono="neutro" nivel={3} titulo="Cómo leer esta ficha">
            <Puntos columnas={1}>
              <li><b>Puede haber cambiado</b> Una sanción puede haber sido apelada, rebajada o anulada después. La resolución es el dato para comprobarlo en la entidad.</li>
              <li>Aquí están todas las sanciones a personas jurídicas que cada entidad publica en sus datos abiertos; el registro del OEFA llega hasta abril de 2024.</li>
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
            <Caja icono="quien" tono="oro" titulo="Qué le impusieron" meta="Cuántas veces cada medida, y qué quiere decir.">
              <ul className="space-y-2.5">
                {[...medidas.entries()].sort((a, b) => b[1] - a[1]).map(([m, n]) => (
                  <li key={m}>
                    <p className="flex items-center justify-between gap-2">
                      <Chip tono={tonoMedida(m)}>{m}</Chip>
                      <span className="font-mono text-micro font-bold tabular-nums text-ink">{n}</span>
                    </p>
                    <p className="mt-1 text-micro leading-relaxed text-inkSoft">{medidasDe(m).map((x) => x.que).join(" ")}</p>
                  </li>
                ))}
              </ul>
            </Caja>
          ) : null}

          {minas ? (
            <Caja icono="mineria" tono="oro" titulo="También tiene concesiones mineras" meta="En el catastro del INGEMMET, con su mismo nombre.">
              <dl className="grid grid-cols-2 gap-2">
                {(
                  [
                    [numero(minas.n), "concesiones en el catastro"],
                    [numero(minas.tituladas), "tituladas"],
                    [numero(minas.en_tramite), "pedidos en trámite"],
                    [hectareas(minas.ha), "vigentes"],
                  ] as const
                ).map(([v, k]) => (
                  <div key={k} className="rounded-xl border border-line bg-paperSoft px-3 py-2">
                    <dd className="font-display text-bloque font-bold leading-tight tabular-nums text-ink">{v}</dd>
                    <dt className="text-micro text-inkSoft">{k}</dt>
                  </div>
                ))}
              </dl>
              <p className="mt-2 text-micro leading-relaxed text-inkSoft">
                {minas.desde && minas.hasta ? `Las pidió de ${minas.desde} a ${minas.hasta}. ` : ""}Se cruzan por el nombre: dos empresas con nombres parecidos podrían ser distintas.
              </p>
              <Link href={rutaEn(base, `/concesiones-mineras/titulares?t=${minas.id}`)} className="nat-boton mt-2 inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
                Ver sus concesiones <IconoPixel nombre="flecha" tamano={11} />
              </Link>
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
                <Link href={rutaEn(base, "/datos?tema=sanciones")} className="nat-boton group flex min-h-12 items-center gap-3 rounded-xl border border-line bg-paperSoft px-3.5 py-2 hover:border-granate/50">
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
