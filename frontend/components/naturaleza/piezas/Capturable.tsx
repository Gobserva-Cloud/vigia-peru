"use client";

import { useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";

/**
 * Un bloque que se puede bajar como imagen (Gobserva Naturaleza v2, Fase 5: «exportar imagen»): un gráfico o una tarjeta
 * con su título, su fuente y la dirección del sitio, listo para pegar en un informe o compartir. No usa ninguna librería:
 * copia el bloque con sus estilos ya calculados dentro de un SVG y lo pinta en un lienzo. Si el navegador no lo permite,
 * lo dice en vez de bajar una imagen rota.
 */
export function Capturable({ nombre, titulo, fuente, children, className }: { nombre: string; titulo: string; fuente: string; children: ReactNode; className?: string }) {
  const caja = useRef<HTMLDivElement>(null);
  const [estado, setEstado] = useState<"" | "armando" | "lista" | "fallo">("");

  const bajar = async () => {
    const nodo = caja.current;
    if (!nodo) return;
    setEstado("armando");
    try {
      const { width, height } = nodo.getBoundingClientRect();
      const copia = nodo.cloneNode(true) as HTMLElement;
      // Cada elemento de la copia lleva escrito el estilo que el navegador ya calculó para su original.
      const origen = [nodo, ...nodo.querySelectorAll<HTMLElement>("*")];
      const destino = [copia, ...copia.querySelectorAll<HTMLElement>("*")];
      origen.forEach((o, i) => {
        const d = destino[i];
        if (!d) return;
        if (o.hasAttribute("data-no-captura")) {
          d.remove();
          return;
        }
        const cs = getComputedStyle(o);
        let texto = "";
        for (let k = 0; k < cs.length; k++) {
          const p = cs[k];
          texto += `${p}:${cs.getPropertyValue(p)};`;
        }
        d.setAttribute("style", texto);
        d.removeAttribute("class");
      });
      const fondo = getComputedStyle(document.body).backgroundColor || "rgb(255,255,255)";
      const tinta = getComputedStyle(nodo).color;
      const PIE = 64;
      const CAB = 52;
      const ancho = Math.ceil(width) + 32;
      const alto = Math.ceil(height) + CAB + PIE;
      const html = new XMLSerializer().serializeToString(copia);
      const limpio = (t: string) => t.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${ancho}" height="${alto}"><rect width="100%" height="100%" fill="${fondo}"/><text x="16" y="32" font-family="system-ui, sans-serif" font-size="18" font-weight="700" fill="${tinta}">${limpio(titulo)}</text><foreignObject x="16" y="${CAB}" width="${Math.ceil(width)}" height="${Math.ceil(height)}">${html}</foreignObject><text x="16" y="${alto - 34}" font-family="system-ui, sans-serif" font-size="12" fill="${tinta}" opacity="0.75">${limpio(fuente)}</text><text x="16" y="${alto - 14}" font-family="ui-monospace, monospace" font-size="12" font-weight="700" fill="${tinta}">naturaleza.gobserva.cloud</text></svg>`;
      const img = new Image();
      await new Promise<void>((bien, mal) => {
        img.onload = () => bien();
        img.onerror = () => mal(new Error("no se pudo armar"));
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      });
      const lienzo = document.createElement("canvas");
      lienzo.width = ancho * 2;
      lienzo.height = alto * 2;
      const ctx = lienzo.getContext("2d")!;
      ctx.scale(2, 2);
      ctx.drawImage(img, 0, 0);
      const b = await new Promise<Blob | null>((r) => lienzo.toBlob(r, "image/png"));
      if (!b) throw new Error("sin imagen");
      const u = URL.createObjectURL(b);
      const a = document.createElement("a");
      a.href = u;
      a.download = `${nombre}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(u), 4000);
      setEstado("lista");
    } catch {
      setEstado("fallo");
    }
    window.setTimeout(() => setEstado(""), 4000);
  };

  return (
    <div className={cn("min-w-0", className)}>
      <div ref={caja}>{children}</div>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
        <button type="button" onClick={bajar} disabled={estado === "armando"} className="nat-boton inline-flex min-h-9 items-center gap-2 rounded-lg border border-line bg-paper px-3 text-micro font-semibold text-ink hover:border-granate/50 disabled:opacity-60">
          <IconoPixel nombre="descargar" tamano={12} className="text-granate" /> {estado === "armando" ? "Armando la imagen…" : "Descargar como imagen"}
        </button>
        <span className="text-micro text-inkSoft" role="status">
          {estado === "lista" ? "Imagen descargada, con su fuente al pie." : estado === "fallo" ? "Este navegador no deja armar la imagen: usa una captura de pantalla." : ""}
        </span>
      </div>
    </div>
  );
}
