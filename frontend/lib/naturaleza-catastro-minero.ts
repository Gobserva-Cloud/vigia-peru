/**
 * Una concesión minera del catastro del INGEMMET, por su código (Gobserva Naturaleza, 2026-11-30; el usuario: «al dar clic
 * a esto quisiera un "Ver ficha de concesión" y ver toda la info… y una vista de mapa evolucionada desde donde tengamos
 * data»). Sirve al servidor (la ficha se intenta armar allí) y al navegador (si el INGEMMET no le respondió al servidor, la
 * ficha lo pregunta como script, igual que el mapa).
 *
 * Privacidad: sólo se piden los campos de abajo. El nombre de la concesión (CONCESION, que muchas veces es el de una
 * persona), el titular (TIT_CONCES), su dirección (DIRECCION) y las observaciones libres (OBSERV) nunca se piden.
 */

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

/** Un código de derecho minero: nueve a doce cifras (a veces con una letra al final). */
export const codigoValido = (c: string) => /^[0-9]{6,12}[A-Z]?$/i.test(c);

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

/** «10:57» y «2025-10-07» → «7 de octubre de 2025, a las 10:57». */
export function fechaLarga(iso: string, hora?: string | null): string {
  const t = new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-PE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return hora ? `${t}, a las ${hora}` : t;
}
