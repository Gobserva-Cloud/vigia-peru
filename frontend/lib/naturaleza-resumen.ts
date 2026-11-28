/**
 * Las áreas protegidas (SERNANP), los focos de calor (NASA FIRMS), las sanciones (OSINFOR, SERFOR, OEFA), las normas
 * (El Peruano) y las metas (NDC) de Gobserva Naturaleza, y el resumen que usa la portada. Sólo servidor. Los arman
 * frontend/scripts/naturaleza/anp.py, incendios.py, sanciones.py, normas.py y metas.py.
 *
 * Privacidad: las sanciones sólo nombran personas jurídicas (empresas, comunidades, asociaciones, municipios); las
 * personas naturales se cuentan. Ningún RUC 10 ni documento de identidad (sanciones.py los descarta al leer).
 */
import "server-only";
import anpJson from "@/data/naturaleza/anp.json";
import anpExtraJson from "@/data/naturaleza/anp_extra.json";
import incendiosJson from "@/data/naturaleza/incendios.json";
import metasJson from "@/data/naturaleza/metas.json";
import normasJson from "@/data/naturaleza/normas.json";
import sancionesJson from "@/data/naturaleza/sanciones.json";
import type { Fuente } from "./naturaleza-datos";

export interface DeforestacionAnp {
  anio: number;
  poligonos: number;
  ha: number;
  ha_desde_2001?: number;
  por_anio?: Record<string, number>;
  ultima_fecha?: string;
}

export interface AreaProtegida {
  codigo: string;
  codigo_sernanp: string;
  nombre: string;
  categoria: string;
  ambito: "nacional" | "regional" | "privada" | "zona_reservada" | string;
  hectareas: number;
  norma: string | null;
  fecha_norma: string | null;
  centro: [number, number];
  bbox: [number, number, number, number];
  departamentos: string[];
  deforestacion?: DeforestacionAnp;
  mineria_ilegal?: number;
}

export interface SitioMineria {
  lon: number;
  lat: number;
  area: string | null;
  tipo: string;
  estado: string;
  lugar: string | null;
}

export interface Anp {
  actualizado: string;
  consultado: string;
  fuente: Fuente;
  nota: string;
  areas: AreaProtegida[];
  mineria_ilegal: SitioMineria[];
  totales: {
    areas: number;
    por_ambito: Record<string, { areas: number; hectareas: number }>;
    deforestacion: {
      anio: number;
      poligonos: number;
      ha: number;
      areas_con_hallazgos: number;
      areas_monitoreadas: number;
      hasta: string;
      por_causa: { causa: string; poligonos: number; ha: number }[];
      por_anio: Record<string, number>;
    };
    mineria_ilegal: { sitios: number; dentro_de_anp: number; por_estado: Record<string, number>; por_tipo: Record<string, number> };
  };
}

export interface Foco {
  lat: number;
  lon: number;
  fecha: string;
  hora: string;
  satelite: string;
  confianza: "baja" | "nominal" | "alta" | string;
  frp: number;
  /** El departamento, por su ubigeo de dos cifras (los nombres van en `departamentos`). */
  ubigeo?: string | null;
  /** El área protegida donde cae, si cae en una. */
  anp?: string | null;
}

export interface Incendios {
  actualizado: string;
  ultimo_foco: string;
  consultado: string;
  fuente: Fuente & { historico?: Fuente };
  nota: string;
  focos_24h: Foco[];
  focos_7d: Foco[];
  total_24h: number;
  total_7d: number;
  departamentos?: Record<string, string>;
  por_departamento_7d: { departamento: string; ubigeo: string; n: number }[];
  por_dia: { fecha: string; n: number }[];
  por_satelite_7d: Record<string, number>;
  por_confianza_7d: Record<string, number>;
  dentro_de_anp_7d: number;
  por_anp_7d: { codigo: string; nombre: string; n: number }[];
}


export interface FuenteSanciones {
  nombre: string;
  url: string;
  archivo: string;
  corte: string;
  publicado?: string;
  antiguo?: boolean;
  total: number;
  personas_naturales: number;
  sanciones_a_personas_naturales: number;
  personas_juridicas: number;
  por_anio: { anio: number; n: number }[];
  nota: string;
}

export interface SancionOsinfor {
  nombre: string;
  ruc?: string | null;
  departamento: string | null;
  anio: number | null;
  infraccion: string | null;
  multa_uit: number | null;
  medida: string | null;
  titulo: string | null;
  resolucion: string | null;
}

export interface SancionSerfor {
  nombre: string;
  ruc: string | null;
  fecha: string | null;
  resolucion: string | null;
  organo: string | null;
  ambito: string | null;
}

export interface SancionOefa {
  nombre: string;
  ruc: string | null;
  departamento: string | null;
  fecha: string | null;
  sector: string | null;
  unidad: string | null;
  infracciones: number;
  multa_uit: number | null;
  resolucion: string | null;
  infraccion: string | null;
  medida: string | null;
}

export interface Reincidente {
  nombre: string;
  ruc: string | null;
  osinfor: number;
  serfor: number;
  oefa: number;
  total: number;
}

export interface Sanciones {
  actualizado: string;
  consultado: string;
  fuente: Fuente;
  nota: string;
  osinfor: FuenteSanciones & {
    por_departamento: { departamento: string; n: number }[];
    por_tipo: { tipo: string; n: number }[];
    por_titulo: { titulo: string; n: number }[];
    caducidades: number;
    multa_total_uit: number;
    empresas: SancionOsinfor[];
  };
  serfor: FuenteSanciones & { sin_fecha: number; por_ambito: { ambito: string; n: number }[]; por_organo: { organo: string; n: number }[]; empresas: SancionSerfor[] };
  oefa: FuenteSanciones & {
    resoluciones: number;
    por_departamento: { departamento: string; n: number }[];
    por_tipo: { tipo: string; n: number }[];
    sectores: { sector: string; infracciones: number; resoluciones: number; multa_uit: number }[];
    multa_total_uit: number;
    empresas: SancionOefa[];
  };
  ranking: Reincidente[];
  ranking_forestal: Reincidente[];
}

export interface Norma {
  fecha: string;
  tipo: string;
  numero: string;
  entidad: string;
  sector: string;
  sumilla: string;
  personal: boolean;
  url: string;
}

export interface Normas {
  actualizado: string;
  consultado: string;
  desde: string;
  fuente: Fuente;
  nota: string;
  normas: Norma[];
}

export interface Ley {
  numero: string;
  nombre: string;
  fecha: string;
  fecha_es?: string;
  que_dice: string;
  url: string;
  fuente_url?: string;
}

export interface Metas {
  actualizado: string;
  consultado: string;
  fuente: Fuente;
  ndc: {
    fuente: Fuente;
    vigente: { nombre: string; presentada: string; periodo: string; meta: { anio: number; maximo_mtco2e: number }; texto: string };
    anterior: { nombre: string; presentada: string; meta: { anio: number; incondicional_mtco2e: number; condicional_mtco2e: number }; texto: string };
    cambio: string;
    neutralidad_co2?: { anio: number; texto: string; presupuesto_carbono_mtco2?: number };
    bosques?: { uscuss_incluido: boolean; deforestacion_neta_cero: boolean; texto: string };
  };
  emisiones: { fuente: Fuente; unidad: string; ultimo_anio: number; total: number; uscuss: number; uscuss_pct: number };
  leyes: Ley[];
}

export const anp = anpJson as unknown as Anp;

/** La foto (Wikimedia Commons, licencia libre) y el primer párrafo de Wikipedia de un área protegida, si los hay
 *  (scripts/naturaleza/anp_extra.py). */
export interface ExtraAnp {
  wikidata: string;
  imagen?: { url: string; pagina: string; autor: string; licencia: string };
  wikipedia?: { titulo: string; url: string; resumen: string };
}
export const anpExtra = (anpExtraJson as unknown as { consultado: string; areas: Record<string, ExtraAnp> }).areas;
export const incendios = incendiosJson as unknown as Incendios;
export const sanciones = sancionesJson as unknown as Sanciones;
export const normas = normasJson as unknown as Normas;
export const metas = metasJson as unknown as Metas;

/** Las cifras vivas de las puertas de la portada. */
export function resumenNaturaleza(): {
  anp: { areas: number; conDeforestacion: number } | null;
  incendios: { focos7d: number } | null;
  sanciones: { total: number } | null;
  normas: { recientes: number } | null;
} {
  return {
    anp: { areas: anp.totales.areas, conDeforestacion: anp.areas.filter((a) => (a.deforestacion?.poligonos ?? 0) > 0).length },
    incendios: { focos7d: incendios.total_7d },
    sanciones: { total: sanciones.osinfor.total + sanciones.serfor.total + sanciones.oefa.resoluciones },
    normas: { recientes: normas.normas.filter((n) => !n.personal).length },
  };
}
