"use client";

import { useRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import type { NombreIconoPixel } from "../pixel/iconosPixel";

/**
 * Una ventana emergente (Gobserva Naturaleza): un botón que abre un cuadro sobre la página, con el fondo oscurecido.
 * Usa el `<dialog>` del navegador: se cierra con Escape, con su botón o tocando fuera, y devuelve el foco al botón.
 * Para lo que se quiere consultar sin irse de donde se está: cómo se lee una cifra, un aviso, un detalle.
 */
export function Ventana({
  boton,
  claseBoton,
  titulo,
  icono = "fuentes",
  children,
  pie,
}: {
  /** Lo que se ve en el botón que la abre. */
  boton: ReactNode;
  claseBoton?: string;
  titulo: string;
  icono?: NombreIconoPixel;
  children: ReactNode;
  /** Abajo, fijo: enlaces o acciones. */
  pie?: ReactNode;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => dialogo.current?.showModal()} className={cn("inline-flex min-h-8 items-center rounded-md px-1.5 text-micro font-semibold text-granate underline-offset-2 hover:underline", claseBoton)}>
        {boton}
      </button>
      <dialog
        ref={dialogo}
        className="nat-ventana"
        aria-label={titulo}
        onClick={(e) => {
          // Tocar el fondo oscuro (el propio <dialog>, no su contenido) la cierra.
          if (e.target === dialogo.current) dialogo.current?.close();
        }}
      >
        <div className="flex max-h-[min(85dvh,44rem)] flex-col">
          <header className="flex items-start gap-3 border-b border-line bg-paperSoft px-4 py-3.5 sm:px-5">
            <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-granate-50 text-granate">
              <IconoPixel nombre={icono} tamano={20} />
            </span>
            <h2 className="min-w-0 flex-1 self-center font-display text-bloque font-bold leading-tight text-ink sm:text-cifra">{titulo}</h2>
            <button type="button" onClick={() => dialogo.current?.close()} aria-label="Cerrar" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-ink hover:bg-paperDeep">
              <IconoPixel nombre="cerrar" tamano={16} />
            </button>
          </header>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 sm:px-5">{children}</div>
          {pie ? <footer className="flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-line bg-paperSoft px-4 py-2.5 sm:px-5">{pie}</footer> : null}
        </div>
      </dialog>
    </>
  );
}
