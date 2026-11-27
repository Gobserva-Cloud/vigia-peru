/**
 * La flora y la fauna de Gobserva Naturaleza (iNaturalist, fotos con licencia libre). Sólo servidor. Lo arma
 * frontend/scripts/naturaleza/especies.py.
 */
import "server-only";
import especiesJson from "@/data/naturaleza/especies.json";
import type { Fuente } from "./naturaleza-datos";

export interface Especie {
  id: number;
  nombre: string;
  cientifico: string;
  observaciones: number;
  estado: { codigo: string; nombre: string; ambito: "Perú" | "Mundo"; autoridad?: string | null } | null;
  resumen: string | null;
  wikipedia: string | null;
  foto: { medio: string; grande: string; autor: string; licencia: string; en_peru: boolean };
  url: string;
}

export interface GrupoEspecies {
  clave: string;
  nombre: string;
  especies_registradas: number;
  especies: Especie[];
}

export interface Especies {
  consultado: string;
  fuente: Fuente;
  nota: string;
  oficiales: { fuente: Fuente; aves: number; anfibios: number; mamiferos: number; plantas: number };
  especies_registradas: number;
  grupos: GrupoEspecies[];
  amenazadas: Especie[];
  endemicas: Especie[];
}

export const especies = especiesJson as unknown as Especies;

/** Las amenazadas (en peligro crítico, en peligro o vulnerables), para destacar. */
export const AMENAZA = new Set(["CR", "EN", "VU"]);

/**
 * Las especies de la portada: una mezcla que cuente el país (aves, mamíferos, anfibios, plantas), con las amenazadas
 * primero y sin repetir.
 */
export function especiesDestacadas(n: number): Especie[] {
  const ya = new Set<number>();
  const salida: Especie[] = [];
  const tomar = (e: Especie | undefined) => {
    if (e && !ya.has(e.id) && salida.length < n) {
      ya.add(e.id);
      salida.push(e);
    }
  };
  for (const e of especies.amenazadas) if (salida.length < Math.ceil(n / 2) && e.foto.en_peru && AMENAZA.has(e.estado?.codigo ?? "")) tomar(e);
  const orden = ["mamiferos", "aves", "anfibios", "plantas", "reptiles", "insectos"];
  for (let k = 0; salida.length < n && k < 12; k++) {
    for (const clave of orden) tomar(especies.grupos.find((g) => g.clave === clave)?.especies[k]);
  }
  return salida.slice(0, n);
}
