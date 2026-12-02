/**
 * Cómo se escriben las cifras y las fechas en Gobserva Naturaleza: un solo lugar para que todas las páginas digan lo mismo
 * de la misma manera. Sirve al servidor y al navegador. Las fechas cortas («14 ago. 2026») están en lib/naturaleza/datos.ts.
 */

/** Hectáreas con su unidad, redondeadas a lo que se lee: «1,729 ha», «25.4 millones de ha», «3.5 ha». */
export function hectareas(ha: number): string {
  if (ha >= 1_000_000) return `${(ha / 1_000_000).toLocaleString("es-PE", { maximumFractionDigits: 1 })} millones de ha`;
  if (ha >= 100) return `${Math.round(ha).toLocaleString("es-PE")} ha`;
  return `${ha.toLocaleString("es-PE", { maximumFractionDigits: 1 })} ha`;
}

/** «2025-10-07» → «7 de octubre de 2025»; con hora, «…, a las 10:57». */
export function fechaLarga(iso: string, hora?: string | null): string {
  const t = new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return hora ? `${t}, a las ${hora}` : t;
}

/** Cuánto hace que llegó un dato, en palabras («ayer», «hace 3 semanas»), y en cuántos de cinco cuadros de frescura. */
export function haceCuanto(fecha: string, hoy: string): { texto: string; dias: number; cuadros: number } {
  const dias = Math.max(0, Math.round((Date.parse(hoy) - Date.parse(fecha)) / 864e5));
  const texto = dias === 0 ? "hoy" : dias === 1 ? "ayer" : dias < 14 ? `hace ${dias} días` : dias < 60 ? `hace ${Math.round(dias / 7)} semanas` : `hace ${Math.round(dias / 30)} meses`;
  return { texto, dias, cuadros: dias <= 2 ? 5 : dias <= 7 ? 4 : dias <= 31 ? 3 : dias <= 90 ? 2 : 1 };
}

/** Un texto como clave de dirección: «Cuarenta años de un mismo lugar» → «cuarenta-anos-de-un-mismo-lugar». */
export function claveDe(s: string): string {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

/** Años enteros entre dos fechas ISO. */
export function aniosEntre(desde: string, hasta: string): number {
  return Math.max(0, Math.floor((Date.parse(hasta) - Date.parse(desde)) / (365.25 * 864e5)));
}

/** Cuántas filas por página en todas las listas de Naturaleza (2026-12-02, el usuario: «mostrar de 25 en 25»). */
export const POR_PAGINA = 25;
