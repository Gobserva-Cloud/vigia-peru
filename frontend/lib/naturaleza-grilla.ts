/**
 * Puntos (focos de calor, sitios de minería) sobre la grilla del mapa en cuadros de Gobserva Naturaleza: una capa como las
 * de mapa.json (base64, un byte por cuadro de tierra, en el orden de `mapa.celdas`). Sólo servidor.
 */
import "server-only";
import { mapa } from "./naturaleza-datos";

let posiciones: Map<number, number> | null = null;

/** El índice de cada cuadro de tierra en las capas, por su posición en la grilla (fila × columnas + columna). */
function indice(): Map<number, number> {
  if (posiciones) return posiciones;
  const crudo = Buffer.from(mapa.celdas, "base64");
  posiciones = new Map();
  for (let k = 0; k < crudo.length / 2; k++) posiciones.set(crudo.readUInt16LE(k * 2), k);
  return posiciones;
}

/** Cuántos cuadros de tierra tiene la grilla. */
export function cuadrosDeTierra(): number {
  return indice().size;
}

/**
 * Una capa con los puntos: cada punto suma `peso` a su cuadro (hasta 255). Con peso 40, un foco solo ya se ve como un
 * cuadradito; seis o más llenan el cuadro.
 */
export function capaDePuntos(puntos: { lat: number; lon: number }[], peso = 40): string {
  const pos = indice();
  const { oeste, norte, paso, columnas, filas } = mapa.grilla;
  const v = new Uint8Array(pos.size);
  for (const p of puntos) {
    const c = Math.floor((p.lon - oeste) / paso);
    const f = Math.floor((norte - p.lat) / paso);
    if (c < 0 || f < 0 || c >= columnas || f >= filas) continue;
    const k = pos.get(f * columnas + c);
    if (k != null) v[k] = Math.min(255, v[k] + peso);
  }
  return Buffer.from(v).toString("base64");
}
