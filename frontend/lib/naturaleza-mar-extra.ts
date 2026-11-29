/**
 * Más del mar (Gobserva Naturaleza v2): la pesca de cada cuadro mes a mes, dónde el radar vio barcos sin señal, las horas
 * por mes dentro de las 200 millas y por arte de pesca. Lo genera scripts/naturaleza/mar_extra.py con Global Fishing Watch
 * (CC BY-NC). Sumas por cuadro, bandera o arte: ningún barco con nombre.
 */
import extraJson from "@/data/naturaleza/mar_extra.json";

export interface ArtePesca {
  arte: string;
  horas: number;
  barcos: number;
}

export const marExtra = extraJson as unknown as {
  consultado: string;
  desde: string;
  hasta: string;
  fuente: { nombre: string; url: string };
  nota: string;
  franja_millas: number;
  /** [lon, lat, grupo, horas de cada mes…] */
  celdas_mes: { meses: string[]; grados: number; filas: [number, number, "PER" | "CHN" | "OTR", ...number[]][] };
  /** [lon, lat, detecciones] */
  radar_celdas: [number, number, number][];
  dentro_mensual: { mes: string; horas: Record<string, number> }[];
  radar_mensual: { mes: string; detecciones: number }[];
  artes: { dentro: ArtePesca[]; franja: ArtePesca[] };
};
