"use client";

import { useState } from "react";
import { numero } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { TablaDatos } from "../marco/comun";

export interface SerieFocos {
  clave: string;
  nombre: string;
  /** Focos de calor de cada año, en el orden de `anios`. */
  focos: number[];
}

const MESES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

/**
 * Los focos de calor año por año (NASA FIRMS, VIIRS de Suomi NPP, desde 2012), para tocar: cada barra es un año; al
 * elegirlo, abajo salen sus doce meses (del país), que muestran la temporada de quemas. El último año va a medias.
 */
export function HistoriaFocos({ anios, series, porMes, ultimoParcial, className }: { anios: number[]; series: SerieFocos[]; /** Los doce meses de cada año, del país. */ porMes: number[][]; ultimoParcial?: string; className?: string }) {
  const [clave, setClave] = useState(series[0]?.clave ?? "");
  // Por defecto, el último año completo.
  const [foco, setFoco] = useState(Math.max(0, anios.length - (ultimoParcial ? 2 : 1)));
  const serie = series.find((s) => s.clave === clave) ?? series[0];
  if (!serie) return null;
  const max = Math.max(1, ...serie.focos);
  const v = serie.focos[foco] ?? 0;
  const completos = serie.focos.slice(0, ultimoParcial ? -1 : undefined);
  const media = completos.reduce((s, x) => s + x, 0) / Math.max(1, completos.length);
  const orden = [...completos].sort((a, b) => b - a);
  const puesto = orden.indexOf(v) + 1;
  const meses = porMes[foco] ?? [];
  const maxMes = Math.max(1, ...meses);
  const mesPico = meses.indexOf(Math.max(...meses));
  const esParcial = Boolean(ultimoParcial) && foco === anios.length - 1;

  return (
    <div className={className}>
      <label className="block">
        <span className="sr-only">De dónde</span>
        <select value={serie.clave} onChange={(e) => setClave(e.target.value)} className="min-h-11 w-full min-w-0 rounded-xl border border-line bg-paper px-3 text-dato font-semibold text-ink">
          {series.map((s) => (
            <option key={s.clave} value={s.clave}>
              {s.nombre}
            </option>
          ))}
        </select>
      </label>

      <div className="mt-3 rounded-xl border border-line bg-paperSoft px-3.5 py-3" aria-live="polite">
        <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="font-mono text-rotulo font-bold tabular-nums text-inkSoft">{anios[foco]}</span>
          <span className="font-display text-bloque font-bold tabular-nums text-[rgb(var(--nat-fuego))] sm:text-cifra">{numero(v)} focos</span>
        </p>
        <p className="mt-1 text-meta leading-relaxed text-inkSoft">
          {esParcial
            ? `El año aún no termina: ${ultimoParcial}.`
            : `${puesto === 1 ? "El año con más focos de la serie" : `El ${puesto}.º año con más focos de ${completos.length}`}. ${media > 0 ? `Un ${Math.abs(Math.round(((v - media) / media) * 100))} % ${v >= media ? "más" : "menos"} que el promedio.` : ""}`}
        </p>
      </div>

      <div className="mt-3 flex h-32 items-end gap-1" role="group" aria-label={`Focos de calor en ${serie.nombre}, por año`}>
        {anios.map((a, i) => (
          <button
            key={a}
            type="button"
            onMouseEnter={() => setFoco(i)}
            onFocus={() => setFoco(i)}
            onClick={() => setFoco(i)}
            aria-label={`${a}: ${numero(serie.focos[i] ?? 0)} focos`}
            aria-pressed={i === foco}
            className="group flex h-full min-w-0 flex-1 flex-col items-stretch justify-end rounded-t-sm outline-none focus-visible:ring-2 focus-visible:ring-granate"
          >
            <span
              className={cn("block w-full rounded-t-[2px]", i === foco ? "bg-[rgb(var(--nat-fuego))]" : "bg-[rgb(var(--nat-fuego)/0.45)] group-hover:bg-[rgb(var(--nat-fuego)/0.8)]", ultimoParcial && i === anios.length - 1 && "opacity-60")}
              style={{ height: `${Math.max(1.5, ((serie.focos[i] ?? 0) / max) * 100)}%` }}
            />
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between font-mono text-micro tabular-nums text-mute" aria-hidden>
        <span>{anios[0]}</span>
        <span>{anios[anios.length - 1]}</span>
      </div>

      <p className="mt-4 text-meta font-semibold text-ink">
        {anios[foco]}, mes a mes, en todo el país
        {meses.length ? <span className="font-normal text-inkSoft">. El mes con más: {MESES[mesPico].toLowerCase()}.</span> : null}
      </p>
      <div className="mt-2 flex h-20 items-end gap-1" aria-hidden>
        {meses.map((m, i) => (
          <span key={i} title={`${MESES[i]}: ${numero(m)} focos`} className={cn("block min-w-0 flex-1 rounded-t-[2px]", i === mesPico ? "bg-[rgb(var(--nat-fuego))]" : "bg-[rgb(var(--nat-oro)/0.7)]")} style={{ height: `${Math.max(2, (m / maxMes) * 100)}%` }} />
        ))}
      </div>
      <div className="mt-1 grid grid-cols-12 text-center font-mono text-micro text-mute" aria-hidden>
        {MESES.map((m) => (
          <span key={m}>{m[0]}</span>
        ))}
      </div>
      <TablaDatos titulo={`Focos de calor en ${serie.nombre}, por año`} columnas={["Año", "Focos"]} filas={anios.map((a, i) => [a, serie.focos[i] ?? 0])} />
    </div>
  );
}
