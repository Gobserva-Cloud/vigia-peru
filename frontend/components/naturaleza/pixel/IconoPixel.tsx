import { cn } from "@/lib/utils";
import { ICONOS_PIXEL, type NombreIconoPixel } from "./iconosPixel";

/**
 * Un ícono en pixel art de Gobserva Naturaleza (iconosPixel.ts): 12 × 12, del color del texto, nítido. `tamano` en px
 * (lo ideal, múltiplos de 12 o de 6: 12, 18, 24; 15 y 16 también se leen). Decorativo: el texto de al lado dice qué es.
 * Server-safe.
 */
const memoria = new Map<string, { lleno: string; medio: string }>();
function trazos(nombre: NombreIconoPixel) {
  const ya = memoria.get(nombre);
  if (ya) return ya;
  const lleno: string[] = [];
  const medio: string[] = [];
  ICONOS_PIXEL[nombre].forEach((fila, y) => {
    let x = 0;
    while (x < fila.length) {
      const c = fila[x];
      if (c === ".") {
        x++;
        continue;
      }
      let n = 1;
      while (x + n < fila.length && fila[x + n] === c) n++;
      (c === "#" ? lleno : medio).push(`M${x} ${y}h${n}v1h-${n}z`);
      x += n;
    }
  });
  const salida = { lleno: lleno.join(""), medio: medio.join("") };
  memoria.set(nombre, salida);
  return salida;
}

export function IconoPixel({ nombre, tamano = 16, className }: { nombre: NombreIconoPixel; tamano?: number; className?: string }) {
  const t = trazos(nombre);
  return (
    <svg viewBox="0 0 12 12" width={tamano} height={tamano} shapeRendering="crispEdges" aria-hidden className={cn("shrink-0", className)}>
      <path d={t.lleno} fill="currentColor" />
      {t.medio && <path d={t.medio} fill="currentColor" opacity={0.45} />}
    </svg>
  );
}
