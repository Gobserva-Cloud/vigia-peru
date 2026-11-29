/**
 * Territorios indígenas (Gobserva Naturaleza v2, Fase 4): las comunidades nativas y campesinas y las reservas para pueblos
 * en aislamiento y contacto inicial (PIACI), de la Base de Datos de Pueblos Indígenas del Ministerio de Cultura
 * (scripts/naturaleza/territorios.py). Sólo nombres colectivos, nunca personas. De las reservas, sólo su límite oficial.
 * Sólo servidor.
 */
import "server-only";
import territoriosJson from "@/data/naturaleza/territorios.json";
import { DEPARTAMENTOS } from "./naturaleza-regiones";

type Fila = [id: number, nombre: string, tipo: "n" | "c" | "o", pueblo: string | null, titulada: 0 | 1, ubigeo: string | null, lon: number, lat: number, ha: number, focos: number, sitios: number, anp: string | null];

export interface Reserva {
  nombre: string;
  categoria: string;
  departamento: string;
  lon: number;
  lat: number;
  ha: number;
  focos: number;
  sitios: number;
  anillos: number[][];
}

interface Crudo {
  consultado: string;
  fuente: { nombre: string; url: string };
  nota: string;
  totales: { comunidades: number; nativas: number; campesinas: number; ha: number; con_focos: number; con_sitios: number; pueblos: number; reservas: number };
  por_region: { ubigeo: string; nativas: number; campesinas: number; ha: number; focos: number; sitios: number }[];
  por_pueblo: { pueblo: string; n: number; ha: number }[];
  reservas: Reserva[];
  comunidades: Fila[];
}

export const territorios = territoriosJson as unknown as Crudo;

export interface Comunidad {
  id: number;
  nombre: string;
  tipo: "nativa" | "campesina" | "otra";
  pueblo: string | null;
  titulada: boolean;
  ubigeo: string | null;
  region: string | null;
  lon: number;
  lat: number;
  ha: number;
  focos: number;
  sitios: number;
  anp: string | null;
}

const TIPO = { n: "nativa", c: "campesina", o: "otra" } as const;
const aComunidad = (f: Fila): Comunidad => ({ id: f[0], nombre: f[1], tipo: TIPO[f[2]], pueblo: f[3], titulada: f[4] === 1, ubigeo: f[5], region: f[5] ? DEPARTAMENTOS[f[5].slice(0, 2)] ?? null : null, lon: f[6], lat: f[7], ha: f[8], focos: f[9], sitios: f[10], anp: f[11] });

let porId: Map<number, Comunidad> | null = null;
export function comunidad(id: number): Comunidad | null {
  if (!porId) porId = new Map(territorios.comunidades.map((f) => [f[0], aComunidad(f)]));
  return porId.get(id) ?? null;
}

export const comunidades = (): Comunidad[] => territorios.comunidades.map(aComunidad);

/** Lo que baja el mapa: una comunidad por fila y los pueblos aparte, para que pese poco. [id, nombre, tipo, índice del pueblo, lon, lat, ha, focos, sitios, región, con título]. */
export function paraMapa() {
  const pueblos = territorios.por_pueblo.map((p) => p.pueblo);
  const indice = new Map(pueblos.map((p, i) => [p, i]));
  return { pueblos, filas: territorios.comunidades.map((f) => [f[0], f[1], f[2], f[3] ? indice.get(f[3]) ?? -1 : -1, f[6], f[7], f[8], f[9], f[10], f[5] ? f[5].slice(0, 2) : null, f[4]]) };
}
