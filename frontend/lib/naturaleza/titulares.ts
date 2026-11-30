/**
 * Los titulares de las concesiones mineras, para el navegador (Gobserva Naturaleza, 2026-11-30). Los datos los escribe
 * scripts/naturaleza/titulares_mineros.py en public/naturaleza/titulares-mineros/: por concesión, los números de sus
 * titulares; por titular (t/), su nombre y todas sus concesiones; por familia (f/), sus miembros. Una empresa va con su
 * nombre; una persona natural, con el apellido paterno, el materno tapado («•••») y sus nombres, como en Vigía.
 */

/** [código, estado («T» titulada, «R» en trámite, «E» extinguida, «O» otra), hectáreas, año del pedido, departamento]. */
export type ConcesionDeTitular = [string, "T" | "R" | "E" | "O", number, number | null, string | null];

export interface Titular {
  id: number;
  nombre: string;
  /** «e» empresa (persona jurídica), «p» persona natural. */
  tipo: "e" | "p";
  n: number;
  tituladas: number;
  en_tramite: number;
  ha: number;
  desde: number | null;
  hasta: number | null;
  departamentos: string[];
  familia?: number;
  /** Si también fue sancionada (OSINFOR, SERFOR, OEFA), con uno de los nombres con que figura. */
  sancion?: { osinfor: number; serfor: number; oefa: number; nombre: string };
  concesiones?: ConcesionDeTitular[];
}

export interface Familia {
  id: number;
  /** El apellido paterno con el materno tapado: «QUISPE •••». */
  rotulo: string;
  personas: number;
  n: number;
  ha: number;
  en_tramite: number;
  miembros: { id: number; nombre: string; n: number }[];
}

const RAIZ = "/naturaleza/titulares-mineros";
const memoria = new Map<string, Promise<Record<string, unknown>>>();
function parte(ruta: string): Promise<Record<string, unknown>> {
  if (!memoria.has(ruta)) memoria.set(ruta, fetch(ruta).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status))))));
  return memoria.get(ruta)!;
}
const dos = (n: number) => String(n % 64).padStart(2, "0");
const parteCodigo = (codigo: string) => {
  let s = 0;
  for (const ch of codigo) s += ch.codePointAt(0) ?? 0;
  return dos(s);
};

export async function titular(id: number): Promise<Titular | null> {
  const p = await parte(`${RAIZ}/t/${dos(id)}.json`);
  return (p[String(id)] as Titular | undefined) ?? null;
}

export async function familia(id: number): Promise<Familia | null> {
  const p = await parte(`${RAIZ}/f/${dos(id)}.json`);
  return (p[String(id)] as Familia | undefined) ?? null;
}

/** Los titulares de una concesión (uno o varios), con su resumen. */
export async function titularesDe(codigo: string): Promise<Titular[]> {
  const p = await parte(`${RAIZ}/${parteCodigo(codigo)}.json`);
  const ids = (p[codigo] as number[] | undefined) ?? [];
  return (await Promise.all(ids.map(titular))).filter((x): x is Titular => !!x);
}

export const ESTADO_TITULAR: Record<ConcesionDeTitular[1], string> = { T: "Titulada", R: "En trámite", E: "Extinguida", O: "Otra" };

export interface QuienPide {
  titulares: number;
  top: { id: number; nombre: string; tipo: "e" | "p"; n: number; total: number }[];
  familias: { id: number; rotulo: string; n: number }[];
}

/** En un distrito: cuántos titulares hay, los doce con más concesiones ahí y las familias. */
export async function quienPideEn(ubigeo: string): Promise<QuienPide | null> {
  const p = await parte(`${RAIZ}/d/${dos(Number(ubigeo))}.json`);
  return (p[ubigeo] as QuienPide | undefined) ?? null;
}
