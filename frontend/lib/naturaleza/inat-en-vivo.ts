/**
 * Lo que una ficha de especie pide en vivo, desde el navegador, cuando no está preparado de antemano (Gobserva
 * Naturaleza, 2026-12-01; el usuario: «quiero tener una ficha por especie»: son unas 19 000 y preparar todas tomaría más de
 * un día de consultas). iNaturalist y Wikimedia Commons abren su API a otros sitios (CORS) y sin clave. Cada consulta se
 * hace una vez por página (memoria) y un error no se guarda. Mismas reglas que los scripts: fotos y sonidos sólo con
 * licencia CC0, CC BY o CC BY-SA, revisadas una por una; nunca quién registró una observación, sólo el crédito de la foto.
 */

const API = "https://api.inaturalist.org/v1";
const LIBRES: Record<string, string> = { cc0: "CC0", "cc-by": "CC BY", "cc-by-sa": "CC BY-SA" };
const PERU = 7513;
/** El número de cada departamento en iNaturalist (sus «lugares»), por su ubigeo. */
export const LUGAR_INAT: Record<string, number> = {
  "01": 11527, "02": 11528, "03": 11529, "04": 13159, "05": 13161, "06": 8223, "07": 13162, "08": 13164, "09": 11535, "10": 13165, "11": 13166, "12": 13167, "13": 13168,
  "14": 11536, "15": 9856, "16": 8321, "17": 8209, "18": 11537, "19": 11538, "20": 13169, "21": 13170, "22": 13171, "23": 11539, "24": 11540, "25": 13172,
};
const UBIGEO_DE = Object.fromEntries(Object.entries(LUGAR_INAT).map(([u, p]) => [p, u])) as Record<number, string>;

const memoria = new Map<string, Promise<unknown>>();
function pedir<T>(url: string): Promise<T> {
  let p = memoria.get(url) as Promise<T> | undefined;
  if (!p) {
    p = fetch(url).then((r) => (r.ok ? (r.json() as Promise<T>) : Promise.reject(new Error(String(r.status)))));
    memoria.set(url, p);
    p.catch(() => memoria.delete(url));
  }
  return p;
}
const limpio = (h: string) => h.replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
const autorDe = (atribucion: string | undefined) => (atribucion ?? "").replace(/^\(c\)\s*/i, "").split(",")[0].trim() || null;

/** El resumen de Wikipedia en español (vía iNaturalist), recortado como en las fichas preparadas. */
export async function resumenEnVivo(id: number): Promise<{ texto: string | null; wikipedia: string | null }> {
  const d = await pedir<{ results: { wikipedia_summary?: string; wikipedia_url?: string }[] }>(`${API}/taxa/${id}?locale=es`);
  const t = d.results?.[0];
  let texto = t?.wikipedia_summary ? limpio(t.wikipedia_summary) : null;
  if (texto && texto.length > 320) {
    const corte = texto.slice(0, 320).replace(/\.\s[^.]*$/, ".");
    texto = corte.length > 120 ? corte : `${texto.slice(0, 317).replace(/\s\S*$/, "")}…`;
  }
  return { texto, wikipedia: t?.wikipedia_url ?? null };
}

export interface FotoEnVivo {
  m: string;
  g: string;
  a: string | null;
  l: string;
  u: string;
}

/** Hasta 8 fotos con licencia libre de observaciones confirmadas en el Perú, de las más votadas. */
export async function fotosEnVivo(id: number): Promise<FotoEnVivo[]> {
  const d = await pedir<{ results: { photos?: { id: number; url?: string; license_code?: string; attribution?: string }[] }[] }>(
    `${API}/observations?taxon_id=${id}&place_id=${PERU}&photo_license=cc-by,cc0,cc-by-sa&quality_grade=research&order_by=votes&photos=true&per_page=20`,
  );
  const fotos: FotoEnVivo[] = [];
  for (const o of d.results ?? []) {
    const f = o.photos?.[0];
    const lic = (f?.license_code ?? "").toLowerCase();
    if (!f?.url || !LIBRES[lic]) continue;
    fotos.push({ m: f.url.replace(/\/square\./, "/medium."), g: f.url.replace(/\/square\./, "/large."), a: autorDe(f.attribution), l: LIBRES[lic], u: `https://www.inaturalist.org/photos/${f.id}` });
    if (fotos.length >= 8) break;
  }
  return fotos;
}

/** El canto o la llamada con licencia libre más votado (del Perú si hay; si no, de cualquier país). */
export async function sonidoEnVivo(id: number): Promise<{ url: string; a: string | null; l: string; u: string; peru: boolean } | null> {
  for (const lugar of [PERU, null]) {
    const d = await pedir<{ results: { id: number; sounds?: { file_url?: string; license_code?: string; attribution?: string }[] }[] }>(
      `${API}/observations?taxon_id=${id}&sounds=true&sound_license=cc-by,cc0,cc-by-sa&quality_grade=research&order_by=votes&per_page=5${lugar ? `&place_id=${lugar}` : ""}`,
    );
    for (const o of d.results ?? [])
      for (const s of o.sounds ?? []) {
        const lic = (s.license_code ?? "").toLowerCase();
        if (s.file_url && LIBRES[lic]) return { url: s.file_url, a: autorDe(s.attribution), l: LIBRES[lic], u: `https://www.inaturalist.org/observations/${o.id}`, peru: !!lugar };
      }
  }
  return null;
}

/** Láminas antiguas de Wikimedia Commons (la categoría «<especie> (illustrations)»), de dominio público o abiertas. */
export async function laminasEnVivo(cientifico: string): Promise<{ m: string; a: string; l: string; t: string; anio: number | null; u: string }[]> {
  const q = new URLSearchParams({
    action: "query", generator: "categorymembers", gcmtitle: `Category:${cientifico} (illustrations)`, gcmtype: "file", gcmlimit: "6",
    prop: "imageinfo", iiprop: "url|mime|extmetadata", iiurlwidth: "500", iiextmetadatafilter: "Artist|LicenseShortName|DateTimeOriginal|ObjectName",
    format: "json", formatversion: "2", origin: "*",
  });
  type Pagina = { title: string; imageinfo?: { mime?: string; thumburl?: string; descriptionurl?: string; extmetadata?: Record<string, { value?: string }> }[] };
  const d = await pedir<{ query?: { pages?: Pagina[] } }>(`https://commons.wikimedia.org/w/api.php?${q}`);
  const salida = [];
  for (const p of d.query?.pages ?? []) {
    const ii = p.imageinfo?.[0];
    const meta = ii?.extmetadata ?? {};
    const lic = meta.LicenseShortName?.value ?? "";
    if (!ii?.thumburl || !/image\/(jpeg|png)/.test(ii.mime ?? "") || !/public domain|^pd|cc0|^cc[ -]by|no restrictions/i.test(lic) || /\bnc\b|\bnd\b/i.test(lic)) continue;
    const anio = /1[5-9]\d\d/.exec(limpio(meta.DateTimeOriginal?.value ?? ""));
    salida.push({
      m: ii.thumburl.split("?")[0],
      a: limpio(meta.Artist?.value ?? "").replace(/(Unknown author)+/g, "Autor desconocido") || "Autor desconocido",
      l: /public domain|^pd|no restrictions/i.test(lic) ? "Dominio público" : lic,
      t: limpio(meta.ObjectName?.value ?? "") || p.title.replace(/^File:|\.\w+$/g, ""),
      anio: anio ? Number(anio[0]) : null,
      u: ii.descriptionurl ?? "",
    });
    if (salida.length >= 3) break;
  }
  return salida;
}

export interface LugaresEnVivo {
  total: number;
  leidas: number;
  /** [lon, lat, registros] en cuadros de 0,1°. */
  celdas: [number, number, number][];
  departamentos: [string, number][];
  meses: number[];
}

/** Dónde y cuándo: sus 200 observaciones confirmadas más recientes en el Perú (lugar redondeado a 0,1°; nunca quién). */
export async function lugaresEnVivo(id: number): Promise<LugaresEnVivo> {
  const d = await pedir<{ total_results: number; results: { location?: string; observed_on?: string; place_ids?: number[] }[] }>(
    `${API}/observations?taxon_id=${id}&place_id=${PERU}&quality_grade=research&per_page=200&order_by=observed_on&fields=(location:!t,observed_on:!t,place_ids:!t)`,
  );
  const celdas = new Map<string, number>();
  const deps = new Map<string, number>();
  const meses = Array(12).fill(0) as number[];
  let leidas = 0;
  for (const o of d.results ?? []) {
    if (o.location) {
      const [lat, lon] = o.location.split(",").map(Number);
      const k = `${Math.round(lon * 10) / 10},${Math.round(lat * 10) / 10}`;
      celdas.set(k, (celdas.get(k) ?? 0) + 1);
      leidas++;
    }
    const u = (o.place_ids ?? []).map((p) => UBIGEO_DE[p]).find(Boolean);
    if (u) deps.set(u, (deps.get(u) ?? 0) + 1);
    const m = Number((o.observed_on ?? "").slice(5, 7));
    if (m >= 1 && m <= 12) meses[m - 1]++;
  }
  return {
    total: d.total_results ?? 0,
    leidas,
    celdas: [...celdas.entries()].map(([k, n]) => [...k.split(",").map(Number), n] as [number, number, number]),
    departamentos: [...deps.entries()].sort((a, b) => b[1] - a[1]),
    meses,
  };
}
