/**
 * El bosque perdido en hectáreas (Gobserva Naturaleza, 2026-11-28): la tabla oficial de Geobosques de pérdida de bosque
 * húmedo amazónico de 2001 a 2024, por departamento (scripts/naturaleza/perdida_hectareas.py). Hasta aquí el sitio sólo
 * contaba alertas (píxeles del año en curso); esto da la medida en hectáreas y la serie larga, para la ficha de cada
 * región, el comparador, la app de Deforestación, las descargas y el MCP.
 */
import perdidaJson from "@/data/naturaleza/perdida_ha.json";

export interface PerdidaDepartamento {
  ubigeo: string;
  nombre: string;
  /** Hectáreas perdidas cada año, en el orden de `anios`. */
  ha: number[];
  total: number;
  bosque_2024: number;
  no_bosque_2000: number;
}

export interface PerdidaHa {
  consultado: string;
  fuente: { nombre: string; url: string; servicio: string };
  nota: string;
  anios: number[];
  pais: { ha: number[]; total: number; bosque_2024: number };
  departamentos: PerdidaDepartamento[];
}

export const perdidaHa = perdidaJson as unknown as PerdidaHa;

export const perdidaDe = (ubigeo: string) => perdidaHa.departamentos.find((d) => d.ubigeo === ubigeo) ?? null;

/** Una cancha de fútbol reglamentaria (105 × 68 m) mide 0,714 hectáreas. */
export const CANCHA_HA = 0.714;

/** Lo que resume una serie: el año más alto, el último, y cuánto cambió el último frente al promedio de los cinco anteriores. */
export function resumenPerdida(ha: number[], anios: number[] = perdidaHa.anios) {
  const total = ha.reduce((s, v) => s + v, 0);
  const iMax = ha.indexOf(Math.max(...ha));
  const ultimo = ha[ha.length - 1] ?? 0;
  const previos = ha.slice(-6, -1);
  const media = previos.length ? previos.reduce((s, v) => s + v, 0) / previos.length : 0;
  return {
    total,
    pico: { anio: anios[iMax], ha: ha[iMax] ?? 0 },
    ultimo: { anio: anios[anios.length - 1], ha: ultimo },
    /** Porcentaje del último año frente al promedio de los cinco anteriores (positivo = más pérdida). */
    cambio: media ? Math.round(((ultimo - media) / media) * 100) : null,
  };
}
