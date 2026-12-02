/**
 * La sección Congreso (2026-12-02; el dueño: «una sección llamada CONGRESO… todos los congresistas electos, de 2021-2026,
 * 2016-2021, desde el 2000… con toda la historia que podamos vincular, señales… fichas, trazabilidad, líneas de tiempo»).
 *
 * Los datos son archivos estáticos que arman los scripts de frontend/scripts/congreso (congresistas.py, proyectos.py y
 * fichas.py): public/congreso/indice.json (la lista) y public/congreso/fichas/NN.json (cada ficha, en 64 partes). El
 * servidor los lee del disco en Node y de los assets en Workers. Sólo servidor.
 *
 * Privacidad: congresistas, senadores y diputados son autoridades electas y van con su nombre completo. Nunca un documento:
 * el cruce con el JNE se hizo por documento dentro del script y aquí sólo llega el resultado.
 */
import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { EN_WORKERS, leerAssetPublico } from "./entorno";

import { parteCongreso } from "./congreso-comun";

export { PARTES_CONGRESO, parteCongreso, porDistrito } from "./congreso-comun";

export interface PeriodoCongreso {
  clave: string;
  nombre: string;
  camara: string;
  anios: string;
  personas: number;
  /** Cuántos de ese periodo estuvieron también en otro. */
  repiten: number;
  partidos: { nombre: string; n: number }[];
}

export interface PersonaIndice {
  id: string;
  nombre: string;
  apellidos: string;
  foto: string | null;
  /** Sus pasos por el Congreso, del más nuevo al más viejo. */
  p: { clave: string; partido?: string; bancada?: string; distrito?: string; votos?: number }[];
  /** La gravedad más alta de sus cruces por partido (3 alta, 2 media, 1 baja, 0 ninguno). */
  sev: number;
  senales: string[];
  proyectos: number;
  leyes: number;
  visitas: number;
  /** Cuántas empresas suyas hay en el RNP (sólo si se empató con el JNE por documento o nombre). */
  empresas?: number;
  dj: boolean;
  orden: string;
  ultimo: string;
}

export interface IndiceCongreso {
  consultado: string;
  fuentes: { nombre: string; url: string }[];
  periodos: PeriodoCongreso[];
  totales: { personas: number; pasos: number; repiten: number; conCruces: number; conDeclaracion: number; proyectos: Record<string, number>; visitas: number };
  personas: PersonaIndice[];
}

export interface PasoCongreso {
  clave: string;
  nombre: string;
  camara: string;
  partido?: string;
  bancada?: string;
  distrito?: string;
  votos?: number;
  inicio?: string;
  termino?: string;
  condicion?: string;
  /** Su ficha en el portal del Congreso. */
  oficial?: string;
  web?: string;
}

export interface CrucePartido {
  /** La clave del partido en Vigía (/app/partidos/<clave>). */
  partido: string;
  senales: string[];
  sev: number;
  empresas: number;
  empresasMonto: number;
  empresasGobierno: number;
  empresasGobiernoMonto: number;
  ordenesEntidades: number;
  ordenesMonto: number;
  ordenesGobiernoMonto: number;
  familiares: number;
  sanciones: number;
  aportes: number;
  aportesMonto: number;
  gano: boolean;
}

export interface ProyectoLey {
  num: number;
  codigo: string;
  estado: string;
  fecha: string;
  titulo: string;
  url: string;
}

export interface FichaCongreso {
  id: string;
  nombre: string;
  nombres: string;
  apellidos: string;
  foto: string | null;
  periodos: PasoCongreso[];
  candidaturas: { anio: number; cargo: string; partido: string; resultado: string | null; lugar: string | null }[];
  cruces: CrucePartido[];
  /** Cómo se empató con el JNE: por su documento dentro de su elección, o por su nombre completo idéntico y único. */
  empate: "documento" | "nombre" | null;
  rastro: { codigo: string; declaraciones: number; entidades: number; cargo: string; entidad: string; ultima: string | null } | null;
  visitas: { total: number; desde: string | null; hasta: string | null; anios: { anio: number; n: number }[]; organizaciones: { nombre: string; n: number }[] } | null;
  proyectos: { periodo: string; autor: number; coautor: number; adherente: number; leyes: number; estados: [string, number][]; lista: ProyectoLey[] }[];
  votaciones: { ley: string; titulo: string; publicada: string | null; fecha: string; etapa: string | null; voto: string; acta: string | null; urlLey: string | null }[];
  /** Su asistencia y sus votos en el Pleno 2026-2031, de las actas con texto de su cámara (votos_2026.py). */
  pleno?: {
    camara: "senado" | "diputados";
    sesiones: { fecha: string; estado: string; acta: string }[];
    votos: { fecha: string; asunto: string | null; voto: string; resultado: { si?: number; no?: number; abst?: number }; cuadra: boolean; acta: string }[];
    /** Sesiones de su cámara que sólo tienen el acta firmada escaneada (pendiente de OCR). */
    pendientes: number;
  } | null;
  /** Sus empresas en el RNP (sólo RUC 20): socio, representante o directivo. */
  empresas?: { ruc: string; nombre: string | null; rol: string; desde: string | null; vendido: number; entidades: number; inhabilitada: boolean; sunat: string | null }[];
  /** Sus aportes de campaña (ONPE). */
  aportes?: { partido: string; anio: number | null; fecha: string | null; monto: number; tipo: string | null }[];
  /** Las órdenes de servicio que recibió como persona natural, por entidad. */
  ordenes?: { entidadRuc: string; entidad: string; ordenes: number; monto: number; primera: string | null; ultima: string | null }[];
}

/**
 * Dónde ver los proyectos y las leyes de un periodo anterior a 2021: la web de cada congresista en www3 (su robots.txt
 * lo permite) enlaza las listas del sistema antiguo (www2), que no se puede leer automáticamente. Sólo se enlaza.
 */
export function enlacesAntiguos(clave: string, web: string | undefined): { proyectos: string | null; leyes: string | null } {
  if (!web) return { proyectos: null, leyes: null };
  const b = web.replace(/^http:/, "https:").replace(/\/?$/, "/");
  if (clave === "2016-2021") return { proyectos: `${b}ProyectosLey/`, leyes: `${b}leyes/` };
  if (clave === "2011-2016") return { proyectos: `${b}laborlegislativa/proyectos-ley/`, leyes: `${b}laborlegislativa/leyes/` };
  if (clave === "2006-2011") return { proyectos: `${b}proyectosley/`, leyes: `${b}leyesaprobadas/` };
  return { proyectos: null, leyes: null };
}

/** Un JSON de `public/`: del disco en Node; en Cloudflare Workers (sin disco), de los assets. */
async function leerPublico(nombre: string): Promise<string | null> {
  try {
    if (EN_WORKERS) return await leerAssetPublico(nombre);
    return await fs.readFile(path.join(process.cwd(), "public", nombre), "utf-8");
  } catch {
    return null;
  }
}

let indiceMemo: Promise<IndiceCongreso | null> | null = null;

export function getIndiceCongreso(): Promise<IndiceCongreso | null> {
  indiceMemo ??= leerPublico("congreso/indice.json").then((t) => (t ? (JSON.parse(t) as IndiceCongreso) : null));
  return indiceMemo.then((x) => {
    if (!x) indiceMemo = null;
    return x;
  });
}

export async function getFichaCongreso(id: string): Promise<FichaCongreso | null> {
  if (!/^[a-z0-9-]{3,120}$/.test(id)) return null;
  const t = await leerPublico(`congreso/fichas/${String(parteCongreso(id)).padStart(2, "0")}.json`);
  if (!t) return null;
  return (JSON.parse(t) as Record<string, FichaCongreso>)[id] ?? null;
}

export const rutaCongresista = (id: string, seccion?: string) => `/app/congreso/${id}${seccion ? `?seccion=${seccion}` : ""}`;

/** «2021-2026» de una clave de periodo («2026-2031-senado» → «2026-2031»). */
export const aniosDe = (clave: string) => clave.split("-").slice(0, 2).join("-");

/** El nombre corto del periodo para un chip: «2021-2026», «Senado 2026», «Diputados 2026». */
export function chipPeriodo(clave: string): string {
  if (clave.endsWith("senado")) return "Senado 2026-2031";
  if (clave.endsWith("diputados")) return "Diputados 2026-2031";
  return clave;
}

/** El texto del voto como lo dice el acta. */
export const VOTO: Record<string, string> = { si: "A favor", no: "En contra", abstencion: "Abstención", otro: "Otro registro" };

/** El voto en el Pleno 2026-2031 como lo anota el acta (SI, NO, ABST., AUS, LP…), dicho en palabras. */
export function votoPleno(v: string): { texto: string; tono: "si" | "no" | "neutro" } {
  if (v === "SI") return { texto: "A favor", tono: "si" };
  if (v === "NO") return { texto: "En contra", tono: "no" };
  if (v === "ABST.") return { texto: "Abstención", tono: "neutro" };
  if (v === "AUS") return { texto: "Ausente", tono: "neutro" };
  if (v === "SIN RESP.") return { texto: "Sin respuesta", tono: "neutro" };
  if (v === "PRESIDE") return { texto: "Presidía la sesión", tono: "neutro" };
  if (v === "SUS") return { texto: "Suspendido", tono: "neutro" };
  if (/^L/.test(v)) return { texto: "Con licencia", tono: "neutro" };
  return { texto: v, tono: "neutro" };
}

/** El día de cada elección del JNE cargada en Vigía. */
export const DIA_ELECCION: Record<number, string> = {
  2014: "2014-10-05", 2016: "2016-04-10", 2018: "2018-10-07", 2020: "2020-01-26", 2021: "2021-04-11", 2022: "2022-10-02", 2026: "2026-04-12",
};
