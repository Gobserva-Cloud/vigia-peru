"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CriaturaPixel } from "../CriaturaPixel";
import type { NombreCriatura } from "../criaturas";
import { IconoPixel } from "../IconoPixel";
import type { NombreIconoPixel } from "../iconosPixel";
import { LupaImagen } from "./LupaImagen";
import { VolverDesde, guardarUrl, leerUrl } from "./Volver";

/**
 * El espacio de trabajo de las apps de Gobserva Naturaleza (2026-11-27, el usuario: «que se note tipo app, no tipo landing
 * sin propósito»): en la computadora, el mapa ocupa toda la pantalla bajo la cabecera y el panel va a la derecha, con su
 * propio desplazamiento (la página no se mueve); en el celular, el mapa arriba y el panel debajo, con las pestañas pegadas
 * bajo la cabecera.
 */
export function Espacio({
  mapa,
  panel,
  capas,
  className,
}: {
  mapa: ReactNode;
  panel: ReactNode;
  /** Los interruptores de las capas: se abren con un botón dentro del mapa, no en una pestaña del panel. */
  capas?: ReactNode;
  className?: string;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const [verCapas, setVerCapas] = useState(false);
  const [completa, setCompleta] = useState(false);
  useEffect(() => {
    const al = () => setCompleta(document.fullscreenElement === caja.current);
    document.addEventListener("fullscreenchange", al);
    return () => document.removeEventListener("fullscreenchange", al);
  }, []);
  // Escape cierra el cuadro de capas.
  useEffect(() => {
    if (!verCapas) return;
    const al = (e: KeyboardEvent) => e.key === "Escape" && setVerCapas(false);
    window.addEventListener("keydown", al);
    return () => window.removeEventListener("keydown", al);
  }, [verCapas]);
  const pantalla = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void caja.current?.requestFullscreen?.().catch(() => undefined);
  };
  const boton = "nat-app-ctrl nat-mapa-boton pointer-events-auto grid h-10 w-10 place-items-center rounded-xl text-ink";
  return (
    <div className={cn("lg:grid lg:h-[calc(100dvh-4.25rem)] lg:grid-cols-[minmax(0,1fr)_minmax(23rem,27rem)] lg:overflow-hidden", className)}>
      <div ref={caja} className="relative h-[58svh] min-h-[22rem] bg-paperDeep lg:h-full lg:min-h-0">
        {mapa}
        <LupaImagen />
        {/* Los botones del mapa, bajo el zoom: capas y pantalla completa. */}
        <div className="pointer-events-none absolute right-3 top-[6.25rem] z-[600] flex flex-col items-end gap-2">
          {capas ? (
            <button type="button" aria-expanded={verCapas} aria-controls="nat-capas" aria-label={verCapas ? "Cerrar las capas" : "Capas del mapa"} title="Capas del mapa" onClick={() => setVerCapas((v) => !v)} className={cn(boton, verCapas && "nat-mapa-boton-activo")}>
              <IconoPixel nombre={verCapas ? "cerrar" : "capas"} tamano={18} />
            </button>
          ) : null}
          <button type="button" aria-pressed={completa} aria-label={completa ? "Salir de pantalla completa" : "Ver el mapa en pantalla completa"} title={completa ? "Salir de pantalla completa" : "Pantalla completa"} onClick={pantalla} className={cn(boton, completa && "nat-mapa-boton-activo")}>
            <IconoPixel nombre="ampliar" tamano={18} />
          </button>
        </div>
        {capas && verCapas ? (
          <div id="nat-capas" role="region" aria-label="Capas del mapa" className="nat-app-ctrl nat-capas-cuadro pointer-events-auto absolute right-[4.25rem] top-[6.25rem] z-[600] w-[min(21rem,calc(100%-5.5rem))] rounded-2xl">
            <p className="flex items-center gap-2 border-b border-line px-3.5 py-2.5 font-display text-dato font-bold text-ink">
              <IconoPixel nombre="capas" tamano={14} className="text-granate" /> Capas del mapa
            </p>
            <div className="max-h-[min(60svh,26rem)] overflow-y-auto px-3.5 py-2">{capas}</div>
          </div>
        ) : null}
      </div>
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
  criatura,
}: {
  /** El dibujo animado del tema, junto al título: el barco en el mar, el fuego en incendios, la draga en minería. */
  criatura?: NombreCriatura;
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
          {criatura ? <CriaturaPixel nombre={criatura} escala={2} duracion={criatura === "fuego" ? 520 : 1400} className="ml-auto shrink-0 self-end" /> : null}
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
  // Al tocarla se nota: la fila queda marcada un momento y su ícono dice que el mapa fue para allá.
  const [tocada, setTocada] = useState(false);
  useEffect(() => {
    if (!tocada) return;
    const t = window.setTimeout(() => setTocada(false), 1800);
    return () => window.clearTimeout(t);
  }, [tocada]);
  return (
    <button
      type="button"
      onClick={() => {
        setTocada(true);
        onClick();
      }}
      aria-pressed={activa}
      className={cn(
        "nat-fila group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-rapido hover:bg-paperSoft active:bg-granate-50",
        (activa || tocada) && "bg-granate-50 ring-1 ring-inset ring-granate/40",
        tocada && "nat-fila-tocada",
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
      <IconoPixel nombre={tocada ? "lugar" : "explorar"} tamano={14} className={cn("shrink-0 transition-colors group-hover:text-granate", tocada || activa ? "text-granate" : "text-mute")} />
      {tocada ? <span className="sr-only" role="status">Mostrado en el mapa</span> : null}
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
