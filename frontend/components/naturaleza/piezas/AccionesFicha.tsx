"use client";

import { useState } from "react";
import { textoCita } from "@/lib/naturaleza/procedencia";
import { IconoPixel } from "../pixel/IconoPixel";

/**
 * Las tres acciones de una ficha (v2): compartirla (con el menú del teléfono, o copiando su dirección), copiar una cita
 * lista para pegar con su fuente y su fecha, e imprimirla o guardarla como PDF. Cada botón dice lo que hizo.
 */
export function AccionesFicha({ titulo, que, fuente, url, corte }: { titulo: string; que: string; fuente: string; url: string; corte: string }) {
  const [aviso, setAviso] = useState("");
  const decir = (t: string) => {
    setAviso(t);
    window.setTimeout(() => setAviso(""), 2400);
  };
  const compartir = async () => {
    const direccion = window.location.href.split("?")[0];
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title: `${titulo} | Gobserva Naturaleza`, url: direccion });
        return;
      }
      await navigator.clipboard.writeText(direccion);
      decir("Dirección copiada");
    } catch {
      /* se cerró el menú de compartir: no hay nada que avisar */
    }
  };
  const citar = async () => {
    const t = textoCita({ que, fuente, url, corte }, { urlVista: window.location.href.split("?")[0], consultado: new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10) });
    try {
      await navigator.clipboard.writeText(t);
      decir("Cita copiada");
    } catch {
      decir("Este navegador no deja copiar");
    }
  };
  const boton = "nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line px-3 text-meta font-semibold text-ink hover:bg-paperSoft";
  return (
    <>
      <button type="button" onClick={compartir} className={boton}>
        <IconoPixel nombre="enlace" tamano={13} className="text-granate" /> Compartir
      </button>
      <button type="button" onClick={citar} className={boton}>
        <IconoPixel nombre="fuentes" tamano={13} className="text-granate" /> Citar
      </button>
      <button type="button" onClick={() => window.print()} className={boton}>
        <IconoPixel nombre="descargar" tamano={13} className="text-granate" /> Imprimir o PDF
      </button>
      <span role="status" className="inline-flex min-h-11 items-center text-micro font-semibold text-granate">
        {aviso}
      </span>
    </>
  );
}
