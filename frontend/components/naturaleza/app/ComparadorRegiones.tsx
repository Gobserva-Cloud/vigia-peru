"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { numero } from "@/lib/formato";
import { rutaEn } from "@/lib/gobserva";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../IconoPixel";
import type { NombreIconoPixel } from "../iconosPixel";
import { CopiarTexto } from "./CopiarTexto";
import { PerdidaAnual, type SeriePerdida } from "./PerdidaAnual";
import { Caja } from "./ui";

export interface RegionComparable {
  ubigeo: string;
  nombre: string;
  alertas: number;
  perdidaTotal: number | null;
  perdidaUltimo: number | null;
  bosque: number | null;
  mineriaHa: number;
  focos7d: number;
  areas: number;
  hectareasProtegidas: number;
  sitiosMineria: number;
  sanciones: number;
  reinfo: number;
  especies: number;
}

interface Medida {
  clave: keyof RegionComparable;
  texto: string;
  unidad: string;
  icono: NombreIconoPixel;
  /** «mal»: más es peor (se pinta en tono de pérdida); «bien»: más es mejor. */
  signo: "mal" | "bien" | "neutro";
}

const ha = (v: number) => (v >= 1_000_000 ? `${(v / 1_000_000).toLocaleString("es-PE", { maximumFractionDigits: 2 })} millones de ha` : `${numero(Math.round(v))} ha`);
const veces = (a: number, b: number) => {
  const r = a / b;
  return r >= 10 ? `${Math.round(r)} veces` : `${r.toLocaleString("es-PE", { maximumFractionDigits: 1 })} veces`;
};

/**
 * Dos regiones, lado a lado (Gobserva Naturaleza, 2026-11-28): se eligen en los dos selectores (la elección queda en la URL,
 * para compartirla) y cada medida muestra las dos barras con cuánto más tiene una que la otra. Abajo, el bosque perdido año
 * por año de las dos, y el resumen en texto para copiar.
 */
export function ComparadorRegiones({
  regiones,
  series,
  anios,
  anioAlertas,
  base,
  inicialA,
  inicialB,
}: {
  regiones: RegionComparable[];
  series: SeriePerdida[];
  anios: number[];
  anioAlertas: number;
  base: string;
  inicialA: string;
  inicialB: string;
}) {
  const [a, setA] = useState(inicialA);
  const [b, setB] = useState(inicialB);
  const A = regiones.find((r) => r.ubigeo === a) ?? regiones[0];
  const B = regiones.find((r) => r.ubigeo === b) ?? regiones[1];

  useEffect(() => {
    const u = new URL(window.location.href);
    u.searchParams.set("a", A.ubigeo);
    u.searchParams.set("b", B.ubigeo);
    window.history.replaceState(null, "", u);
  }, [A.ubigeo, B.ubigeo]);

  const ultimoAnio = anios[anios.length - 1];
  const medidas: Medida[] = [
    { clave: "alertas", texto: `Alertas de pérdida de bosque en ${anioAlertas}`, unidad: "alertas", icono: "deforestacion", signo: "mal" },
    { clave: "perdidaUltimo", texto: `Bosque perdido en ${ultimoAnio}`, unidad: "ha", icono: "deforestacion", signo: "mal" },
    { clave: "perdidaTotal", texto: `Bosque perdido de ${anios[0]} a ${ultimoAnio}`, unidad: "ha", icono: "deforestacion", signo: "mal" },
    { clave: "bosque", texto: `Bosque amazónico en pie en ${ultimoAnio}`, unidad: "ha", icono: "flora", signo: "bien" },
    { clave: "mineriaHa", texto: "Minería vista por el satélite", unidad: "ha", icono: "mineria", signo: "mal" },
    { clave: "sitiosMineria", texto: "Sitios de minería ilegal en áreas protegidas", unidad: "sitios", icono: "mineria", signo: "mal" },
    { clave: "focos7d", texto: "Focos de calor en 7 días", unidad: "focos", icono: "incendios", signo: "mal" },
    { clave: "areas", texto: "Áreas protegidas", unidad: "áreas", icono: "areas", signo: "bien" },
    { clave: "hectareasProtegidas", texto: "Superficie de sus áreas protegidas (hasta)", unidad: "ha", icono: "areas", signo: "bien" },
    { clave: "sanciones", texto: "Sanciones ambientales (OSINFOR y OEFA)", unidad: "sanciones", icono: "quien", signo: "neutro" },
    { clave: "reinfo", texto: "Mineros en formalización (REINFO)", unidad: "inscritos", icono: "mineria", signo: "neutro" },
    { clave: "especies", texto: "Especies con ficha vistas en la región", unidad: "especies", icono: "flora", signo: "bien" },
  ];
  const valor = (r: RegionComparable, m: Medida) => (r[m.clave] as number | null) ?? null;
  const escribe = (v: number | null, m: Medida) => (v == null ? "Sin bosque amazónico" : m.unidad === "ha" ? ha(v) : `${numero(v)} ${m.unidad}`);

  const resumen = useMemo(() => {
    const lineas = [`${A.nombre} y ${B.nombre}, comparadas (Gobserva Naturaleza)`, ""];
    for (const m of medidas) lineas.push(`${m.texto}: ${A.nombre}, ${escribe(valor(A, m), m)}; ${B.nombre}, ${escribe(valor(B, m), m)}.`);
    lineas.push("", "Fuentes: Geobosques (MINAM), Amazon Mining Watch, NASA FIRMS, SERNANP, OSINFOR, OEFA, REINFO e iNaturalist.");
    return lineas.join("\n");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [A, B]);

  const selector = (cual: "a" | "b", elegida: RegionComparable, otra: RegionComparable, cambiar: (u: string) => void) => (
    <label className="min-w-0 flex-1">
      <span className="mb-1 flex items-center gap-1.5 text-micro font-semibold text-inkSoft">
        <span aria-hidden className={cn("h-2.5 w-2.5 rounded-[2px]", cual === "a" ? "bg-[rgb(var(--nat-perdida-3))]" : "bg-granate")} />
        {cual === "a" ? "Primera región" : "Segunda región"}
      </span>
      <select value={elegida.ubigeo} onChange={(e) => cambiar(e.target.value)} className="min-h-12 w-full min-w-0 rounded-xl border border-line bg-paper px-3 text-dato font-semibold text-ink">
        {regiones.map((r) => (
          <option key={r.ubigeo} value={r.ubigeo} disabled={r.ubigeo === otra.ubigeo}>
            {r.nombre}
          </option>
        ))}
      </select>
    </label>
  );

  const conSerie = series.some((s) => s.clave === A.ubigeo) && series.some((s) => s.clave === B.ubigeo);
  const unaSerie = series.find((s) => s.clave === A.ubigeo) ?? series.find((s) => s.clave === B.ubigeo);

  return (
    <div className="space-y-4">
      <Caja icono="lugar" titulo="Qué regiones" meta="La elección queda en la dirección de la página: cópiala para compartir esta comparación.">
        <div className="flex flex-wrap items-end gap-2">
          {selector("a", A, B, setA)}
          <button
            type="button"
            onClick={() => {
              setA(B.ubigeo);
              setB(A.ubigeo);
            }}
            aria-label="Intercambiar las dos regiones"
            className="nat-boton grid h-12 w-12 shrink-0 place-items-center rounded-xl border border-line text-granate hover:bg-paperSoft"
          >
            <IconoPixel nombre="flecha" tamano={13} />
          </button>
          {selector("b", B, A, setB)}
        </div>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {[A, B].map((r) => (
            <Link key={r.ubigeo} href={rutaEn(base, `/regiones/${r.ubigeo}?desde=comparar`)} className="nat-boton inline-flex min-h-11 items-center justify-between gap-2 rounded-xl border border-line bg-paperSoft px-3 text-meta font-semibold text-ink hover:border-granate/50">
              La ficha de {r.nombre} <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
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
                  <div key={r.ubigeo}>
                    <div className="flex items-baseline justify-between gap-3">
                      <dt className={cn("min-w-0 truncate text-meta", mayor?.ubigeo === r.ubigeo ? "font-semibold text-ink" : "text-inkSoft")}>{r.nombre}</dt>
                      <dd className={cn("shrink-0 font-mono text-rotulo tabular-nums", mayor?.ubigeo === r.ubigeo ? "font-bold text-ink" : "text-inkSoft")}>{escribe(v, m)}</dd>
                    </div>
                    <span aria-hidden className="mt-1 block h-2.5 overflow-hidden rounded-sm bg-paperDeep">
                      <span className={cn("block h-full", color)} style={{ width: `${v ? Math.max(1.5, (v / max) * 100) : 0}%` }} />
                    </span>
                  </div>
                ))}
              </dl>
              <p className="mt-2.5 text-micro leading-relaxed text-mute">
                {mayor == null ? "Las dos tienen lo mismo." : menorValor > 0 && Math.max(va ?? 0, vb ?? 0) / menorValor < 1.05 ? "Las dos tienen casi lo mismo." : menorValor > 0 ? `${mayor.nombre} tiene ${veces(Math.max(va ?? 0, vb ?? 0), menorValor)} lo de ${mayor.ubigeo === A.ubigeo ? B.nombre : A.nombre}.` : `Sólo ${mayor.nombre} tiene registro.`}
              </p>
            </section>
          );
        })}
      </div>

      {unaSerie ? (
        <Caja
          icono="deforestacion"
          tono="perdida"
          titulo="El bosque perdido, año por año"
          meta={conSerie ? `Hectáreas de bosque húmedo amazónico perdidas de ${anios[0]} a ${ultimoAnio}, según Geobosques. Toca un año.` : `Sólo ${unaSerie.nombre} tiene bosque húmedo amazónico en la tabla de Geobosques.`}
        >
          <PerdidaAnual key={`${A.ubigeo}-${B.ubigeo}`} anios={anios} series={series} inicial={conSerie ? A.ubigeo : unaSerie.clave} comparar={conSerie ? B.ubigeo : undefined} />
        </Caja>
      ) : (
        <Caja icono="deforestacion" titulo="El bosque perdido, año por año">
          <p className="text-meta leading-relaxed text-inkSoft">Ninguna de las dos regiones tiene bosque húmedo amazónico en la tabla de Geobosques. Elige una región de la selva para ver la serie de 2001 a {ultimoAnio}.</p>
        </Caja>
      )}

      <Caja icono="fuentes" titulo="Para llevar" meta="La comparación en texto, con sus fuentes, lista para pegar en un informe o en una clase.">
        <CopiarTexto texto={resumen} etiqueta="Copiar la comparación" />
      </Caja>
    </div>
  );
}
