/**
 * Lo que el navegador baja del REINFO (scripts/naturaleza/reinfo.py → public/naturaleza/reinfo): los puntos del mapa,
 * quiénes trabajan cada derecho minero y el buscador. Sin DNI ni RUC de personas: las personas vienen con un apellido
 * tapado y un número interno ordinal; las empresas, con su nombre y su RUC 20.
 */
const RAIZ = "/naturaleza/reinfo";

export interface PuntosReinfo {
  /** [código del derecho minero o de la planta, su nombre]. */
  derechos: [string, string][];
  /** [longitud, latitud, 1 si es empresa, 1 si es planta de beneficio, índice en `derechos`]. */
  puntos: [number, number, 0 | 1, 0 | 1, number][];
}

/** Quién trabaja un derecho: [nombre que se muestra, «p» persona o «e» empresa, «e» explotación o «b» beneficio, RUC 20 o null, número interno]. */
export type Inscrito = [string, "p" | "e", "e" | "b", string | null, number];
export interface DerechoReinfo {
  nombre: string;
  /** [distrito, provincia, departamento]. */
  lugar: [string, string, string];
  inscritos: Inscrito[];
}

/** Una fila del buscador: [nombre, «p» | «e» | «d» (derecho), RUC 20 o código del derecho, inscripciones, derechos, departamento principal, códigos, número interno]. */
export type FilaBuscar = [string, "p" | "e" | "d", string | null, number, number, string, string[], number];

const memoria = new Map<string, Promise<unknown>>();
function bajar<T>(ruta: string): Promise<T> {
  if (!memoria.has(ruta)) {
    memoria.set(
      ruta,
      fetch(`${RAIZ}/${ruta}`).then((r) => {
        if (!r.ok) throw new Error(String(r.status));
        return r.json();
      }),
    );
  }
  return memoria.get(ruta) as Promise<T>;
}

/** La parte (de 64) donde está un código: el mismo cálculo que reinfo.py. */
export function parte(codigo: string): number {
  let h = 0;
  for (const c of codigo) h = (h * 31 + c.charCodeAt(0)) % 1000003;
  return h % 64;
}

export const sinTildes = (t: string) => t.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase();
const letra = (t: string) => {
  const c = sinTildes(t.trim()).charAt(0);
  return c >= "A" && c <= "Z" ? c : "0";
};

export const puntosReinfo = () => bajar<PuntosReinfo>("puntos.json");
export async function derechoReinfo(codigo: string): Promise<DerechoReinfo | null> {
  const p = await bajar<Record<string, DerechoReinfo>>(`derecho/${String(parte(codigo)).padStart(2, "0")}.json`);
  return p[codigo] ?? null;
}

/** Busca por nombre de empresa, persona (con su apellido paterno y nombres) o derecho minero; o por código o RUC 20. */
export async function buscarReinfo(q: string): Promise<FilaBuscar[]> {
  const t = sinTildes(q).replace(/\s+/g, " ").trim();
  if (t.length < 3) return [];
  // Un código de derecho o un RUC 20: se busca en todas las partes que podrían tenerlo (la letra no sirve).
  if (/^[0-9B][0-9-]{5,}$/.test(t)) {
    const partes = await Promise.all("ABCDEFGHIJKLMNOPQRSTUVWXYZ0".split("").map((l) => bajar<FilaBuscar[]>(`buscar/${l}.json`).catch(() => [] as FilaBuscar[])));
    return partes.flat().filter((f) => f[2] === t || f[6].includes(t)).slice(0, 30);
  }
  const lista = await bajar<FilaBuscar[]>(`buscar/${letra(t)}.json`).catch(() => [] as FilaBuscar[]);
  const palabras = t.split(" ");
  return lista.filter((f) => {
    const n = sinTildes(f[0]);
    return n.startsWith(palabras[0]) && palabras.every((p) => n.includes(p));
  });
}
