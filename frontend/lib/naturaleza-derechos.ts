/**
 * Quién tiene derechos sobre un punto del mapa (Gobserva Naturaleza v2): el lote de hidrocarburos y la concesión forestal
 * que lo contienen, y la comunidad indígena más cercana. Sale de los mismos archivos que sus apps (petroleo.json,
 * concesiones.json, territorios.json). Sin nombres de personas: el lote lleva a su empresa operadora, la concesión no trae
 * titular y la comunidad es un nombre colectivo.
 */
import petroleoJson from "@/data/naturaleza/petroleo.json";
import { km } from "./naturaleza-aqui";
import { concesiones, nombreTipo } from "./naturaleza-concesiones";
import { enAnillo } from "./naturaleza-geo";
import { territorios } from "./naturaleza-territorios";

const lotes = (petroleoJson as unknown as { lotes: { lote: string; operador: string | null; contrato: string | null; anillos: number[][] }[] }).lotes;

export interface DerechosAqui {
  lote: { lote: string; operador: string | null; contrato: string | null } | null;
  concesion: { tipo: string; contrato: string | null; ha: number } | null;
  comunidad: { id: number; nombre: string; tipo: "nativa" | "campesina" | "otra"; pueblo: string | null; km: number } | null;
}

const TIPO = { n: "nativa", c: "campesina", o: "otra" } as const;
/** Hasta dónde se busca la comunidad más cercana. */
const RADIO_COMUNIDAD_KM = 15;

export function derechosEn(lon: number, lat: number): DerechosAqui {
  const lote = lotes.find((l) => l.anillos.some((a) => enAnillo(lon, lat, a))) ?? null;
  const con = concesiones.concesiones.find((f) => f[12].some((a) => enAnillo(lon, lat, a))) ?? null;
  // La comunidad más cercana: primero se descarta por una caja de un cuarto de grado, luego se mide.
  let cerca: { f: (typeof territorios.comunidades)[number]; d: number } | null = null;
  for (const f of territorios.comunidades) {
    if (Math.abs(f[6] - lon) > 0.25 || Math.abs(f[7] - lat) > 0.25) continue;
    const d = km(lon, lat, f[6], f[7]);
    if (d <= RADIO_COMUNIDAD_KM && (!cerca || d < cerca.d)) cerca = { f, d };
  }
  return {
    lote: lote ? { lote: lote.lote, operador: lote.operador, contrato: lote.contrato } : null,
    concesion: con ? { tipo: nombreTipo(con[1]), contrato: con[2], ha: con[4] } : null,
    comunidad: cerca ? { id: cerca.f[0], nombre: cerca.f[1], tipo: TIPO[cerca.f[2]], pueblo: cerca.f[3], km: Math.round(cerca.d * 10) / 10 } : null,
  };
}
