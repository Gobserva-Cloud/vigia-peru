/**
 * El índice del buscador de Gobserva Naturaleza: todo lo que se puede abrir por su nombre (regiones, áreas protegidas,
 * distritos con alertas, leyes, secciones y tablas de datos), cada cosa con su tipo, una línea de contexto y su ruta.
 * Lo sirve /buscar/indice (el buscador de la cabecera lo baja al abrirse) y lo usa el MCP. Sólo servidor.
 */
import "server-only";
import { hectareas } from "@/components/naturaleza/marco/comun";
import { concesiones, nombreTipo } from "./concesiones";
import { CONJUNTOS } from "./conjuntos";
import { alertas } from "./datos";
import { sancionados } from "./empresas";
import { especiesPorId } from "./especies";
import { LEYES_DETALLE } from "./leyes";
import { fichasBarcos, nombreBandera } from "./mar";
import { etapa, petroleo } from "./petroleo";
import { puertos } from "./puertos";
import { provincias } from "./provincias";
import { ramsar } from "./ramsar";
import { DEPARTAMENTOS, regiones } from "./regiones";
import { anp, metas } from "./resumen";
import { territorios } from "./territorios";

export interface Hallazgo {
  /** «region», «area», «distrito», «ley», «seccion», «especie», «sancionado», «datos». */
  t: string;
  /** El nombre. */
  n: string;
  /** Contexto en una línea. */
  d: string;
  /** La ruta dentro del producto. */
  r: string;
  /** El ubigeo, si es un lugar: se puede buscar por él. */
  u?: string;
}

const SECCIONES: [string, string, string][] = [
  ["Satélite", "Cualquier lugar del Perú, de 1985 a hoy", "/satelite"],
  ["Deforestación", "Alertas de pérdida de bosque en el mapa", "/deforestacion"],
  ["Minería ilegal", "El mapa de la minería, año por año", "/mineria-ilegal"],
  ["REINFO", "Los mineros en formalización: dónde trabajan, sus prórrogas y cómo votó el Congreso", "/reinfo"],
  ["Áreas protegidas", "El mapa de las áreas y lo que pasa adentro", "/areas-protegidas"],
  ["Incendios", "Los focos de calor de los últimos días", "/incendios"],
  ["Petróleo y gas", "Los lotes con contrato, el oleoducto y con qué se cruzan", "/petroleo"],
  ["Concesiones forestales", "El bosque público dado en concesión: madera, conservación, turismo", "/concesiones-forestales"],
  ["Concesiones mineras", "Los derechos mineros del INGEMMET, distrito por distrito y cada uno con su ficha", "/concesiones-mineras"],
  ["Quién pide las concesiones mineras", "Las empresas, personas y familias con más concesiones", "/concesiones-mineras/titulares"],
  ["Mar", "Quién pesca mes a mes y barco por barco, manchas de petróleo, áreas marinas y temperatura", "/mar"],
  ["Sitios Ramsar", "Los humedales de importancia internacional, con su límite", "/areas-protegidas/ramsar"],
  ["Puertos pesqueros", "A qué puertos entran los barcos de pesca, por bandera y mes", "/mar/puertos"],
  ["La flota de pesca", "Los barcos con ficha, uno por uno, por bandera", "/mar/flota"],
  ["Lotes de petróleo y gas, uno por uno", "Cada lote con su operador, su etapa y lo que tiene adentro", "/petroleo/lotes"],
  ["Flora y fauna", "Las especies del Perú, con fotos", "/flora-y-fauna"],
  ["Quién incumple", "Las empresas sancionadas", "/quien-incumple"],
  ["Normas y metas", "Lo que el país prometió y publica", "/normas"],
  ["Quién responde", "Qué le toca a cada entidad del Estado", "/quien-responde"],
  ["Qué hacer si ves algo", "Qué anotar y a qué canal oficial acudir", "/que-hacer"],
  ["Cómo leer los datos", "Qué mide cada cifra y qué no puede decir", "/como-leer"],
  ["Aportes políticos", "Mineros en formalización que aportan a partidos", "/aportes"],
  ["Cómo votó el Congreso", "Las leyes forestal y mineras, voto por voto", "/normas?ver=votos"],
  ["Lo último", "Lo más reciente de cada fuente, para copiar", "/hoy"],
  ["Qué hay de nuevo", "Lo que el sitio sumó: mapas, datos y herramientas", "/novedades"],
  ["Regiones", "Todo de cada región, en una ficha", "/regiones"],
  ["Territorios indígenas", "Comunidades nativas y campesinas, pueblos y reservas, en el mapa", "/territorios-indigenas"],
  ["Provincias", "Las provincias con alertas de bosque", "/provincias"],
  ["Distritos", "Los distritos con alertas de bosque: busca el tuyo", "/distritos"],
  ["Comparar regiones", "Dos regiones lado a lado, con las mismas medidas", "/regiones/comparar"],
  ["Bosque perdido en hectáreas", "Año por año, de 2001 a 2024, por departamento", "/deforestacion/hectareas"],
  ["Datos para descargar", "Tablas en CSV y JSON", "/datos"],
  ["Para el aula", "Actividades y glosario", "/aprende"],
  ["Fuentes", "De dónde sale cada dato", "/fuentes"],
];

export function indice(): Hallazgo[] {
  return [
    ...regiones().map((r) => ({ t: "region", n: r.nombre, d: `${r.alertas.toLocaleString("es-PE")} alertas de bosque, ${r.areas.length} áreas protegidas`, r: `/regiones/${r.ubigeo}`, u: r.ubigeo })),
    ...provincias().map((p) => ({ t: "provincia", n: p.nombre, d: `Provincia de ${p.region}. ${p.alertas.toLocaleString("es-PE")} alertas de bosque`, r: `/provincias/${p.ubigeo}`, u: p.ubigeo })),
    ...anp.areas.map((a) => ({ t: "area", n: a.nombre, d: `${a.categoria}. ${a.departamentos.join(", ")}. ${hectareas(a.hectareas)}`, r: `/areas-protegidas/${a.codigo}` })),
    ...alertas.anio.distritos.map((d) => ({ t: "distrito", n: d.distrito, d: `${[d.provincia, d.departamento].filter(Boolean).join(", ")}. ${d.alertas.toLocaleString("es-PE")} alertas`, r: `/distritos/${d.ubigeo}`, u: d.ubigeo })),
    ...LEYES_DETALLE.map((l) => ({ t: "ley", n: `${l.numero}: ${metas.leyes.find((x) => x.numero === l.numero)?.nombre ?? ""}`, d: l.en_breve, r: `/normas/ley/${l.clave}` })),
    ...SECCIONES.map(([n, d, r]) => ({ t: "seccion", n, d, r })),
    // Las 3 000 especies más vistas (el catálogo tiene unas 10 000: las demás, en el buscador de Flora y fauna).
    ...[...especiesPorId().values()].sort((x, y) => y.observaciones - x.observaciones).slice(0, 3000).map((e) => ({ t: "especie", n: e.nombre, d: `${e.cientifico}. ${e.grupo}${e.estado ? `. ${e.estado.nombre}` : ""}`, r: `/flora-y-fauna/${e.id}` })),
    ...sancionados().map((s) => ({ t: "sancionado", n: s.nombre, d: `${s.tipo}. ${s.hechos.length} ${s.hechos.length === 1 ? "sanción reciente" : "sanciones recientes"}${s.departamentos.length ? `. ${s.departamentos.slice(0, 2).join(", ")}` : ""}`, r: `/quien-incumple/${s.clave}` })),
    ...ramsar.sitios.map((s) => ({ t: "area", n: s.nombre, d: `Sitio Ramsar${s.donde ? ` en ${s.donde}` : ""}. ${hectareas(s.ha)}`, r: `/areas-protegidas/ramsar/${s.id}` })),
    // recorte: los puertos con diez visitas o más de barcos con ficha.
    ...puertos().filter((p) => p.visitas >= 10).map((p) => ({ t: "puerto", n: p.nombre.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase()), d: `Puerto${p.paisNombre ? ` de ${p.paisNombre}` : ""}. ${p.visitas.toLocaleString("es-PE")} visitas de ${p.barcos.length} barcos de pesca con ficha`, r: `/mar/puertos/${p.id}` })),
    ...petroleo.lotes.map((l) => ({ t: "lote", n: `Lote ${l.lote}`, d: `${l.operador ?? "Sin operador en el registro"}. ${etapa(l.contrato) ?? "Contrato"}${l.zona ? `, ${l.zona.toLowerCase()}` : ""}. ${hectareas(l.ha)}`, r: `/petroleo/lotes/${encodeURIComponent(l.lote)}` })),
    ...fichasBarcos.fichas.filter((f) => f.nombre).map((f) => ({ t: "barco", n: f.nombre as string, d: `Barco de pesca de ${nombreBandera(f.bandera ?? "SIN")}. ${(f.horas_dentro + f.horas_franja).toLocaleString("es-PE")} horas de pesca frente al Perú en un año`, r: `/mar/barcos/${f.id}` })),
    ...territorios.comunidades.map((c) => ({ t: "comunidad", n: c[1], d: `Comunidad ${c[2] === "n" ? "nativa" : c[2] === "c" ? "campesina" : "indígena"}${c[3] ? ` del pueblo ${c[3]}` : ""}${c[5] && DEPARTAMENTOS[c[5].slice(0, 2)] ? `, ${DEPARTAMENTOS[c[5].slice(0, 2)]}` : ""}`, r: `/territorios-indigenas/${c[0]}` })),
    // recorte: las concesiones forestales de 5 000 hectáreas o más; las demás se abren desde su mapa.
    ...concesiones.concesiones.filter((f) => f[4] >= 5000 && f[2]).map((f) => ({ t: "concesion", n: f[2] as string, d: `Concesión de ${nombreTipo(f[1]).toLowerCase()}${f[3] && DEPARTAMENTOS[f[3]] ? ` en ${DEPARTAMENTOS[f[3]]}` : ""}. ${hectareas(f[4])}`, r: `/concesiones-forestales/${f[0]}` })),
    ...CONJUNTOS.map((c) => ({ t: "datos", n: c.titulo, d: `Tabla en CSV y JSON. ${c.fuente}`, r: `/datos?c=${c.clave}` })),
  ];
}
