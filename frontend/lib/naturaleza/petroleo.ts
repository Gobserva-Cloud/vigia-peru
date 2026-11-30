/**
 * Los lotes de petróleo y gas con contrato (Gobserva Naturaleza v2): lo genera scripts/naturaleza/petroleo.py con el mapa
 * de Perupetro. El operador es una empresa (persona jurídica); aquí no hay nombres de personas.
 */
import petroleoJson from "@/data/naturaleza/petroleo.json";

export interface Lote {
  lote: string;
  operador: string | null;
  /** Exploración o explotación. */
  contrato: string | null;
  /** Licencia o servicios. */
  tipo: string | null;
  suscrito: string | null;
  decreto: string | null;
  zona: string | null;
  ha: number;
  lon: number;
  lat: number;
  nativas: number;
  campesinas: number;
  areas: { codigo: string; nombre: string }[];
  focos: number;
  anillos: number[][];
}

export const petroleo = petroleoJson as unknown as { consultado: string; fuente: { nombre: string; url: string }; nota: string; lotes: Lote[] };

export const lote = (nombre: string) => petroleo.lotes.find((l) => l.lote.toUpperCase() === nombre.toUpperCase()) ?? null;

/** «Exploracion» y «Explotacion» vienen sin tilde del registro. */
export const etapa = (c: string | null) => (c ? c.replace(/cion$/i, "ción") : null);
