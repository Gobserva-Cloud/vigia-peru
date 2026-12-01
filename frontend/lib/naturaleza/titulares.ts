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
  /** Si aportó a la política o fue candidata (ONPE, por su nombre completo). */
  politica?: { aportes?: number; monto?: number; organizaciones?: string[]; candidaturas?: { organizacion: string; proceso: string }[] };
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
  let p = memoria.get(ruta);
  if (!p) {
    p = fetch(ruta).then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))));
    memoria.set(ruta, p);
    // Un error no queda guardado: el siguiente pedido vuelve a intentar.
    p.catch(() => memoria.delete(ruta));
  }
  return p;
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

/** Lo que se sabe de una concesión por su código: su nombre (si no parece el de una persona) y los números de sus titulares. */
export async function deConcesion(codigo: string): Promise<{ nombre: string | null; ids: number[] }> {
  const p = await parte(`${RAIZ}/${parteCodigo(codigo)}.json`);
  const x = p[codigo] as { n?: string; t?: number[] } | number[] | undefined;
  if (Array.isArray(x)) return { nombre: null, ids: x };
  return { nombre: x?.n ?? null, ids: x?.t ?? [] };
}

/** Los titulares de una concesión (uno o varios), con su resumen. */
export async function titularesDe(codigo: string): Promise<Titular[]> {
  const { ids } = await deConcesion(codigo);
  return (await Promise.all(ids.map(titular))).filter((x): x is Titular => !!x);
}

/** «ERM2022» → «Regionales y municipales 2022». */
export function nombreProceso(codigo: string): string {
  const m = /^([A-Z]+)(\d{4})$/.exec(codigo);
  const tipo: Record<string, string> = { EG: "Generales", ERM: "Regionales y municipales", ECE: "Congresales", EMC: "Municipales complementarias", IFA: "Informe anual" };
  return m ? `${tipo[m[1]] ?? m[1]} ${m[2]}` : codigo;
}

/** La política de un titular en una frase: «Candidato por X (Regionales 2022). Aportó S/ 650 a Y». */
export function frasePolitica(p: NonNullable<Titular["politica"]>): string {
  const partes: string[] = [];
  if (p.candidaturas?.length) partes.push(`Candidatura por ${p.candidaturas.map((c) => `${c.organizacion} (${nombreProceso(c.proceso)})`).join("; ")}`);
  if (p.aportes) partes.push(`${p.aportes === 1 ? "Un aporte" : `${p.aportes} aportes`} por S/ ${(p.monto ?? 0).toLocaleString("es-PE")} a ${(p.organizaciones ?? []).join(", ")}`);
  return partes.join(". ");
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
