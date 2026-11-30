/**
 * Los sitios Ramsar del Perú (Gobserva Naturaleza v2): los humedales inscritos en la Convención de Ramsar como de
 * importancia internacional. Lo genera scripts/naturaleza/ramsar.py con el geoservidor del Ministerio del Ambiente.
 */
import ramsarJson from "@/data/naturaleza/ramsar.json";

export interface SitioRamsar {
  id: string;
  nombre: string;
  donde: string | null;
  norma: string | null;
  ha: number;
  /** La superficie se calculó del límite porque el registro no la trae. */
  ha_calculada: boolean;
  lon: number;
  lat: number;
  comunidades: number;
  focos: number;
  anillos: number[][];
}

export const ramsar = ramsarJson as unknown as { consultado: string; fuente: { nombre: string; url: string }; nota: string; total: number; ha: number; sitios: SitioRamsar[] };

export const sitioRamsar = (id: string) => ramsar.sitios.find((s) => s.id === id) ?? null;
