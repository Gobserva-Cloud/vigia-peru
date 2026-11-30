"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { numero } from "@/lib/formato";
import { rutaEn } from "@/lib/gobserva";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import type { NombreIconoPixel } from "../pixel/iconosPixel";
import { CopiarTexto } from "../piezas/CopiarTexto";
import { PerdidaAnual, type SeriePerdida } from "./PerdidaAnual";
import { Caja } from "../piezas/ui";

/** Algo que se puede comparar con otro del mismo tipo: una región, un distrito o un área protegida. */
export interface Comparable {
  clave: string;
  nombre: string;
  /** De dónde es, para distinguir dos con el mismo nombre («Tambopata, Madre de Dios»). */
  detalle?: string;
  valores: Record<string, number | null>;
}

export interface Medida {
  clave: string;
  texto: string;
  /** «ha» se escribe como hectáreas; lo demás, el número y la unidad. */
  unidad: string;
  icono: NombreIconoPixel;
}

const ha = (v: number) => (v >= 1_000_000 ? `${(v / 1_000_000).toLocaleString("es-PE", { maximumFractionDigits: 2 })} millones de ha` : `${numero(Math.round(v))} ha`);
const veces = (a: number, b: number) => {
  const r = a / b;
  return r >= 10 ? `${Math.round(r)} veces` : `${r.toLocaleString("es-PE", { maximumFractionDigits: 1 })} veces`;
};

/**
 * Dos cosas del mismo tipo, lado a lado (Gobserva Naturaleza): dos regiones, dos distritos o dos áreas protegidas. Se
 * eligen en los dos selectores (la elección queda en la URL, para compartirla) y cada medida muestra las dos barras con
 * cuánto más tiene una que la otra. Con regiones, además, el bosque perdido año por año de las dos.
 */
export function Comparador({
  items,
  medidas,
  rutaFicha,
  nombreTipo,
  series,
  anios,
  base,
  inicialA,
  inicialB,
  fuentes,
}: {
  items: Comparable[];
  medidas: Medida[];
  /** La ruta de la ficha de un elemento, sin la clave: «/regiones/». */
  rutaFicha: string;
  /** En singular y minúscula: «región», «distrito», «área protegida». */
  nombreTipo: string;
  series?: SeriePerdida[];
  anios?: number[];
  base: string;
  inicialA: string;
  inicialB: string;
  fuentes: string;
}) {
  const [a, setA] = useState(inicialA);
  const [b, setB] = useState(inicialB);
  const A = items.find((r) => r.clave === a) ?? items[0];
  const B = items.find((r) => r.clave === b) ?? items[1];

  useEffect(() => {
    const u = new URL(window.location.href);
    u.searchParams.set("a", A.clave);
    u.searchParams.set("b", B.clave);
    window.history.replaceState(null, "", u);
  }, [A.clave, B.clave]);

  const valor = (r: Comparable, m: Medida) => r.valores[m.clave] ?? null;
  const escribe = (v: number | null, m: Medida) => (v == null ? "Sin dato" : m.unidad === "ha" ? ha(v) : `${numero(v)} ${m.unidad}`);

  const resumen = useMemo(() => {
    const lineas = [`${A.nombre} y ${B.nombre}, comparados (Gobserva Naturaleza)`, ""];
    for (const m of medidas) lineas.push(`${m.texto}: ${A.nombre}, ${escribe(valor(A, m), m)}; ${B.nombre}, ${escribe(valor(B, m), m)}.`);
    lineas.push("", `Fuentes: ${fuentes}`);
    return lineas.join("\n");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [A, B]);

  const selector = (cual: "a" | "b", elegida: Comparable, otra: Comparable, cambiar: (u: string) => void) => (
    <label className="min-w-0 flex-1">
      <span className="mb-1 flex items-center gap-1.5 text-micro font-semibold text-inkSoft">
        <span aria-hidden className={cn("h-2.5 w-2.5 rounded-[2px]", cual === "a" ? "bg-[rgb(var(--nat-perdida-3))]" : "bg-granate")} />
        {cual === "a" ? "Primero" : "Segundo"}
      </span>
      <select value={elegida.clave} onChange={(e) => cambiar(e.target.value)} className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-paper px-3 text-dato font-semibold text-ink">
        {items.map((r) => (
          <option key={r.clave} value={r.clave} disabled={r.clave === otra.clave}>
            {r.nombre}
            {r.detalle ? `, ${r.detalle}` : ""}
          </option>
        ))}
      </select>
    </label>
  );

  const conSerie = Boolean(series?.some((s) => s.clave === A.clave) && series?.some((s) => s.clave === B.clave));
  const unaSerie = series?.find((s) => s.clave === A.clave) ?? series?.find((s) => s.clave === B.clave);

  return (
    <div className="space-y-4">
      <Caja icono="lugar" titulo="Qué comparar" meta="La elección queda en la dirección de la página: cópiala para compartir esta comparación.">
        <div className="flex flex-wrap items-end gap-2">
          {selector("a", A, B, setA)}
          <button
            type="button"
            onClick={() => {
              setA(B.clave);
              setB(A.clave);
            }}
            aria-label="Intercambiar los dos"
            className="nat-boton grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-line text-granate hover:bg-paperSoft"
          >
            <IconoPixel nombre="flecha" tamano={13} />
          </button>
          {selector("b", B, A, setB)}
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {[A, B].map((r) => (
            <Link key={r.clave} href={rutaEn(base, `${rutaFicha}${r.clave}`)} className="nat-boton inline-flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line bg-paperSoft px-3 text-meta font-semibold text-ink hover:border-granate/50">
              <span className="min-w-0 truncate">La ficha de {r.nombre}</span> <IconoPixel nombre="flecha" tamano={11} className="shrink-0 text-granate" />
            </Link>
          ))}
        </div>
      </Caja>

      <div className="grid gap-3 md:grid-cols-2">
        {medidas.map((m) => {
          const va = valor(A, m);
          const vb = valor(B, m);
          const max = Math.max(1, va ?? 0, vb ?? 0);
          const mayor = (va ?? 0) === (vb ?? 0) ? null : (va ?? 0) > (vb ?? 0) ? A : B;
          const menorValor = Math.min(va ?? 0, vb ?? 0);
          return (
            <section key={m.clave} className="rounded-2xl border border-line bg-paper p-4">
              <h3 className="flex items-center gap-2 text-cuerpo font-semibold text-ink">
                <IconoPixel nombre={m.icono} tamano={15} className="shrink-0 text-granate" />
                {m.texto}
              </h3>
              <dl className="mt-3 space-y-2.5">
                {(
                  [
                    [A, va, "bg-[rgb(var(--nat-perdida-3))]"],
                    [B, vb, "bg-granate"],
                  ] as const
                ).map(([r, v, color]) => (
                  <div key={r.clave}>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className={cn("min-w-0 truncate text-meta", mayor?.clave === r.clave ? "font-semibold text-ink" : "text-inkSoft")}>{r.nombre}</dt>
                      <dd className={cn("shrink-0 font-mono text-rotulo tabular-nums", mayor?.clave === r.clave ? "font-bold text-ink" : "text-inkSoft")}>{escribe(v, m)}</dd>
                    </div>
                    <span aria-hidden className="mt-1 block h-2.5 overflow-hidden rounded-sm bg-paperDeep">
                      <span className={cn("block h-full", color)} style={{ width: `${v ? Math.max(1.5, (v / max) * 100) : 0}%` }} />
                    </span>
                  </div>
                ))}
              </dl>
              <p className="mt-2.5 text-micro leading-relaxed text-mute">
                {mayor == null
                  ? "Los dos tienen lo mismo."
                  : menorValor > 0 && Math.max(va ?? 0, vb ?? 0) / menorValor < 1.05
                    ? "Los dos tienen casi lo mismo."
                    : menorValor > 0
                      ? `${mayor.nombre} tiene ${veces(Math.max(va ?? 0, vb ?? 0), menorValor)} lo de ${mayor.clave === A.clave ? B.nombre : A.nombre}.`
                      : `Sólo ${mayor.nombre} tiene registro.`}
              </p>
            </section>
          );
        })}
      </div>

      {series && anios && unaSerie ? (
        <Caja
          icono="deforestacion"
          tono="perdida"
          titulo="El bosque perdido, año por año"
          meta={conSerie ? `Hectáreas de bosque húmedo amazónico perdidas de ${anios[0]} a ${anios[anios.length - 1]}, según Geobosques. Toca un año.` : `Sólo ${unaSerie.nombre} tiene bosque húmedo amazónico en la tabla de Geobosques.`}
        >
          <PerdidaAnual key={`${A.clave}-${B.clave}`} anios={anios} series={series} inicial={conSerie ? A.clave : unaSerie.clave} comparar={conSerie ? B.clave : undefined} />
        </Caja>
      ) : null}

      <Caja icono="fuentes" titulo="Para llevar" meta={`La comparación en texto, con sus fuentes, lista para pegar en un informe o en una clase. Se compara ${nombreTipo} con ${nombreTipo}.`}>
        <CopiarTexto texto={resumen} etiqueta="Copiar la comparación" />
      </Caja>
    </div>
  );
}
