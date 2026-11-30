"use client";

import { useEffect, useState } from "react";
import { fechaLarga } from "@/lib/naturaleza/formato";
import { parteOefa, type DetalleOefa as Detalle } from "@/lib/naturaleza/sancion";
import { IconoPixel } from "../pixel/IconoPixel";

/** Las partes ya pedidas, para no volver a bajar la misma al elegir otra sanción. */
const memoria = new Map<string, Promise<Record<string, Detalle>>>();
const pedir = (parte: string) => {
  if (!memoria.has(parte)) memoria.set(parte, fetch(`/naturaleza/sanciones-oefa/${parte}.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))));
  return memoria.get(parte)!;
};

/**
 * Por qué sancionó el OEFA (Gobserva Naturaleza, 2026-11-30): cada infracción de la resolución con lo que el OEFA escribió
 * que hizo la empresa, la norma que la tipifica, su multa y la medida, más el expediente, las fechas de la supervisión y
 * si se apeló. Sale de public/naturaleza/sanciones-oefa (scripts/naturaleza/sanciones.py), que se pide sólo al abrirla.
 */
export function DetalleOefa({ resolucion }: { resolucion: string }) {
  const [d, setD] = useState<Detalle | null | "cargando" | "error">("cargando");
  useEffect(() => {
    let vivo = true;
    setD("cargando");
    pedir(parteOefa(resolucion))
      .then((p) => vivo && setD(p[resolucion] ?? null))
      .catch(() => vivo && setD("error"));
    return () => {
      vivo = false;
    };
  }, [resolucion]);

  if (d === "cargando") return <p className="animate-pulse text-meta text-inkSoft">Leyendo el detalle del OEFA…</p>;
  if (d === "error") return <p className="text-meta text-inkSoft">No se pudo leer el detalle ahora. Vuelve a abrir esta sanción en un momento.</p>;
  if (!d) return <p className="text-meta text-inkSoft">El registro del OEFA no trae el detalle de esta resolución.</p>;
  return (
    <div className="space-y-3">
      <ol className="space-y-2">
        {d.infracciones.map((x, i) => (
          <li key={i} className="rounded-xl border border-line bg-paperSoft p-3">
            <p className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="text-dato font-semibold text-ink">
                {d.infracciones.length > 1 ? `${i + 1}. ` : ""}
                {x.tipo ?? "Infracción"}
              </span>
              {x.multa_uit ? <span className="font-mono text-micro font-bold tabular-nums text-ink">{x.multa_uit.toLocaleString("es-PE", { maximumFractionDigits: 3 })} UIT</span> : null}
            </p>
            {x.detalle ? <p className="mt-1.5 text-meta leading-relaxed text-ink">{x.detalle}</p> : null}
            {x.medida ? (
              <p className="mt-1.5 flex items-center gap-1.5 text-micro font-semibold text-granate">
                <IconoPixel nombre="alerta" tamano={11} /> {x.medida}
              </p>
            ) : null}
            {x.norma ? <p className="mt-1.5 text-micro leading-relaxed text-inkSoft">Norma: {x.norma}</p> : null}
          </li>
        ))}
      </ol>
      <dl className="grid gap-x-4 gap-y-1.5 text-micro sm:grid-cols-2">
        {d.expediente ? (
          <div>
            <dt className="font-semibold text-inkSoft">Expediente</dt>
            <dd className="font-mono text-ink">{d.expediente}</dd>
          </div>
        ) : null}
        {d.supervision?.[0] ? (
          <div>
            <dt className="font-semibold text-inkSoft">La supervisión</dt>
            <dd className="text-ink">
              {fechaLarga(d.supervision[0])}
              {d.supervision[1] && d.supervision[1] !== d.supervision[0] ? ` al ${fechaLarga(d.supervision[1])}` : ""}
            </dd>
          </div>
        ) : null}
        {d.recurso ? (
          <div className="sm:col-span-2">
            <dt className="font-semibold text-inkSoft">Lo que pasó después</dt>
            <dd className="text-ink">
              La empresa presentó {d.recurso === "Apelación" ? "una apelación" : d.recurso === "Reconsideración" ? "una reconsideración" : d.recurso.toLowerCase()}
              {d.resuelve ? `, que se resolvió con la ${d.resuelve}${d.resuelve_fecha ? ` el ${fechaLarga(d.resuelve_fecha)}` : ""}` : ", sin resolución publicada en el registro"}
              .
            </dd>
          </div>
        ) : null}
      </dl>
    </div>
  );
}
