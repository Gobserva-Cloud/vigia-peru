/**
 * Los datos de Gobserva Naturaleza (2026-11-27). Sólo servidor.
 *
 * Los arman los scripts de frontend/scripts/naturaleza (geobosques.py: la grilla del mapa, la pérdida por año y las cifras de
 * las alertas de Geobosques; anp.py, incendios.py, sanciones.py, normas.py y metas.py) en frontend/data/naturaleza, y la web
 * los lee de ahí. Las alertas de Geobosques cambian cada una o dos semanas: el script se vuelve a correr y se despliega.
 */
import "server-only";
import alertasJson from "@/data/naturaleza/alertas.json";
import mapaJson from "@/data/naturaleza/mapa.json";
import perdidaJson from "@/data/naturaleza/perdida.json";

export interface Grilla {
  oeste: number;
  norte: number;
  paso: number;
  columnas: number;
  filas: number;
}

export interface Fuente {
  nombre: string;
  url: string;
}

export interface ImagenSatelite {
  fecha: string;
  sensor: "S30" | "L30";
  nitidez: number;
}

export interface DistritoAlertas {
  ubigeo: string;
  distrito: string;
  provincia: string | null;
  departamento: string | null;
  alertas: number;
  centro: [number, number];
  caja: [number, number, number, number];
  imagenes?: { ahora: ImagenSatelite | null; antes: ImagenSatelite | null };
  /** Sólo en los del año: cuántas de sus alertas son de la última entrega. */
  ultima?: number;
}

export interface DepartamentoAlertas {
  ubigeo: string;
  nombre: string;
  alertas: number;
}

export interface Alertas {
  consultado: string;
  actualizado: string;
  fuente: Fuente;
  ultima: {
    desde: string;
    hasta: string;
    alertas: number;
    por_departamento: DepartamentoAlertas[];
    distritos: DistritoAlertas[];
    por_dia: { fecha: string; alertas: number }[];
  };
  anio: {
    anio: number;
    desde: string;
    hasta: string;
    alertas: number;
    por_mes: { mes: number; alertas: number }[];
    por_departamento: DepartamentoAlertas[];
    distritos: DistritoAlertas[];
  };
}

export interface Mapa {
  consultado: string;
  actualizado: string;
  grilla: Grilla & { puntos: number };
  celdas: string;
  departamento: string;
  bosque: string;
  alertas: {
    meses: { mes: string; alertas: number; capa: string }[];
    ultima: { desde: string; hasta: string; alertas: number; capa: string };
  };
}

export interface Perdida {
  consultado: string;
  fuente: Fuente;
  nota: string;
  anios: { anio: number; capa: string }[];
}

export const alertas = alertasJson as Alertas;
export const mapa = mapaJson as Mapa;
export const perdida = perdidaJson as Perdida;

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const MESES_CORTOS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Set", "Oct", "Nov", "Dic"];

/** «2026-10-17» → «17 de octubre». */
export function diaMes(iso: string): string {
  const [, m, d] = iso.split("-").map(Number);
  return `${d} de ${MESES[m - 1]}`;
}

/** «2026-10-17», «2026-10-31» → «del 17 al 31 de octubre» (o «del 28 de septiembre al 4 de octubre»). */
export function rangoFechas(desde: string, hasta: string): string {
  const [, m1, d1] = desde.split("-").map(Number);
  const [, m2] = hasta.split("-").map(Number);
  return m1 === m2 ? `del ${d1} al ${diaMes(hasta)}` : `del ${diaMes(desde)} al ${diaMes(hasta)}`;
}

/** «2026-11-27» → «27 nov. 2026» (la fecha corta de la cabecera y de las fuentes). */
export function fechaCorta(iso: string): string {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return `${d} ${MESES_CORTOS[m - 1].toLowerCase()}. ${a}`;
}

export function nombreMes(mes: number): string {
  return MESES[mes - 1];
}

export function mesCorto(mes: number): string {
  return MESES_CORTOS[mes - 1];
}

/** El departamento de un ubigeo de dos cifras, como número (el que guarda la grilla). */
export const codigoDepartamento = (ubigeo: string) => Number(ubigeo.slice(0, 2));
