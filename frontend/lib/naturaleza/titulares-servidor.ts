/**
 * Los titulares de concesiones mineras, del lado del servidor (Gobserva Naturaleza, 2026-11-30): los rankings de
 * data/naturaleza/mineria_titulares.json (scripts/naturaleza/titulares_mineros.py) y el cruce con las sanciones, para la
 * ficha de un sancionado («¿tiene concesiones mineras?»). Sólo servidor.
 */
import "server-only";
import { EN_WORKERS, leerAssetPublico } from "@/lib/entorno";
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

/** Una fila del índice completo (public/naturaleza/titulares-mineros/indice.json, titulares_indice.py). */
export type FilaTitular = [id: number, nombre: string, tipo: "e" | "p", concesiones: number, ha: number, tituladas: number, enTramite: number, familia: number];
export type FilaFamilia = [id: number, rotulo: string, personas: number, concesiones: number, ha: number];

let indiceMemo: Promise<{ t: FilaTitular[]; f: FilaFamilia[] } | null> | null = null;

/**
 * Todos los titulares y familias del catastro, de más a menos concesiones (2026-12-02, el usuario: «paginación… de 25 en
 * 25»): antes la página de titulares mostraba sólo los 100 primeros de cada tipo. Del disco en Node; de los assets en
 * Workers. Se lee una vez por proceso.
 */
export function indiceTitulares(): Promise<{ t: FilaTitular[]; f: FilaFamilia[] } | null> {
  indiceMemo ??= leerPublico("naturaleza/titulares-mineros/indice.json").then((x) => (x ? (JSON.parse(x) as { t: FilaTitular[]; f: FilaFamilia[] }) : null));
  return indiceMemo.then((x) => {
    if (!x) indiceMemo = null;
    return x;
  });
}

async function leerPublico(ruta: string): Promise<string | null> {
  try {
    if (EN_WORKERS) return await leerAssetPublico(ruta);
    const [{ readFile }, { join }] = await Promise.all([import("node:fs/promises"), import("node:path")]);
    return await readFile(join(process.cwd(), "public", ruta), "utf-8");
  } catch {
    return null;
  }
}
