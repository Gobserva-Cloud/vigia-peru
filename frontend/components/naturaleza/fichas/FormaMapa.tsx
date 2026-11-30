import siluetaJson from "@/data/naturaleza/silueta.json";

/**
 * Un dibujo del lugar para una ficha (Gobserva Naturaleza v2): la costa del Perú, la forma de lo que se mira (el límite de
 * una concesión o de un lote) y puntos encima (dónde pescó un barco, a qué puertos entró). Es un SVG hecho en el servidor
 * con las mismas coordenadas de los datos; el mapa de verdad, con zoom, está a un toque en su app.
 */
const silueta = siluetaJson as unknown as { ancho: number; alto: number; oeste: number; norte: number; escala: number; camino: string };
const px = (lon: number) => (lon - silueta.oeste) * silueta.escala;
const py = (lat: number) => (silueta.norte - lat) * silueta.escala;

export interface PuntoForma {
  lon: number;
  lat: number;
  /** Un color del tema (variable CSS) o un rgb fijo de la leyenda del mapa. */
  color: string;
  /** Lado del cuadro, en píxeles de pantalla aproximados. */
  lado?: number;
  titulo?: string;
}

const camino = (a: number[]) => {
  let d = "";
  for (let i = 0; i + 1 < a.length; i += 2) d += `${i ? "L" : "M"}${px(a[i]).toFixed(2)} ${py(a[i + 1]).toFixed(2)}`;
  return `${d}Z`;
};

export function FormaMapa({
  anillos = [],
  lineas = [],
  puntos = [],
  margen = 0.35,
  minimo = 6,
  mar = false,
  descripcion,
  className,
}: {
  /** Polígonos rellenos: cada uno, una lista plana lon, lat, lon, lat… */
  anillos?: number[][];
  /** Límites sin relleno (las 200 millas). */
  lineas?: number[][];
  puntos?: PuntoForma[];
  /** Aire alrededor, como fracción del tamaño de lo dibujado. */
  margen?: number;
  /** Tamaño mínimo del encuadre, en unidades del dibujo (para que un lugar chico no quede sin contexto). */
  minimo?: number;
  /** El fondo es mar (un barco); si no, es un fondo neutro, porque fuera de la silueta también hay tierra de otros países. */
  mar?: boolean;
  descripcion: string;
  className?: string;
}) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  const mira = (lon: number, lat: number) => {
    const x = px(lon);
    const y = py(lat);
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  };
  for (const a of anillos) for (let i = 0; i + 1 < a.length; i += 2) mira(a[i], a[i + 1]);
  for (const p of puntos) mira(p.lon, p.lat);
  if (!Number.isFinite(x0)) {
    x0 = 0;
    y0 = 0;
    x1 = silueta.ancho;
    y1 = silueta.alto;
  }
  const lado = Math.max(x1 - x0, y1 - y0, minimo) * (1 + margen * 2);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  // El encuadre es apaisado (3:2) y nunca más grande que hace falta.
  const ancho = lado * 1.5;
  const u = ancho / 600; // una unidad de pantalla aproximada
  return (
    <svg viewBox={`${(cx - ancho / 2).toFixed(2)} ${(cy - lado / 2).toFixed(2)} ${ancho.toFixed(2)} ${lado.toFixed(2)}`} className={className} role="img" aria-label={descripcion} preserveAspectRatio="xMidYMid slice">
      <rect x={cx - ancho} y={cy - lado} width={ancho * 2} height={lado * 2} fill={mar ? "rgb(var(--nat-agua, var(--paper-deep)))" : "rgb(var(--paper-deep))"} />
      <path d={silueta.camino} fill="rgb(var(--paper))" stroke="rgb(var(--ink) / 0.45)" strokeWidth={1} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      {lineas.map((a, i) => (
        <path key={`l${i}`} d={camino(a)} fill="none" stroke="rgb(var(--ink) / 0.55)" strokeWidth={1} strokeDasharray="5 4" vectorEffect="non-scaling-stroke" />
      ))}
      {anillos.map((a, i) => (
        <path key={`a${i}`} d={camino(a)} fill="rgb(var(--granate) / 0.28)" stroke="rgb(var(--granate))" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      ))}
      <g shapeRendering="crispEdges">
        {puntos.map((p, i) => {
          const l = (p.lado ?? 6) * u;
          return (
            <rect key={i} x={px(p.lon) - l / 2} y={py(p.lat) - l / 2} width={l} height={l} fill={p.color} stroke="rgb(0 0 0 / 0.55)" strokeWidth={0.6} vectorEffect="non-scaling-stroke">
              {p.titulo ? <title>{p.titulo}</title> : null}
            </rect>
          );
        })}
      </g>
    </svg>
  );
}

/** La leyenda de un dibujo: un cuadro de color y lo que significa. */
export function LeyendaForma({ items, className }: { items: { color: string; texto: string }[]; className?: string }) {
  return (
    <ul className={`flex flex-wrap gap-x-4 gap-y-1 text-micro text-inkSoft ${className ?? ""}`}>
      {items.map((x) => (
        <li key={x.texto} className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-2.5 w-2.5 rounded-[1px] border border-ink/40" style={{ background: x.color }} />
          {x.texto}
        </li>
      ))}
    </ul>
  );
}
