/**
 * Una concesión minera del catastro del INGEMMET, por su código (Gobserva Naturaleza, 2026-11-30; el usuario: «al dar clic
 * a esto quisiera un "Ver ficha de concesión" y ver toda la info… y una vista de mapa evolucionada desde donde tengamos
 * data»). Sirve al servidor (la ficha se intenta armar allí) y al navegador (si el INGEMMET no le respondió al servidor, la
 * ficha lo pregunta como script, igual que el mapa).
 *
 * Las consultas desde el navegador (consultar*) van como script (JSONP, lib/jsonp.ts): el servidor del INGEMMET no deja
 * leerse desde otro sitio.
 *
 * Privacidad: sólo se piden los campos de abajo. El nombre de la concesión (CONCESION, que muchas veces es el de una
 * persona), el titular (TIT_CONCES), su dirección (DIRECCION) y las observaciones libres (OBSERV) nunca se piden.
 */
import { jsonp } from "@/lib/jsonp";

export const CATASTRO_MINERO = "https://geocatmin.ingemmet.gob.pe/arcgis/rest/services/SERV_CATASTRO_MINERO_WGS84/MapServer/0";
export const VISOR_INGEMMET = "https://geocatmin.ingemmet.gob.pe/geocatmin/";

/** Los campos que se piden: ninguno con nombres de personas. */
export const CAMPOS_CONCESION = [
  "CODIGOU",
  "FEC_DENU",
  "HOR_DENU",
  "HECTAGIS",
  "HASDATUM",
  "ESTADO",
  "D_ESTADO",
  "LEYENDA",
  "ESTADO_MINEM",
  "CARTA",
  "ZONA",
  "DEMAGIS",
  "DEPA",
  "PROVI",
  "DISTRI",
  "RESOL_EXTI",
  "FECHA_RESOL_EXTI",
  "CALIFICA",
  "SUSTANCIA",
  "FECHA_ACTUALIZACION",
].join(",");

export interface ConcesionFicha {
  codigo: string;
  /** «TITULADO», «TRAMITE», «EXTINGUIDO»: la leyenda del catastro. */
  leyenda: string;
  /** El estado en palabras del INGEMMET («D.M. en Trámite D.L. 708»). */
  tipoEstado: string | null;
  /** El día del pedido (ISO, hora de Lima) y la hora. */
  pedido: string | null;
  hora: string | null;
  ha: number;
  /** «M» metálica, «N» no metálica. */
  sustancia: string | null;
  carta: string | null;
  zona: string | null;
  ubigeo: string | null;
  departamento: string | null;
  provincia: string | null;
  distrito: string | null;
  /** La resolución que la extinguió, si la hay. */
  extincion: { resolucion: string | null; fecha: string | null } | null;
  calificacion: string | null;
  /** Cuándo el INGEMMET actualizó este registro. */
  actualizado: string | null;
  /** Los anillos del límite, en [lon, lat]. */
  anillos: [number, number][][];
}

/** Un código de derecho minero: nueve a doce cifras, a veces con una letra y una o dos cifras al final («580004421P2»). */
export const codigoValido = (c: string) => /^[0-9]{6,12}(?:[A-Z][0-9]{0,2})?$/i.test(c);

export function urlConcesion(codigo: string, callback?: string): string {
  const q = new URLSearchParams({
    where: `CODIGOU='${codigo.replace(/[^0-9A-Za-z]/g, "")}'`,
    outFields: CAMPOS_CONCESION,
    returnGeometry: "true",
    outSR: "4326",
    geometryPrecision: "5",
    f: "json",
  });
  if (callback) q.set("callback", callback);
  return `${CATASTRO_MINERO}/query?${q.toString()}`;
}

/** Un instante del catastro (milisegundos, medianoche de Lima) como día ISO en Lima. */
function dia(ms: unknown): string | null {
  if (typeof ms !== "number" || !Number.isFinite(ms) || ms <= 0) return null;
  const d = new Date(ms - 5 * 3600_000).toISOString().slice(0, 10);
  return d > "1900" ? d : null;
}

const texto = (v: unknown) => {
  const s = typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim();
  return s && s.toLowerCase() !== "null" ? s : null;
};

export function leerConcesion(f: { attributes: Record<string, unknown>; geometry?: { rings?: number[][][] } }): ConcesionFicha {
  const a = f.attributes;
  const resol = texto(a.RESOL_EXTI);
  const fechaResol = dia(a.FECHA_RESOL_EXTI);
  return {
    codigo: texto(a.CODIGOU) ?? "",
    leyenda: (texto(a.LEYENDA) ?? "").toUpperCase(),
    tipoEstado: texto(a.D_ESTADO),
    pedido: dia(a.FEC_DENU),
    hora: texto(a.HOR_DENU),
    ha: Number(a.HECTAGIS) || Number(a.HASDATUM) || 0,
    sustancia: texto(a.SUSTANCIA),
    carta: texto(a.CARTA),
    zona: texto(a.ZONA),
    ubigeo: texto(a.DEMAGIS),
    departamento: texto(a.DEPA),
    provincia: texto(a.PROVI),
    distrito: texto(a.DISTRI),
    extincion: resol || fechaResol ? { resolucion: resol, fecha: fechaResol } : null,
    calificacion: texto(a.CALIFICA),
    actualizado: dia(a.FECHA_ACTUALIZACION),
    anillos: (f.geometry?.rings ?? []).map((r) => r.map((p) => [p[0], p[1]] as [number, number])),
  };
}

/** El estado en palabras: «Concesión titulada», «Petitorio en trámite», «Concesión extinguida». */
export function estadoConcesion(leyenda: string): { texto: string; tono: "acento" | "oro" | "neutro" } {
  if (/TITUL/i.test(leyenda)) return { texto: "Concesión titulada", tono: "oro" };
  if (/TR[AÁ]MITE/i.test(leyenda)) return { texto: "Petitorio en trámite", tono: "acento" };
  if (/EXTIN/i.test(leyenda)) return { texto: "Concesión extinguida", tono: "neutro" };
  return { texto: leyenda ? leyenda.charAt(0) + leyenda.slice(1).toLowerCase() : "Concesión", tono: "neutro" };
}

export const sustanciaTexto = (s: string | null) => (s === "M" ? "metálica" : s === "N" ? "no metálica" : "sustancia sin dato");

/** El centro de la caja del límite (para el visor y para preguntar qué hay alrededor). */
export function centroConcesion(c: ConcesionFicha): [number, number] | null {
  const pts = c.anillos.flat();
  if (!pts.length) return null;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

/** Una concesión en la lista de un distrito: sólo lo que hace falta para ordenarla y llevar a su ficha. */
export interface ConcesionEnLista {
  codigo: string;
  leyenda: string;
  ha: number;
  pedido: string | null;
  sustancia: string | null;
}

/** Las concesiones de un distrito (por su ubigeo), de la más nueva a la más vieja; hasta 2 000, el tope del catastro. */
export function urlConcesionesLugar(ubigeo: string, callback?: string): string {
  const q = new URLSearchParams({
    // El catastro anota todos los distritos que toca una concesión, separados por «;»: se busca el ubigeo adentro.
    where: `DEMAGIS LIKE '%${ubigeo.replace(/\D/g, "").slice(0, 6)}%'`,
    outFields: "CODIGOU,LEYENDA,HECTAGIS,FEC_DENU,SUSTANCIA",
    // Sin resultRecordCount: este servicio no acepta paginar («Pagination is not supported»); devuelve hasta 2 000.
    orderByFields: "FEC_DENU DESC",
    returnGeometry: "false",
    f: "json",
  });
  if (callback) q.set("callback", callback);
  return `${CATASTRO_MINERO}/query?${q.toString()}`;
}

export function leerEnLista(a: Record<string, unknown>): ConcesionEnLista {
  return { codigo: texto(a.CODIGOU) ?? "", leyenda: (texto(a.LEYENDA) ?? "").toUpperCase(), ha: Number(a.HECTAGIS) || 0, pedido: dia(a.FEC_DENU), sustancia: texto(a.SUSTANCIA) };
}

type Respuesta = { features?: { attributes: Record<string, unknown>; geometry?: { rings?: number[][][] } }[]; error?: unknown };

/** Lo que cubre un punto del mapa: lo mínimo para el globo (estado, sustancia, hectáreas, año del pedido) y el código. */
export interface ConcesionEnPunto {
  codigo: string | null;
  estado: string;
  /** «M» metálica, «N» no metálica. */
  sustancia: string | null;
  ha: number;
  anio: number | null;
}

/** Las concesiones que cubren un punto (tocar el mapa de minería). */
export async function consultarCatastro(lon: number, lat: number): Promise<ConcesionEnPunto[]> {
  const d = await jsonp<Respuesta>(
    (cb) =>
      `${CATASTRO_MINERO}/query?geometry=${lon.toFixed(5)},${lat.toFixed(5)}&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=CODIGOU,LEYENDA,SUSTANCIA,HECTAGIS,FEC_DENU&returnGeometry=false&f=json&callback=${cb}`,
    15_000,
  );
  return (d.features ?? []).map(({ attributes: a }) => {
    const pedido = dia(a.FEC_DENU);
    return { codigo: texto(a.CODIGOU), estado: texto(a.LEYENDA) ?? "", sustancia: texto(a.SUSTANCIA), ha: Number(a.HECTAGIS) || 0, anio: pedido ? Number(pedido.slice(0, 4)) : null };
  });
}

/** Una concesión por su código, con su límite. null si el código no existe. */
export async function consultarConcesion(codigo: string): Promise<ConcesionFicha | null> {
  const d = await jsonp<Respuesta>((cb) => urlConcesion(codigo, cb));
  const f = d.features?.[0];
  return f ? leerConcesion(f) : null;
}

/** Las concesiones de un distrito, de la más nueva a la más vieja. */
export async function consultarConcesionesLugar(ubigeo: string): Promise<ConcesionEnLista[]> {
  const d = await jsonp<Respuesta>((cb) => urlConcesionesLugar(ubigeo, cb), 25_000);
  if (d.error || !Array.isArray(d.features)) throw new Error("el catastro no respondió");
  return d.features.map((f) => leerEnLista(f.attributes)).filter((x) => x.codigo);
}

/**
 * El centro de cada concesión de una lista de códigos (para ponerlas en el mapa del Perú), de a 80 por pedido y hasta
 * `tope` códigos. El límite se pide simplificado: sólo hace falta su caja.
 */
export async function consultarCentros(codigos: string[], tope = 400): Promise<Record<string, [number, number]>> {
  const lista = codigos.slice(0, tope).map((c) => c.replace(/[^0-9A-Za-z]/g, "")).filter(Boolean);
  const salida: Record<string, [number, number]> = {};
  for (let i = 0; i < lista.length; i += 80) {
    const tramo = lista.slice(i, i + 80);
    const q = new URLSearchParams({ where: `CODIGOU IN (${tramo.map((c) => `'${c}'`).join(",")})`, outFields: "CODIGOU", returnGeometry: "true", outSR: "4326", maxAllowableOffset: "0.01", geometryPrecision: "3", f: "json" });
    const d = await jsonp<Respuesta>((cb) => `${CATASTRO_MINERO}/query?${q.toString()}&callback=${cb}`, 25_000);
    for (const f of d.features ?? []) {
      const pts = (f.geometry?.rings ?? []).flat();
      if (!pts.length) continue;
      const xs = pts.map((p) => p[0]);
      const ys = pts.map((p) => p[1]);
      salida[String(f.attributes.CODIGOU ?? "").trim()] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    }
  }
  return salida;
}

/** Una concesión con su forma, para dibujar todas las de un titular. */
export interface ConcesionConForma {
  codigo: string;
  leyenda: string;
  ha: number;
  pedido: string | null;
  anillos: [number, number][][];
}

/**
 * Las formas de una lista de concesiones (todas las de un titular o una familia), de a 80 por pedido y hasta `tope`
 * códigos, simplificadas a unos 100 m: alcanza para verlas en el mapa. `alAvanzar` recibe lo que va llegando.
 */
export async function consultarFormas(codigos: string[], tope = 400, alAvanzar?: (hasta: ConcesionConForma[]) => void): Promise<ConcesionConForma[]> {
  const lista = [...new Set(codigos.slice(0, tope).map((c) => c.replace(/[^0-9A-Za-z]/g, "")).filter(Boolean))];
  const salida: ConcesionConForma[] = [];
  for (let i = 0; i < lista.length; i += 80) {
    const tramo = lista.slice(i, i + 80);
    const q = new URLSearchParams({ where: `CODIGOU IN (${tramo.map((c) => `'${c}'`).join(",")})`, outFields: "CODIGOU,LEYENDA,HECTAGIS,FEC_DENU", returnGeometry: "true", outSR: "4326", maxAllowableOffset: "0.001", geometryPrecision: "4", f: "json" });
    const d = await jsonp<Respuesta>((cb) => `${CATASTRO_MINERO}/query?${q.toString()}&callback=${cb}`, 30_000);
    for (const f of d.features ?? []) {
      const v = leerVecina(f.attributes);
      if (!v.codigo) continue;
      salida.push({ ...v, anillos: (f.geometry?.rings ?? []).map((r) => r.map((p) => [p[0], p[1]] as [number, number])) });
    }
    alAvanzar?.([...salida]);
  }
  return salida;
}

/** Una concesión vecina: la que toca o se superpone con el límite de otra, o una que está cerca. */
export interface ConcesionVecina {
  codigo: string;
  leyenda: string;
  ha: number;
  pedido: string | null;
}

const leerVecina = (a: Record<string, unknown>): ConcesionVecina => ({ codigo: texto(a.CODIGOU) ?? "", leyenda: (texto(a.LEYENDA) ?? "").toUpperCase(), ha: Number(a.HECTAGIS) || 0, pedido: dia(a.FEC_DENU) });

/** Las concesiones que tocan o se superponen con un límite (sin contarla a ella misma). */
export async function consultarVecinas(anillos: [number, number][][], codigo: string): Promise<ConcesionVecina[]> {
  const q = new URLSearchParams({
    geometry: JSON.stringify({ rings: anillos, spatialReference: { wkid: 4326 } }),
    geometryType: "esriGeometryPolygon",
    inSR: "4326",
    spatialRel: "esriSpatialRelIntersects",
    outFields: "CODIGOU,LEYENDA,HECTAGIS,FEC_DENU",
    returnGeometry: "false",
    f: "json",
  });
  const d = await jsonp<Respuesta>((cb) => `${CATASTRO_MINERO}/query?${q.toString()}&callback=${cb}`, 25_000);
  return (d.features ?? []).map((f) => leerVecina(f.attributes)).filter((x) => x.codigo && x.codigo !== codigo);
}

/**
 * Lo que hay alrededor de un límite: las concesiones a `km` kilómetros (una caja en grados, aproximada) y, de ellas, las
 * pedidas desde `desde` (ISO).
 */
export async function consultarCerca(anillos: [number, number][][], km: number, desde: string): Promise<{ todas: ConcesionVecina[]; nuevas: ConcesionVecina[] }> {
  const pts = anillos.flat();
  const g = km / 111;
  const caja = { xmin: Math.min(...pts.map((p) => p[0])) - g, ymin: Math.min(...pts.map((p) => p[1])) - g, xmax: Math.max(...pts.map((p) => p[0])) + g, ymax: Math.max(...pts.map((p) => p[1])) + g, spatialReference: { wkid: 4326 } };
  const base = { geometry: JSON.stringify(caja), geometryType: "esriGeometryEnvelope", inSR: "4326", spatialRel: "esriSpatialRelIntersects", outFields: "CODIGOU,LEYENDA,HECTAGIS,FEC_DENU", returnGeometry: "false", f: "json" };
  const pedir = (where: string) => jsonp<Respuesta>((cb) => `${CATASTRO_MINERO}/query?${new URLSearchParams({ ...base, where }).toString()}&callback=${cb}`, 25_000);
  const [todas, nuevas] = await Promise.all([pedir("1=1"), pedir(`FEC_DENU >= DATE '${desde.slice(0, 10)}'`)]);
  return { todas: (todas.features ?? []).map((f) => leerVecina(f.attributes)), nuevas: (nuevas.features ?? []).map((f) => leerVecina(f.attributes)) };
}
