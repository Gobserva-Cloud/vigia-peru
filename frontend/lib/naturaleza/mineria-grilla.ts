/**
 * La minería que ve el satélite cerca de un punto, con la grilla del mapa (cuadros de 0,15°, unos 16 km) que arma
 * scripts/naturaleza/mineria.py desde Amazon Mining Watch. Antes (aqui.ts) sólo se miraban los seis cuadros con más
 * minería, todos en Madre de Dios, y fuera de ahí se decía «el satélite no registra minería a 25 km» aunque la hubiera
 * (auditoría del 2026-12-02: Puerto Inca, Manseriche, Alto Inambari…). Cada capa guarda por cuadro la raíz de sus
 * hectáreas nuevas de ese año por 8, redondeada: aquí se deshace, así que la cifra es aproximada. Sólo servidor.
 */
import "server-only";
import mapaJson from "@/data/naturaleza/mapa.json";
import { km } from "./geo-departamentos";
import { mineria } from "./mineria";

const mapa = mapaJson as unknown as { grilla: { oeste: number; norte: number; paso: number; columnas: number }; celdas: string };

function bytes(b64: string): Uint8Array {
  const s = atob(b64);
  const a = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return a;
}

let cuadros: { lon: number; lat: number; ha: number }[] | null = null;
/** Los cuadros de tierra con minería vista (todos los años sumados) y su centro. */
function cuadrosConMineria() {
  if (cuadros) return cuadros;
  const g = mapa.grilla;
  const crudo = bytes(mapa.celdas);
  const vista = new DataView(crudo.buffer);
  const n = crudo.length / 2;
  const ha = new Float64Array(n);
  for (const c of mineria.amw.capas) {
    const capa = bytes(c.capa);
    for (let k = 0; k < n && k < capa.length; k++) if (capa[k]) ha[k] += (capa[k] / 8) ** 2;
  }
  cuadros = [];
  for (let k = 0; k < n; k++) {
    if (ha[k] < 1) continue;
    const idx = vista.getUint16(k * 2, true);
    const f = Math.floor(idx / g.columnas);
    const col = idx % g.columnas;
    cuadros.push({ lon: g.oeste + (col + 0.5) * g.paso, lat: g.norte - (f + 0.5) * g.paso, ha: ha[k] });
  }
  return cuadros;
}

/**
 * Hectáreas de minería (Amazon Mining Watch, sólo la Amazonía) en los cuadros cuyo centro está a `radioKm` o menos, y a
 * cuántos km está el más cercano. Con cuadros de unos 16 km, «a 25 km» es aproximado.
 */
export function mineriaCerca(lon: number, lat: number, radioKm = 25): { ha: number; km: number | null } {
  let ha = 0;
  let cerca: number | null = null;
  for (const c of cuadrosConMineria()) {
    const d = km(lon, lat, c.lon, c.lat);
    if (d <= radioKm) {
      ha += c.ha;
      cerca = cerca === null ? d : Math.min(cerca, d);
    }
  }
  return { ha: Math.round(ha), km: cerca === null ? null : Math.round(cerca) };
}
