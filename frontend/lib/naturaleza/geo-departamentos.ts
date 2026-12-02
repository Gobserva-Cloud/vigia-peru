/**
 * En qué departamento cae un punto, y la distancia entre dos puntos. Salió de aqui.ts (2026-12-02) para que también lo
 * use regiones.ts: los sitios de minería ilegal del SERNANP se cuentan en el departamento donde están, no en todos los
 * que toca su área protegida (la auditoría encontró los 21 de El Sira sumados en Huánuco, Pasco y Ucayali). Sólo servidor.
 */
import "server-only";
import mapaJson from "@/data/naturaleza/regiones_mapa.json";
import siluetaJson from "@/data/naturaleza/silueta.json";
import { enCaja } from "./geo";

const silueta = siluetaJson as unknown as { oeste: number; norte: number; escala: number };
const mapa = mapaJson as unknown as { regiones: Record<string, { camino: string; caja: [number, number, number, number] }> };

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

/** El ubigeo (dos cifras) del departamento donde cae el punto, o null si cae fuera del Perú o en el mar. */
export function departamentoEn(lon: number, lat: number): string | null {
  return departamentos().find((d) => enCaja(lon, lat, d.caja) && d.anillos.some((a) => dentro(lon, lat, a)))?.ubigeo ?? null;
}

/** Kilómetros entre dos puntos (lo bastante exacto a esta escala). */
export function km(lon1: number, lat1: number, lon2: number, lat2: number): number {
  const kx = 111.32 * Math.cos(((lat1 + lat2) / 2) * (Math.PI / 180));
  return Math.hypot((lon2 - lon1) * kx, (lat2 - lat1) * 110.57);
}
