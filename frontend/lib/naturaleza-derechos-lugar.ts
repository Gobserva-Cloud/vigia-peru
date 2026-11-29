/**
 * Quién tiene derechos sobre el suelo de un lugar (Gobserva Naturaleza v2): lo que cada registro dice de una región, una
 * provincia o un distrito. Comunidades indígenas y sus convenios de conservación, concesiones forestales, concesiones
 * mineras y lotes de hidrocarburos. Sale de los mismos archivos que sus apps; sin nombres de personas.
 */
import petroleoJson from "@/data/naturaleza/petroleo.json";
import { aqui } from "./naturaleza-aqui";
import { catastro } from "./naturaleza-catastro";
import { concesiones } from "./naturaleza-concesiones";
import { convenios } from "./naturaleza-convenios";
import { territorios } from "./naturaleza-territorios";

const lotes = (petroleoJson as unknown as { lotes: { lote: string; operador: string | null; lon: number; lat: number; ha: number; nativas: number; campesinas: number }[] }).lotes;

/** El departamento de cada lote, por dónde cae su punto interior. Se calcula una vez. */
let loteEn: Map<string, string | null> | null = null;
function departamentoDelLote(lote: string): string | null {
  if (!loteEn) loteEn = new Map(lotes.map((l) => [l.lote, aqui(l.lon, l.lat).region?.ubigeo ?? null]));
  return loteEn.get(lote) ?? null;
}

export interface DerechosLugar {
  comunidades: { n: number; nativas: number; campesinas: number; ha: number; conAlerta: number };
  convenios: { n: number; vigentes: number; ha: number };
  /** Sólo por región: la capa del SERFOR da el departamento, no el distrito. */
  forestales: { n: number; ha: number; maderables: number; conservacion: number } | null;
  mineras: { tituladas: number; tituladasHa: number; enTramite: number; enTramiteHa: number } | null;
  /** Sólo por región. */
  lotes: { n: number; ha: number; nombres: string[]; comunidades: number } | null;
}

/** `ubigeo` de 2 (región), 4 (provincia) o 6 cifras (distrito). */
export function derechosDe(ubigeo: string): DerechosLugar {
  const dep = ubigeo.slice(0, 2);
  const esRegion = ubigeo.length === 2;
  const com = territorios.comunidades.filter((c) => c[5]?.startsWith(ubigeo));
  const conv = convenios.convenios.filter((c) => c[2]?.startsWith(ubigeo));
  const reg = concesiones.por_region.find((r) => r.codigo === dep);
  const cat = esRegion ? catastro.departamentos.find((d) => d.ubigeo === dep) : null;
  const dist = esRegion ? [] : catastro.distritos.filter((d) => d[0].startsWith(ubigeo));
  const misLotes = esRegion ? lotes.filter((l) => departamentoDelLote(l.lote) === dep) : [];
  return {
    comunidades: { n: com.length, nativas: com.filter((c) => c[2] === "n").length, campesinas: com.filter((c) => c[2] === "c").length, ha: com.reduce((s, c) => s + c[8], 0), conAlerta: com.filter((c) => c[9] || c[10]).length },
    convenios: { n: conv.length, vigentes: conv.filter((c) => c[5]).length, ha: conv.filter((c) => c[5]).reduce((s, c) => s + c[4], 0) },
    forestales: esRegion ? (reg ? { n: reg.n, ha: reg.ha, maderables: reg.maderables, conservacion: reg.conservacion } : { n: 0, ha: 0, maderables: 0, conservacion: 0 }) : null,
    mineras: esRegion
      ? cat
        ? { tituladas: cat.tituladas, tituladasHa: cat.tituladas_ha, enTramite: cat.en_tramite, enTramiteHa: cat.en_tramite_ha }
        : null
      : { tituladas: dist.reduce((s, d) => s + d[1], 0), tituladasHa: dist.reduce((s, d) => s + d[2], 0), enTramite: dist.reduce((s, d) => s + d[3], 0), enTramiteHa: dist.reduce((s, d) => s + d[4], 0) },
    lotes: esRegion ? { n: misLotes.length, ha: misLotes.reduce((s, l) => s + l.ha, 0), nombres: misLotes.map((l) => l.lote), comunidades: misLotes.reduce((s, l) => s + l.nativas + l.campesinas, 0) } : null,
  };
}
