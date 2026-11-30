"use client";

import { useState } from "react";
import { numero } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { TablaDatos } from "../marco/comun";

export interface SerieMineria {
  clave: string;
  nombre: string;
  /** Hectáreas de minería cada año, en el orden de `anios`. */
  ha: number[];
}

/**
 * La minería desde 1985 (MapBiomas Perú), para tocar: cada barra es un año y dice cuántas hectáreas de minería había.
 * El mapa de la app sólo llega a 2018 (Amazon Mining Watch); esto mira cuarenta años atrás, del país o de una región.
 * Es toda la minería que se ve desde el satélite, sin distinguir la formal de la ilegal.
 */
export function MineriaHistoria({ anios, series, inicial, desdeMapa, className }: { anios: number[]; series: SerieMineria[]; inicial?: string; /** El primer año del mapa de la app, para marcarlo. */ desdeMapa?: number; className?: string }) {
  const [clave, setClave] = useState(inicial ?? series[0]?.clave ?? "");
  const [foco, setFoco] = useState(anios.length - 1);
  const serie = series.find((s) => s.clave === clave) ?? series[0];
  if (!serie) return null;
  const max = Math.max(1, ...serie.ha);
  const v = serie.ha[foco] ?? 0;
  const primero = serie.ha[0] ?? 0;
  const ultimo = serie.ha[serie.ha.length - 1] ?? 0;
  const veces = primero > 0 ? ultimo / primero : null;
  const nuevo = foco > 0 ? v - (serie.ha[foco - 1] ?? 0) : null;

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
          <span className="font-display text-bloque font-bold tabular-nums text-[rgb(var(--nat-oro))] sm:text-cifra">{numero(v)} ha</span>
        </p>
        <p className="mt-1 text-meta leading-relaxed text-inkSoft">
          {nuevo == null ? "El primer año de la serie." : nuevo >= 0 ? `${numero(nuevo)} ha más que el año anterior.` : `${numero(-nuevo)} ha menos que el año anterior.`}
          {veces && veces >= 1.5 ? ` De ${anios[0]} a ${anios[anios.length - 1]} se multiplicó por ${veces >= 10 ? Math.round(veces) : veces.toLocaleString("es-PE", { maximumFractionDigits: 1 })}.` : ""}
        </p>
      </div>

      <div className="mt-3 flex h-36 items-end gap-px" role="group" aria-label={`Hectáreas de minería en ${serie.nombre}, por año`}>
        {anios.map((a, i) => (
          <button
            key={a}
            type="button"
            onMouseEnter={() => setFoco(i)}
            onFocus={() => setFoco(i)}
            onClick={() => setFoco(i)}
            aria-label={`${a}: ${numero(serie.ha[i] ?? 0)} hectáreas`}
            aria-pressed={i === foco}
            className="group flex h-full min-w-0 flex-1 items-end rounded-t-sm outline-none focus-visible:ring-2 focus-visible:ring-granate"
          >
            <span
              className={cn("block w-full rounded-t-[2px]", i === foco ? "bg-[rgb(var(--nat-oro))]" : desdeMapa && a >= desdeMapa ? "bg-[rgb(var(--nat-oro)/0.6)] group-hover:bg-[rgb(var(--nat-oro))]" : "bg-[rgb(var(--nat-oro)/0.32)] group-hover:bg-[rgb(var(--nat-oro)/0.7)]")}
              style={{ height: `${Math.max(1.5, ((serie.ha[i] ?? 0) / max) * 100)}%` }}
            />
          </button>
        ))}
      </div>
      <div className="mt-1 flex justify-between font-mono text-micro tabular-nums text-mute" aria-hidden>
        <span>{anios[0]}</span>
        <span>{anios[Math.floor(anios.length / 2)]}</span>
        <span>{anios[anios.length - 1]}</span>
      </div>
      {desdeMapa ? <p className="mt-1.5 text-micro text-mute">Más oscuro, los años que también están en el mapa (desde {desdeMapa}).</p> : null}
      <TablaDatos titulo={`Hectáreas de minería en ${serie.nombre}, por año`} columnas={["Año", "Hectáreas"]} filas={anios.map((a, i) => [a, serie.ha[i] ?? 0])} />
    </div>
  );
}
