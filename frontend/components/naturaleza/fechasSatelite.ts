/**
 * Las imágenes del visor satelital de Gobserva Naturaleza y la búsqueda de días despejados de un lugar (2026-11-27, el
 * usuario: «¿podemos tener más fechas en los satélites?»). Sólo navegador; nada pide cuenta ni clave.
 *
 *   diaria   NASA GIBS, color real de cada día: VIIRS (NOAA-20, 375 m) desde el 5 de enero de 2018 y MODIS Terra (250 m)
 *            desde el 24 de febrero de 2000. Una pasada por día; con nubes y, en VIIRS, franjas negras donde no pasó.
 *   hls      NASA GIBS, HLS: Sentinel-2 (S30, desde fines de 2015) y Landsat (L30, desde 2013) armonizados, 30 m, el día
 *            que pasó el satélite.
 *   landsat  NASA GIBS, los mosaicos anuales de Landsat (WELD, 30 m) de 1985, 1990 y 2000: sin nubes, para el «antes».
 *
 * buscarFechasClaras: el catálogo de la NASA (CMR, abierto y con CORS) dice qué días pasó cada satélite sobre un punto y
 * con cuánta nube en toda su escena (110 km); eso no dice si el lugar se ve. Por cada mes (o cada año, en la temporada
 * seca) se prueban las escenas con menos nube: se baja la tesela de 30 m del lugar (zoom 11, unos 20 km), se mide qué
 * parte tiene imagen y no es nube ni bruma, y queda la primera que se ve bien. Esa misma tesela es la miniatura.
 */

export type Sensor = "S30" | "L30";
export type Imagen = { tipo: "diaria"; fecha: string } | { tipo: "hls"; fecha: string; sensor: Sensor } | { tipo: "landsat"; anio: number };

export const GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best";
export const PRIMER_DIA = "2000-02-24";
const PRIMER_DIA_VIIRS = "2018-01-05";
/** Los mosaicos anuales de Landsat (WELD) que GIBS tiene para el Perú. */
export const ANIOS_LANDSAT = [1985, 1990, 2000];
export const SENSOR: Record<Sensor, string> = { S30: "Sentinel-2", L30: "Landsat" };

export function urlImagen(i: Imagen): string {
  if (i.tipo === "hls") return `${GIBS}/HLS_${i.sensor}_Nadir_BRDF_Adjusted_Reflectance/default/${i.fecha}/GoogleMapsCompatible_Level12/{z}/{y}/{x}.png`;
  if (i.tipo === "landsat") return `${GIBS}/Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual/default/${i.anio}-12-01/GoogleMapsCompatible_Level12/{z}/{y}/{x}.jpg`;
  return i.fecha >= PRIMER_DIA_VIIRS
    ? `${GIBS}/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/${i.fecha}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`
    : `${GIBS}/MODIS_Terra_CorrectedReflectance_TrueColor/default/${i.fecha}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`;
}

/** Hasta qué zoom tiene píxeles propios cada imagen (más cerca, Leaflet los agranda). */
export const nativo = (i: Imagen) => (i.tipo === "diaria" ? 9 : 12);

export function fechaCorta(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export function mesCorto(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-PE", { month: "short", year: "numeric", timeZone: "UTC" });
}

export function etiquetaImagen(i: Imagen): string {
  if (i.tipo === "hls") return `${fechaCorta(i.fecha)}, ${SENSOR[i.sensor]} (30 m)`;
  if (i.tipo === "landsat") return `${i.anio}, mosaico Landsat (30 m)`;
  return `${fechaCorta(i.fecha)}, ${i.fecha >= PRIMER_DIA_VIIRS ? "VIIRS (375 m)" : "MODIS (250 m)"}`;
}

/** Para las etiquetas de la cortina, que en el celular tienen media pantalla: «1990, Landsat», «19 nov. 2026, Sentinel-2». */
export function etiquetaCorta(i: Imagen): string {
  if (i.tipo === "hls") return `${fechaCorta(i.fecha)}, ${SENSOR[i.sensor]}`;
  if (i.tipo === "landsat") return `${i.anio}, Landsat`;
  return `${fechaCorta(i.fecha)}, ${i.fecha >= PRIMER_DIA_VIIRS ? "VIIRS" : "MODIS"}`;
}

export function mismaImagen(a: Imagen | null, b: Imagen | null): boolean {
  if (!a || !b || a.tipo !== b.tipo) return false;
  if (a.tipo === "landsat") return a.anio === (b as typeof a).anio;
  if (a.tipo === "hls") return a.fecha === (b as typeof a).fecha && a.sensor === (b as typeof a).sensor;
  return a.fecha === (b as typeof a).fecha;
}

/** La tesela (x, y) que cubre un punto a un zoom. */
export function tesela(lon: number, lat: number, z: number): [number, number] {
  const n = 2 ** z;
  const x = Math.floor(((lon + 180) / 360) * n);
  const r = (lat * Math.PI) / 180;
  const y = Math.floor(((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * n);
  return [x, y];
}

/** La tesela de 30 m del lugar (zoom 11): sirve para medir si se ve y de miniatura. */
export function miniatura(lon: number, lat: number, fecha: string, sensor: Sensor): string {
  const [x, y] = tesela(lon, lat, 11);
  return `${GIBS}/HLS_${sensor}_Nadir_BRDF_Adjusted_Reflectance/default/${fecha}/GoogleMapsCompatible_Level12/11/${y}/${x}.png`;
}

export interface FechaClara {
  /** «2026-11» (mes a mes) o «2026» (año a año). */
  clave: string;
  fecha: string;
  sensor: Sensor;
  /** Qué parte de la miniatura se ve, de 0 a 1. */
  nitidez: number;
  miniatura: string;
}

interface Escena {
  fecha: string;
  sensor: Sensor;
  nube: number;
}

/** Las escenas de un satélite sobre el punto (CSV del CMR: liviano; el JSON trae geometrías y pesa veinte veces más). */
async function escenas(sensor: Sensor, lon: number, lat: number, desde: string, hasta: string, senal: AbortSignal): Promise<Escena[]> {
  const url =
    `https://cmr.earthdata.nasa.gov/search/granules.csv?short_name=HLS${sensor}&version=2.0&point=${lon.toFixed(4)},${lat.toFixed(4)}` +
    `&temporal=${desde}T00:00:00Z,${hasta}T23:59:59Z&cloud_cover=0,85&page_size=2000&sort_key=-start_date`;
  const r = await fetch(url, { signal: senal });
  if (!r.ok) throw new Error(`CMR ${r.status}`);
  const lineas = (await r.text()).split("\n").slice(1);
  const salida: Escena[] = [];
  for (const l of lineas) {
    if (!l) continue;
    // Las tres primeras columnas no traen comas; las tres últimas son nube, día o noche y tamaño.
    const fecha = l.split(",", 3)[2]?.slice(0, 10);
    const cola = l.split(",");
    const nube = Number(cola[cola.length - 3]);
    if (fecha && /^\d{4}-\d{2}-\d{2}$/.test(fecha) && Number.isFinite(nube)) salida.push({ fecha, sensor, nube });
  }
  return salida;
}

function cargarImagen(url: string, senal: AbortSignal): Promise<HTMLImageElement | null> {
  return new Promise((resolver) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const fin = (x: HTMLImageElement | null) => {
      senal.removeEventListener("abort", cancelar);
      resolver(x);
    };
    const cancelar = () => {
      img.src = "";
      fin(null);
    };
    senal.addEventListener("abort", cancelar);
    img.onload = () => fin(img);
    img.onerror = () => fin(null);
    img.src = url;
  });
}

/** Qué parte de la tesela se ve: con imagen, sin nube (muy clara) y sin la bruma amarillenta de algunas pasadas. */
async function medirNitidez(url: string, senal: AbortSignal): Promise<number> {
  const img = await cargarImagen(url, senal);
  if (!img) return 0;
  const lado = 48;
  const c = document.createElement("canvas");
  c.width = lado;
  c.height = lado;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) return 0;
  ctx.drawImage(img, 0, 0, lado, lado);
  const d = ctx.getImageData(0, 0, lado, lado).data;
  let bien = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 128) continue;
    const r = d[i], g = d[i + 1], b = d[i + 2];
    if ((r + g + b) / 3 > 170) continue;
    if (r > 170 && b < 150) continue;
    bien++;
  }
  return bien / (lado * lado);
}

/** Corre `tareas` de a `n` a la vez. */
async function enPaquetes<T>(tareas: (() => Promise<T>)[], n: number): Promise<void> {
  let i = 0;
  const trabajador = async () => {
    while (i < tareas.length) {
      const k = i++;
      await tareas[k]();
    }
  };
  await Promise.all(Array.from({ length: Math.min(n, tareas.length) }, trabajador));
}

function restarMeses(iso: string, meses: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - meses, 1);
  return d.toISOString().slice(0, 10);
}

/**
 * Los días despejados de 30 m sobre un punto: uno por mes en los últimos dos años («meses») o uno por año desde 2016,
 * en la temporada seca de junio a octubre («anios»). Avisa con cada hallazgo (`alAvanzar`), del más nuevo al más viejo.
 */
export async function buscarFechasClaras(
  lon: number,
  lat: number,
  modo: "meses" | "anios",
  hasta: string,
  alAvanzar: (resultados: FechaClara[], hechos: number, total: number) => void,
  senal: AbortSignal,
): Promise<FechaClara[]> {
  const desde = modo === "meses" ? restarMeses(hasta, 24) : "2015-11-01";
  const todas = (await Promise.all((["S30", "L30"] as Sensor[]).map((s) => escenas(s, lon, lat, desde, hasta, senal)))).flat();
  // Una escena por día y satélite (dos escenas vecinas pueden cubrir el mismo punto): la de menos nube.
  const unicas = new Map<string, Escena>();
  for (const e of todas) {
    const k = `${e.fecha}|${e.sensor}`;
    const ya = unicas.get(k);
    if (!ya || e.nube < ya.nube) unicas.set(k, e);
  }
  const grupos = new Map<string, Escena[]>();
  for (const e of unicas.values()) {
    const clave = modo === "meses" ? e.fecha.slice(0, 7) : e.fecha.slice(0, 4);
    grupos.set(clave, [...(grupos.get(clave) ?? []), e]);
  }
  const claves = [...grupos.keys()].sort().reverse();
  const resultados: FechaClara[] = [];
  let hechos = 0;
  alAvanzar([], 0, claves.length);
  await enPaquetes(
    claves.map((clave) => async () => {
      if (senal.aborted) return;
      let candidatas = grupos.get(clave)!;
      if (modo === "anios") {
        const secas = candidatas.filter((e) => Number(e.fecha.slice(5, 7)) >= 6 && Number(e.fecha.slice(5, 7)) <= 10);
        if (secas.length) candidatas = secas;
      }
      candidatas = [...candidatas].sort((a, b) => a.nube - b.nube).slice(0, 3);
      let mejor: FechaClara | null = null;
      for (const e of candidatas) {
        const url = miniatura(lon, lat, e.fecha, e.sensor);
        const nitidez = await medirNitidez(url, senal);
        if (senal.aborted) return;
        if (!mejor || nitidez > mejor.nitidez) mejor = { clave, fecha: e.fecha, sensor: e.sensor, nitidez, miniatura: url };
        if (nitidez >= 0.8) break;
      }
      hechos++;
      if (mejor && mejor.nitidez >= 0.5) {
        resultados.push(mejor);
        resultados.sort((a, b) => b.fecha.localeCompare(a.fecha));
      }
      alAvanzar([...resultados], hechos, claves.length);
    }),
    4,
  );
  return resultados;
}

/**
 * Una imagen en la URL del visor, para compartir la vista: «hls-2026-11-19-S30», «landsat-1990», «diaria-2026-11-26».
 * `leerImagen` devuelve null si el texto no es una imagen válida.
 */
export function textoImagen(i: Imagen): string {
  if (i.tipo === "hls") return `hls-${i.fecha}-${i.sensor}`;
  if (i.tipo === "landsat") return `landsat-${i.anio}`;
  return `diaria-${i.fecha}`;
}

export function leerImagen(t: string | null): Imagen | null {
  if (!t) return null;
  let m = /^hls-(\d{4}-\d{2}-\d{2})-(S30|L30)$/.exec(t);
  if (m) return { tipo: "hls", fecha: m[1], sensor: m[2] as Sensor };
  m = /^landsat-(\d{4})$/.exec(t);
  if (m && ANIOS_LANDSAT.includes(Number(m[1]))) return { tipo: "landsat", anio: Number(m[1]) };
  m = /^diaria-(\d{4}-\d{2}-\d{2})$/.exec(t);
  if (m && m[1] >= PRIMER_DIA) return { tipo: "diaria", fecha: m[1] };
  return null;
}

/**
 * La imagen de 30 m más reciente en que el lugar se ve bien (de los últimos seis meses): para el «antes y ahora» de una
 * ficha. Prueba primero las escenas con menos nube, de la más nueva a la más vieja, hasta doce; si ninguna se ve bien,
 * devuelve la que mejor se vio (o null si no hubo ninguna).
 */
export async function ultimaClara(lon: number, lat: number, hasta: string, senal: AbortSignal): Promise<{ fecha: string; sensor: Sensor; nitidez: number } | null> {
  const desde = restarMeses(hasta, 6);
  const todas = (await Promise.all((["S30", "L30"] as Sensor[]).map((s) => escenas(s, lon, lat, desde, hasta, senal)))).flat();
  const candidatas = todas
    .filter((e) => e.nube < 70)
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || a.nube - b.nube)
    .slice(0, 12);
  let mejor: { fecha: string; sensor: Sensor; nitidez: number } | null = null;
  for (const e of candidatas) {
    const nitidez = await medirNitidez(miniatura(lon, lat, e.fecha, e.sensor), senal);
    if (senal.aborted) return null;
    if (!mejor || nitidez > mejor.nitidez) mejor = { fecha: e.fecha, sensor: e.sensor, nitidez };
    if (nitidez >= 0.8) return mejor;
  }
  return mejor && mejor.nitidez >= 0.4 ? mejor : null;
}
