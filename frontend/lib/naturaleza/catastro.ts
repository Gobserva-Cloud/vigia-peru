/**
 * Las concesiones mineras, en números (Gobserva Naturaleza v2): cuántas hay tituladas y en trámite, y cuántas hectáreas
 * suman, por departamento y por distrito. Lo genera scripts/naturaleza/mineria_catastro.py con el catastro del INGEMMET,
 * del que sólo se piden el estado, la sustancia, el ubigeo y las hectáreas: aquí no hay nombres de titulares.
 */
import catastroAnpJson from "@/data/naturaleza/mineria_catastro_anp.json";
import catastroJson from "@/data/naturaleza/mineria_catastro.json";

export interface LugarCatastro {
  tituladas: number;
  tituladas_ha: number;
  en_tramite: number;
  en_tramite_ha: number;
  extinguidas: number;
  otras: number;
  metalicas: number;
  no_metalicas: number;
}

export interface Catastro {
  consultado: string;
  fuente: { nombre: string; url: string };
  nota: string;
  total: number;
  pais: LugarCatastro;
  departamentos: ({ ubigeo: string; nombre: string } & LugarCatastro)[];
  /** [ubigeo, tituladas, ha tituladas, en trámite, ha en trámite] */
  distritos: [string, number, number, number, number][];
  /** Los pedidos por año (FEC_DENU), por su estado de hoy: [año, tituladas, en trámite, extinguidas, otras]. */
  por_anio?: [number, number, number, number, number][];
  por_anio_departamento?: Record<string, [number, number, number, number, number][]>;
}

export const catastro = catastroJson as unknown as Catastro;

export const catastroDe = (ubigeo: string) => catastro.departamentos.find((d) => d.ubigeo === ubigeo) ?? null;

/** Las concesiones mineras que caen dentro de cada área protegida (scripts/naturaleza/mineria_catastro_anp.py). Sin nombres. */
export interface CatastroAnp {
  consultado: string;
  fuente: { nombre: string; url: string };
  nota: string;
  totales: { areas: number; tituladas: number; en_tramite: number; ha: number };
  areas: { codigo: string; nombre: string; categoria: string | null; tituladas: number; en_tramite: number; ha: number; pct: number }[];
}

export const catastroAnp = catastroAnpJson as unknown as CatastroAnp;

export const catastroDeArea = (codigo: string) => catastroAnp.areas.find((a) => a.codigo === codigo) ?? null;
