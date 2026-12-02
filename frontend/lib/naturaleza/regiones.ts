/**
 * Las regiones de Gobserva Naturaleza: todo lo que el sitio sabe de cada departamento, junto (alertas de bosque y sus
 * distritos, minería, focos de calor, áreas protegidas, sanciones, mineros en formalización), con su puesto entre los 25.
 * Es el eje común de las fichas por región, del buscador y del MCP. Sólo servidor.
 *
 * Los datos vienen con el departamento escrito de varias formas («Madre De Dios», «Ancash», «Áncash»): se emparejan por
 * el nombre sin tildes ni mayúsculas. El Callao va aparte de Lima.
 */
import "server-only";
import mineriaHistoriaJson from "@/data/naturaleza/mineria_historia.json";
import { departamentoEn } from "./geo-departamentos";
import { alertas } from "./datos";
import { mineria } from "./mineria";
import { anp, incendios, sanciones } from "./resumen";

import { DEPARTAMENTOS } from "./departamentos";
export { DEPARTAMENTOS };

const sinTildes = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z ]/g, "").trim();
const POR_NOMBRE = new Map(Object.entries(DEPARTAMENTOS).map(([u, n]) => [sinTildes(n), u]));
/** El ubigeo de un departamento por su nombre, como venga escrito. */
export const ubigeoDe = (nombre: string | null | undefined) => (nombre ? POR_NOMBRE.get(sinTildes(nombre)) ?? null : null);

export interface Region {
  ubigeo: string;
  nombre: string;
  alertas: number;
  alertasUltima: number;
  distritos: { ubigeo: string; nombre: string; provincia: string | null; alertas: number }[];
  /** Minería en la Amazonía (Amazon Mining Watch, desde 2018): fuera de la Amazonía es 0 porque no la mide. */
  mineriaHa: number;
  /** Toda la minería del departamento, formal e ilegal (MapBiomas, el último año). */
  mineriaPaisHa: number;
  focos7d: number;
  areas: { codigo: string; nombre: string; categoria: string; hectareas: number; perdidaHa: number; mineria: number }[];
  hectareasProtegidas: number;
  bosquePerdidoEnAreasHa: number;
  sitiosMineriaIlegal: number;
  sancionesOsinfor: number;
  sancionesOefa: number;
  reinfo: number;
  /** El puesto entre los 25 (1 = el que más), o null si no tiene de eso. «mineria», por toda la minería (MapBiomas). */
  puesto: { alertas: number | null; mineria: number | null; focos: number | null; reinfo: number | null };
}

const mineriaHistoria = mineriaHistoriaJson as unknown as { anios: number[]; departamentos: { ubigeo: string; ha: number[] }[] };
/** El año de la última cifra de MapBiomas. */
export const anioMineriaPais = mineriaHistoria.anios[mineriaHistoria.anios.length - 1];

let memoria: Region[] | null = null;

export function regiones(): Region[] {
  if (memoria) return memoria;
  const porUbigeo = <T,>(lista: T[], u: (x: T) => string | null, v: (x: T) => number) => {
    const m = new Map<string, number>();
    for (const x of lista) {
      const k = u(x);
      if (k) m.set(k, (m.get(k) ?? 0) + v(x));
    }
    return m;
  };
  const alAnio = porUbigeo(alertas.anio.por_departamento, (d) => d.ubigeo, (d) => d.alertas);
  const alUlt = porUbigeo(alertas.ultima.por_departamento, (d) => d.ubigeo, (d) => d.alertas);
  const minas = porUbigeo(mineria.amw.por_departamento, (d) => d.ubigeo, (d) => d.ha);
  const focos = porUbigeo(incendios.por_departamento_7d, (d) => d.ubigeo || ubigeoDe(d.departamento), (d) => d.n);
  const osinfor = porUbigeo(sanciones.osinfor.por_departamento, (d) => ubigeoDe(d.departamento), (d) => d.n);
  const oefa = porUbigeo(sanciones.oefa.por_departamento, (d) => ubigeoDe(d.departamento), (d) => d.n);
  const reinfo = porUbigeo(mineria.reinfo.por_departamento, (d) => ubigeoDe(d.nombre), (d) => d.n);
  const sitiosPorArea = new Map<string, number>();
  for (const s of anp.mineria_ilegal) if (s.area) sitiosPorArea.set(s.area, (sitiosPorArea.get(s.area) ?? 0) + 1);
  // Cada sitio en el departamento donde está (2026-12-02: antes un sitio de un área que cruza tres departamentos sumaba en los tres).
  const sitiosPorDep = new Map<string, number>();
  for (const s of anp.mineria_ilegal) {
    const u = s.area ? departamentoEn(s.lon, s.lat) : null;
    if (u) sitiosPorDep.set(u, (sitiosPorDep.get(u) ?? 0) + 1);
  }
  // Toda la minería que ve el satélite, formal e ilegal y en todo el país (MapBiomas, el último año). Amazon Mining Watch
  // sólo mide la Amazonía: con él, Arequipa o Ica salían «sin minería» (auditoría del 2026-12-02).
  const minasPais = new Map(mineriaHistoria.departamentos.map((d) => [d.ubigeo, d.ha[d.ha.length - 1] ?? 0]));

  const lista: Region[] = Object.entries(DEPARTAMENTOS).map(([ubigeo, nombre]) => {
    const suyas = anp.areas.filter((a) => a.departamentos.some((d) => ubigeoDe(d) === ubigeo));
    return {
      ubigeo,
      nombre,
      alertas: alAnio.get(ubigeo) ?? 0,
      alertasUltima: alUlt.get(ubigeo) ?? 0,
      distritos: alertas.anio.distritos
        .filter((d) => d.ubigeo.startsWith(ubigeo))
        .slice(0, 5)
        .map((d) => ({ ubigeo: d.ubigeo, nombre: d.distrito, provincia: d.provincia, alertas: d.alertas })),
      mineriaHa: minas.get(ubigeo) ?? 0,
      mineriaPaisHa: minasPais.get(ubigeo) ?? 0,
      focos7d: focos.get(ubigeo) ?? 0,
      areas: suyas
        .map((a) => ({ codigo: a.codigo, nombre: a.nombre, categoria: a.categoria, hectareas: a.hectareas, perdidaHa: a.deforestacion?.ha ?? 0, mineria: sitiosPorArea.get(a.codigo) ?? 0 }))
        .sort((x, y) => y.hectareas - x.hectareas),
      // Un área que cruza varios departamentos cuenta entera en cada uno: es un «hasta», y la ficha lo dice.
      hectareasProtegidas: suyas.reduce((t, a) => t + a.hectareas, 0),
      bosquePerdidoEnAreasHa: suyas.reduce((t, a) => t + (a.deforestacion?.ha ?? 0), 0),
      sitiosMineriaIlegal: sitiosPorDep.get(ubigeo) ?? 0,
      sancionesOsinfor: osinfor.get(ubigeo) ?? 0,
      sancionesOefa: oefa.get(ubigeo) ?? 0,
      reinfo: reinfo.get(ubigeo) ?? 0,
      puesto: { alertas: null, mineria: null, focos: null, reinfo: null },
    };
  });
  const puestos = (clave: keyof Region["puesto"], valor: (r: Region) => number) => {
    [...lista]
      .filter((r) => valor(r) > 0)
      .sort((a, b) => valor(b) - valor(a))
      .forEach((r, i) => (r.puesto[clave] = i + 1));
  };
  puestos("alertas", (r) => r.alertas);
  puestos("mineria", (r) => r.mineriaPaisHa);
  puestos("focos", (r) => r.focos7d);
  puestos("reinfo", (r) => r.reinfo);
  memoria = lista;
  return lista;
}

export const region = (ubigeo: string) => regiones().find((r) => r.ubigeo === ubigeo) ?? null;
