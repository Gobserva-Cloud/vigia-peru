"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import type { NombreIconoPixel } from "../pixel/iconosPixel";
import { CopiarTexto } from "./CopiarTexto";

export interface ConjuntoVista {
  clave: string;
  titulo: string;
  tema: string;
  que: string;
  fuente: string;
  licencia: string;
  fecha: string | null;
  fechaTexto: string | null;
  columnas: string[];
  filas: number;
  /** Las primeras filas, tal como salen en el CSV. */
  muestra: string[][];
}

const n = (v: number) => v.toLocaleString("es-PE");

/**
 * Los datos para descargar, para explorar (Gobserva Naturaleza, 2026-11-30; antes eran 70 tarjetas apiladas, 10 700 px de
 * alto). Arriba los temas como baldosas; debajo, los conjuntos del tema y, al lado, el elegido: qué trae, cuántas filas y
 * columnas, sus primeras filas tal como vienen en el CSV, cómo citarlo y los botones para bajarlo. La elección queda en la
 * dirección (?tema=…&c=…) para compartirla.
 */
export function ExploradorDatos({ temas, conjuntos, inicial, base, hoyTexto, anio }: { temas: { tema: string; icono: NombreIconoPixel }[]; conjuntos: ConjuntoVista[]; inicial: { tema?: string; c?: string }; base: string; hoyTexto: string; anio: string }) {
  const deInicio = conjuntos.find((c) => c.clave === inicial.c);
  const [tema, setTema] = useState(deInicio?.tema ?? temas.find((t) => t.tema === inicial.tema)?.tema ?? temas[0].tema);
  const delTema = conjuntos.filter((c) => c.tema === tema);
  const [clave, setClave] = useState(deInicio?.clave ?? delTema[0]?.clave);
  const c = delTema.find((x) => x.clave === clave) ?? delTema[0];

  const anotar = (t: string, k: string) => {
    try {
      const q = new URLSearchParams(window.location.search);
      q.set("tema", t);
      q.set("c", k);
      window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
    } catch {
      /* sin dirección, igual vale */
    }
  };
  const elegirTema = (t: string) => {
    const primero = conjuntos.find((x) => x.tema === t)!;
    setTema(t);
    setClave(primero.clave);
    anotar(t, primero.clave);
  };
  const elegir = (k: string) => {
    setClave(k);
    anotar(tema, k);
    requestAnimationFrame(() => {
      const el = document.getElementById("conjunto-elegido");
      const r = el?.getBoundingClientRect();
      if (el && r && (r.top < 56 || r.top > window.innerHeight - 160)) el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
    });
  };

  const url = `${base}/datos/${c.clave}`;
  const cita = `Gobserva Naturaleza (${anio}). ${c.titulo}. Con datos de ${c.fuente}. Consultado el ${hoyTexto} en https://naturaleza.gobserva.cloud/datos/${c.clave}`;

  return (
    <div className="space-y-4">
      <div role="group" aria-label="Temas" className="grid grid-cols-3 gap-2 sm:grid-cols-5 xl:grid-cols-9">
        {temas.map((t) => {
          const activo = t.tema === tema;
          const cuenta = conjuntos.filter((x) => x.tema === t.tema).length;
          return (
            <button
              key={t.tema}
              type="button"
              aria-pressed={activo}
              onClick={() => elegirTema(t.tema)}
              className={cn("nat-boton gs-mira flex min-h-20 flex-col justify-between rounded-xl border p-2.5 text-left", activo ? "border-granate bg-granate text-paper" : "border-line bg-paper text-ink hover:border-granate/60")}
            >
              <span className="flex items-center justify-between gap-2">
                <IconoPixel nombre={t.icono} tamano={16} className={activo ? "" : "text-granate"} />
                <span className={cn("font-mono text-micro tabular-nums", activo ? "text-paper/80" : "text-inkSoft")}>{cuenta}</span>
              </span>
              <span className="mt-2 text-micro font-semibold leading-tight">{t.tema}</span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
        <div role="group" aria-label={`Conjuntos de ${tema}`} className="grid content-start gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
          {delTema.map((x) => {
            const activo = x.clave === c.clave;
            return (
              <button
                key={x.clave}
                type="button"
                aria-pressed={activo}
                onClick={() => elegir(x.clave)}
                className={cn("nat-boton gs-mira block w-full rounded-xl border px-3 py-2.5 text-left", activo ? "border-granate bg-granate-50 ring-1 ring-inset ring-granate/40" : "border-line bg-paper hover:border-granate/60 hover:bg-paperSoft")}
              >
                <span className="block text-meta font-semibold leading-snug text-ink">{x.titulo}</span>
                <span className="mt-1 flex items-center gap-2 font-mono text-micro tabular-nums text-inkSoft">
                  <span>{n(x.filas)} filas</span>
                  <span>{x.columnas.length} col.</span>
                </span>
              </button>
            );
          })}
        </div>

        <article id="conjunto-elegido" key={c.clave} className="nat-entra min-w-0 scroll-mt-24 overflow-hidden rounded-2xl border border-line bg-paper" aria-live="polite">
          <div className="p-4 sm:p-5">
            <h3 className="font-display text-seccion font-bold leading-tight text-ink">{c.titulo}</h3>
            <p className="mt-1.5 max-w-[70ch] text-meta leading-relaxed text-inkSoft">{c.que}</p>
            <dl className="mt-4 grid grid-cols-3 gap-2">
              {(
                [
                  [n(c.filas), "filas"],
                  [n(c.columnas.length), "columnas"],
                  [c.fechaTexto ?? "Sin fecha", "hasta"],
                ] as const
              ).map(([v, t]) => (
                <div key={t} className="rounded-xl border border-line bg-paperSoft px-3 py-2">
                  <dd className="font-display text-bloque font-bold leading-tight tabular-nums text-ink">{v}</dd>
                  <dt className="text-micro text-inkSoft">{t}</dt>
                </div>
              ))}
            </dl>
            <div className="mt-4 flex flex-wrap gap-2">
              <a href={url} download className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-dato font-bold text-paper">
                <IconoPixel nombre="descargar" tamano={14} /> Descargar CSV
              </a>
              <a href={`${url}?formato=json&limite=20`} target="_blank" rel="noopener noreferrer" className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:border-granate/60">
                Verlo en JSON
              </a>
            </div>
          </div>

          <div className="border-t border-line">
            <p className="flex items-center justify-between gap-2 px-4 pt-3 text-meta font-semibold text-ink sm:px-5">
              Sus primeras {c.muestra.length} filas <span className="font-mono text-micro font-normal text-inkSoft">de {n(c.filas)}</span>
            </p>
            <div className="mt-2 overflow-x-auto px-4 pb-3 sm:px-5">
              <table className="w-full min-w-max border-collapse text-left">
                <thead>
                  <tr>
                    {c.columnas.map((k) => (
                      <th key={k} scope="col" className="whitespace-nowrap border-b border-line bg-paperSoft px-2.5 py-1.5 font-mono text-micro font-semibold text-inkSoft">
                        {k}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {c.muestra.map((f, i) => (
                    <tr key={i} className="border-b border-line last:border-b-0">
                      {f.map((v, j) => (
                        <td key={j} className="max-w-[16rem] truncate whitespace-nowrap px-2.5 py-1.5 font-mono text-micro tabular-nums text-ink" title={v}>
                          {v === "" ? <span className="text-mute">vacío</span> : v}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid gap-3 border-t border-line p-4 sm:p-5 md:grid-cols-[minmax(0,1fr)_14rem]">
            <div className="min-w-0">
              <p className="text-meta font-semibold text-ink">Cítalo así</p>
              <p className="mt-1.5 rounded-xl bg-paperSoft p-3 font-mono text-micro leading-relaxed text-ink [overflow-wrap:anywhere]">{cita}</p>
              <p className="mt-2 text-micro leading-relaxed text-inkSoft">
                Fuente original: {c.fuente}. Licencia: {c.licencia}.
              </p>
            </div>
            <div className="self-end">
              <CopiarTexto texto={cita} etiqueta="Copiar la cita" />
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
