"use client";

import { useMemo, useState } from "react";
import { numero } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { TablaDatos } from "../marco/comun";

export interface SeriePerdida {
  clave: string;
  nombre: string;
  /** Hectáreas por año, en el orden de `anios`. */
  ha: number[];
  /** Cómo se nombra dentro de una frase («el Perú»), si difiere del nombre. */
  lugar?: string;
  /** Bosque en pie al cierre de la serie, si se conoce. */
  bosque?: number;
}

const CANCHA_HA = 0.714;
const miles = (v: number) => (v >= 1_000_000 ? `${(v / 1_000_000).toLocaleString("es-PE", { maximumFractionDigits: 2 })} millones` : numero(Math.round(v)));

/**
 * El bosque perdido año por año, en hectáreas (Geobosques, 2001–2024), para tocar: cada barra es un año; al tocarla o
 * pasar por encima dice cuánto se perdió, qué puesto ocupa ese año y a cuántas canchas de fútbol equivale. Se puede ver
 * año por año o acumulado, elegir otra serie (un departamento o el país) y poner una segunda al lado para comparar.
 */
export function PerdidaAnual({
  anios,
  series,
  inicial,
  comparar,
  elegir = false,
  className,
}: {
  anios: number[];
  series: SeriePerdida[];
  inicial?: string;
  /** La clave de una segunda serie, que se dibuja al lado de la primera. */
  comparar?: string;
  elegir?: boolean;
  className?: string;
}) {
  const [clave, setClave] = useState(inicial ?? series[0]?.clave ?? "");
  const [modo, setModo] = useState<"anual" | "acumulado">("anual");
  const [foco, setFoco] = useState(anios.length - 1);
  const serie = series.find((s) => s.clave === clave) ?? series[0];
  const otra = comparar ? series.find((s) => s.clave === comparar && s.clave !== serie?.clave) ?? null : null;

  const acumular = (ha: number[]) => {
    let s = 0;
    return ha.map((v) => (s += v));
  };
  const valores = useMemo(() => (serie ? (modo === "anual" ? serie.ha : acumular(serie.ha)) : []), [serie, modo]);
  const valoresOtra = useMemo(() => (otra ? (modo === "anual" ? otra.ha : acumular(otra.ha)) : null), [otra, modo]);
  if (!serie) return null;

  const maximo = Math.max(1, ...valores, ...(valoresOtra ?? []));
  const v = valores[foco] ?? 0;
  const orden = [...serie.ha].sort((a, b) => b - a);
  const puesto = orden.indexOf(serie.ha[foco]) + 1;
  const total = serie.ha.reduce((s, x) => s + x, 0);
  const canchas = v / CANCHA_HA;

  return (
    <div className={className}>
      <div className="flex flex-wrap items-center gap-2">
        {elegir && series.length > 1 ? (
          <label className="min-w-0 flex-1">
            <span className="sr-only">De dónde</span>
            <select value={serie.clave} onChange={(e) => setClave(e.target.value)} className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-paper px-3 text-dato font-semibold text-ink">
              {series.map((s) => (
                <option key={s.clave} value={s.clave}>
                  {s.nombre}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <div role="group" aria-label="Cómo contar" className="inline-flex shrink-0 rounded-xl border border-line bg-paperSoft p-0.5">
          {(
            [
              ["anual", "Cada año"],
              ["acumulado", "Acumulado"],
            ] as const
          ).map(([m, texto]) => (
            <button key={m} type="button" aria-pressed={modo === m} onClick={() => setModo(m)} className={cn("min-h-10 rounded-[10px] px-3 text-meta font-semibold", modo === m ? "bg-paper text-ink shadow-sm" : "text-inkSoft hover:text-ink")}>
              {texto}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-line bg-paperSoft px-3.5 py-3" aria-live="polite">
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="font-mono text-rotulo font-bold tabular-nums text-inkSoft">{modo === "anual" ? anios[foco] : `${anios[0]} a ${anios[foco]}`}</span>
          <span className="font-display text-bloque font-bold tabular-nums text-[rgb(var(--nat-perdida-3))] sm:text-cifra">{miles(v)} ha</span>
          {otra && valoresOtra ? (
            <span className="text-meta text-inkSoft">
              {otra.nombre}: <b className="tabular-nums text-ink">{miles(valoresOtra[foco] ?? 0)} ha</b>
            </span>
          ) : null}
        </p>
        <p className="mt-1 text-meta leading-relaxed text-inkSoft">
          {modo === "anual"
            ? `${puesto === 1 ? "El año con más pérdida de la serie" : puesto === serie.ha.length ? "El año con menos pérdida de la serie" : `El ${puesto}.º año con más pérdida de ${serie.ha.length}`}. Equivale a unas ${miles(canchas)} canchas de fútbol${v >= 365 ? `, ${miles(canchas / 365)} por día` : ""}.`
            : `${total ? Math.round((v / total) * 100) : 0} % de todo lo perdido en ${serie.lugar ?? serie.nombre} de ${anios[0]} a ${anios[anios.length - 1]}. Equivale a unas ${miles(canchas)} canchas de fútbol.`}
        </p>
      </div>

      <div className="mt-3 flex h-36 items-end gap-px sm:h-44" role="group" aria-label={`Hectáreas de bosque perdidas en ${serie.nombre}, por año`}>
        {anios.map((a, i) => (
          <button
            key={a}
            type="button"
            onMouseEnter={() => setFoco(i)}
            onFocus={() => setFoco(i)}
            onClick={() => setFoco(i)}
            aria-label={`${a}: ${numero(valores[i] ?? 0)} hectáreas`}
            aria-pressed={i === foco}
            className="group flex h-full min-w-0 flex-1 items-end gap-px rounded-t-sm outline-none focus-visible:ring-2 focus-visible:ring-granate"
          >
            <span
              className={cn("block min-w-0 flex-1 rounded-t-[2px]", i === foco ? "bg-[rgb(var(--nat-perdida-3))]" : "bg-[rgb(var(--nat-perdida-2)/0.55)] group-hover:bg-[rgb(var(--nat-perdida-2))]")}
              style={{ height: `${Math.max(1.5, ((valores[i] ?? 0) / maximo) * 100)}%` }}
            />
            {valoresOtra ? <span className={cn("block min-w-0 flex-1 rounded-t-[2px]", i === foco ? "bg-granate" : "bg-granate/45")} style={{ height: `${Math.max(1.5, ((valoresOtra[i] ?? 0) / maximo) * 100)}%` }} /> : null}
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between font-mono text-micro tabular-nums text-mute" aria-hidden>
        <span>{anios[0]}</span>
        <span>{anios[Math.floor(anios.length / 2)]}</span>
        <span>{anios[anios.length - 1]}</span>
      </div>
      {otra ? (
        <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-micro text-inkSoft">
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-2.5 w-2.5 rounded-[2px] bg-[rgb(var(--nat-perdida-3))]" /> {serie.nombre}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span aria-hidden className="h-2.5 w-2.5 rounded-[2px] bg-granate" /> {otra.nombre}
          </span>
        </p>
      ) : null}
      <TablaDatos
        titulo={`Hectáreas de bosque perdidas en ${serie.nombre}, por año`}
        columnas={otra ? ["Año", `${serie.nombre} (ha)`, `${otra.nombre} (ha)`] : ["Año", "Hectáreas", "Acumulado"]}
        filas={anios.map((a, i) => (otra ? [a, serie.ha[i] ?? 0, otra.ha[i] ?? 0] : [a, serie.ha[i] ?? 0, acumular(serie.ha)[i] ?? 0]))}
      />
      {serie.bosque ? (
        <p className="mt-2 text-micro leading-relaxed text-mute">
          En {anios[anios.length - 1]} quedaban {miles(serie.bosque)} ha de bosque húmedo amazónico en {serie.lugar ?? serie.nombre}; lo perdido desde {anios[0]} es el {((total / (serie.bosque + total)) * 100).toLocaleString("es-PE", { maximumFractionDigits: 1 })} % de lo que había.
        </p>
      ) : null}
    </div>
  );
}
