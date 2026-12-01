/**
 * Las concesiones forestales (Gobserva Naturaleza v2, Fase 4): los bosques públicos que el Estado dio en concesión para
 * madera, otros productos, conservación o turismo, y con qué se cruzan. Lo genera scripts/naturaleza/concesiones.py con el
 * geoportal del SERFOR. El titular va aparte (concesiones_titulares.py): empresas con su nombre, personas con un apellido tapado.
 */
import concesionesJson from "@/data/naturaleza/concesiones.json";
import titularesJson from "@/data/naturaleza/concesiones_titulares.json";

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

const tit = titularesJson as unknown as { titulares: [number, string, "e" | "p", number, number][]; por_concesion: Record<string, number> };
const titularPorId = new Map(tit.titulares.map((t) => [t[0], t]));
/** El titular de una concesión según el visor del SERFOR: una empresa con su nombre, una persona con un apellido tapado. */
export function titularDe(idConcesion: number): { id: number; nombre: string; tipo: "e" | "p"; concesiones: number; ha: number } | null {
  const t = titularPorId.get(tit.por_concesion[String(idConcesion)]);
  return t ? { id: t[0], nombre: t[1], tipo: t[2], concesiones: t[3], ha: t[4] } : null;
}

export const nombreTipo = (clave: string) => concesiones.por_tipo.find((t) => t.clave === clave)?.nombre ?? clave;
