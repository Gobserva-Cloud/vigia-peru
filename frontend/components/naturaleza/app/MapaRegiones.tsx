import mapaJson from "@/data/naturaleza/regiones_mapa.json";
import { rutaEn } from "@/lib/gobserva";

/**
 * El Perú por departamentos (Gobserva Naturaleza): cada uno es un enlace a su ficha, pintado según un valor (más intenso,
 * más alertas) y con el elegido resaltado. Los caminos salen de scripts/naturaleza/regiones_mapa.py. Server-safe.
 */
const mapa = mapaJson as unknown as { ancho: number; alto: number; regiones: Record<string, { camino: string; centro: [number, number] }> };

export function MapaRegiones({
  base,
  elegido,
  valores,
  nombres,
  puntos,
  className,
}: {
  base: string;
  elegido?: string;
  /** De 0 a 1 por ubigeo: qué tan intenso se pinta. */
  valores?: Record<string, number>;
  nombres: Record<string, string>;
  /** Cuadros encima del mapa, ya en las unidades del dibujo: [x, y, lado]. */
  puntos?: [number, number, number][];
  className?: string;
}) {
  return (
    <svg viewBox={`-2 -2 ${mapa.ancho + 4} ${mapa.alto + 4}`} className={className} role="group" aria-label="Mapa del Perú por regiones">
      {Object.entries(mapa.regiones).map(([u, r]) => {
        const v = valores?.[u] ?? 0;
        const es = u === elegido;
        return (
          <a key={u} href={rutaEn(base, `/regiones/${u}`)} aria-label={nombres[u]} className="group outline-none">
            <title>{nombres[u]}</title>
            <path
              d={r.camino}
              fill={es ? "rgb(var(--granate))" : valores ? `rgb(var(--nat-perdida-2) / ${0.1 + v * 0.8})` : "rgb(var(--granate) / 0.12)"}
              stroke={es ? "rgb(var(--ink))" : "rgb(var(--paper))"}
              strokeWidth={es ? 1.4 : 0.6}
              strokeLinejoin="round"
              className="transition-[fill-opacity] group-hover:fill-[rgb(var(--granate))] group-focus-visible:fill-[rgb(var(--granate))]"
            />
          </a>
        );
      })}
      {puntos?.length ? (
        <g aria-hidden pointerEvents="none" shapeRendering="crispEdges">
          {puntos.map(([x, y, lado], i) => (
            <rect key={i} x={x - lado / 2} y={y - lado / 2} width={lado} height={lado} fill="rgb(var(--nat-oro))" stroke="rgb(var(--ink))" strokeWidth={0.25} />
          ))}
        </g>
      ) : null}
    </svg>
  );
}
