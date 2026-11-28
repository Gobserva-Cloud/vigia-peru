/**
 * El mar del Perú (Gobserva Naturaleza, 2026-11-28; el usuario: «contaminación de mares, barcos… y mucho más»): el límite
 * de las 200 millas, las posibles manchas de petróleo que ve el radar, las descargas de anchoveta por puerto y la
 * temperatura del mar en la orilla. Lo genera scripts/naturaleza/mar.py. Los barcos de pesca salen de Global
 * Fishing Watch (scripts/naturaleza/mar_barcos.py): su clave sólo la usa ese script y su licencia es de uso no comercial.
 */
import barcosJson from "@/data/naturaleza/mar_barcos.json";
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

export interface BarcosMar {
  consultado: string;
  /** Hasta qué día llegan los datos (el primero del mes en curso, sin incluirlo). */
  hasta: string;
  fuente: Fuente;
  atribucion: string;
  nota: string;
  franja_millas: number;
  dentro: { anio: number; banderas: { bandera: string; horas: number; barcos: number }[] }[];
  franja: { anio: number; banderas: { bandera: string; horas: number; barcos: number }[] }[];
  franja_mensual: { mes: string; horas: Record<string, number> }[];
  /** La pesca en el mapa: una celda por fila, [lon, lat, horas, grupo], con grupo PER, CHN u OTR. */
  celdas: { desde: string; hasta: string; grados: number; filas: [number, number, number, "PER" | "CHN" | "OTR"][] };
  radar: { dentro: { anio: number; detecciones: number }[]; franja: { anio: number; detecciones: number }[] };
}

/** Los barcos de pesca dentro y justo afuera de las 200 millas (scripts/naturaleza/mar_barcos.py, Global Fishing Watch). */
export const barcos = barcosJson as unknown as BarcosMar;

const BANDERAS: Record<string, string> = {
  PER: "Perú", CHN: "China", ECU: "Ecuador", ESP: "España", PRT: "Portugal", TWN: "Taiwán", KOR: "Corea del Sur", JPN: "Japón", PAN: "Panamá", RUS: "Rusia", LTU: "Lituania",
  POL: "Polonia", DEU: "Alemania", HND: "Honduras", SUR: "Surinam", KWT: "Kuwait", MEX: "México", CHL: "Chile", USA: "Estados Unidos", VUT: "Vanuatu", BLZ: "Belice", NLD: "Países Bajos",
  SIN: "Sin bandera identificada",
};
/** El país de una bandera por su código de tres letras; si no se conoce, el código. */
export const nombreBandera = (codigo: string) => BANDERAS[codigo] ?? codigo;
