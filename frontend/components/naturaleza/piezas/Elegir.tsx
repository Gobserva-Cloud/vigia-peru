"use client";

import { useRef, useState, useSyncExternalStore, type ReactNode } from "react";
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
 *
 * Con `enLinea` (2026-12-02, el usuario: «que no haya scroll infinito»), en las pantallas más angostas que ese corte el
 * detalle se abre justo debajo del botón elegido, y no al final de una lista de 25: antes había que bajar toda la lista
 * para verlo. Desde el corte, va al lado, como siempre. Lo decide `matchMedia`; el servidor lo dibuja al lado.
 */
const CORTE = { lg: "(min-width: 1024px)", xl: "(min-width: 1280px)" } as const;

function useAncha(corte: keyof typeof CORTE | undefined): boolean {
  return useSyncExternalStore(
    (avisar) => {
      if (!corte) return () => undefined;
      const m = window.matchMedia(CORTE[corte]);
      m.addEventListener("change", avisar);
      return () => m.removeEventListener("change", avisar);
    },
    () => (corte ? window.matchMedia(CORTE[corte]).matches : true),
    () => true,
  );
}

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
  enLinea,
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
  /** Bajo este ancho, el detalle va debajo del botón elegido. */
  enLinea?: keyof typeof CORTE;
}) {
  const ancha = useAncha(enLinea);
  const enFila = !!enLinea && !ancha;
  // Sin una elección pedida, en la pantalla ancha se ve la primera; en fila (el celular), ninguna: la lista empieza cerrada
  // y se abre sólo lo que se toca (antes el detalle de la primera, de unos 2 000 px, separaba la 1 de la 2).
  const [sel, setSel] = useState<string | undefined>(opciones.some((o) => o.clave === inicial) ? inicial : undefined);
  const caja = useRef<HTMLDivElement>(null);
  const elegida = opciones.findIndex((o) => o.clave === sel);
  const i = elegida >= 0 ? elegida : 0;
  const actual = elegida >= 0 ? opciones[elegida] : enFila ? undefined : opciones[0];

  const elegir = (clave: string, traer = true) => {
    // En fila, tocar la abierta la cierra.
    if (enFila && clave === actual?.clave) {
      setSel(undefined);
      return;
    }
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
      // En fila, se lleva arriba el botón elegido (con su detalle debajo): el detalle anterior se cerró y la lista se movió.
      const objetivo = enFila ? (caja.current?.previousElementSibling as HTMLElement | null) : caja.current;
      const r = objetivo?.getBoundingClientRect();
      if (r && (r.top < 56 || r.top > window.innerHeight - (enFila ? 280 : 160))) {
        const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        objetivo?.scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "start" });
      }
    });
  };

  if (!opciones.length) return null;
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

  const detalle = actual ? (
    <div ref={caja} className={cn("min-w-0 scroll-mt-24", enFila ? "col-span-full pb-2 pt-1" : claseDetalle)} aria-live="polite">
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
  ) : null;

  return (
    <div className={claseRaiz}>
      <div role="group" aria-label={nombre} className={claseLista}>
        {opciones.map((o) => {
          const activa = o.clave === actual?.clave;
          const boton = (
            <button
              key={o.clave}
              type="button"
              aria-pressed={activa}
              onClick={() => elegir(o.clave)}
              className={cn(
                "nat-boton gs-mira group relative block w-full min-w-0 scroll-mt-24 rounded-xl border text-left outline-none focus-visible:ring-2 focus-visible:ring-granate",
                activa ? "border-granate bg-granate-50 ring-1 ring-inset ring-granate/40" : "border-line bg-paper hover:border-granate/60 hover:bg-paperSoft",
                claseBoton,
              )}
            >
              {o.boton}
            </button>
          );
          return activa && enFila ? (
            <div key={o.clave} className="contents">
              {boton}
              {detalle}
            </div>
          ) : (
            boton
          );
        })}
      </div>
      {enFila ? null : detalle}
    </div>
  );
}
