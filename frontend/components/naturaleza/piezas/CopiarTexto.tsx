"use client";

import { useState } from "react";
import { IconoPixel } from "../pixel/IconoPixel";

/**
 * Un botón que copia un texto largo (el resumen de «Lo último», una cita) sin mostrarlo. Si el navegador no deja escribir
 * en el portapapeles, lo abre en una caja para copiarlo a mano.
 */
export function CopiarTexto({ texto, etiqueta }: { texto: string; etiqueta: string }) {
  const [estado, setEstado] = useState<"" | "copiado" | "manual">("");
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto);
      setEstado("copiado");
      window.setTimeout(() => setEstado(""), 2000);
    } catch {
      setEstado("manual");
    }
  };
  return (
    <>
      <button type="button" onClick={copiar} className="nat-boton inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper">
        <IconoPixel nombre="fuentes" tamano={14} />
        <span aria-live="polite">{estado === "copiado" ? "Copiado" : etiqueta}</span>
      </button>
      {estado === "manual" ? <textarea readOnly value={texto} rows={8} aria-label="El resumen, para copiar a mano" onFocus={(e) => e.currentTarget.select()} className="mt-2 w-full rounded-lg border border-line bg-paper p-2 font-mono text-micro text-ink" /> : null}
    </>
  );
}
