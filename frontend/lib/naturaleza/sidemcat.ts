/**
 * El expediente de un derecho minero en el SIDEMCAT del INGEMMET (Gobserva Naturaleza, 2026-12-01): la API pública de
 * sus Servicios Digitales (sin captcha, sin cuenta, abierta a otros sitios: Access-Control-Allow-Origin *). Se pide desde
 * el navegador: su certificado no trae la cadena completa y el servidor de Gobserva no logra conectarse.
 *
 *   expediente    situación, estado, tipo y dónde está el expediente («DCM - UNIDAD LEGAL desde el 25/08/2026»)
 *   resoluciones  número, decisión, fecha, notificación y publicación
 *   vigencia      lo que debe y lo que pagó cada año por derecho de vigencia
 *
 * Privacidad: sólo se leen esos campos. El nombre del titular y su domicilio (GetEncabezado, el PDF) no se piden aquí;
 * el PDF oficial se enlaza, no se copia.
 */

const API = "https://digital.ingemmet.gob.pe/serviciosdigitales/services/api";
export const SIDEMCAT_FICHA = (codigo: string) => `https://digital.ingemmet.gob.pe/serviciosdigitales/app/sidemcat/consulta/detalle;codDm=${encodeURIComponent(codigo)}`;
export const SIDEMCAT_PDF = (codigo: string) => `${API}/Consulta/GetReportePDF/${encodeURIComponent(codigo)}/false`;
export const SIDEMCAT_PDF_VIGENCIA = (codigo: string) => `${API}/DerechoVigencia/GetReportePDF/${encodeURIComponent(codigo)}/false`;

export interface Expediente {
  situacion: string | null;
  estado: string | null;
  tipo: string | null;
  /** La unidad donde está el expediente y desde cuándo (ISO). */
  unidad: string | null;
  desde: string | null;
}
export interface Resolucion {
  numero: string;
  decision: string;
  fecha: string | null;
  notificacion: string | null;
  publicacion: string | null;
}
export interface Vigencia {
  anio: number;
  calificacion: string | null;
  deuda: string | null;
  pagado: string | null;
  saldo: string | null;
  /** El saldo en número, para saber si debe (en la moneda que diga). */
  saldoNumero: number;
}

const iso = (dmy: string | null | undefined) => {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(dmy ?? "");
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
};
const limpio = (s: unknown) => (typeof s === "string" ? s.replace(/\s+/g, " ").trim() || null : null);

// Cada consulta una sola vez por página: la ficha las lanza apenas abre (precargar), en paralelo con el catastro, y el
// bloque del expediente las recoge ya resueltas. Un error no queda guardado: se puede volver a preguntar.
const memoria = new Map<string, Promise<unknown[]>>();

function pedir<T>(ruta: string): Promise<T[]> {
  const guardada = memoria.get(ruta);
  if (guardada) return guardada as Promise<T[]>;
  const p = fetch(`${API}/${ruta}`, { headers: { accept: "application/json" } })
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((d: { data?: { resultado?: T[] } }) => d.data?.resultado ?? []);
  memoria.set(ruta, p);
  p.catch(() => memoria.delete(ruta));
  return p;
}

/** Lanza las tres consultas del expediente sin esperar su respuesta (los errores los ve quien las use). */
export function precargarExpediente(codigo: string): void {
  for (const f of [expediente, resoluciones, vigencia]) f(codigo).catch(() => undefined);
}

export async function expediente(codigo: string): Promise<Expediente | null> {
  const [x] = await pedir<Record<string, string | null>>(`Consulta/GetConsultaDm/2/${encodeURIComponent(codigo)}`);
  if (!x) return null;
  const m = /^(.*?)\s+desde el\s+(\d{2}\/\d{2}\/\d{4})/.exec(x.ubicacion ?? "");
  return { situacion: limpio(x.seDesSit), estado: limpio(x.estado), tipo: limpio(x.teDesTip), unidad: m ? m[1] : limpio(x.ubicacion), desde: m ? iso(m[2]) : null };
}

export async function resoluciones(codigo: string): Promise<Resolucion[]> {
  const l = await pedir<Record<string, string | null>>(`Consulta/GetConsultaResolucionesDm/${encodeURIComponent(codigo)}`);
  return l
    .map((x) => ({ numero: limpio(x.nroResolucion) ?? "", decision: limpio(x.reDesRes) ?? "", fecha: iso(x.fResolucion), notificacion: iso(x.fNotificacion), publicacion: iso(x.fPublicacion) }))
    .sort((a, b) => (b.fecha ?? "").localeCompare(a.fecha ?? ""));
}

export async function vigencia(codigo: string): Promise<Vigencia[]> {
  const l = await pedir<Record<string, string | null>>(`Consulta/GetVigencia/${encodeURIComponent(codigo)}`);
  return l
    .map((x) => {
      const saldo = limpio(x.saldo);
      return { anio: Number(x.dvAnoeje) || 0, calificacion: limpio(x.dvCalifi), deuda: limpio(x.dvDeudol), pagado: limpio(x.dvPagdol), saldo, saldoNumero: Number((saldo ?? "").replace(/[^\d.]/g, "")) || 0 };
    })
    .filter((x) => x.anio)
    .sort((a, b) => b.anio - a.anio);
}

/** Qué quiere decir la calificación con que se paga la vigencia. */
export const CALIFICACION: Record<string, string> = {
  PPM: "pequeño productor minero",
  PMA: "productor minero artesanal",
  RG: "régimen general",
};
