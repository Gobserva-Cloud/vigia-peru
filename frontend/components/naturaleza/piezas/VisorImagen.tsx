"use client";

import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";

/**
 * Una imagen que se puede mirar de verdad (Gobserva Naturaleza, 2026-11-29, el usuario: «descargar imágenes, previsualizar,
 * zoom»): la miniatura es un botón; al tocarla se abre grande en una ventana, con acercar y alejar, arrastrar para moverse
 * y descargar. La descarga baja el archivo si el servidor de la imagen lo permite; si no, la abre en otra pestaña.
 */
export function VisorImagen({
  chica,
  grande,
  alt,
  titulo,
  nombre,
  ancho,
  alto,
  claseMiniatura,
  children,
}: {
  /** La miniatura y la imagen grande (puede ser la misma dirección). */
  chica: string;
  grande: string;
  alt: string;
  titulo: string;
  /** El nombre del archivo al descargar, sin extensión. */
  nombre: string;
  ancho: number;
  alto: number;
  claseMiniatura?: string;
  /** Lo que explica la imagen, bajo ella en la ventana. */
  children?: ReactNode;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const [abierta, setAbierta] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [bajando, setBajando] = useState<"" | "bajando" | "lista" | "abierta">("");
  const arrastre = useRef<{ x: number; y: number; izq: number; arriba: number } | null>(null);

  const abrir = () => {
    setZoom(1);
    setBajando("");
    setAbierta(true);
    dialogo.current?.showModal();
  };
  const cambiar = (d: number) => setZoom((z) => Math.min(4, Math.max(1, Math.round((z + d) * 4) / 4)));
  const descargar = async () => {
    setBajando("bajando");
    try {
      const r = await fetch(grande);
      if (!r.ok) throw new Error(String(r.status));
      const b = await r.blob();
      const u = URL.createObjectURL(b);
      const a = document.createElement("a");
      a.href = u;
      a.download = `${nombre}.${b.type.includes("jpeg") ? "jpg" : "png"}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(u), 4000);
      setBajando("lista");
    } catch {
      // El servidor de la imagen no deja leerla desde aquí: se abre en otra pestaña para guardarla a mano.
      window.open(grande, "_blank", "noopener");
      setBajando("abierta");
    }
  };
  const boton = "nat-mapa-boton grid h-10 w-10 place-items-center rounded-xl border border-line bg-paper text-ink disabled:opacity-40";

  return (
    <>
      <button type="button" onClick={abrir} aria-haspopup="dialog" aria-label={`Ampliar: ${alt}`} className={cn("nat-imagen-boton group relative block w-full overflow-hidden", claseMiniatura)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={chica} alt={alt} loading="lazy" width={ancho} height={alto} className="block h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]" />
        <span aria-hidden className="absolute bottom-2 right-2 inline-flex min-h-8 items-center gap-1.5 rounded-lg bg-[rgb(0_0_0/0.72)] px-2.5 text-micro font-semibold text-white">
          <IconoPixel nombre="ampliar" tamano={12} /> Ampliar
        </span>
      </button>
      <dialog
        ref={dialogo}
        className="nat-ventana nat-ventana-imagen"
        aria-label={titulo}
        onClose={() => setAbierta(false)}
        onClick={(e) => {
          if (e.target === dialogo.current) dialogo.current?.close();
        }}
      >
        <div className="flex max-h-[min(92dvh,56rem)] flex-col">
          <header className="flex items-center gap-2 border-b border-line bg-paperSoft px-3 py-2.5 sm:px-4">
            <h2 className="min-w-0 flex-1 truncate font-display text-bloque font-bold text-ink">{titulo}</h2>
            <button type="button" onClick={() => cambiar(-0.5)} disabled={zoom <= 1} aria-label="Alejar" title="Alejar" className={boton}>
              <IconoPixel nombre="menos" tamano={16} />
            </button>
            <span aria-live="polite" className="w-12 text-center font-mono text-micro font-semibold tabular-nums text-inkSoft">
              {Math.round(zoom * 100)} %
            </span>
            <button type="button" onClick={() => cambiar(0.5)} disabled={zoom >= 4} aria-label="Acercar" title="Acercar" className={boton}>
              <IconoPixel nombre="mas" tamano={16} />
            </button>
            <button type="button" onClick={descargar} disabled={bajando === "bajando"} aria-label="Descargar la imagen" title="Descargar la imagen" className={cn(boton, "nat-mapa-boton-activo border-transparent")}>
              <IconoPixel nombre="descargar" tamano={16} />
            </button>
            <button type="button" onClick={() => dialogo.current?.close()} aria-label="Cerrar" title="Cerrar" className={boton}>
              <IconoPixel nombre="cerrar" tamano={15} />
            </button>
          </header>
          <div
            ref={marco}
            className={cn("min-h-0 flex-1 overflow-auto bg-[rgb(12_14_13)]", zoom > 1 ? "cursor-grab active:cursor-grabbing" : "cursor-zoom-in")}
            onClick={() => zoom === 1 && cambiar(1)}
            onPointerDown={(e) => {
              if (zoom === 1 || !marco.current) return;
              arrastre.current = { x: e.clientX, y: e.clientY, izq: marco.current.scrollLeft, arriba: marco.current.scrollTop };
              marco.current.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              const a = arrastre.current;
              if (!a || !marco.current) return;
              marco.current.scrollLeft = a.izq - (e.clientX - a.x);
              marco.current.scrollTop = a.arriba - (e.clientY - a.y);
            }}
            onPointerUp={() => (arrastre.current = null)}
            onPointerCancel={() => (arrastre.current = null)}
          >
            {abierta ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={grande} alt={alt} width={ancho} height={alto} draggable={false} className="block h-auto max-w-none select-none" style={{ width: `${zoom * 100}%` }} />
            ) : null}
          </div>
          <footer className="border-t border-line bg-paperSoft px-3 py-2.5 sm:px-4">
            {children}
            <p className="mt-1 text-micro text-mute" aria-live="polite">
              {bajando === "bajando" ? "Bajando la imagen…" : bajando === "lista" ? "Imagen descargada." : bajando === "abierta" ? "La imagen se abrió en otra pestaña: guárdala desde ahí." : "Toca la imagen para acercarla; con zoom, arrástrala para moverte."}
            </p>
          </footer>
        </div>
      </dialog>
    </>
  );
}
