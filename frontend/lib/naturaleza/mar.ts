/**
 * El mar del Perú (Gobserva Naturaleza, 2026-11-28; el usuario: «contaminación de mares, barcos… y mucho más»): el límite
 * de las 200 millas, las posibles manchas de petróleo que ve el radar, las descargas de anchoveta por puerto y la
 * temperatura del mar en la orilla. Lo genera scripts/naturaleza/mar.py. Los barcos de pesca salen de Global
 * Fishing Watch (scripts/naturaleza/mar_barcos.py): su clave sólo la usa ese script y su licencia es de uso no comercial.
 */
import barcosDetalleJson from "@/data/naturaleza/mar_barcos_detalle.json";
import fichasBarcosJson from "@/data/naturaleza/mar_barcos_fichas.json";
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
  /** La hora (UTC) de la pasada del radar. */
  hora?: string;
  /** La escena Sentinel-1 en el catálogo abierto, si está. */
  escena?: string | null;
  /** El rectángulo de la imagen, en proporción 5 por 3: [oeste, sur, este, norte]. */
  caja?: [number, number, number, number];
  /** El contorno de la mancha: anillos planos lon, lat, lon, lat… */
  contorno?: number[][];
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
    /** Todas, con su contorno y su imagen. */
    lista: Mancha[];
    imagen: { fuente: string; url: string; base: string };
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

/**
 * La imagen de radar de una mancha: un recorte de la escena Sentinel-1 de esa pasada (polarización VV, en grises), que
 * sirve el catálogo abierto de Planetary Computer sin clave. En el radar, el agua lisa se ve oscura: el petróleo aplana las
 * olas, y por eso la mancha sale como una sombra. Devuelve null si la escena no está en el catálogo.
 */
export function imagenRadar(m: Mancha, ancho = 600): string | null {
  if (!m.escena || !m.caja) return null;
  return `${mar.manchas.imagen.base}/${m.caja.join(",")}/${ancho}x${Math.round(ancho * 0.6)}.png?collection=sentinel-1-grd&item=${m.escena}&assets=vv&rescale=0,280&colormap_name=gray`;
}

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
  celdas: { desde: string; hasta: string; grados: number; filas: [number, number, number, "PER" | "CHN" | "OTR", number?, string?][] };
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

/** [nombre, bandera, arte, horas, primera vez, última vez, mmsi] */
export type FilaBarco = [string | null, string | null, string | null, number, string | null, string | null, string | null];

/**
 * Los barcos de pesca uno por uno (scripts/naturaleza/mar_barcos_detalle.py): los que pescaron dentro de las 200 millas en
 * los últimos doce meses y los que más pescaron en la franja de afuera. Sólo datos de la nave; nada del armador.
 */
export interface BarcosDetalle {
  consultado: string;
  desde: string;
  hasta: string;
  fuente: Fuente;
  atribucion: string;
  nota: string;
  franja_millas: number;
  dentro: { total: number; por_bandera: { bandera: string; barcos: number; horas: number }[]; barcos: FilaBarco[] };
  franja: { total: number; por_bandera: { bandera: string; barcos: number; horas: number }[]; barcos: FilaBarco[] };
}
export const barcosDetalle = barcosDetalleJson as unknown as BarcosDetalle;

/** La ficha de cada barco seguido (scripts/naturaleza/mar_barcos_fichas.py): la nave, sus permisos y sus eventos del año. */
export interface FichaBarcoDato {
  id: number;
  nombre: string | null;
  bandera: string | null;
  mmsi: string | null;
  arte: string | null;
  zonas: ("dentro" | "franja")[];
  horas_dentro: number;
  horas_franja: number;
  imo: string | null;
  senal: string | null;
  eslora_m: number | null;
  tonelaje_gt: number | null;
  transmite_desde: string | null;
  permisos: { sigla: string; nombre: string; desde: string | null; hasta: string | null }[];
  pesca: { total: number; puntos: [number, number, string, number][] };
  encuentros: { total: number; lista: { dia: string; lon: number; lat: number; horas: number; con: string | null; bandera_con: string | null }[] };
  apagones: { total: number; lista: { desde: string; hasta: string; horas: number; km: number; intencional: boolean; apaga: [number, number]; vuelve: [number, number] }[] };
  puertos: { total: number; lista: { dia: string; lon: number; lat: number; horas: number; puerto: string | null; pais: string | null }[] };
  merodeos: number;
}
export const fichasBarcos = fichasBarcosJson as unknown as { consultado: string; desde: string; hasta: string; fuente: Fuente; nota: string; franja_millas: number; fichas: FichaBarcoDato[] };
