"use client";

import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";

export interface OpcionElegir {
  clave: string;
  /** El nombre corto, para «Anterior» y «Siguiente» y para los lectores de pantalla. */
  etiqueta: string;
  /** Lo que va dentro del botón (el servidor lo dibuja; el botón pone el marco y el estado). */
  boton: ReactNode;
  /** Lo que se ve al elegirla. */
  detalle: ReactNode;
}

/**
 * Elegir y ver (Gobserva Naturaleza, 2026-11-30; el usuario: «que dé feedback visual… que permita explorar»): una fila o
 * grilla de botones y, al lado o debajo, el detalle del elegido. El servidor dibuja cada botón y cada detalle; esto sólo
 * decide cuál se ve, marca el botón (borde y fondo del acento, las cuatro esquinas de la mira), hace entrar el detalle con
 * una animación corta, deja la elección en la dirección (para compartirla) y, si el detalle quedó fuera de la pantalla
 * (en el celular), lo trae a la vista. Con `pasos`, debajo del detalle van «Anterior» y «Siguiente» para recorrerlas.
 */
export function Elegir({
  opciones,
  inicial,
  param,
  nombre,
  claseRaiz,
  claseLista,
  claseBoton,
  claseDetalle,
  pasos,
}: {
  opciones: OpcionElegir[];
  inicial?: string;
  /** El parámetro de la dirección que guarda la elección. */
  param: string;
  /** Qué se elige, para el grupo de botones. */
  nombre: string;
  claseRaiz?: string;
  claseLista?: string;
  claseBoton?: string;
  claseDetalle?: string;
  pasos?: boolean;
}) {
  const [sel, setSel] = useState(opciones.some((o) => o.clave === inicial) ? inicial! : opciones[0]?.clave);
  const caja = useRef<HTMLDivElement>(null);
  const i = Math.max(0, opciones.findIndex((o) => o.clave === sel));
  const actual = opciones[i];

  const elegir = (clave: string, traer = true) => {
    setSel(clave);
    try {
      const q = new URLSearchParams(window.location.search);
      q.set(param, clave);
      window.history.replaceState(null, "", `${window.location.pathname}?${q.toString()}`);
    } catch {
      /* sin dirección: la elección vale igual */
    }
    if (!traer) return;
    requestAnimationFrame(() => {
      const r = caja.current?.getBoundingClientRect();
      if (r && (r.top < 56 || r.top > window.innerHeight - 160)) {
        const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        caja.current?.scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "start" });
      }
    });
  };

  if (!actual) return null;
  const antes = opciones[i - 1];
  const despues = opciones[i + 1];
  const paso = (o: OpcionElegir, sentido: "antes" | "despues") => (
    <button
      type="button"
      onClick={() => elegir(o.clave)}
      className={cn(
        "nat-boton group flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-line bg-paper px-3 text-meta font-semibold text-ink hover:border-granate/60",
        sentido === "despues" && "ml-auto flex-row-reverse text-right",
      )}
    >
      <IconoPixel nombre="flecha" tamano={11} className={cn("shrink-0 text-granate transition-transform duration-150", sentido === "antes" ? "rotate-180 group-hover:-translate-x-0.5" : "group-hover:translate-x-0.5")} />
      <span className="min-w-0 truncate">
        {sentido === "antes" ? "Anterior: " : "Siguiente: "}
        {o.etiqueta}
      </span>
    </button>
  );

  return (
    <div className={claseRaiz}>
      <div role="group" aria-label={nombre} className={claseLista}>
        {opciones.map((o) => {
          const activa = o.clave === actual.clave;
          return (
            <button
              key={o.clave}
              type="button"
              aria-pressed={activa}
              onClick={() => elegir(o.clave)}
              className={cn(
                "nat-boton gs-mira group relative block w-full min-w-0 rounded-xl border text-left outline-none focus-visible:ring-2 focus-visible:ring-granate",
                activa ? "border-granate bg-granate-50 ring-1 ring-inset ring-granate/40" : "border-line bg-paper hover:border-granate/60 hover:bg-paperSoft",
                claseBoton,
              )}
            >
              {o.boton}
            </button>
          );
        })}
      </div>
      <div ref={caja} className={cn("min-w-0 scroll-mt-24", claseDetalle)} aria-live="polite">
        <div key={actual.clave} className="nat-entra">
          {actual.detalle}
        </div>
        {pasos && opciones.length > 1 ? (
          <div className="mt-3 flex flex-wrap gap-2">
            {antes ? paso(antes, "antes") : null}
            {despues ? paso(despues, "despues") : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
