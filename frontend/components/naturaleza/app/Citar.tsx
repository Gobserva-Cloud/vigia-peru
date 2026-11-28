"use client";

import { useState } from "react";
import { textoCita } from "@/lib/naturaleza-procedencia";
import { cn } from "@/lib/utils";

/**
 * «Citar» (v2, Fase 1): copia una cita lista para pegar, con la fuente original, la fecha de corte, «vía Gobserva
 * Naturaleza», la dirección exacta de la vista y la fecha de consulta. Si el navegador no deja copiar, la muestra.
 */
export function Citar({ que, valor, fuente, url, corte, className }: { que: string; valor?: string; fuente: string; url: string; corte: string; className?: string }) {
  const [estado, setEstado] = useState<"" | "copiada" | "manual">("");
  const [texto, setTexto] = useState("");
  const citar = async () => {
    const t = textoCita({ que, fuente, url, corte }, { valor, urlVista: window.location.href, consultado: new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10) });
    setTexto(t);
    try {
      await navigator.clipboard.writeText(t);
      setEstado("copiada");
      window.setTimeout(() => setEstado(""), 2200);
    } catch {
      setEstado("manual");
    }
  };
  return (
    <>
      <button type="button" onClick={citar} className={cn("inline-flex min-h-8 items-center rounded-md px-1.5 text-micro font-semibold text-granate underline-offset-2 hover:underline", className)}>
        <span aria-live="polite">{estado === "copiada" ? "Cita copiada" : "Citar"}</span>
      </button>
      {estado === "manual" ? (
        <textarea readOnly value={texto} rows={4} aria-label="La cita, para copiar a mano" onFocus={(e) => e.currentTarget.select()} className="mt-1 w-full basis-full rounded-lg border border-line bg-paper p-2 font-mono text-micro text-ink" />
      ) : null}
    </>
  );
}
