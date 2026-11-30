/**
 * Cómo se explica una sanción ambiental (Gobserva Naturaleza, 2026-11-30; el usuario sobre la ficha de un sancionado:
 * «explicar qué tipo de multa, por qué la sanción, previsualizar el documento»). Sirve al servidor y al navegador:
 *
 *   medidas      qué quiere decir cada medida (multa, caducidad, amonestación, medida correctiva…).
 *   enSoles      una multa en UIT, en soles del año de la resolución (data/naturaleza/infracciones.json → uit).
 *   partir       «DS 018-2015-MINAGRI ART. 207.3: e), l), DS 007-2021-MIDAGRI MATERIA FORESTAL: 11» → cada norma con
 *                sus numerales, y lo que dice cada numeral si está en el diccionario (data/naturaleza/infracciones.json,
 *                armado a mano desde los textos oficiales; lo que no está, no se inventa: se muestra el código).
 *   parteOefa    en qué archivo de public/naturaleza/sanciones-oefa está el detalle de una resolución del OEFA (igual que
 *                shard_oefa en scripts/naturaleza/sanciones.py).
 */
import infraccionesJson from "@/data/naturaleza/infracciones.json";

interface Numeral {
  texto: string;
  gravedad?: string | null;
  multa_uit?: string | null;
}
interface NormaInfracciones {
  nombre: string;
  que_es?: string | null;
  gravedad?: string | null;
  fuente?: string | null;
  items: Record<string, Numeral>;
  nota?: string | null;
}
interface Diccionario {
  consultado?: string;
  normas: Record<string, NormaInfracciones>;
  uit: Record<string, { soles: number; norma?: string; fuente?: string }>;
  documentos?: Record<string, { posible: boolean; como: string; urls: string[] }>;
}
export const diccionario = infraccionesJson as unknown as Diccionario;

/** Qué quiere decir cada medida, para quien no es abogado. */
export const MEDIDAS: { patron: RegExp; nombre: string; que: string; tono: "oro" | "fuego" | "neutro" | "acento" }[] = [
  { patron: /caducidad/i, nombre: "Caducidad", que: "El Estado le quitó el permiso o la concesión: ya no puede aprovechar ese bosque con ese título.", tono: "fuego" },
  { patron: /multa/i, nombre: "Multa", que: "Un pago en dinero que la entidad fija en UIT, la unidad con que el Estado calcula multas. Su valor en soles cambia cada año.", tono: "oro" },
  { patron: /amonest/i, nombre: "Amonestación", que: "Una llamada de atención por escrito, sin pago. Queda en el registro y pesa si vuelve a incumplir.", tono: "neutro" },
  { patron: /correctiva/i, nombre: "Medida correctiva", que: "Una orden de corregir o reparar lo que hizo: remediar, limpiar, cerrar bien una instalación o cumplir lo que prometió en su estudio ambiental.", tono: "acento" },
  { patron: /cautelar/i, nombre: "Medida cautelar", que: "Una orden urgente para evitar un daño mientras se decide el caso, como detener una actividad.", tono: "fuego" },
  { patron: /responsabilidad/i, nombre: "Declaración de responsabilidad", que: "La entidad declaró que cometió la infracción. Puede no llevar multa, por ejemplo si se corrigió o si la ley no la fija.", tono: "neutro" },
];

/** Las medidas que hay en un texto como «Multa y caducidad» o «Medida correctiva y Multa», con su explicación. */
export const medidasDe = (texto: string | null) => (texto ? MEDIDAS.filter((m) => m.patron.test(texto)) : []);

/** Una multa en UIT, en soles del año (si se conoce la UIT de ese año). */
export function enSoles(uit: number, anio: number | string | null): { soles: number; uitAnio: number; anio: string } | null {
  const a = anio ? String(anio).slice(0, 4) : null;
  const u = a ? diccionario.uit[a] : null;
  return a && u ? { soles: Math.round(uit * u.soles), uitAnio: u.soles, anio: a } : null;
}

export interface NormaCitada {
  /** Como viene en el registro: «DS 007-2021-MIDAGRI MATERIA FORESTAL», «RLFFS 27308 ART. 363». */
  clave: string;
  nombre: string | null;
  /** Qué cubre esa norma o ese artículo, en una frase. */
  queEs: string | null;
  fuente: string | null;
  items: { codigo: string; texto: string | null; gravedad: string | null; multa: string | null }[];
}

/** Separa el campo de infracciones del OSINFOR en sus normas y numerales, y les pone lo que dice cada uno. */
export function partir(infraccion: string | null): NormaCitada[] {
  if (!infraccion) return [];
  const salida: NormaCitada[] = [];
  // Cada norma empieza con su sigla y su número y termina en «:»; lo que sigue hasta la próxima norma son sus numerales.
  const re = /((?:DS|LFFS|RLFFS|RM|RJ|LEY|DL)\s+[\w-]+(?:\s+ART\.\s*[\w.]+|\s+MATERIA(?:\s+DE)?\s+[A-ZÁÉÍÓÚ ]+?))\s*:\s*([^:]*?)(?=,\s*(?:DS|LFFS|RLFFS|RM|RJ|LEY|DL)\s+[\w-]+\s|$)/gi;
  for (const m of infraccion.replace(/…$/, "").matchAll(re)) {
    const clave = m[1].replace(/\s+/g, " ").trim().toUpperCase();
    const norma = diccionario.normas[clave];
    const codigos = m[2]
      .split(",")
      .map((x) => x.replace(/[()\s.]/g, "").toLowerCase())
      .filter(Boolean);
    salida.push({
      clave,
      nombre: norma?.nombre ?? null,
      queEs: norma?.que_es ?? null,
      fuente: norma?.fuente ?? null,
      items: codigos.map((codigo) => {
        const it = norma?.items[codigo] ?? norma?.items[codigo.toUpperCase()];
        return { codigo, texto: it?.texto ?? null, gravedad: it?.gravedad ?? norma?.gravedad ?? null, multa: it?.multa_uit ?? null };
      }),
    });
  }
  return salida;
}

/** El archivo con el detalle de una resolución del OEFA: la suma de sus códigos de carácter, módulo 64. */
export function parteOefa(resolucion: string): string {
  let s = 0;
  for (const ch of resolucion) s += ch.codePointAt(0) ?? 0;
  return String(s % 64).padStart(2, "0");
}

export interface DetalleOefa {
  expediente?: string;
  supervision?: [string | null, string | null];
  recurso?: string;
  resuelve?: string;
  resuelve_fecha?: string | null;
  infracciones: { tipo?: string; detalle?: string; norma?: string; sancion?: string; multa_uit?: number; medida?: string }[];
}
