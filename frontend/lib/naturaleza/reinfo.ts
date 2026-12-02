/**
 * La sección REINFO de Gobserva Naturaleza (2026-12-02): el resumen de las inscripciones vigentes
 * (scripts/naturaleza/reinfo.py → data/naturaleza/reinfo.json), las votaciones del Pleno de las leyes que alargaron el
 * proceso de formalización (data/naturaleza/votaciones.json, de las actas) y la cronología de las normas
 * (reinfo-historia.ts, verificada en El Peruano y el Congreso). Sólo servidor.
 */
import "server-only";
import reinfoJson from "@/data/naturaleza/reinfo.json";
import votacionesJson from "@/data/naturaleza/votaciones.json";
import familiaresJson from "@/data/naturaleza/reinfo_familiares.json";
import autoridadesJson from "@/data/naturaleza/reinfo_autoridades.json";
import type { Fuente } from "./datos";

export interface ResumenReinfo {
  consultado: string;
  actualizado: string | null;
  fuente: Fuente;
  consulta_web: string;
  nota: string;
  totales: { inscripciones: number; mineros: number; personas: number; empresas: number; derechos: number; plantas: number; con_punto: number };
  por_actividad: { tipo: string; n: number }[];
  por_departamento: { nombre: string; ubigeo: string | null; inscripciones: number; mineros: number; derechos: number }[];
  empresas: { id: number; nombre: string; ruc: string | null; inscripciones: number; derechos: number; departamentos: string[] }[];
  derechos_top: { codigo: string; nombre: string; inscritos: number; lugar: [string, string, string] }[];
}
export const reinfo = reinfoJson as unknown as ResumenReinfo;

/**
 * Inscritos del REINFO que un funcionario declaró como pariente en su DJI (scripts/naturaleza/reinfo_familiares.py):
 * sólo por número de documento, nunca publicado; se nombra a autoridades y directivos, del resto van totales.
 */
export interface FamiliaresReinfo {
  consultado: string;
  fuentes: Fuente[];
  nota: string;
  djis_leidas: number;
  total: number;
  entidades: number;
  por_entidad: { entidad: string; n: number }[];
  por_parentesco: { parentesco: string; n: number }[];
  nombrados: { funcionario: string; cargo: string; entidad: string; leida: string | null; parentesco: string; inscripciones: number; derechos: string[]; departamentos: string[] }[];
  /** Autoridades y directivos con un pariente en el REINFO. */
  directivos: number;
  /** De ellos, los que no se nombran: su parentesco (hermano, hijo, primo…) destaparía al pariente. */
  reservados: number;
}
export const familiaresReinfo = familiaresJson as unknown as FamiliaresReinfo;

/** Autoridades electas que tienen ellas mismas una inscripción vigente en el REINFO (scripts/naturaleza/reinfo_autoridades.py). */
export interface AutoridadesReinfo {
  consultado: string;
  fuentes: Fuente[];
  nota: string;
  elecciones: number[];
  candidatos: number;
  candidaturas: number;
  electos: { nombre: string; cargo: string; eleccion: number; partido: string; lugar: string; en_funciones: boolean; inscripciones: number; derechos: string[]; departamentos: string[] }[];
}
export const autoridadesReinfo = autoridadesJson as unknown as AutoridadesReinfo;

/** El día en que vence el proceso (Ley 32537), o antes si entra en vigor la Ley MAPE. */
export const VENCE = "2026-12-31";

interface VotoCongresista {
  congresista: string;
  bancada: string | null;
  voto: string;
}
interface Votacion {
  id: string;
  fecha: string;
  etapa: string;
  organo: string;
  asunto: string;
  aprobado: boolean;
  resultado: { si: number; no: number; abstencion: number };
  nota?: string;
  fuente: Fuente;
  votos?: VotoCongresista[];
}
interface Ley {
  ley: string;
  titulo: string;
  publicada: string | null;
  proyecto: string | null;
  resumen: string;
  url_ley: string | null;
  votaciones: Votacion[];
}

export interface VotacionReinfo {
  ley: string;
  titulo: string;
  publicada: string | null;
  resumen: string;
  url: string | null;
  votaciones: {
    id: string;
    fecha: string;
    etapa: string;
    aprobado: boolean;
    resultado: { si: number; no: number; abstencion: number };
    fuente: Fuente;
    /** Por bancada: cuántos votaron sí, no y abstención (del registro nominal). */
    bancadas: { bancada: string; si: number; no: number; abstencion: number }[];
    /** Cada congresista con su voto (registro nominal del acta). */
    votos: { nombre: string; bancada: string | null; voto: "si" | "no" | "abstencion" | "otro" }[];
  }[];
}

const LEYES_REINFO = ["31388", "32213", "32537"];

/** Las leyes del REINFO con sus votaciones del Pleno, de la más nueva a la más vieja. */
export function votacionesReinfo(): VotacionReinfo[] {
  const leyes = (votacionesJson as unknown as { leyes: Ley[] }).leyes.filter((l) => LEYES_REINFO.includes(l.ley));
  return leyes
    .map((l) => ({
      ley: l.ley,
      titulo: l.titulo,
      publicada: l.publicada,
      resumen: l.resumen,
      url: l.url_ley,
      votaciones: l.votaciones.map((v) => {
        const votos = (v.votos ?? []).map((x) => ({ nombre: x.congresista, bancada: x.bancada, voto: (["si", "no", "abstencion"].includes(x.voto) ? x.voto : "otro") as "si" | "no" | "abstencion" | "otro" }));
        const por = new Map<string, { bancada: string; si: number; no: number; abstencion: number }>();
        for (const x of votos) {
          if (x.voto === "otro") continue;
          const b = x.bancada || "Sin bancada";
          const fila = por.get(b) ?? { bancada: b, si: 0, no: 0, abstencion: 0 };
          fila[x.voto] += 1;
          por.set(b, fila);
        }
        return {
          id: v.id,
          fecha: v.fecha,
          etapa: v.etapa,
          aprobado: v.aprobado,
          resultado: v.resultado,
          fuente: v.fuente,
          bancadas: [...por.values()].sort((a, b) => b.si + b.no + b.abstencion - (a.si + a.no + a.abstencion)),
          votos,
        };
      }),
    }))
    .sort((a, b) => (b.publicada ?? "").localeCompare(a.publicada ?? ""));
}
