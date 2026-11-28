/**
 * El mar del Perú (Gobserva Naturaleza, 2026-11-28; el usuario: «contaminación de mares, barcos… y mucho más»): el límite
 * de las 200 millas, las posibles manchas de petróleo que ve el radar, las descargas de anchoveta por puerto y la
 * temperatura del mar en la orilla. Lo genera scripts/naturaleza/mar.py. Sólo datos abiertos y sin clave; los barcos por
 * AIS quedan fuera hasta decidir si se usa Global Fishing Watch (pide clave y no permite uso comercial).
 */
import marJson from "@/data/naturaleza/mar.json";

interface Fuente {
  nombre: string;
  url: string;
}

export interface Mancha {
  id: number;
  fecha: string;
  km2: number;
  confianza: number;
  lon: number;
  lat: number;
  url: string;
}

export interface Mar {
  consultado: string;
  limite: { nombre: string; km2: number; anillo: number[]; fuente: Fuente; nota: string };
  manchas: {
    fuente: Fuente;
    nota: string;
    confianza_minima: number;
    desde: string;
    hasta: string;
    total: number;
    por_anio: { anio: number; n: number; km2: number }[];
    por_mes: { mes: string; n: number }[];
    recientes: Mancha[];
    mayores: Mancha[];
    /** lon, lat, km², año. */
    puntos: [number, number, number, number][];
  };
  anchoveta: {
    fuente: Fuente;
    nota: string;
    corte: string | null;
    por_anio: { anio: number; tm: number }[];
    puertos: { puerto: string; localidad: string | null; ubigeo: string | null; tm: Record<string, number>; total: number }[];
  };
  temperatura: {
    fuente: Fuente;
    nota: string;
    hasta: string;
    laboratorios: { laboratorio: string; anios: { anio: number; c: number }[]; normal_1991_2020: number | null; ultima: { fecha: string; c: number } }[];
  };
}

export const mar = marJson as unknown as Mar;

/** Las áreas protegidas que son mar o costa (por su nombre oficial en el SERNANP). */
export const AREAS_MARINAS = /Dorsal de Nasca|Paracas|San Fernando|Mar Tropical de Grau|Guaneras|Illescas|Manglares de Tumbes/i;
