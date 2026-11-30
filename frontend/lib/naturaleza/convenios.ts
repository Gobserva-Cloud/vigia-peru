/**
 * Los convenios de conservación con comunidades (Gobserva Naturaleza v2, «lo que sí funciona»): las comunidades que firmaron
 * con el Programa Bosques del MINAM un convenio para conservar su bosque a cambio de un pago por hectárea, y en qué estado
 * está cada uno. Lo genera scripts/naturaleza/convenios.py. Sólo nombres de comunidades.
 */
import conveniosJson from "@/data/naturaleza/convenios.json";

/** [comunidad, tipo n/c, ubigeo, año de afiliación, ha comprometidas, vigente 1/0, estado, lon, lat, anillos] */
export type FilaConvenio = [string, "n" | "c", string | null, number | null, number, 0 | 1, string, number, number, number[][]];

export interface Convenios {
  consultado: string;
  fuente: { nombre: string; url: string };
  nota: string;
  totales: { n: number; vigentes: number; ha_vigentes: number; ha_todas: number };
  estados: { estado: string; n: number }[];
  por_region: { codigo: string; nombre: string; n: number; vigentes: number; ha_vigentes: number }[];
  convenios: FilaConvenio[];
}

export const convenios = conveniosJson as unknown as Convenios;
