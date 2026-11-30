/**
 * Los titulares de concesiones mineras, del lado del servidor (Gobserva Naturaleza, 2026-11-30): los rankings de
 * data/naturaleza/mineria_titulares.json (scripts/naturaleza/titulares_mineros.py) y el cruce con las sanciones, para la
 * ficha de un sancionado («¿tiene concesiones mineras?»). Sólo servidor.
 */
import "server-only";
import titularesJson from "@/data/naturaleza/mineria_titulares.json";
import type { Familia, Titular } from "./titulares";

export interface TitularSancionado extends Titular {
  sancion: { osinfor: number; serfor: number; oefa: number; nombre: string };
  nombres_en_sanciones: string[];
}

export const titulares = titularesJson as unknown as {
  consultado: string;
  nota: string;
  fuente: { nombre: string; url: string };
  totales: { titulares: number; empresas: number; personas: number; familias: number; personas_en_familias: number };
  empresas: Titular[];
  personas: Titular[];
  familias: Familia[];
  sancionadas: TitularSancionado[];
  en_politica: Titular[];
  en_politica_total: number;
};

let porNombre: Map<string, TitularSancionado> | null = null;

/** Las concesiones mineras de un sancionado, por el nombre con que figura en alguna de sus sanciones. */
export function concesionesDeSancionado(nombres: string[]): TitularSancionado | null {
  porNombre ??= new Map(titulares.sancionadas.flatMap((t) => t.nombres_en_sanciones.map((n) => [n, t] as const)));
  for (const n of nombres) {
    const t = porNombre.get(n);
    if (t) return t;
  }
  return null;
}
