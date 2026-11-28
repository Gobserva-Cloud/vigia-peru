/**
 * «Qué hay aquí» (Gobserva Naturaleza, 2026-11-28, el usuario sobre el satélite: «no me da mucha información»): todo lo
 * que el sitio sabe de un punto del mapa. La región y el distrito con alertas donde cae, el área protegida que lo contiene
 * (o la más cercana), los focos de calor y los sitios de minería ilegal a 25 km, y las especies registradas cerca. Lo
 * sirve /satelite/aqui (el visor lo pide al mover el mapa) y lo usa el MCP. Sólo servidor.
 */
import "server-only";
import poligonosJson from "@/data/naturaleza/anp_poligonos.json";
import mapaJson from "@/data/naturaleza/regiones_mapa.json";
import siluetaJson from "@/data/naturaleza/silueta.json";
import { alertas } from "./naturaleza-datos";
import { especiesPorId, lugaresDe } from "./naturaleza-especies";
import { enCaja, enForma, type Forma } from "./naturaleza-geo";
import { mineria } from "./naturaleza-mineria";
import { regiones } from "./naturaleza-regiones";
import { anp, incendios } from "./naturaleza-resumen";

const silueta = siluetaJson as unknown as { oeste: number; norte: number; escala: number };
const mapa = mapaJson as unknown as { regiones: Record<string, { camino: string; caja: [number, number, number, number] }> };
const RADIO_KM = 25;

/** Los polígonos de cada departamento, de su camino SVG de vuelta a longitud y latitud. */
let poligonos: { ubigeo: string; caja: [number, number, number, number]; anillos: [number, number][][] }[] | null = null;
function departamentos() {
  if (poligonos) return poligonos;
  poligonos = Object.entries(mapa.regiones).map(([ubigeo, r]) => ({
    ubigeo,
    caja: r.caja,
    anillos: r.camino
      .split("M")
      .filter(Boolean)
      .map((parte) =>
        parte
          .replace(/Z/g, "")
          .split("L")
          .map((p) => p.trim().split(/\s+/).map(Number))
          .filter((p) => p.length === 2 && p.every(Number.isFinite))
          .map(([x, y]): [number, number] => [x / silueta.escala + silueta.oeste, silueta.norte - y / silueta.escala]),
      ),
  }));
  return poligonos;
}

function dentro(lon: number, lat: number, anillo: [number, number][]): boolean {
  let d = false;
  for (let i = 0, j = anillo.length - 1; i < anillo.length; j = i++) {
    const [xi, yi] = anillo[i];
    const [xj, yj] = anillo[j];
    if (yi > lat !== yj > lat && lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi) d = !d;
  }
  return d;
}

/** Kilómetros entre dos puntos (lo bastante exacto a esta escala). */
export function km(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const kx = 111.32 * Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180));
  return Math.hypot((lon2 - lon1) * kx, (lat2 - lat1) * 110.57);
}

const limites = (poligonosJson as unknown as { areas: Record<string, Forma> }).areas;
/** El área protegida que contiene el punto: el rectángulo descarta rápido y el límite (simplificado a unos 220 m) decide. La más chica, si hay varias. */
export const areaProtegidaEn = (lon: number, lat: number) =>
  anp.areas
    .filter((a) => enCaja(lon, lat, a.bbox) && limites[a.codigo] && enForma(lon, lat, limites[a.codigo]))
    .sort((a, b) => a.hectareas - b.hectareas)[0] ?? null;
const RUMBOS = ["norte", "noreste", "este", "sureste", "sur", "suroeste", "oeste", "noroeste"];
const rumbo = (lon1: number, lat1: number, lon2: number, lat2: number) => RUMBOS[Math.round(((Math.atan2(lon2 - lon1, lat2 - lat1) * 180) / Math.PI + 360) / 45) % 8];

export interface Aqui {
  lon: number;
  lat: number;
  enPeru: boolean;
  region: { ubigeo: string; nombre: string; alertas: number; puestoAlertas: number | null; mineriaHa: number; focos7d: number; areas: number } | null;
  distrito: { ubigeo: string; nombre: string; provincia: string | null; alertas: number; ultima: number; puesto: number } | null;
  area: { codigo: string; nombre: string; categoria: string; hectareas: number; perdidaHa: number | null; perdidaAnio: number | null; sitiosMineria: number } | null;
  areaCercana: { codigo: string; nombre: string; km: number; hacia: string } | null;
  focos: { n: number; masCercanoKm: number | null; ultimo: string | null };
  mineria: { sitios: number; activos: number; masCercano: { lugar: string | null; tipo: string; estado: string; km: number } | null; zona: { provincia: string; ha: number; km: number } | null };
  especies: { id: number; nombre: string; cientifico: string; estado: string | null; amenazada: boolean; foto: string; n: number }[];
  /** Lo anterior en una frase. */
  frase: string;
}

export function aqui(lon: number, lat: number): Aqui {
  const dep = departamentos().find((d) => enCaja(lon, lat, d.caja) && d.anillos.some((a) => dentro(lon, lat, a))) ?? null;
  const r = dep ? regiones().find((x) => x.ubigeo === dep.ubigeo) ?? null : null;

  // El distrito con alertas donde cae: entre los que lo tienen en su caja, el de centro más cercano.
  const candidatos = alertas.anio.distritos.filter((d) => enCaja(lon, lat, d.caja) && (!dep || d.ubigeo.startsWith(dep.ubigeo)));
  const dis = candidatos.sort((a, b) => km(lon, lat, a.centro[0], a.centro[1]) - km(lon, lat, b.centro[0], b.centro[1]))[0] ?? null;
  const ordenDis = dis ? [...alertas.anio.distritos].sort((a, b) => b.alertas - a.alertas).findIndex((d) => d.ubigeo === dis.ubigeo) + 1 : 0;

  // El área protegida: la que contiene el punto dentro de su límite; si no hay, la de centro más cercano.
  const area = areaProtegidaEn(lon, lat);
  const cercana = area ? null : [...anp.areas].sort((a, b) => km(lon, lat, a.centro[0], a.centro[1]) - km(lon, lat, b.centro[0], b.centro[1]))[0] ?? null;

  const focos = incendios.focos_7d.map((f) => ({ f, d: km(lon, lat, f.lon, f.lat) })).filter((x) => x.d <= RADIO_KM).sort((a, b) => a.d - b.d);
  const sitios = anp.mineria_ilegal.map((s) => ({ s, d: km(lon, lat, s.lon, s.lat) })).filter((x) => x.d <= RADIO_KM).sort((a, b) => a.d - b.d);
  const zona = mineria.amw.lugares.map((z) => ({ z, d: km(lon, lat, z.centro[0], z.centro[1]) })).filter((x) => x.d <= 40).sort((a, b) => a.d - b.d)[0] ?? null;

  // Las especies con registros en el cuadro de 0,1° del punto o en los ocho de alrededor.
  const vistas: Aqui["especies"] = [];
  for (const e of especiesPorId().values()) {
    const n = (lugaresDe(e.id)?.celdas ?? []).reduce((s, [x, y, c]) => (Math.abs(x - lon) <= 0.15 && Math.abs(y - lat) <= 0.15 ? s + c : s), 0);
    if (n) vistas.push({ id: e.id, nombre: e.nombre, cientifico: e.cientifico, estado: e.estado?.nombre ?? null, amenazada: ["CR", "EN", "VU"].includes(e.estado?.codigo ?? ""), foto: e.foto.medio, n });
  }
  vistas.sort((a, b) => Number(b.amenazada) - Number(a.amenazada) || b.n - a.n);

  const partes: string[] = [];
  if (!r) partes.push("Este punto está fuera del Perú o en el mar.");
  else {
    partes.push(dis ? `Estás sobre ${dis.distrito}, en ${r.nombre}: ${dis.alertas.toLocaleString("es-PE")} alertas de pérdida de bosque en ${alertas.anio.anio}.` : `Estás en ${r.nombre}${r.alertas ? "; en este distrito no hay alertas de pérdida de bosque este año." : ", fuera del bosque amazónico que vigila Geobosques."}`);
    if (area) partes.push(`Está dentro de ${area.nombre}.`);
    if (focos.length) partes.push(`A ${RADIO_KM} km a la redonda hubo ${focos.length} ${focos.length === 1 ? "foco" : "focos"} de calor esta semana.`);
    if (sitios.length) partes.push(`Hay ${sitios.length} ${sitios.length === 1 ? "sitio" : "sitios"} de minería ilegal registrados cerca.`);
  }

  return {
    lon,
    lat,
    enPeru: !!r,
    region: r ? { ubigeo: r.ubigeo, nombre: r.nombre, alertas: r.alertas, puestoAlertas: r.puesto.alertas, mineriaHa: r.mineriaHa, focos7d: r.focos7d, areas: r.areas.length } : null,
    distrito: dis ? { ubigeo: dis.ubigeo, nombre: dis.distrito, provincia: dis.provincia ?? null, alertas: dis.alertas, ultima: dis.ultima ?? 0, puesto: ordenDis } : null,
    area: area
      ? { codigo: area.codigo, nombre: area.nombre, categoria: area.categoria, hectareas: area.hectareas, perdidaHa: area.deforestacion?.ha ?? null, perdidaAnio: area.deforestacion?.anio ?? null, sitiosMineria: anp.mineria_ilegal.filter((s) => s.area === area.codigo).length }
      : null,
    areaCercana: cercana ? { codigo: cercana.codigo, nombre: cercana.nombre, km: Math.round(km(lon, lat, cercana.centro[0], cercana.centro[1])), hacia: rumbo(lon, lat, cercana.centro[0], cercana.centro[1]) } : null,
    focos: { n: focos.length, masCercanoKm: focos[0] ? Math.round(focos[0].d * 10) / 10 : null, ultimo: focos.length ? focos.map((x) => `${x.f.fecha} ${x.f.hora}`).sort().at(-1)! : null },
    mineria: {
      sitios: sitios.length,
      activos: sitios.filter((x) => /activ/i.test(x.s.estado)).length,
      masCercano: sitios[0] ? { lugar: sitios[0].s.lugar, tipo: sitios[0].s.tipo, estado: sitios[0].s.estado, km: Math.round(sitios[0].d * 10) / 10 } : null,
      zona: zona ? { provincia: zona.z.provincia ?? zona.z.departamento ?? "la Amazonía", ha: zona.z.ha, km: Math.round(zona.d) } : null,
    },
    especies: vistas.slice(0, 6),
    frase: partes.join(" "),
  };
}
