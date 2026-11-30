import type { Metadata } from "next";
import { LEYES_DETALLE, claveDeLey } from "@/lib/naturaleza/leyes";
import votacionesJson from "@/data/naturaleza/votaciones.json";
import { Responsables } from "@/components/naturaleza/piezas/Responsables";
import { Votacion, type VotacionDatos, type Voto } from "@/components/naturaleza/piezas/Votacion";
import { RESPONSABLES } from "@/lib/naturaleza/responsables";
import Link from "next/link";
import { Paginacion } from "@/components/gobserva/ui/Paginacion";
import { IconoPixel } from "@/components/naturaleza/pixel/IconoPixel";
import type { NombreIconoPixel } from "@/components/naturaleza/pixel/iconosPixel";
import { Caja, Chip, Fecha, Tablero, type Tono } from "@/components/naturaleza/piezas/ui";
import { Cifra } from "@/components/naturaleza/piezas/Cifra";
import { Elegir } from "@/components/naturaleza/piezas/Elegir";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { numero } from "@/lib/formato";
import { alertas, diaMes, fechaCorta } from "@/lib/naturaleza/datos";
import { metas, normas, type Ley, type Norma } from "@/lib/naturaleza/resumen";
import { cn } from "@/lib/utils";

type Params = { ver?: string; entidad?: string; todas?: string; pagina?: string; dia?: string; ley?: string; votacion?: string };

export const metadata: Metadata = {
  title: "Normas y metas",
  description: "Lo que el Perú prometió frente al cambio climático y la deforestación, las normas ambientales que publica El Peruano y las leyes clave del bosque.",
  alternates: { canonical: urlCanonica("naturaleza", "/normas") },
};

export const revalidate = 3600;
const TAMANO = 10;
const POR_CUADRO = 5; // millones de toneladas de CO2e por cuadro en el medidor

interface LeyVotada {
  ley: string;
  titulo: string;
  publicada: string;
  proyecto: string;
  resumen: string;
  url_ley: string;
  votaciones: (Omit<VotacionDatos, "votos"> & { id: string; organo: string; aprobado: boolean; nota?: string; votos?: (Omit<Voto, "bancada"> & { bancada: string | null })[] })[];
}
/** Los grupos parlamentarios del periodo 2021-2026, por la sigla de la hoja de votación. */
const BANCADAS: Record<string, string> = {
  FP: "Fuerza Popular",
  PL: "Perú Libre",
  APP: "Alianza para el Progreso",
  AP: "Acción Popular",
  RP: "Renovación Popular",
  "AP-PIS": "Avanza País",
  PP: "Podemos Perú",
  BM: "Bloque Magisterial",
  SP: "Somos Perú",
  NA: "No agrupados",
  "JPP-VP": "Juntos por el Perú, Voces del Pueblo",
  "CD-JPP": "Cambio Democrático, Juntos por el Perú",
  PB: "Perú Bicentenario",
  BDP: "Bloque Democrático Popular",
  BS: "Bancada Socialista",
  HYD: "Honor y Democracia",
  PD: "Perú Democrático",
  JP: "Juntos por el Perú",
};
const votaciones = votacionesJson as unknown as { consultado: string; leyes: LeyVotada[] };

/** La matriz bancada × ley: la primera votación de cada ley en el Pleno, con voto nominal. */
const matriz = (() => {
  const columnas = votaciones.leyes
    .map((l) => ({ l, v: l.votaciones.find((v) => v.organo === "Pleno" && v.votos?.length) }))
    .filter((x): x is { l: LeyVotada; v: LeyVotada["votaciones"][number] } => !!x.v)
    .map(({ l, v }) => ({ id: v.id, ley: l.ley, tema: l.titulo.toLowerCase().includes("forestal") ? "forestal" : "minería", anio: v.fecha.slice(0, 4), votos: v.votos ?? [] }));
  const cuenta = new Map<string, number>();
  for (const c of columnas) for (const x of c.votos) if (x.bancada) cuenta.set(x.bancada, (cuenta.get(x.bancada) ?? 0) + 1);
  const filas = [...cuenta.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([sigla]) => ({
      bancada: BANCADAS[sigla] ?? sigla,
      celdas: columnas.map((c) => {
        const suyos = c.votos.filter((x) => x.bancada === sigla);
        return suyos.length ? { si: suyos.filter((x) => x.voto === "si").length, total: suyos.length } : null;
      }),
    }));
  return { columnas, filas };
})();

const fecha = (iso: string) => `${diaMes(iso)} de ${iso.slice(0, 4)}`;

/** El ícono de una ley clave, por su tema. */
function iconoLey(l: Ley): NombreIconoPixel {
  const n = l.nombre.toLowerCase();
  if (n.includes("áreas naturales")) return "areas";
  if (n.includes("reglamento")) return "normas";
  if (n.includes("forestal")) return "deforestacion";
  if (n.includes("cambio climático")) return "hoja";
  return "quien";
}

/** El tipo de una ley («Ley», «Decreto Supremo») y su número, para destacarlo. */
function partesLey(numeroLey: string): { tipo: string; num: string } {
  const m = numeroLey.match(/^(.*?)\s+([\d-]+(?:-[A-Z]+)?)$/);
  return m ? { tipo: m[1], num: m[2] } : { tipo: "", num: numeroLey };
}

/** El tono del rótulo de una norma: las de más rango, en el acento. */
function tonoNorma(tipo: string): Tono {
  return /^(Ley|Decreto Supremo|Resolución Suprema)/.test(tipo) ? "acento" : "neutro";
}

/**
 * El medidor en cuadros de las emisiones: cada cuadro, POR_CUADRO millones de toneladas, en una grilla fija de 50 para que
 * las dos filas se comparen a la misma escala. Lo emitido: lo del uso de la tierra y los bosques en tierra, lo demás en la
 * tinta. La meta: en el acento, y lo que falta recortar con borde punteado.
 */
function Medidor({ emitido, tierra, meta }: { emitido: number; tierra: number; meta: number }) {
  const total = 50;
  const e = Math.round(emitido / POR_CUADRO);
  const t = Math.round(tierra / POR_CUADRO);
  const m = Math.round(meta / POR_CUADRO);
  const fila = (n: number, color: (i: number) => string) => (
    <span aria-hidden className="grid grid-cols-[repeat(25,minmax(0,1fr))] gap-[3px] sm:grid-cols-[repeat(50,minmax(0,1fr))]">
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={cn("aspect-square rounded-[2px]", i >= n && "invisible")} style={{ background: color(i) }} />
      ))}
    </span>
  );
  return (
    <div className="space-y-4">
      <div>
        <p className="flex flex-wrap items-baseline justify-between gap-2 text-meta">
          <span className="font-semibold text-ink">Lo que emitió en {metas.emisiones.ultimo_anio}</span>
          <span className="font-mono tabular-nums text-inkSoft">{numero(Math.round(emitido))} Mt</span>
        </p>
        <div className="mt-2">{fila(e, (i) => (i < t ? "rgb(var(--nat-perdida-2))" : "rgb(var(--ink-soft) / 0.55)"))}</div>
      </div>
      <div>
        <p className="flex flex-wrap items-baseline justify-between gap-2 text-meta">
          <span className="font-semibold text-ink">La meta para {metas.ndc.vigente.meta.anio}</span>
          <span className="font-mono tabular-nums text-granate">{numero(meta)} Mt</span>
        </p>
        <span aria-hidden className="mt-2 grid grid-cols-[repeat(25,minmax(0,1fr))] gap-[3px] sm:grid-cols-[repeat(50,minmax(0,1fr))]">
          {Array.from({ length: total }, (_, i) => (
            <span
              key={i}
              className={cn("aspect-square rounded-[2px]", i < m ? "bg-granate" : i < e ? "border border-dashed border-granate/60" : "invisible")}
            />
          ))}
        </span>
      </div>
      <ul className="flex flex-wrap gap-x-5 gap-y-2 text-micro text-inkSoft">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-2.5 rounded-[2px] bg-[rgb(var(--nat-perdida-2))]" /> Uso de la tierra y bosques
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-2.5 rounded-[2px] bg-[rgb(var(--ink-soft)/0.55)]" /> Energía, industria y lo demás
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-2.5 rounded-[2px] bg-granate" /> La meta
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-2.5 rounded-[2px] border border-dashed border-granate/60" /> Lo que falta recortar
        </li>
      </ul>
      <p className="text-micro text-mute">Cada cuadro, {POR_CUADRO} millones de toneladas de CO2 equivalente (Mt).</p>
    </div>
  );
}

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];

/**
 * El año de normas en un calendario (Gobserva Naturaleza, 2026-11-30; el usuario: «que dé feedback visual… que permita
 * explorar»): una columna por semana, un cuadro por día, más intenso cuantas más normas publicó El Peruano ese día. Los días
 * con normas son enlaces a esas normas; el elegido lleva un marco. En el celular se desliza y empieza en lo más reciente.
 */
function Calendario({ desde, hasta, cuenta, elegido, href }: { desde: string; hasta: string; cuenta: Map<string, number>; elegido: string | null; href: (dia: string) => string }) {
  const d0 = new Date(`${desde}T12:00:00Z`);
  const inicio = d0.getTime() - ((d0.getUTCDay() + 6) % 7) * 864e5;
  const fin = Date.parse(`${hasta}T12:00:00Z`);
  const dias: string[] = [];
  for (let x = inicio; x <= fin; x += 864e5) dias.push(new Date(x).toISOString().slice(0, 10));
  const semanas = Math.ceil(dias.length / 7);
  const columnas = { gridTemplateColumns: `repeat(${semanas}, 13px)` };
  const mes = (w: number) => {
    const d = dias.slice(w * 7, w * 7 + 7).find((x) => x.endsWith("-01"));
    return d ? MESES[Number(d.slice(5, 7)) - 1] : "";
  };
  return (
    <div className="overflow-x-auto pb-1 [direction:rtl] [scrollbar-width:thin]">
      <div className="inline-block p-1 [direction:ltr]">
        <div aria-hidden className="grid gap-[3px] pb-1" style={columnas}>
          {Array.from({ length: semanas }, (_, w) => (
            <span key={w} className="h-3 overflow-visible whitespace-nowrap font-mono text-micro leading-3 text-inkSoft">
              {mes(w)}
            </span>
          ))}
        </div>
        <ol aria-label="Normas por día" className="grid grid-flow-col grid-rows-7 gap-[3px]" style={columnas}>
          {dias.map((d) => {
            const n = cuenta.get(d) ?? 0;
            const fuera = d < desde || d > hasta;
            const on = d === elegido;
            const fondo = n ? { background: `rgb(var(--granate) / ${0.3 + 0.7 * (Math.min(n, 4) / 4)})` } : undefined;
            return (
              <li key={d} className={cn("h-[13px] w-[13px]", fuera && "invisible")}>
                {n ? (
                  <Link
                    href={href(d)}
                    scroll={false}
                    title={`${fecha(d)}: ${n} ${n === 1 ? "norma" : "normas"}`}
                    aria-label={`${fecha(d)}: ${n} ${n === 1 ? "norma" : "normas"}`}
                    aria-current={on ? "true" : undefined}
                    className={cn("block h-full w-full rounded-[2px] transition-transform hover:scale-125", on && "ring-2 ring-ink ring-offset-1 ring-offset-paper")}
                    style={fondo}
                  />
                ) : (
                  <span className="block h-full w-full rounded-[2px] bg-paperDeep" />
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

/**
 * Normas y metas (Gobserva Naturaleza), rehecha como app el 2026-11-27 (el usuario: «¿por qué sigue habiendo texto plano con
 * fondo plano?… idea cards, box»). En la barra lateral, el título, las cifras y las tres vistas; a la derecha, en cajas:
 *   Metas   La meta ante la ONU (NDC 3.0) frente a lo que el Perú emite, en un medidor en cuadros; cómo cambió desde 2020; la
 *           deforestación neta cero y la neutralidad de CO2.
 *   Normas  Las del sector ambiente publicadas en El Peruano (sin designaciones ni renuncias, salvo que se pidan), en tarjetas
 *           agrupadas por día, de diez en diez y por entidad.
 *   Leyes   Las leyes clave del bosque y el clima, en tarjetas por orden de fecha.
 */
export default async function NormasYMetas(props: { searchParams?: Promise<Params> }) {
  const searchParams = await props.searchParams;
  const base = await baseProducto("naturaleza");
  const ver = ["normas", "leyes", "votos"].includes(searchParams?.ver ?? "") ? searchParams!.ver! : "metas";
  const ruta = rutaEn(base, "/normas");
  const url = (p: Record<string, string | undefined>) => {
    const s = new URLSearchParams(Object.entries(p).filter((e): e is [string, string] => !!e[1]));
    return s.size ? `${ruta}?${s}` : ruta;
  };
  const n = metas.ndc;
  const em = metas.emisiones;
  const meta = n.vigente.meta.maximo_mtco2e;
  const recorte = Math.round((1 - meta / em.total) * 100);

  const todas = searchParams?.todas === "1";
  const base_ = normas.normas.filter((x) => todas || !x.personal);
  const sinPersonales = normas.normas.filter((x) => !x.personal).length;
  const entidades = [...new Set(base_.map((x) => x.entidad))]
    .map((e) => ({ e, n: base_.filter((x) => x.entidad === e).length }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 8);
  const entidad = entidades.some((x) => x.e === searchParams?.entidad) ? searchParams!.entidad! : null;
  const lista = base_.filter((x) => !entidad || x.entidad === entidad);
  const cuentaDia = new Map<string, number>();
  for (const x of lista) cuentaDia.set(x.fecha, (cuentaDia.get(x.fecha) ?? 0) + 1);
  const diaSel = searchParams?.dia && cuentaDia.has(searchParams.dia) ? searchParams.dia : null;
  const delDia = diaSel ? [{ fecha: diaSel, normas: lista.filter((x) => x.fecha === diaSel) }] : null;
  const porMes = new Map<string, number>();
  for (const x of lista) porMes.set(x.fecha.slice(0, 7), (porMes.get(x.fecha.slice(0, 7)) ?? 0) + 1);
  const mesPico = [...porMes.entries()].sort((a, b) => b[1] - a[1])[0];
  const paginas = Math.max(1, Math.ceil(lista.length / TAMANO));
  const pag = Math.min(Math.max(1, Number(searchParams?.pagina) || 1), paginas);
  const visibles = lista.slice((pag - 1) * TAMANO, pag * TAMANO);
  // Las de la página, agrupadas por día (vienen de la más nueva a la más vieja).
  const porDia: { fecha: string; normas: Norma[] }[] = [];
  for (const x of visibles) {
    const ultimo = porDia[porDia.length - 1];
    if (ultimo?.fecha === x.fecha) ultimo.normas.push(x);
    else porDia.push({ fecha: x.fecha, normas: [x] });
  }
  const leyes = [...metas.leyes].sort((a, b) => a.fecha.localeCompare(b.fecha));

  const filtroEntidades =
    ver === "normas" ? (
      <div className="space-y-3">
        <div>
          <p className="mb-1.5 px-1 text-micro font-semibold text-inkSoft">Entidad</p>
          <div role="group" aria-label="Entidad" className="flex flex-wrap gap-1.5">
            {[{ e: "", n: base_.length }, ...entidades].map((x) => {
              const activa = (entidad ?? "") === x.e;
              return (
                <Link
                  key={x.e || "todas"}
                  href={url({ ver: "normas", entidad: x.e || undefined, todas: todas ? "1" : undefined })}
                  scroll={false}
                  aria-current={activa ? "true" : undefined}
                  className={cn(
                    "inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 text-meta transition-colors duration-rapido",
                    activa ? "border-granate/50 bg-granate-50 font-semibold text-ink" : "border-line text-inkSoft hover:border-granate/50 hover:text-ink",
                  )}
                >
                  {x.e || "Todas"}
                  <span className={cn("rounded px-1 font-mono text-micro tabular-nums", activa ? "bg-granate text-paper" : "bg-paperDeep text-inkSoft")}>{numero(x.n)}</span>
                </Link>
              );
            })}
          </div>
        </div>
        <Link
          href={todas ? url({ ver: "normas", entidad: entidad ?? undefined }) : url({ ver: "normas", entidad: entidad ?? undefined, todas: "1" })}
          className="flex min-h-11 items-center gap-2.5 rounded-xl border border-line px-3 text-meta text-inkSoft transition-colors duration-rapido hover:border-granate/50 hover:text-ink"
        >
          <span aria-hidden className={cn("grid h-4 w-4 shrink-0 place-items-center rounded-[4px] border", todas ? "border-granate" : "border-paperEdge")}>
            {todas ? <span className="h-2 w-2 bg-granate" /> : null}
          </span>
          Ver también designaciones, renuncias y viajes
        </Link>
      </div>
    ) : null;

  const pie =
    ver === "metas" ? (
      <>
        <a href={n.fuente.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
          Climate Watch (WRI)
        </a>
        , CC BY 4.0. Consultado el {fechaCorta(metas.consultado)}.
      </>
    ) : ver === "normas" ? (
      <>
        <a href={normas.fuente.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
          El Peruano
        </a>
        , del {fechaCorta(normas.desde)} al {fechaCorta(normas.actualizado)}.
      </>
    ) : (
      <>El Peruano, gob.pe y el archivo del Congreso.</>
    );

  return (
    <Tablero
      ruta="/normas"
      base={base}
      icono="normas"
      titulo="Normas y metas"
      bajada="Lo que el Perú prometió, lo que publica cada día sobre el ambiente y las leyes que protegen el bosque."
      cifras={[
        { valor: `${numero(meta)} Mt`, etiqueta: `la meta de CO2 para ${n.vigente.meta.anio}`, tono: "acento" },
        { valor: `${numero(Math.round(em.total))} Mt`, etiqueta: `lo que emitió en ${em.ultimo_anio}`, tono: "perdida" },
        { valor: numero(sinPersonales), etiqueta: `normas ambientales desde el ${diaMes(normas.desde)}` },
      ]}
      nav={[
        { href: ruta, texto: "Lo que el Perú prometió", icono: "explorar", cuenta: n.neutralidad_co2 ? 3 : 2, activa: ver === "metas" },
        { href: url({ ver: "normas" }), texto: "Normas recientes", icono: "normas", cuenta: numero(sinPersonales), activa: ver === "normas" },
        { href: url({ ver: "leyes" }), texto: "Leyes clave", icono: "quien", cuenta: metas.leyes.length, activa: ver === "leyes" },
        { href: url({ ver: "votos" }), texto: "Cómo votó el Congreso", icono: "alerta", cuenta: votaciones.leyes.reduce((t, l) => t + l.votaciones.length, 0), activa: ver === "votos" },
      ]}
      lateral={filtroEntidades}
      pie={pie}
    >
      {ver === "votos" ? (
        <div className="space-y-5">
          <div>
            <h2 className="font-display text-titulo font-bold leading-tight tracking-[-0.02em] text-ink">Cómo votó el Congreso</h2>
            <p className="mt-1 max-w-[70ch] text-meta leading-relaxed text-inkSoft">
              La ley que cambió la Ley Forestal y las tres que alargaron el plazo de la formalización minera (REINFO), voto por voto, según las actas oficiales del Pleno.
            </p>
          </div>
          <Caja icono="quien" titulo="Cada bancada, ley por ley" meta="Cuántos de los que votaron lo hicieron a favor, en la primera votación de cada ley en el Pleno." cuerpo="p-0">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[34rem] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line">
                    <th scope="col" className="px-4 py-2.5 text-micro font-semibold text-inkSoft">Bancada</th>
                    {matriz.columnas.map((c) => (
                      <th key={c.id} scope="col" className="px-2 py-2.5 text-center">
                        <span className="block font-mono text-rotulo font-bold text-ink">Ley {c.ley}</span>
                        <span className="block text-micro font-normal text-inkSoft">{c.tema}, {c.anio}</span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {matriz.filas.map((f) => (
                    <tr key={f.bancada} className="border-b border-line last:border-b-0">
                      <th scope="row" className="px-4 py-2 text-meta font-semibold text-ink">{f.bancada}</th>
                      {f.celdas.map((c, i) => (
                        <td key={i} className="px-2 py-1.5 text-center">
                          {c ? (
                            <span
                              className="inline-flex min-h-8 min-w-[4.5rem] items-center justify-center rounded-md px-2 font-mono text-rotulo font-semibold tabular-nums text-ink"
                              style={{ background: c.si * 2 >= c.total ? `rgb(var(--granate) / ${0.12 + 0.4 * (c.si / c.total)})` : `rgb(var(--nat-fuego) / ${0.12 + 0.4 * (1 - c.si / c.total)})` }}
                              title={`${c.si} a favor de ${c.total} que votaron`}
                            >
                              {c.si} de {c.total}
                            </span>
                          ) : (
                            <span className="text-micro text-mute">Sin votos</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-line px-4 py-2.5 text-micro leading-relaxed text-mute">En verde, la mayoría de la bancada votó a favor; en rojo, en contra o se abstuvo. Las bancadas cambian con los años: cada columna usa la de esa fecha.</p>
          </Caja>
          <div>
            <h3 className="font-display text-seccion font-bold leading-tight text-ink">Cada ley, voto por voto</h3>
            <p className="mb-3 mt-0.5 text-meta text-inkSoft">Elige una ley para ver sus votaciones y cómo votó cada congresista.</p>
            <Elegir
              param="votacion"
              inicial={searchParams?.votacion}
              nombre="Las leyes votadas"
              pasos
              claseRaiz="space-y-4"
              claseLista="grid grid-cols-2 gap-2 lg:grid-cols-4"
              opciones={votaciones.leyes.map((l) => {
                const forestal = l.titulo.toLowerCase().includes("forestal");
                const aprobadas = l.votaciones.filter((v) => v.aprobado).length;
                return {
                  clave: l.ley,
                  etiqueta: `Ley ${l.ley}`,
                  boton: (
                    <span className="flex h-full flex-col p-3">
                      <span className="flex items-center justify-between gap-2">
                        <span className="font-mono text-dato font-bold text-ink">Ley {l.ley}</span>
                        <IconoPixel nombre={forestal ? "deforestacion" : "mineria"} tamano={16} className={forestal ? "text-granate" : "text-[rgb(var(--nat-oro))]"} />
                      </span>
                      <span className="mt-1.5 line-clamp-2 text-micro leading-snug text-inkSoft">{l.titulo}</span>
                      <span className="mt-auto pt-2 font-mono text-micro text-inkSoft">
                        {l.votaciones.length} {l.votaciones.length === 1 ? "votación" : "votaciones"}, {aprobadas} {aprobadas === 1 ? "aprobada" : "aprobadas"}
                      </span>
                    </span>
                  ),
                  detalle: (
                    <Caja
                      icono={forestal ? "deforestacion" : "mineria"}
                      tono={forestal ? "perdida" : "oro"}
                      titulo={`Ley ${l.ley}`}
                      meta={`Publicada el ${fecha(l.publicada)}. ${l.proyecto}`}
                      accion={
                        <a href={l.url_ley} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
                          Leer la ley <IconoPixel nombre="flecha" tamano={10} />
                        </a>
                      }
                    >
                      <p className="font-display text-cuerpo font-bold leading-snug text-ink">{l.titulo}</p>
                      <p className="mt-1 max-w-[80ch] text-meta leading-relaxed text-inkSoft">{l.resumen}</p>
                      <div className="mt-4 grid gap-3 xl:grid-cols-2">
                        {l.votaciones.map((v) => (
                          <div key={v.id} className="min-w-0">
                            <Votacion fechaTexto={`${fecha(v.fecha)}, ${v.organo}`} v={{ ...v, votos: v.votos?.map((x) => ({ ...x, bancada: x.bancada ? BANCADAS[x.bancada] ?? x.bancada : "Bancada sin confirmar" })) }} />
                            <p className="mt-1.5 px-1 text-micro leading-relaxed text-mute">
                              <b className={v.aprobado ? "font-semibold text-granate" : "font-semibold text-[rgb(var(--nat-fuego))]"}>{v.aprobado ? "Aprobada." : "No aprobada."}</b>
                              {v.nota ? ` ${v.nota}` : ""}
                            </p>
                          </div>
                        ))}
                      </div>
                    </Caja>
                  ),
                };
              })}
            />
          </div>
          <Caja icono="fuentes" tono="neutro" titulo="De dónde sale" nivel={3}>
            <p className="max-w-[80ch] text-meta leading-relaxed text-inkSoft">
              El voto de cada congresista sale del registro digital de votación de las actas del Pleno del Congreso; la bancada, de la hoja oficial de asistencia y votación de esa sesión (un escaneo, leído por reconocimiento de texto y cotejado nombre por nombre con el acta). Los nombres van como figuran en el acta. Consultado el {fecha(votaciones.consultado)}.
            </p>
            <div className="mt-4">
              <Responsables lista={RESPONSABLES.normas} nota="Quién hace y quién aplica estas normas." />
            </div>
          </Caja>
        </div>
      ) : ver === "metas" ? (
        <div className="space-y-5">
          <Caja
            icono="explorar"
            titulo={`No pasar de ${numero(meta)} millones de toneladas de CO2 en ${n.vigente.meta.anio}`}
            meta={`${n.vigente.nombre}, presentada a la ONU el ${fecha(n.vigente.presentada)}. Periodo ${n.vigente.periodo.replace(/\D+/, " a ")}.`}
          >
            <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_17rem]">
              <div className="min-w-0">
                <Medidor emitido={em.total} tierra={em.uscuss} meta={meta} />
                <p className="mt-5 max-w-[72ch] rounded-xl border border-line bg-paperSoft p-4 text-dato leading-relaxed text-ink">{n.vigente.texto}</p>
                <p className="mt-2 text-micro leading-relaxed text-mute">Las emisiones son una estimación internacional (Climate Watch), no el inventario oficial del Perú.</p>
              </div>
              <div className="grid content-start gap-3 sm:grid-cols-3 xl:grid-cols-1">
                <Cifra base={base} procedencia="metas" valor={`${recorte} %`} etiqueta="menos de lo que emite hoy, para cumplir" tono="acento" icono="flecha" className="bg-paperSoft" />
                <Cifra base={base} procedencia="metas" valor={`${em.uscuss_pct} %`} etiqueta="de lo que emite sale del uso de la tierra y los bosques" tono="perdida" icono="deforestacion" className="bg-paperSoft" />
                <Cifra base={base} procedencia="metas" valor={`${numero(Math.round(em.total - meta))} Mt`} etiqueta="por recortar de aquí a la meta" icono="alerta" tono="fuego" className="bg-paperSoft" />
              </div>
            </div>
          </Caja>

          <Caja icono="normas" titulo="Cómo cambió la meta" meta={n.cambio}>
            <ol className="grid gap-3 md:grid-cols-2">
              <li className="rounded-xl border border-line bg-paperSoft p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip>{n.anterior.nombre}</Chip>
                  <Fecha>{fechaCorta(n.anterior.presentada)}</Fecha>
                </div>
                <p className="mt-3 font-display text-cifra font-bold leading-none tabular-nums text-ink">
                  {n.anterior.meta.incondicional_mtco2e.toLocaleString("es-PE")} <span className="text-dato font-semibold text-inkSoft">Mt en {n.anterior.meta.anio}</span>
                </p>
                <p className="mt-1 text-meta text-inkSoft">con su propio esfuerzo</p>
                <p className="mt-3 border-t border-line pt-3 text-meta text-inkSoft">
                  <b className="font-semibold tabular-nums text-ink">{n.anterior.meta.condicional_mtco2e.toLocaleString("es-PE")} Mt</b> sólo si había apoyo internacional
                </p>
              </li>
              <li className="rounded-xl border border-granate/40 bg-granate-50 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip tono="acento">{n.vigente.nombre}, vigente</Chip>
                  <Fecha>{fechaCorta(n.vigente.presentada)}</Fecha>
                </div>
                <p className="mt-3 font-display text-cifra font-bold leading-none tabular-nums text-granate">
                  {numero(meta)} <span className="text-dato font-semibold text-inkSoft">Mt en {n.vigente.meta.anio}</span>
                </p>
                <p className="mt-1 text-meta text-inkSoft">sin condiciones</p>
                <p className="mt-3 border-t border-granate/25 pt-3 text-meta text-inkSoft">La misma cifra, ahora obligatoria y para {n.vigente.meta.anio}.</p>
              </li>
            </ol>
          </Caja>

          <div className="grid gap-5 lg:grid-cols-2">
            <Caja icono="deforestacion" tono="perdida" titulo="Deforestación neta cero" meta="La promesa de 2010 (Acuerdo de Copenhague)">
              <p className="text-dato leading-relaxed text-inkSoft">{n.bosques?.texto}</p>
              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-paperSoft p-4">
                <div>
                  <p className="font-display text-cifra font-bold leading-none tabular-nums text-[rgb(var(--nat-perdida-3))]">{numero(alertas.anio.alertas)}</p>
                  <p className="mt-1.5 text-meta text-inkSoft">
                    alertas de pérdida de bosque en {alertas.anio.anio}, hasta el {diaMes(alertas.anio.hasta)}
                  </p>
                </div>
                <Link href={rutaEn(base, "/deforestacion")} className="nat-boton group inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-dato font-bold text-paper">
                  Dónde se pierde <IconoPixel nombre="flecha" tamano={12} className="transition-transform duration-rapido group-hover:translate-x-0.5" />
                </Link>
              </div>
            </Caja>
            {n.neutralidad_co2 ? (
              <Caja icono="hoja" titulo={`Cero emisiones netas de CO2 en ${n.neutralidad_co2.anio}`} meta="Estrategia Nacional ante el Cambio Climático al 2050">
                <p className="text-dato leading-relaxed text-inkSoft">{n.neutralidad_co2.texto}</p>
                {n.neutralidad_co2.presupuesto_carbono_mtco2 ? (
                  <div className="mt-4 rounded-xl border border-line bg-paperSoft p-4">
                    <p className="font-display text-cifra font-bold leading-none tabular-nums text-ink">{numero(n.neutralidad_co2.presupuesto_carbono_mtco2)} Mt</p>
                    <p className="mt-1.5 text-meta text-inkSoft">de CO2: el presupuesto de carbono de la estrategia</p>
                  </div>
                ) : null}
              </Caja>
            ) : null}
          </div>

          <Caja icono="fuentes" tono="neutro" titulo="De dónde sale" nivel={3} cuerpo="px-4 pb-4 pt-3 sm:px-5">
            <ul className="grid gap-2 sm:grid-cols-2">
              {[n.fuente, em.fuente].map((f) => (
                <li key={f.url}>
                  <a href={f.url} target="_blank" rel="noopener noreferrer" className="group flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 py-2 text-meta text-ink hover:border-granate/50">
                    <span className="min-w-0 flex-1">{f.nombre}</span>
                    <IconoPixel nombre="flecha" tamano={11} className="shrink-0 text-granate transition-transform duration-rapido group-hover:translate-x-0.5" />
                  </a>
                </li>
              ))}
            </ul>
          </Caja>
        </div>
      ) : ver === "normas" ? (
        <div className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-titulo font-bold leading-tight tracking-[-0.02em] text-ink">{entidad ?? "Normas recientes"}</h2>
              <p className="mt-1 text-meta text-inkSoft">
                {numero(lista.length)} normas en El Peruano desde el {fecha(normas.desde)}
                {todas ? ", con designaciones, renuncias y viajes" : ""}.
              </p>
            </div>
          </div>
          <section aria-labelledby="t-calendario" className="rounded-2xl border border-line bg-paper p-4 sm:p-5">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
              <div className="min-w-0">
                <h3 id="t-calendario" className="font-display text-bloque font-bold leading-snug text-ink">
                  El año, día por día
                </h3>
                <p className="text-micro text-inkSoft">Cada cuadro es un día; más oscuro, más normas. Toca uno para ver las de ese día.</p>
              </div>
              <dl className="flex gap-4 text-right">
                <div>
                  <dd className="font-display text-bloque font-bold tabular-nums text-ink">{numero(cuentaDia.size)}</dd>
                  <dt className="text-micro text-inkSoft">días con normas</dt>
                </div>
                {mesPico ? (
                  <div>
                    <dd className="font-display text-bloque font-bold tabular-nums text-ink">
                      {MESES[Number(mesPico[0].slice(5, 7)) - 1]} {mesPico[0].slice(0, 4)}
                    </dd>
                    <dt className="text-micro text-inkSoft">el mes con más: {mesPico[1]}</dt>
                  </div>
                ) : null}
              </dl>
            </div>
            <Calendario
              desde={normas.desde}
              hasta={normas.actualizado}
              cuenta={cuentaDia}
              elegido={diaSel}
              href={(d) => url({ ver: "normas", entidad: entidad ?? undefined, todas: todas ? "1" : undefined, dia: d === diaSel ? undefined : d })}
            />
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-micro text-inkSoft">
              <span className="inline-flex items-center gap-1.5">
                <span aria-hidden className="h-2.5 w-2.5 rounded-[2px] bg-paperDeep" /> ninguna
              </span>
              {[1, 2, 3, 4].map((n) => (
                <span key={n} className="inline-flex items-center gap-1.5">
                  <span aria-hidden className="h-2.5 w-2.5 rounded-[2px]" style={{ background: `rgb(var(--granate) / ${0.3 + 0.7 * (n / 4)})` }} /> {n === 4 ? "4 o más" : n}
                </span>
              ))}
            </p>
          </section>
          {diaSel ? (
            <div key={diaSel} className="nat-entra flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-granate bg-granate-50 px-4 py-3">
              <p className="text-dato font-semibold text-ink">
                {delDia![0].normas.length} {delDia![0].normas.length === 1 ? "norma" : "normas"} del {fecha(diaSel)}
              </p>
              <Link href={url({ ver: "normas", entidad: entidad ?? undefined, todas: todas ? "1" : undefined })} scroll={false} className="nat-boton inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line bg-paper px-3 text-micro font-semibold text-ink">
                Ver todas <IconoPixel nombre="cerrar" tamano={10} className="text-granate" />
              </Link>
            </div>
          ) : null}
          <ol className="space-y-5">
            {(delDia ?? porDia).map((d) => (
              <li key={d.fecha} className="grid gap-3 sm:grid-cols-[5.5rem_minmax(0,1fr)] sm:gap-4">
                <div>
                  <p className="flex w-fit items-baseline gap-2 rounded-xl border border-line bg-paper px-3 py-2 sm:sticky sm:top-24 sm:w-full sm:flex-col sm:items-start sm:gap-0.5">
                    <span className="sr-only">{fecha(d.fecha)}: </span>
                    <span aria-hidden className="font-display text-cifra font-bold leading-none tabular-nums text-ink">{Number(d.fecha.slice(8, 10))}</span>
                    <span aria-hidden className="font-mono text-micro text-inkSoft">{fechaCorta(d.fecha).split(" ").slice(1).join(" ")}</span>
                    <span className="text-micro text-mute">
                      {d.normas.length} {d.normas.length === 1 ? "norma" : "normas"}
                    </span>
                  </p>
                </div>
                <ul className="min-w-0 space-y-3">
                  {d.normas.map((x) => (
                    <li key={x.url}>
                      <a
                        href={x.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="nat-boton group grid gap-3 rounded-2xl border border-line bg-paper p-4 transition-colors duration-rapido hover:border-granate/50 md:grid-cols-[minmax(0,1fr)_12rem] md:gap-5"
                      >
                        <span className="min-w-0">
                          <span className="flex flex-wrap items-center gap-2">
                            <Chip tono={tonoNorma(x.tipo)}>{x.tipo}</Chip>
                            <span className="font-mono text-micro font-semibold text-inkSoft">{x.numero}</span>
                            {x.personal ? <Chip>Designación, renuncia o viaje</Chip> : null}
                          </span>
                          <span className="mt-2.5 block text-cuerpo leading-snug text-ink group-hover:text-granate">{x.sumilla}</span>
                        </span>
                        <span className="flex items-center justify-between gap-3 border-t border-line pt-3 md:flex-col md:items-end md:justify-center md:border-l md:border-t-0 md:pl-5 md:pt-0">
                          <span className="text-meta font-semibold leading-snug text-ink md:text-right">{x.entidad}</span>
                          <span className="inline-flex shrink-0 items-center gap-1.5 text-meta font-semibold text-granate">
                            Leer en El Peruano <IconoPixel nombre="flecha" tamano={10} className="transition-transform duration-rapido group-hover:translate-x-0.5" />
                          </span>
                        </span>
                      </a>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
          <div className={cn("rounded-2xl border border-line bg-paper px-4 py-2", diaSel && "hidden")}>
            <Paginacion
              pagina={pag}
              paginas={paginas}
              total={lista.length}
              tamano={TAMANO}
              nombre="normas"
              href={(p) => url({ ver: "normas", entidad: entidad ?? undefined, todas: todas ? "1" : undefined, pagina: p > 1 ? String(p) : undefined })}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div>
            <h2 className="font-display text-titulo font-bold leading-tight tracking-[-0.02em] text-ink">Las leyes que protegen el bosque</h2>
            <p className="mt-1 text-meta text-inkSoft">
              {leyes.length} normas clave, de {leyes[0]?.fecha.slice(0, 4)} a {leyes[leyes.length - 1]?.fecha.slice(0, 4)}, por orden de fecha.
            </p>
          </div>
          <Elegir
            param="ley"
            inicial={searchParams?.ley ?? claveDeLey(leyes[leyes.length - 1].numero)}
            nombre="Las leyes, por año"
            pasos
            claseRaiz="space-y-4"
            claseLista="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5"
            opciones={leyes.map((l, i) => {
              const { tipo, num } = partesLey(l.numero);
              const d = LEYES_DETALLE.find((x) => x.numero === l.numero);
              return {
                clave: claveDeLey(l.numero),
                etiqueta: `${tipo} ${num}`,
                boton: (
                  <span className="flex h-full flex-col p-3">
                    <span className="flex items-center justify-between gap-2">
                      <span className="font-display text-cifra font-bold leading-none tabular-nums text-ink group-aria-pressed:text-granate">{l.fecha.slice(0, 4)}</span>
                      <span aria-hidden className="grid h-8 w-8 place-items-center rounded-lg bg-granate-50 text-granate group-aria-pressed:bg-granate group-aria-pressed:text-paper">
                        <IconoPixel nombre={iconoLey(l)} tamano={16} />
                      </span>
                    </span>
                    <span className="mt-2 font-mono text-micro font-semibold text-inkSoft">
                      {tipo} {num}
                    </span>
                    <span className="mt-0.5 line-clamp-2 text-meta font-semibold leading-snug text-ink">{l.nombre.replace(/\s*\(.*\)$/, "")}</span>
                    {i === leyes.length - 1 ? <span className="mt-auto pt-1.5 text-micro font-semibold text-granate">La más reciente</span> : null}
                  </span>
                ),
                detalle: (
                  <article className="overflow-hidden rounded-2xl border border-line bg-paper">
                    <header className="flex items-start gap-3 border-b border-line p-4 sm:p-5">
                      <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-granate text-paper">
                        <IconoPixel nombre={iconoLey(l)} tamano={24} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="font-display text-seccion font-bold leading-tight text-ink">{l.nombre}</h3>
                        <p className="mt-1 flex flex-wrap items-center gap-2 text-meta text-inkSoft">
                          <span className="font-mono font-semibold text-ink">
                            {tipo} {num}
                          </span>
                          <Fecha>{fecha(l.fecha)}</Fecha>
                        </p>
                      </div>
                    </header>
                    <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
                      <p className="max-w-[68ch] text-cuerpo leading-relaxed text-ink">{l.que_dice}</p>
                      <div className="space-y-3">
                        {d ? (
                          <dl className="grid grid-cols-3 gap-2">
                            {(
                              [
                                [d.claves.length, "puntos clave"],
                                [d.hitos.length, "momentos en su historia"],
                                [d.red.length, "conexiones"],
                              ] as const
                            ).map(([v, k]) => (
                              <div key={k} className="rounded-xl border border-line bg-paperSoft px-2.5 py-2">
                                <dd className="font-display text-bloque font-bold tabular-nums text-ink">{v}</dd>
                                <dt className="text-micro leading-snug text-inkSoft">{k}</dt>
                              </div>
                            ))}
                          </dl>
                        ) : null}
                        <Link
                          href={rutaEn(base, `/normas/ley/${claveDeLey(l.numero)}`)}
                          className="nat-boton group flex min-h-11 items-center justify-between gap-2 rounded-xl bg-granate px-4 text-dato font-bold text-paper"
                        >
                          Qué dice, su historia y sus conexiones
                          <IconoPixel nombre="flecha" tamano={11} className="shrink-0 transition-transform duration-150 group-hover:translate-x-0.5" />
                        </Link>
                        <a
                          href={l.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={l.fuente_url ? `En ${l.fuente_url}` : undefined}
                          className="nat-boton flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:border-granate/50"
                        >
                          El texto oficial
                        </a>
                      </div>
                    </div>
                  </article>
                ),
              };
            })}
          />
          <Caja icono="fuentes" tono="neutro" titulo="De dónde sale" nivel={3} cuerpo="px-4 pb-4 pt-3 sm:px-5">
            <p className="text-meta leading-relaxed text-inkSoft">
              Cada ley enlaza a su texto publicado: El Peruano, gob.pe o el archivo del Congreso. El resumen de qué hace es nuestro; manda siempre el texto oficial.
            </p>
          </Caja>
        </div>
      )}
    </Tablero>
  );
}
