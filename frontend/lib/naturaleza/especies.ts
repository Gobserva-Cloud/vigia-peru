/**
 * La flora y la fauna de Gobserva Naturaleza (iNaturalist, fotos con licencia libre). Sólo servidor. Lo arma
 * frontend/scripts/naturaleza/especies.py.
 */
import "server-only";
import especiesJson from "@/data/naturaleza/especies.json";
import lugaresJson from "@/data/naturaleza/especies_lugares.json";
import legalJson from "@/data/naturaleza/especies_legal.json";
import catalogoJson from "@/data/naturaleza/especies_catalogo.json";
import type { Fuente } from "./datos";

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

/**
 * Dónde y cuándo se ha visto cada especie (scripts/naturaleza/especies_lugares.py): las observaciones confirmadas más
 * recientes de iNaturalist en el Perú, hasta 400 por especie, sin quién las hizo y con el lugar redondeado a 0,1°.
 */
export interface LugaresEspecie {
  /** Todas las observaciones confirmadas en el Perú. */
  total: number;
  /** Las que se leyeron para armar el mapa (las más recientes). */
  leidas: number;
  /** Cuántas llegan con el lugar difuminado por iNaturalist (especies sensibles). */
  difusas: number;
  /** [longitud, latitud, observaciones] de cada cuadro de 0,1°. */
  celdas: [number, number, number][];
  /** [ubigeo del departamento, observaciones]. */
  departamentos: [string, number][];
  /** [código del área protegida, observaciones dentro de su rectángulo]. */
  areas: [string, number][];
  /** Observaciones por mes del año, de enero a diciembre. */
  meses: number[];
}
const lugares = lugaresJson as unknown as { consultado: string; especies: Record<string, LugaresEspecie> };
export const lugaresConsultado = lugares.consultado;
export const lugaresDe = (id: number): LugaresEspecie | null => lugares.especies[String(id)] ?? null;

export interface EspecieEnLista extends Especie {
  /** El grupo donde figura («Aves», «Plantas») o, si sólo está entre las amenazadas o endémicas, esa lista. */
  grupo: string;
  claveGrupo: string;
  endemica: boolean;
}

/** [id, nombre, científico, grupo, registros, estado («VU» de la UICN, «VU-PE» del Perú), foto, autor, licencia] */
type FilaCatalogo = [number, string, string, string, number, string | null, string | null, string | null, string | null];
const catalogo = catalogoJson as unknown as {
  consultado: string;
  fuente: Fuente;
  nota: string;
  estados: Record<string, string>;
  grupos: Record<string, { nombre: string; registradas: number; con_foto: number; en_lista: number }>;
  especies: FilaCatalogo[];
};
/** El catálogo completo (especies_catalogo.py, 2026-12-01): todas las especies confirmadas en el Perú con foto libre. */
export const catalogoGrupos = catalogo.grupos;
export const catalogoConsultado = catalogo.consultado;
export const catalogoTotal = catalogo.especies.length;

function deCatalogo(f: FilaCatalogo, endemica: boolean): EspecieEnLista {
  const [codigo, alcance] = (f[5] ?? "").split("-");
  return {
    id: f[0],
    // iNaturalist escribe a veces el nombre común en minúscula («onagra»).
    nombre: f[1].charAt(0).toUpperCase() + f[1].slice(1),
    cientifico: f[2],
    observaciones: f[4],
    estado: codigo ? { codigo, nombre: catalogo.estados[codigo] ?? codigo, ambito: alcance === "PE" ? "Perú" : "Mundo", autoridad: alcance === "PE" ? null : "IUCN Red List" } : null,
    resumen: null,
    wikipedia: null,
    // Sin foto libre: la foto va vacía y las vistas dibujan un ícono en su lugar (FotoEspecie).
    foto: { medio: f[6] ?? "", grande: f[6] ? f[6].replace(/\/medium\./, "/large.") : "", autor: f[7] ?? "iNaturalist", licencia: f[8] ?? "", en_peru: false },
    url: `https://www.inaturalist.org/taxa/${f[0]}`,
    grupo: catalogo.grupos[f[3]]?.nombre ?? f[3],
    claveGrupo: f[3],
    endemica,
  } as EspecieEnLista;
}

let todas: Map<number, EspecieEnLista> | null = null;
/**
 * Todas las especies con ficha, por su número de iNaturalist: las más vistas con ficha completa (especies.json) y, desde
 * el 2026-12-01, todas las del catálogo con foto libre (sin resumen ni lugares hasta que se junten).
 */
export function especiesPorId(): Map<number, EspecieEnLista> {
  if (todas) return todas;
  todas = new Map();
  const endemicas = new Set(especies.endemicas.map((e) => e.id));
  const grupoDe = new Map(catalogo.especies.map((f) => [f[0], f[3]]));
  for (const g of especies.grupos) for (const e of g.especies) todas.set(e.id, { ...e, grupo: g.nombre, claveGrupo: g.clave, endemica: endemicas.has(e.id) });
  // Las amenazadas y endémicas de la lista corta, en su grupo si el catálogo lo sabe.
  for (const e of [...especies.amenazadas, ...especies.endemicas]) {
    if (todas.has(e.id)) continue;
    const g = grupoDe.get(e.id);
    todas.set(e.id, { ...e, grupo: g ? catalogo.grupos[g]?.nombre ?? g : "Otras", claveGrupo: g ?? "otras", endemica: endemicas.has(e.id) });
  }
  for (const f of catalogo.especies) if (!todas.has(f[0])) todas.set(f[0], deCatalogo(f, endemicas.has(f[0])));
  return todas;
}

/** Las especies de un grupo del catálogo, de la más registrada a la menos. */
export function especiesDeGrupo(clave: string): EspecieEnLista[] {
  return [...especiesPorId().values()].filter((e) => e.claveGrupo === clave).sort((a, b) => b.observaciones - a.observaciones);
}

/** Las especies con ficha vistas en un departamento, de la más registrada ahí a la menos; las amenazadas primero. */
export function especiesDeRegion(ubigeo: string): { especie: EspecieEnLista; n: number }[] {
  const salida: { especie: EspecieEnLista; n: number }[] = [];
  for (const e of especiesPorId().values()) {
    const n = lugaresDe(e.id)?.departamentos.find(([u]) => u === ubigeo)?.[1];
    if (n) salida.push({ especie: e, n });
  }
  const peso = (e: Especie) => (AMENAZA.has(e.estado?.codigo ?? "") ? 0 : 1);
  return salida.sort((a, b) => peso(a.especie) - peso(b.especie) || b.n - a.n);
}

/** Las especies con ficha vistas dentro del rectángulo de un área protegida. */
export function especiesDeArea(codigo: string): { especie: EspecieEnLista; n: number }[] {
  const salida: { especie: EspecieEnLista; n: number }[] = [];
  for (const e of especiesPorId().values()) {
    const n = lugaresDe(e.id)?.areas.find(([c]) => c === codigo)?.[1];
    if (n) salida.push({ especie: e, n });
  }
  const peso = (e: Especie) => (AMENAZA.has(e.estado?.codigo ?? "") ? 0 : 1);
  return salida.sort((a, b) => peso(a.especie) - peso(b.especie) || b.n - a.n);
}

/** Qué protege a una especie (especies_legal.py): la norma peruana, CITES y el Libro Rojo. */
export interface Proteccion {
  ds?: string;
  norma?: "fauna" | "flora";
  comun?: string;
  lr?: string;
  cites?: string;
}
const legal = legalJson as unknown as {
  consultado: string;
  fuentes: { nombre: string; url: string }[];
  totales: { fauna_ds004: Record<string, number>; flora_ds043: Record<string, number>; libro_rojo: number; cites_fauna: Record<string, number>; cites_flora: Record<string, number> };
  especies: Record<string, Proteccion>;
};
export const legalTotales = legal.totales;
export const legalFuentes = legal.fuentes;
/** La protección de una especie por su nombre científico («Panthera onca»). */
export const proteccionDe = (cientifico: string): Proteccion | null => legal.especies[cientifico.toLowerCase().split(/\s+/).slice(0, 2).join(" ")] ?? null;

/** Lo que quiere decir cada categoría de la Lista Roja, en una frase. */
export const CATEGORIA_UICN: Record<string, string> = {
  CR: "En peligro crítico: el riesgo de que desaparezca en estado silvestre es extremadamente alto.",
  EN: "En peligro: el riesgo de que desaparezca en estado silvestre es muy alto.",
  VU: "Vulnerable: el riesgo de que desaparezca en estado silvestre es alto.",
  NT: "Casi amenazada: todavía no está amenazada, pero está cerca de estarlo.",
  LC: "Preocupación menor: es abundante o está muy extendida; hoy no está amenazada.",
  DD: "Datos insuficientes: no se sabe lo bastante para decir si está amenazada.",
};
