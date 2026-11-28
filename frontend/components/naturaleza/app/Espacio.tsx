"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../IconoPixel";
import type { NombreIconoPixel } from "../iconosPixel";
import { VolverDesde, guardarUrl, leerUrl } from "./Volver";

/**
 * El espacio de trabajo de las apps de Gobserva Naturaleza (2026-11-27, el usuario: «que se note tipo app, no tipo landing
 * sin propósito»): en la computadora, el mapa ocupa toda la pantalla bajo la cabecera y el panel va a la derecha, con su
 * propio desplazamiento (la página no se mueve); en el celular, el mapa arriba y el panel debajo, con las pestañas pegadas
 * bajo la cabecera.
 */
export function Espacio({ mapa, panel, className }: { mapa: ReactNode; panel: ReactNode; className?: string }) {
  return (
    <div className={cn("lg:grid lg:h-[calc(100dvh-4.25rem)] lg:grid-cols-[minmax(0,1fr)_minmax(23rem,27rem)] lg:overflow-hidden", className)}>
      <div className="relative h-[58svh] min-h-[22rem] lg:h-full lg:min-h-0">{mapa}</div>
      {panel}
    </div>
  );
}

export interface Pestana {
  clave: string;
  texto: string;
  contenido: ReactNode;
}

/**
 * El panel de una app: el título de la sección con su ícono, hasta tres cifras de hoy, las pestañas y, al pie, la fuente.
 * Las pestañas pueden ir controladas desde afuera (`activa`, `alCambiar`): tocar algo en el mapa abre su detalle.
 */
export function PanelApp({
  icono,
  titulo,
  bajada,
  cifras,
  pestanas,
  activa,
  alCambiar,
  pie,
}: {
  icono: NombreIconoPixel;
  titulo: string;
  bajada?: ReactNode;
  cifras?: { valor: string; etiqueta: string; tono?: "acento" | "fuego" | "oro" }[];
  pestanas: Pestana[];
  activa?: string;
  alCambiar?: (clave: string) => void;
  pie?: ReactNode;
}) {
  const [propia, setPropia] = useState(pestanas[0]?.clave);
  const actual = activa ?? propia;
  const cambiar = (c: string) => {
    setPropia(c);
    alCambiar?.(c);
    guardarUrl({ p: c === pestanas[0]?.clave ? null : c });
  };
  // Al volver con «atrás» (o con un enlace compartido), la pestaña que estaba abierta.
  useEffect(() => {
    const p0 = leerUrl("p");
    if (p0 && pestanas.some((x) => x.clave === p0)) {
      setPropia(p0);
      alCambiar?.(p0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const p = pestanas.find((x) => x.clave === actual) ?? pestanas[0];
  return (
    <aside className="flex min-h-0 flex-col border-line bg-paper lg:border-l">
      <div className="border-b border-line px-4 pb-4 pt-4 sm:px-5">
        <VolverDesde className="mb-3" />
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-granate-50 text-granate">
            <IconoPixel nombre={icono} tamano={20} />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-cifra font-bold leading-tight tracking-[-0.02em] text-ink">{titulo}</h1>
            {bajada ? <p className="mt-0.5 text-meta leading-snug text-inkSoft">{bajada}</p> : null}
          </div>
        </div>
        {cifras?.length ? (
          <dl className={cn("mt-4 grid gap-2", cifras.length === 3 ? "grid-cols-3" : cifras.length === 2 ? "grid-cols-2" : "grid-cols-1")}>
            {cifras.map((c) => (
              <div key={c.etiqueta} className="flex min-w-0 flex-col-reverse justify-end rounded-xl border border-line bg-paperSoft px-3 py-2.5">
                <dt className="mt-1 text-micro leading-snug text-inkSoft">{c.etiqueta}</dt>
                <dd
                  className={cn(
                    "font-display text-dato font-bold leading-none tabular-nums sm:text-bloque",
                    c.tono === "acento" ? "text-granate" : c.tono === "fuego" ? "text-[rgb(var(--nat-fuego))]" : c.tono === "oro" ? "text-[rgb(var(--nat-oro))]" : "text-ink",
                  )}
                >
                  {c.valor}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}
      </div>
      <div role="tablist" aria-label={`Qué ver en ${titulo}`} className="sticky top-16 z-20 flex gap-1 overflow-x-auto border-b border-line bg-paper px-2 [scrollbar-width:none] sm:top-[4.25rem] lg:static [&::-webkit-scrollbar]:hidden">
        {pestanas.map((x) => (
          <button
            key={x.clave}
            type="button"
            role="tab"
            aria-selected={x.clave === p.clave}
            onClick={() => cambiar(x.clave)}
            className={cn(
              "relative min-h-11 shrink-0 whitespace-nowrap px-3 text-dato transition-colors duration-rapido",
              x.clave === p.clave ? "font-semibold text-ink after:absolute after:inset-x-2 after:bottom-0 after:h-0.5 after:bg-granate" : "font-medium text-inkSoft hover:text-ink",
            )}
          >
            {x.texto}
          </button>
        ))}
      </div>
      <div role="tabpanel" aria-label={p.texto} className="min-h-0 flex-1 px-4 py-4 sm:px-5 lg:overflow-y-auto">
        {p.contenido}
      </div>
      {pie ? <div className="border-t border-line px-4 py-2.5 text-micro leading-relaxed text-mute sm:px-5">{pie}</div> : null}
    </aside>
  );
}

/** Una fila de lista del panel que lleva el mapa a un lugar: nombre, detalle, cifra y su barra. */
export function FilaLugar({
  titulo,
  detalle,
  cifra,
  barra,
  activa,
  onClick,
  tono = "granate",
}: {
  titulo: ReactNode;
  detalle?: ReactNode;
  cifra?: ReactNode;
  /** De 0 a 1. */
  barra?: number;
  activa?: boolean;
  onClick: () => void;
  tono?: "granate" | "oro" | "fuego" | "perdida";
}) {
  const color = tono === "oro" ? "bg-[rgb(var(--nat-oro))]" : tono === "fuego" ? "bg-[rgb(var(--nat-fuego))]" : tono === "perdida" ? "bg-[rgb(var(--nat-perdida-2))]" : "bg-granate";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activa}
      className={cn(
        "group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-rapido hover:bg-paperSoft",
        activa && "bg-granate-50 ring-1 ring-inset ring-granate/40",
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-dato font-semibold text-ink">{titulo}</span>
        {detalle ? <span className="block truncate text-micro text-inkSoft">{detalle}</span> : null}
        {barra != null ? (
          <span aria-hidden className="mt-1.5 block h-1.5 w-full overflow-hidden rounded-sm bg-paperDeep">
            <span className={cn("block h-full", color)} style={{ width: `${Math.max(2, Math.round(barra * 100))}%` }} />
          </span>
        ) : null}
      </span>
      {cifra != null ? <span className="shrink-0 text-right text-dato font-semibold tabular-nums text-ink">{cifra}</span> : null}
      <IconoPixel nombre="explorar" tamano={14} className="shrink-0 text-mute transition-colors group-hover:text-granate" />
    </button>
  );
}

/** Un interruptor de capa del panel: el cuadro de su color, el nombre, qué muestra y de dónde sale. */
export function InterruptorCapa({ activa, alCambiar, color, nombre, texto }: { activa: boolean; alCambiar: (v: boolean) => void; color: string; nombre: string; texto?: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 hover:bg-paperSoft">
      <input type="checkbox" checked={activa} onChange={(e) => alCambiar(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[rgb(var(--granate))]" />
      <span aria-hidden className="mt-1 h-3 w-3 shrink-0 rounded-[2px]" style={{ background: color }} />
      <span className="min-w-0">
        <span className="block text-dato font-semibold text-ink">{nombre}</span>
        {texto ? <span className="block text-micro leading-snug text-inkSoft">{texto}</span> : null}
      </span>
    </label>
  );
}
