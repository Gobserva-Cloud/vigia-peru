"use client";

import { useSyncExternalStore } from "react";
import { CLAVE_LETRA } from "@/lib/modoScript";
import { cn } from "@/lib/utils";

/**
 * «Letra grande» de Gobserva Salud (2026-12-01; el usuario: «adultos mayores difícilmente pueden hacer tantos pasos»):
 * agranda el contenido de la página (globals.css, `[data-letra="grande"] #contenido`) y lo recuerda en este navegador.
 * El script de antes de pintar (lib/modoScript.ts) lo aplica al abrir, sin parpadeo. Varios botones en la misma página
 * (la cabecera y la de verificar a un médico) se enteran por el evento `gobserva-letra`.
 */
const EVENTO = "gobserva-letra";

function suscribir(avisar: () => void) {
  document.addEventListener(EVENTO, avisar);
  return () => document.removeEventListener(EVENTO, avisar);
}
const grandeAhora = () => document.documentElement.dataset.letra === "grande";

export function cambiarLetra(grande: boolean) {
  const d = document.documentElement;
  if (grande) d.dataset.letra = "grande";
  else delete d.dataset.letra;
  try {
    if (grande) localStorage.setItem(CLAVE_LETRA, "grande");
    else localStorage.removeItem(CLAVE_LETRA);
  } catch {
    /* sin almacenamiento: vale para esta visita */
  }
  document.dispatchEvent(new Event(EVENTO));
}

export function BotonLetra({ conTexto = false, className }: { conTexto?: boolean; className?: string }) {
  const grande = useSyncExternalStore(suscribir, grandeAhora, () => false);
  const texto = grande ? "Letra normal" : "Letra grande";
  return (
    <button
      type="button"
      onClick={() => cambiarLetra(!grande)}
      aria-pressed={grande}
      title={grande ? "Volver a la letra normal" : "Agrandar la letra de la página"}
      className={cn(
        "gs-hunde inline-flex min-h-10 items-center justify-center gap-1.5 rounded-full border text-dato font-semibold",
        grande ? "border-granate bg-granate text-paper hover:bg-granate-deep" : "border-line bg-paper text-ink hover:border-granate/50 hover:text-granate",
        conTexto ? "px-3.5" : "w-10 sm:w-auto sm:px-3.5",
        className,
      )}
    >
      <span aria-hidden className="font-display font-bold leading-none">
        A<span className="text-bloque">A</span>
      </span>
      <span className={conTexto ? "" : "sr-only sm:not-sr-only"}>{texto}</span>
    </button>
  );
}
