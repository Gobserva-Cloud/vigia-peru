import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { CRIATURAS, DETALLE, PALETA_CRIATURAS, PARPADOS, type NombreCriatura } from "./criaturas";

/**
 * Una criatura en pixel art de Gobserva Naturaleza (criaturas.ts): SVG nítido, un trazo por color y por cuadro, y los
 * cuadros alternados por CSS a pasos (globals.css, `.nat-cuadro-N`): animación frame-by-frame sin JavaScript. Con
 * movimiento reducido queda el primer cuadro, quieto. Server-safe.
 *
 * Desde el 2026-12-01 los dibujos van al doble de detalle (DETALLE): `escala` sigue siendo el lado de un píxel del diseño
 * original, así que nada cambia de tamaño. Los que tienen ojos quietos parpadean (`.nat-parpado`), a su propio ritmo.
 */

const memoria = new Map<string, [string, string][]>();
function trazos(filas: readonly string[]): [string, string][] {
  const clave = filas.join("|");
  const ya = memoria.get(clave);
  if (ya) return ya;
  const porColor = new Map<string, string[]>();
  filas.forEach((fila, y) => {
    let x = 0;
    while (x < fila.length) {
      const c = fila[x];
      if (c === ".") {
        x++;
        continue;
      }
      let n = 1;
      while (x + n < fila.length && fila[x + n] === c) n++;
      porColor.set(c, [...(porColor.get(c) ?? []), `M${x} ${y}h${n}v1h-${n}z`]);
      x += n;
    }
  });
  const salida = [...porColor.entries()].map(([c, ds]) => [c, ds.join("")] as [string, string]);
  memoria.set(clave, salida);
  return salida;
}

export function CriaturaPixel({
  nombre,
  escala = 4,
  duracion = 600,
  titulo,
  className,
  style,
}: {
  nombre: NombreCriatura;
  /** Lado de cada píxel, en px CSS (si no se fija el tamaño por clase). */
  escala?: number;
  /** Cuánto dura la vuelta completa de cuadros, en ms. */
  duracion?: number;
  /** Si el dibujo dice algo que no está en el texto de al lado; si no, es decorativo. */
  titulo?: string;
  className?: string;
  style?: CSSProperties;
}) {
  const cuadros = CRIATURAS[nombre] as string[][];
  const w = cuadros[0][0].length;
  const h = cuadros[0].length;
  const n = cuadros.length;
  const parpado = PARPADOS[nombre];
  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      width={(w / DETALLE) * escala}
      height={(h / DETALLE) * escala}
      shapeRendering="crispEdges"
      role={titulo ? "img" : undefined}
      aria-label={titulo}
      aria-hidden={titulo ? undefined : true}
      className={cn("nat-criatura block", className)}
      style={style}
    >
      {cuadros.map((filas, i) => (
        <g
          key={i}
          className={n > 1 ? cn(`nat-cuadro nat-cuadro-${n}`, i > 0 && "nat-cuadro-oculto") : undefined}
          style={n > 1 ? ({ animationDuration: `${duracion}ms`, animationDelay: `${(i * duracion) / n - duracion}ms` } as CSSProperties) : undefined}
        >
          {trazos(filas).map(([c, d]) => (
            <path key={c} d={d} fill={PALETA_CRIATURAS[c]} />
          ))}
        </g>
      ))}
      {parpado ? <path className="nat-parpado" d={parpado.p.map(([x, y]) => `M${x} ${y}h1v1h-1z`).join("")} fill={PALETA_CRIATURAS[parpado.c]} /> : null}
    </svg>
  );
}
