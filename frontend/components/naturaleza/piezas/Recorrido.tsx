"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { rutaEn } from "@/lib/gobserva";
import { GRUPOS_MENU, type EntradaMenu } from "@/lib/naturaleza/menu";
import { cn } from "@/lib/utils";
import { CriaturaPixel } from "../pixel/CriaturaPixel";
import { IconoPixel } from "../pixel/IconoPixel";

/** El grupo del menú en el que está una página, y su lugar en él. */
export function lugarEnElMenu(actual: string) {
  for (const g of GRUPOS_MENU) {
    const i = g.entradas.findIndex((e) => e.ruta === actual);
    if (i >= 0) return { grupo: g, i };
  }
  return null;
}

/**
 * El recorrido de una sección (Gobserva Naturaleza, 2026-11-30; el usuario: «que no se pierda la navegación y permita
 * explorar»): una banda de bosque oscuro con las páginas del mismo grupo del menú como estaciones unidas por un camino de
 * cuadros. Obi, el satélite, flota sobre la estación donde uno está. En el celular la banda se desliza y la estación
 * actual queda a la vista.
 */
export function Recorrido({ actual, base, className }: { actual: string; base: string; className?: string }) {
  const lugar = lugarEnElMenu(actual);
  const aca = useRef<HTMLLIElement>(null);
  useEffect(() => {
    aca.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [actual]);
  if (!lugar) return null;
  const { grupo, i } = lugar;
  return (
    <nav aria-label={`${grupo.titulo}: las páginas de este grupo`} className={cn("nat-noche overflow-hidden rounded-2xl border border-line bg-[rgb(var(--nat-negro))]", className)}>
      <div className="flex items-center justify-between gap-3 px-4 pt-3">
        <p className="flex items-center gap-2 text-dato font-semibold text-ink">
          <IconoPixel nombre={grupo.icono} tamano={14} className="text-granate" /> {grupo.titulo}
        </p>
        <p className="font-mono text-micro tabular-nums text-inkSoft">
          {i + 1} de {grupo.entradas.length}
        </p>
      </div>
      <ol className="flex snap-x gap-0 overflow-x-auto px-2 pb-3 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {grupo.entradas.map((e, k) => {
          const activa = k === i;
          const hecha = k < i;
          return (
            <li key={e.ruta} ref={activa ? aca : undefined} className="relative flex min-w-[7.5rem] flex-1 snap-center flex-col items-center">
              {/* El camino: una fila de cuadros entre esta estación y la siguiente. */}
              {k < grupo.entradas.length - 1 ? (
                <span aria-hidden className={cn("nat-camino absolute left-1/2 top-[3.75rem] h-1 w-full", hecha || activa ? "nat-camino-hecho" : "")} />
              ) : null}
              <span aria-hidden className={cn("flex h-9 items-end", activa ? "" : "invisible")}>
                {activa ? <CriaturaPixel nombre="obi" escala={3} duracion={900} className="nat-flota mx-auto" /> : null}
              </span>
              <Link
                href={rutaEn(base, e.ruta)}
                aria-current={activa ? "page" : undefined}
                className={cn("nat-boton gs-mira group relative z-[1] flex flex-col items-center gap-1.5 rounded-xl px-2 pb-1 pt-1 text-center outline-none")}
              >
                <span
                  className={cn(
                    "grid h-11 w-11 place-items-center rounded-lg border transition-colors duration-150",
                    activa ? "border-granate bg-granate text-[rgb(var(--nat-negro))]" : hecha ? "border-granate/60 bg-paper text-granate" : "border-line bg-paper text-inkSoft group-hover:border-granate/70 group-hover:text-granate",
                  )}
                >
                  <IconoPixel nombre={e.icono} tamano={18} />
                </span>
                <span className={cn("max-w-[8rem] text-micro leading-tight", activa ? "font-bold text-ink" : "font-semibold text-inkSoft group-hover:text-ink")}>{e.etiqueta}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/**
 * Al pie de una sección: a dónde seguir. La anterior y la siguiente del mismo grupo del menú, como tarjetas grandes con
 * su ícono y qué hay adentro, para que la exploración no se corte al terminar de leer.
 */
export function SiguientePaso({ actual, base, className }: { actual: string; base: string; className?: string }) {
  const lugar = lugarEnElMenu(actual);
  if (!lugar) return null;
  const { grupo, i } = lugar;
  const antes: EntradaMenu | undefined = grupo.entradas[i - 1];
  const despues: EntradaMenu | undefined = grupo.entradas[i + 1] ?? GRUPOS_MENU[(GRUPOS_MENU.indexOf(grupo) + 1) % GRUPOS_MENU.length].entradas[0];
  const tarjeta = (e: EntradaMenu, sentido: "antes" | "despues") => (
    <Link
      href={rutaEn(base, e.ruta)}
      className={cn(
        "nat-boton gs-mira group flex min-h-24 items-center gap-4 rounded-2xl border p-4",
        sentido === "despues" ? "nat-noche border-line bg-[rgb(var(--nat-negro))] sm:flex-row-reverse sm:text-right" : "border-line bg-paper",
      )}
    >
      <span aria-hidden className={cn("grid h-14 w-14 shrink-0 place-items-center rounded-xl", sentido === "despues" ? "bg-granate text-[rgb(var(--nat-negro))]" : "bg-granate-50 text-granate")}>
        <IconoPixel nombre={e.icono} tamano={24} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-bloque font-bold leading-tight text-ink">
          {sentido === "despues" ? "Sigue con " : "Vuelve a "}
          {e.etiqueta}
        </span>
        <span className="mt-1 block text-meta leading-snug text-inkSoft">{e.texto}</span>
      </span>
      <IconoPixel nombre="flecha" tamano={14} className={cn("shrink-0 text-granate transition-transform duration-150", sentido === "despues" ? "group-hover:translate-x-1 sm:hidden" : "rotate-180 group-hover:-translate-x-1")} />
    </Link>
  );
  return (
    <nav aria-label="Seguir explorando" className={cn("grid gap-3", antes ? "sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]" : "", className)}>
      {antes ? tarjeta(antes, "antes") : null}
      {despues ? tarjeta(despues, "despues") : null}
    </nav>
  );
}
