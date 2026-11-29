/**
 * Las concesiones forestales (Gobserva Naturaleza v2, Fase 4): los bosques públicos que el Estado dio en concesión para
 * madera, otros productos, conservación o turismo, y con qué se cruzan. Lo genera scripts/naturaleza/concesiones.py con el
 * geoportal del SERFOR. El registro no trae titular: aquí no hay nombres de personas ni de empresas.
 */
import concesionesJson from "@/data/naturaleza/concesiones.json";

/** [id, tipo, contrato, departamento, ha, inicio, fin, lon, lat, comunidades, áreas, focos, anillos] */
export type FilaConcesion = [number, string, string | null, string | null, number, number | null, number | null, number, number, number, string[], number, number[][]];

export interface Concesiones {
  consultado: string;
  fuente: { nombre: string; url: string };
  nota: string;
  totales: { n: number; ha: number; con_areas: number; con_comunidades: number; comunidades: number; con_focos: number };
  por_tipo: { clave: string; nombre: string; n: number; ha: number; con_areas: number; con_comunidades: number }[];
  por_region: { codigo: string; nombre: string; n: number; ha: number; maderables: number; conservacion: number }[];
  areas: { codigo: string; nombre: string; n: number }[];
  concesiones: FilaConcesion[];
}

export const concesiones = concesionesJson as unknown as Concesiones;

export const nombreTipo = (clave: string) => concesiones.por_tipo.find((t) => t.clave === clave)?.nombre ?? clave;
