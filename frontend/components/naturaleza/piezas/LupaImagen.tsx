"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";

/**
 * La lupa de las imágenes del mapa (Gobserva Naturaleza, 2026-11-29, el usuario: «al tocar un punto me muestra una foto;
 * a esa foto quisiera poder expandirla»). Se monta una vez por mapa y escucha los clics: cualquier imagen de una ventana
 * del mapa que lleve `data-ampliar` (una foto) o `data-mosaico` (un recorte de satélite hecho de teselas) se abre aquí,
 * grande, ahí mismo: con acercar, alejar, arrastrar y, si es una foto, descargar.
 */

interface Foto {
  tipo: "foto";
  src: string;
  titulo: string;
  nombre: string;
}
interface Mosaico {
  tipo: "mosaico";
  plantilla: string;
  lon: number;
  lat: number;
  z: number;
  zmax: number;
  titulo: string;
}

/** Las teselas de un recorte centrado en un punto, para un tamaño dado. */
function teselas(m: Mosaico, z: number, ancho: number, alto: number) {
  const n = 2 ** z;
  const px = ((m.lon + 180) / 360) * n * 256;
  const r = (m.lat * Math.PI) / 180;
  const py = ((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * n * 256;
  const x0 = px - ancho / 2;
  const y0 = py - alto / 2;
  const lista: { url: string; izq: number; arriba: number }[] = [];
  for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + alto) / 256); ty++)
    for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + ancho) / 256); tx++)
      lista.push({ url: m.plantilla.replace("{z}", String(z)).replace("{x}", String(tx)).replace("{y}", String(ty)), izq: Math.round(tx * 256 - x0), arriba: Math.round(ty * 256 - y0) });
  return lista;
}

export function LupaImagen() {
  const dialogo = useRef<HTMLDialogElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const [que, setQue] = useState<Foto | Mosaico | null>(null);
  const [zoom, setZoom] = useState(1);
  const [aviso, setAviso] = useState("");
  const arrastre = useRef<{ x: number; y: number; izq: number; arriba: number } | null>(null);

  useEffect(() => {
    const al = (e: MouseEvent) => {
      const el = (e.target as HTMLElement | null)?.closest<HTMLElement>("[data-ampliar], [data-mosaico]");
      if (!el) return;
      e.preventDefault();
      // Puede haber varias lupas montadas (el mapa y una ficha): la primera que escucha se queda el clic.
      e.stopImmediatePropagation();
      const titulo = el.dataset.titulo ?? "Imagen";
      if (el.dataset.ampliar) setQue({ tipo: "foto", src: el.dataset.ampliar, titulo, nombre: el.dataset.nombre ?? "imagen" });
      else {
        try {
          const d = JSON.parse(el.dataset.mosaico ?? "") as { p: string; lon: number; lat: number; z: number; zmax: number };
          setQue({ tipo: "mosaico", plantilla: d.p, lon: d.lon, lat: d.lat, z: d.z, zmax: d.zmax, titulo });
        } catch {
          return;
        }
      }
      setZoom(1);
      setAviso("");
      // El cuadro se abre dentro de lo que esté en pantalla completa, si lo hay.
      window.setTimeout(() => dialogo.current?.showModal(), 0);
    };
    // Con el teclado: Enter o espacio sobre una imagen ampliable.
    const tecla = (e: KeyboardEvent) => {
      if ((e.key === "Enter" || e.key === " ") && (e.target as HTMLElement | null)?.matches?.("[data-ampliar], [data-mosaico]")) (e.target as HTMLElement).click();
    };
    document.addEventListener("click", al, true);
    document.addEventListener("keydown", tecla);
    return () => {
      document.removeEventListener("click", al, true);
      document.removeEventListener("keydown", tecla);
    };
  }, []);

  const tope = que?.tipo === "mosaico" ? 1 + (que.zmax - que.z) : 4;
  const paso = que?.tipo === "mosaico" ? 1 : 0.5;
  const cambiar = (d: number) => setZoom((z) => Math.min(tope, Math.max(1, z + d)));
  const guardar = (b: Blob, nombre: string) => {
    const u = URL.createObjectURL(b);
    const a = document.createElement("a");
    a.href = u;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(u), 4000);
  };
  /** El mosaico se arma en un lienzo con sus teselas (la NASA deja leerlas) y se baja como una sola imagen. */
  const descargarMosaico = async (m: Mosaico) => {
    setAviso("Armando la imagen…");
    try {
      const lienzo = document.createElement("canvas");
      lienzo.width = 960;
      lienzo.height = 600;
      const ctx = lienzo.getContext("2d")!;
      ctx.fillStyle = "rgb(12,14,13)";
      ctx.fillRect(0, 0, 960, 600);
      await Promise.all(
        teselas(m, m.z + (zoom - 1), 960, 600).map(
          (t) =>
            new Promise<void>((listo) => {
              const im = new Image();
              im.crossOrigin = "anonymous";
              im.onload = () => {
                ctx.drawImage(im, t.izq, t.arriba);
                listo();
              };
              im.onerror = () => listo();
              im.src = t.url;
            }),
        ),
      );
      const b = await new Promise<Blob | null>((r) => lienzo.toBlob(r, "image/png"));
      if (!b) throw new Error("sin imagen");
      guardar(b, `satelite-${m.lat.toFixed(3)}_${m.lon.toFixed(3)}.png`);
      setAviso("Imagen descargada.");
    } catch {
      setAviso("No se pudo armar la imagen para descargar.");
    }
  };
  const descargar = async () => {
    if (que?.tipo === "mosaico") return descargarMosaico(que);
    if (que?.tipo !== "foto") return;
    setAviso("Bajando la imagen…");
    try {
      const r = await fetch(que.src);
      if (!r.ok) throw new Error(String(r.status));
      const b = await r.blob();
      const u = URL.createObjectURL(b);
      const a = document.createElement("a");
      a.href = u;
      a.download = `${que.nombre}.${b.type.includes("jpeg") ? "jpg" : "png"}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(u), 4000);
      setAviso("Imagen descargada.");
    } catch {
      window.open(que.src, "_blank", "noopener");
      setAviso("La imagen se abrió en otra pestaña: guárdala desde ahí.");
    }
  };
  const boton = "nat-mapa-boton grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-line bg-paper text-ink disabled:opacity-40";
  // El mosaico grande: 960 × 600 a su zoom; cada «acercar» sube un nivel (más detalle, menos terreno).
  const ANCHO = 960;
  const ALTO = 600;

  return (
    <dialog
      ref={dialogo}
      className="nat-ventana nat-ventana-imagen"
      aria-label={que?.titulo ?? "Imagen"}
      onClose={() => setQue(null)}
      onClick={(e) => {
        if (e.target === dialogo.current) dialogo.current?.close();
      }}
    >
      {que ? (
        <div className="flex max-h-[min(92dvh,56rem)] flex-col">
          <header className="flex items-center gap-2 border-b border-line bg-paperSoft px-3 py-2.5 sm:px-4">
            <h2 className="min-w-0 flex-1 truncate font-display text-bloque font-bold text-ink">{que.titulo}</h2>
            <button type="button" onClick={() => cambiar(-paso)} disabled={zoom <= 1} aria-label="Alejar" title="Alejar" className={boton}>
              <IconoPixel nombre="menos" tamano={16} />
            </button>
            <button type="button" onClick={() => cambiar(paso)} disabled={zoom >= tope} aria-label="Acercar" title="Acercar" className={boton}>
              <IconoPixel nombre="mas" tamano={16} />
            </button>
            <button type="button" onClick={descargar} aria-label="Descargar la imagen" title="Descargar la imagen" className={cn(boton, "nat-mapa-boton-activo border-transparent")}>
              <IconoPixel nombre="descargar" tamano={16} />
            </button>
            <button type="button" onClick={() => dialogo.current?.close()} aria-label="Cerrar" title="Cerrar" className={boton}>
              <IconoPixel nombre="cerrar" tamano={15} />
            </button>
          </header>
          <div
            ref={marco}
            className={cn("min-h-0 flex-1 overflow-auto bg-[rgb(12_14_13)]", que.tipo === "foto" && zoom === 1 ? "cursor-zoom-in" : "cursor-grab active:cursor-grabbing")}
            onClick={() => que.tipo === "foto" && zoom === 1 && cambiar(1)}
            onWheel={(e) => {
              // La rueda acerca y aleja (con Ctrl o sin él): es lo que la mano espera sobre una imagen.
              if (Math.abs(e.deltaY) < 4) return;
              cambiar(e.deltaY < 0 ? paso : -paso);
            }}
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === "+" || e.key === "=") cambiar(paso);
              if (e.key === "-") cambiar(-paso);
            }}
            onPointerDown={(e) => {
              if (!marco.current) return;
              arrastre.current = { x: e.clientX, y: e.clientY, izq: marco.current.scrollLeft, arriba: marco.current.scrollTop };
            }}
            onPointerMove={(e) => {
              const a = arrastre.current;
              if (!a || !marco.current || e.buttons === 0) return;
              marco.current.scrollLeft = a.izq - (e.clientX - a.x);
              marco.current.scrollTop = a.arriba - (e.clientY - a.y);
            }}
            onPointerUp={() => (arrastre.current = null)}
          >
            {que.tipo === "foto" ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={que.src} alt={que.titulo} draggable={false} className="block h-auto max-w-none select-none" style={{ width: `${zoom * 100}%` }} />
            ) : (
              <div className="relative mx-auto overflow-hidden" style={{ width: ANCHO, height: ALTO }}>
                {teselas(que, que.z + (zoom - 1), ANCHO, ALTO).map((t) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img key={t.url} src={t.url} alt="" draggable={false} className="absolute h-64 w-64 max-w-none select-none" style={{ left: t.izq, top: t.arriba }} onError={(e) => ((e.target as HTMLImageElement).style.visibility = "hidden")} />
                ))}
                <span aria-hidden className="absolute left-1/2 top-1/2 h-7 w-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgb(0_0_0/0.7)]" />
              </div>
            )}
          </div>
          <footer className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-line bg-paperSoft px-3 py-2.5 sm:px-4">
            {que.tipo === "mosaico" ? (
              <a href={`${typeof window !== "undefined" && window.location.pathname.startsWith("/naturaleza") ? "/naturaleza" : ""}/satelite?c=${que.lon.toFixed(4)},${que.lat.toFixed(4)},12`} className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
                <IconoPixel nombre="satelite" tamano={13} /> Ver este punto en el visor, con todas sus fechas
              </a>
            ) : null}
            <p className="text-micro leading-relaxed text-inkSoft" aria-live="polite">
              {aviso || (que.tipo === "foto" ? "Toca la imagen o usa la rueda para acercarla, y arrástrala para moverte. El botón verde la descarga." : "El aro marca el punto. «Acercar» o la rueda muestran más detalle. El botón verde la descarga.")}
            </p>
          </footer>
        </div>
      ) : null}
    </dialog>
  );
}
