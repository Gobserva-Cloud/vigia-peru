/**
 * El nombre de cada región, provincia y distrito del Perú por su ubigeo (INEI): la misma tabla que usan los scripts de
 * datos (scripts/naturaleza/ubigeos.json). Sirve para escribir «Distrito de X, provincia de Y» donde la fuente sólo trae
 * el código.
 */
import ubigeosJson from "@/scripts/naturaleza/ubigeos.json";

const NOMBRES = ubigeosJson as Record<string, string>;

export const nombreUbigeo = (ubigeo: string): string | null => NOMBRES[ubigeo] ?? null;

/** De un ubigeo de distrito (6 cifras): su nombre, su provincia y su región. */
export function lugarDe(ubigeo: string): { distrito: string | null; provincia: string | null; region: string | null } {
  return { distrito: NOMBRES[ubigeo] ?? null, provincia: NOMBRES[ubigeo.slice(0, 4)] ?? null, region: NOMBRES[ubigeo.slice(0, 2)] ?? null };
}
