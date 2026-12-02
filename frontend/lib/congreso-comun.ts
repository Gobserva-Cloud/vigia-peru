/**
 * Lo de la sección Congreso que no depende del servidor (lo usan lib/congreso.ts y su prueba).
 */
export const PARTES_CONGRESO = 64;

/** La parte en que está una ficha (public/congreso/fichas/NN.json): el mismo hash que scripts/congreso/fichas.py. */
export function parteCongreso(id: string): number {
  let h = 0;
  for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) % 1000003;
  return h % PARTES_CONGRESO;
}

/** «por Lima»; el distrito nacional (2000-2001 y la lista nacional del Senado), «en el distrito nacional único». */
export const porDistrito = (d: string) => (/nacional único/i.test(d) ? "en el distrito nacional único" : `por ${d}`);
