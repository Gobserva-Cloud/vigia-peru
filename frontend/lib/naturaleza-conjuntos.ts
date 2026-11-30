/**
 * Los conjuntos de datos de Gobserva Naturaleza que se pueden descargar en CSV (para ONG, periodistas, docentes y quien
 * quiera rehacer una cifra): cada uno con su título, de dónde sale, su licencia, sus columnas y sus filas. Los sirve
 * app/(gobserva)/naturaleza/datos/[conjunto]/route.ts y los lista la página /datos. Sólo servidor.
 *
 * Privacidad: las sanciones sólo traen personas jurídicas (las naturales ya vienen fuera de los datos) y ningún RUC 10.
 */
import "server-only";
import caminosJson from "@/data/naturaleza/caminos.json";
import especiesAnpJson from "@/data/naturaleza/anp_especies.json";
import incendiosHistoriaJson from "@/data/naturaleza/incendios_historia.json";
import mineriaHistoriaJson from "@/data/naturaleza/mineria_historia.json";
import petroleoJson from "@/data/naturaleza/petroleo.json";
import { catastro, catastroAnp } from "./naturaleza-catastro";
import { concesiones, nombreTipo } from "./naturaleza-concesiones";
import { convenios } from "./naturaleza-convenios";
import votacionesJson from "@/data/naturaleza/votaciones.json";
import { perdidaHa } from "./naturaleza-bosque";
import { alertas } from "./naturaleza-datos";
import { sancionados } from "./naturaleza-empresas";
import { especiesPorId, lugaresConsultado, lugaresDe } from "./naturaleza-especies";
import { permisos } from "./naturaleza-permisos";
import { ramsar } from "./naturaleza-ramsar";
import { DEPARTAMENTOS } from "./naturaleza-regiones";
import { nombreUbigeo } from "./naturaleza-ubigeos";
import { barcos, mar, nombreBandera, barcosDetalle, fichasBarcos } from "./naturaleza-mar";
import { marExtra } from "./naturaleza-mar-extra";
import { comunidades, territorios } from "./naturaleza-territorios";
import { mineria } from "./naturaleza-mineria";
import { anp, incendios, metas, normas, sanciones } from "./naturaleza-resumen";

type Celda = string | number | null | undefined;
const incendiosHistoria = incendiosHistoriaJson as unknown as { hasta: string; anios: number[]; departamentos: { ubigeo: string; nombre: string; focos: number[] }[] };
const petroleo = petroleoJson as unknown as { consultado: string; lotes: { lote: string; operador: string | null; contrato: string | null; zona: string | null; suscrito: string | null; ha: number; nativas: number; campesinas: number; areas: { nombre: string }[]; focos: number }[] };
const mineriaHistoria = mineriaHistoriaJson as unknown as { consultado: string; anios: number[]; departamentos: { ubigeo: string; nombre: string; ha: number[] }[] };

export interface Conjunto {
  clave: string;
  titulo: string;
  tema: "Territorios indígenas" | "Mar" | "Bosques" | "Minería" | "Áreas protegidas" | "Flora y fauna" | "Incendios" | "Sanciones" | "Leyes y Congreso";
  que: string;
  fuente: string;
  licencia: string;
  /** Hasta cuándo llegan los datos o cuándo se consultaron. */
  fecha: string;
  columnas: string[];
  filas: () => Celda[][];
}

const especiesAnp = (especiesAnpJson as unknown as { areas: Record<string, { especies: number }> }).areas;
const votaciones = votacionesJson as unknown as {
  consultado: string;
  leyes: { ley: string; titulo: string; votaciones: { id: string; fecha: string; etapa: string; organo: string; aprobado: boolean; resultado: { si: number; no: number; abstencion: number }; fuente: { url: string }; votos?: { congresista: string; bancada: string | null; voto: string }[] }[] }[];
};
const sinRuc10 = (ruc?: string | null) => (ruc && !ruc.startsWith("10") ? ruc : null);

export const CONJUNTOS: Conjunto[] = [
  {
    clave: "bosque-perdido-por-anio",
    titulo: "Bosque perdido por año y departamento, en hectáreas",
    tema: "Bosques",
    que: `Las hectáreas de bosque húmedo amazónico perdidas cada año de ${perdidaHa.anios[0]} a ${perdidaHa.anios[perdidaHa.anios.length - 1]} en cada departamento, y el bosque que quedaba en pie al final. Es la cifra anual oficial; no incluye bosque seco ni andino.`,
    fuente: "Geobosques, Ministerio del Ambiente",
    licencia: "Dato abierto del Estado",
    fecha: perdidaHa.consultado,
    columnas: ["ubigeo", "departamento", "anio", "hectareas_perdidas", "bosque_en_pie_2024_ha"],
    filas: () => perdidaHa.departamentos.flatMap((d) => perdidaHa.anios.map((a, i) => [d.ubigeo, d.nombre, a, d.ha[i], d.bosque_2024])),
  },
  {
    clave: "alertas-por-departamento",
    titulo: "Alertas de pérdida de bosque por departamento",
    tema: "Bosques",
    que: `Las alertas tempranas de ${alertas.anio.anio}, por departamento. Una alerta es un punto donde el satélite vio desaparecer el bosque, no una medida de hectáreas.`,
    fuente: "Geobosques, Ministerio del Ambiente",
    licencia: "Dato abierto del Estado",
    fecha: alertas.anio.hasta,
    columnas: ["ubigeo", "departamento", "alertas_anio", "anio", "hasta"],
    filas: () => alertas.anio.por_departamento.map((d) => [d.ubigeo, d.nombre, d.alertas, alertas.anio.anio, alertas.anio.hasta]),
  },
  {
    clave: "alertas-por-distrito",
    titulo: "Alertas de pérdida de bosque por distrito",
    tema: "Bosques",
    que: `Los distritos con alertas en ${alertas.anio.anio}, con su centro y cuántas son de la última entrega.`,
    fuente: "Geobosques, Ministerio del Ambiente",
    licencia: "Dato abierto del Estado",
    fecha: alertas.anio.hasta,
    columnas: ["ubigeo", "distrito", "provincia", "departamento", "alertas_anio", "alertas_ultima_entrega", "lon", "lat"],
    filas: () => alertas.anio.distritos.map((d) => [d.ubigeo, d.distrito, d.provincia, d.departamento, d.alertas, d.ultima ?? 0, d.centro[0], d.centro[1]]),
  },
  {
    clave: "alertas-por-mes",
    titulo: "Alertas de pérdida de bosque por mes",
    tema: "Bosques",
    que: `Las alertas de ${alertas.anio.anio}, mes a mes, en todo el país.`,
    fuente: "Geobosques, Ministerio del Ambiente",
    licencia: "Dato abierto del Estado",
    fecha: alertas.anio.hasta,
    columnas: ["anio", "mes", "alertas"],
    filas: () => alertas.anio.por_mes.map((m) => [alertas.anio.anio, m.mes, m.alertas]),
  },
  {
    clave: "caminos-en-el-bosque",
    titulo: "Caminos abiertos en el bosque por año",
    tema: "Bosques",
    que: "Los kilómetros de caminos nuevos dentro del bosque amazónico que detecta el satélite cada año.",
    fuente: "Geobosques, Ministerio del Ambiente (caminos detectados)",
    licencia: "Dato abierto del Estado",
    fecha: caminosJson.consultado,
    columnas: ["anio", "km", "tramos"],
    filas: () => caminosJson.anios.map((x) => [x.anio, x.km, x.tramos]),
  },
  {
    clave: "mineria-por-anio",
    titulo: "Minería en la Amazonía peruana por año",
    tema: "Minería",
    que: "Las hectáreas de suelo removido por minería que ve el satélite: las nuevas de cada año y el acumulado. El primer año junta todo lo anterior.",
    fuente: "Amazon Mining Watch (Earth Genome)",
    licencia: "CC BY 4.0",
    fecha: mineria.consultado,
    columnas: ["anio", "ha_nuevas", "ha_acumuladas"],
    filas: () => mineria.amw.anios.map((x) => [x.anio, x.ha_nuevas, x.ha_acumuladas]),
  },
  {
    clave: "mineria-por-departamento",
    titulo: "Minería en la Amazonía peruana por departamento",
    tema: "Minería",
    que: "Las hectáreas de minería acumuladas en cada departamento.",
    fuente: "Amazon Mining Watch (Earth Genome)",
    licencia: "CC BY 4.0",
    fecha: mineria.consultado,
    columnas: ["ubigeo", "departamento", "ha"],
    filas: () => mineria.amw.por_departamento.map((d) => [d.ubigeo, d.nombre, d.ha]),
  },
  ...(mineria.financia
    ? [
        {
          clave: "aportes-politicos-reinfo",
          titulo: "Aportes a organizaciones políticas de personas del REINFO",
          tema: "Minería" as const,
          que: "Cuántas personas inscritas en el REINFO figuran como aportantes en lo que los partidos declararon a la ONPE, por organización política.",
          fuente: "REINFO (INGEMMET y MINEM) y ONPE Claridad",
          licencia: "Datos abiertos del Estado; aquí sólo conteos",
          fecha: mineria.financia.consultado,
          columnas: ["organizacion", "aportantes", "aportes", "monto_soles", "procesos"],
          filas: () => [
            ...mineria.financia!.organizaciones.map((o) => [o.organizacion, o.aportantes, o.aportes, o.monto, o.procesos.join(" ")]),
          ],
        },
        {
          clave: "aportes-politicos-reinfo-detalle",
          titulo: "Aportes de personas del REINFO: por región, año, elección, tipo y tamaño",
          tema: "Minería" as const,
          que: "Los mismos aportes, cortados de cinco maneras: por región, año, elección, tipo y tamaño.",
          fuente: "REINFO (INGEMMET y MINEM) y ONPE Claridad",
          licencia: "Datos abiertos del Estado; aquí sólo conteos",
          fecha: mineria.financia.consultado,
          columnas: ["corte", "grupo", "aportantes", "aportes", "monto_soles"],
          filas: () => [
            ...mineria.financia!.por_departamento.map((d) => ["región", d.nombre, d.aportantes, null, d.monto]),
            ...mineria.financia!.por_anio.map((a) => ["año", String(a.anio), a.aportantes, a.aportes, a.monto]),
            ...mineria.financia!.por_proceso.map((x) => ["elección", x.proceso, x.aportantes, x.aportes, x.monto]),
            ...mineria.financia!.por_tipo.map((x) => ["tipo", x.tipo, x.aportantes, x.aportes, x.monto]),
            ...mineria.financia!.por_rango.map((x) => ["tamaño", x.rango, x.aportantes, x.aportes, x.monto]),
          ],
        },
        {
          clave: "aportes-reinfo-uno-por-uno",
          titulo: "Cada aporte de una persona del REINFO",
          tema: "Minería" as const,
          que: "Un aporte por fila: la persona (con su apellido materno tapado y sin documento), la organización política, la fecha, el monto, el tipo, la elección y la región de su inscripción minera.",
          fuente: "REINFO (INGEMMET y MINEM) y ONPE Claridad",
          licencia: "Datos abiertos del Estado",
          fecha: mineria.financia.consultado,
          columnas: ["persona", "organizacion", "fecha", "monto_soles", "tipo", "proceso", "region"],
          filas: () => mineria.financia!.lista_aportes.map((x) => [x.persona, x.organizacion, x.fecha, x.monto, x.tipo, x.proceso, x.region]),
        },
        {
          clave: "candidatos-reinfo-uno-por-uno",
          titulo: "Cada candidato inscrito en el REINFO",
          tema: "Minería" as const,
          que: "Una candidatura por fila: la persona (con su apellido materno tapado y sin documento), la organización, la elección, la región donde postuló y si también figura como aportante.",
          fuente: "REINFO (INGEMMET y MINEM) y ONPE Claridad",
          licencia: "Datos abiertos del Estado",
          fecha: mineria.financia.consultado,
          columnas: ["persona", "organizacion", "proceso", "region", "tambien_aporto"],
          filas: () => mineria.financia!.lista_candidatos.map((x) => [x.persona, x.organizacion, x.proceso, x.region, x.aporto ? "sí" : "no"]),
        },
        {
          clave: "candidatos-reinfo",
          titulo: "Candidatos inscritos en el REINFO",
          tema: "Minería" as const,
          que: "Cuántas personas del REINFO fueron candidatas, por organización política, región y elección.",
          fuente: "REINFO (INGEMMET y MINEM) y ONPE Claridad",
          licencia: "Datos abiertos del Estado; aquí sólo conteos",
          fecha: mineria.financia.consultado,
          columnas: ["corte", "grupo", "candidatos"],
          filas: () => [
            ...mineria.financia!.candidatos.organizaciones.map((o) => ["organización", o.organizacion, o.candidatos]),
            ...mineria.financia!.candidatos.por_departamento.map((d) => ["región", d.nombre, d.candidatos]),
            ...mineria.financia!.candidatos.por_proceso.map((x) => ["elección", x.proceso, x.candidatos]),
          ],
        },
      ]
    : []),
  {
    clave: "comunidades-indigenas",
    titulo: "Comunidades nativas y campesinas",
    tema: "Territorios indígenas",
    que: "Una comunidad por fila: su nombre, tipo, pueblo indígena, si tiene título, su distrito, su centro, las hectáreas de su polígono y los focos de calor de 7 días y los sitios de minería ilegal que caen adentro. Sólo nombres colectivos.",
    fuente: "Ministerio de Cultura, Base de Datos de Pueblos Indígenas u Originarios",
    licencia: "Dato público del Estado; referencial y no constitutivo de derechos",
    fecha: territorios.consultado,
    columnas: ["id", "comunidad", "tipo", "pueblo", "titulada", "ubigeo", "region", "longitud", "latitud", "hectareas", "focos_7d_adentro", "sitios_mineria_ilegal_adentro", "area_protegida"],
    filas: () => comunidades().map((c) => [c.id, c.nombre, c.tipo, c.pueblo, c.titulada ? "sí" : "no", c.ubigeo, c.region, c.lon, c.lat, c.ha, c.focos, c.sitios, c.anp]),
  },
  {
    clave: "pueblos-indigenas",
    titulo: "Pueblos indígenas, por número de comunidades",
    tema: "Territorios indígenas",
    que: "Cuántas comunidades tiene cada pueblo indígena en el registro y cuántas hectáreas suman sus polígonos.",
    fuente: "Ministerio de Cultura, Base de Datos de Pueblos Indígenas u Originarios",
    licencia: "Dato público del Estado; referencial",
    fecha: territorios.consultado,
    columnas: ["pueblo", "comunidades", "hectareas"],
    filas: () => territorios.por_pueblo.map((p) => [p.pueblo, p.n, p.ha]),
  },
  {
    clave: "reservas-piaci",
    titulo: "Reservas para pueblos en aislamiento y contacto inicial",
    tema: "Territorios indígenas",
    que: "Las reservas indígenas y territoriales, creadas y solicitadas, con su categoría, su departamento y su superficie. Sólo el dato oficial de cada reserva.",
    fuente: "Ministerio de Cultura, Base de Datos de Pueblos Indígenas u Originarios",
    licencia: "Dato público del Estado; referencial",
    fecha: territorios.consultado,
    columnas: ["reserva", "categoria", "departamento", "hectareas"],
    filas: () => territorios.reservas.map((r) => [r.nombre, r.categoria, r.departamento, r.ha]),
  },
  {
    clave: "mar-pesca-por-bandera",
    titulo: "Horas de pesca por bandera, dentro y junto a las 200 millas",
    tema: "Mar",
    que: `Las horas de pesca aparente (estimadas por un modelo a partir de la señal AIS de cada barco) por bandera y año, dentro de las 200 millas del Perú y en la franja de alta mar pegada a ellas (hasta ${barcos.franja_millas} millas mar adentro). Sólo totales; ningún barco con nombre.`,
    fuente: "Global Fishing Watch",
    licencia: "CC BY-NC 4.0 (sólo uso no comercial; «Powered by Global Fishing Watch»)",
    fecha: barcos.hasta,
    columnas: ["zona", "anio", "bandera", "pais", "horas_de_pesca", "barcos"],
    filas: () => [
      ...barcos.dentro.flatMap((a) => a.banderas.map((b) => ["dentro de las 200 millas", a.anio, b.bandera, nombreBandera(b.bandera), b.horas, b.barcos])),
      ...barcos.franja.flatMap((a) => a.banderas.map((b) => ["franja de alta mar", a.anio, b.bandera, nombreBandera(b.bandera), b.horas, b.barcos])),
    ],
  },
  {
    clave: "mar-barcos-dentro-de-las-200-millas",
    titulo: "Barcos que pescaron dentro de las 200 millas, uno por uno",
    tema: "Mar",
    que: "Un barco por fila, de los últimos doce meses: su nombre, su bandera, su arte de pesca, sus horas de pesca aparente y la primera y la última vez que se le vio pescando dentro de las 200 millas. Sólo barcos que transmiten su posición (AIS). Datos de la nave, nada del armador.",
    fuente: "Global Fishing Watch",
    licencia: "CC BY-NC 4.0 (uso no comercial, con atribución)",
    fecha: barcosDetalle.hasta,
    columnas: ["barco", "bandera", "arte_de_pesca", "horas_de_pesca", "primera_vez", "ultima_vez", "mmsi"],
    filas: () => barcosDetalle.dentro.barcos.map((b) => [b[0], b[1], b[2], b[3], b[4], b[5], b[6]]),
  },
  {
    clave: "mar-barcos-junto-al-limite",
    titulo: "Los 150 barcos que más pescaron justo afuera de las 200 millas",
    tema: "Mar",
    que: "Un barco por fila, de los últimos doce meses, en la franja de alta mar pegada al límite: nombre, bandera, arte de pesca, horas y fechas. Pescar ahí es legal: son aguas internacionales. Datos de la nave, nada del armador.",
    fuente: "Global Fishing Watch",
    licencia: "CC BY-NC 4.0 (uso no comercial, con atribución)",
    fecha: barcosDetalle.hasta,
    columnas: ["barco", "bandera", "arte_de_pesca", "horas_de_pesca", "primera_vez", "ultima_vez", "mmsi"],
    filas: () => barcosDetalle.franja.barcos.map((b) => [b[0], b[1], b[2], b[3], b[4], b[5], b[6]]),
  },
  {
    clave: "mar-barcos-fichas",
    titulo: "Ficha de cada barco de pesca seguido",
    tema: "Mar",
    que: "Un barco por fila: su nombre, bandera, MMSI, número IMO, señal de llamada, eslora, tonelaje, arte de pesca, horas de pesca dentro de las 200 millas y en la franja de afuera, y cuántos eventos de pesca, encuentros, vacíos de señal y visitas a puerto tuvo en el año. Datos de la nave, nada del armador.",
    fuente: "Global Fishing Watch",
    licencia: "CC BY-NC 4.0 (uso no comercial, con atribución)",
    fecha: fichasBarcos.hasta,
    columnas: ["barco", "bandera", "mmsi", "imo", "senal_de_llamada", "eslora_m", "tonelaje_gt", "arte_de_pesca", "horas_dentro_200_millas", "horas_franja", "eventos_de_pesca", "encuentros", "vacios_de_senal", "visitas_a_puerto", "autorizado_en"],
    filas: () => fichasBarcos.fichas.map((f) => [f.nombre, f.bandera, f.mmsi, f.imo, f.senal, f.eslora_m, f.tonelaje_gt, f.arte, f.horas_dentro, f.horas_franja, f.pesca.total, f.encuentros.total, f.apagones.total, f.puertos.total, f.permisos.map((p) => p.sigla).join("; ")]),
  },
  {
    clave: "sitios-ramsar",
    titulo: "Sitios Ramsar: humedales de importancia internacional",
    tema: "Áreas protegidas",
    que: "Un humedal por fila: su nombre, dónde está, su superficie, la norma que cita la capa, su centro, cuántas comunidades indígenas tienen su centro adentro y cuántos focos de calor tuvo en 7 días.",
    fuente: "Ministerio del Ambiente, geoservidor",
    licencia: "Dato público; límite referencial",
    fecha: ramsar.consultado,
    columnas: ["sitio", "ubicacion", "hectareas", "superficie_calculada_del_limite", "norma", "lon", "lat", "comunidades_adentro", "focos_7_dias"],
    filas: () => ramsar.sitios.map((s) => [s.nombre, s.donde, s.ha, s.ha_calculada ? "sí" : "no", s.norma, s.lon, s.lat, s.comunidades, s.focos]),
  },
  {
    clave: "mar-permisos-de-pesca-produce",
    titulo: "Permisos de pesca de PRODUCE a barcos de bandera extranjera",
    tema: "Mar",
    que: "Una resolución por fila: las resoluciones directorales del Ministerio de la Producción que otorgan, renuevan o niegan el permiso de pesca a los barcos de otra bandera que pescaron dentro de las 200 millas, con su plazo cuando el resumen lo escribe. Los barcos consultados sin resolución hallada van con una fila vacía. Sin la empresa ni su representante.",
    fuente: "Ministerio de la Producción (DGPCHDI), Plataforma del Estado Peruano",
    licencia: "Dato público",
    fecha: permisos.consultado,
    columnas: ["barco", "bandera", "mmsi", "resolucion", "publicada", "que_resuelve", "plazo_desde", "plazo_hasta", "matricula", "recurso", "url"],
    filas: () => permisos.barcos.flatMap((b) => (b.resoluciones.length ? b.resoluciones.map((r) => [b.nombre, b.bandera, b.mmsi, r.numero, r.publicada, r.tipo, r.desde, r.hasta, r.matricula, r.recurso, r.url]) : [[b.nombre, b.bandera, b.mmsi, null, null, "sin resolución hallada", null, null, null, null, null]])),
  },
  {
    clave: "mar-pesca-por-mes-y-bandera",
    titulo: "Horas de pesca por mes y bandera, dentro y junto a las 200 millas",
    tema: "Mar",
    que: "Una fila por mes, zona y bandera: las horas de pesca aparente de los últimos doce meses dentro de las 200 millas y en la franja de alta mar pegada al límite.",
    fuente: "Global Fishing Watch",
    licencia: "CC BY-NC 4.0 (uso no comercial, con atribución)",
    fecha: marExtra.hasta,
    columnas: ["mes", "zona", "bandera", "pais", "horas_de_pesca"],
    filas: () => [
      ...marExtra.dentro_mensual.flatMap((m) => Object.entries(m.horas).map(([b, h]) => [m.mes, "dentro de las 200 millas", b, nombreBandera(b), h])),
      ...barcos.franja_mensual.flatMap((m) => Object.entries(m.horas).map(([b, h]) => [m.mes, "franja de afuera", b, nombreBandera(b), h])),
    ],
  },
  {
    clave: "mar-pesca-por-arte",
    titulo: "Horas de pesca por arte, dentro y junto a las 200 millas",
    tema: "Mar",
    que: "Una fila por zona y arte de pesca (cerco, potera, palangre…): las horas de pesca aparente de los últimos doce meses y cuántos barcos las hicieron.",
    fuente: "Global Fishing Watch",
    licencia: "CC BY-NC 4.0 (uso no comercial, con atribución)",
    fecha: marExtra.hasta,
    columnas: ["zona", "arte_de_pesca", "horas_de_pesca", "barcos"],
    filas: () => [...marExtra.artes.dentro.map((x) => ["dentro de las 200 millas", x.arte, x.horas, x.barcos]), ...marExtra.artes.franja.map((x) => ["franja de afuera", x.arte, x.horas, x.barcos])],
  },
  {
    clave: "mar-barcos-sin-senal-por-cuadro",
    titulo: "Barcos sin señal vistos por radar, por cuadro del mar",
    tema: "Mar",
    que: "Un cuadro de 0,1 grados por fila (unos 11 km): cuántas veces en doce meses el radar del satélite vio ahí un barco que no transmitía su posición, dentro de las 200 millas. No se sabe la bandera ni qué hacían.",
    fuente: "Global Fishing Watch (radar Sentinel-1)",
    licencia: "CC BY-NC 4.0 (uso no comercial, con atribución)",
    fecha: marExtra.hasta,
    columnas: ["lon", "lat", "detecciones"],
    filas: () => marExtra.radar_celdas.map((f) => [f[0], f[1], f[2]]),
  },
  {
    clave: "mar-barcos-sin-senal-por-mes",
    titulo: "Barcos sin señal vistos por radar, mes a mes",
    tema: "Mar",
    que: "Un mes por fila: cuántas veces el radar del satélite vio dentro de las 200 millas un barco que no transmitía su posición.",
    fuente: "Global Fishing Watch (radar Sentinel-1)",
    licencia: "CC BY-NC 4.0 (uso no comercial, con atribución)",
    fecha: marExtra.hasta,
    columnas: ["mes", "detecciones"],
    filas: () => marExtra.radar_mensual.map((x) => [x.mes, x.detecciones]),
  },
  {
    clave: "mar-pesca-por-cuadro-y-mes",
    titulo: "Horas de pesca por cuadro del mar, mes a mes",
    tema: "Mar",
    que: "Un cuadro de 0,1 grados y un grupo de bandera (PER, CHN u OTR, las demás juntas) por fila, con sus horas de pesca aparente de cada uno de los últimos doce meses. Es lo que el mapa reproduce.",
    fuente: "Global Fishing Watch",
    licencia: "CC BY-NC 4.0 (uso no comercial, con atribución)",
    fecha: marExtra.hasta,
    columnas: ["lon", "lat", "grupo", ...marExtra.celdas_mes.meses],
    filas: () => marExtra.celdas_mes.filas.map((f) => [...f]),
  },
  {
    clave: "mar-encuentros-entre-barcos",
    titulo: "Encuentros entre barcos en el mar",
    tema: "Mar",
    que: "Un encuentro por fila: el día, el lugar, las horas que dos barcos estuvieron pegados y casi quietos, y el nombre y la bandera de cada uno. Puede ser un trasbordo; lo estima un modelo y no prueba una falta.",
    fuente: "Global Fishing Watch",
    licencia: "CC BY-NC 4.0 (uso no comercial, con atribución)",
    fecha: fichasBarcos.hasta,
    columnas: ["dia", "longitud", "latitud", "horas", "barco", "bandera", "con_barco", "con_bandera"],
    filas: () => fichasBarcos.fichas.flatMap((f) => f.encuentros.lista.map((e) => [e.dia, e.lon, e.lat, e.horas, f.nombre, f.bandera, e.con, e.bandera_con])),
  },
  {
    clave: "mar-vacios-de-senal",
    titulo: "Vacíos en la señal de los barcos",
    tema: "Mar",
    que: "Un vacío por fila: el barco, cuándo dejó de transmitir y cuándo volvió, cuántas horas, cuántos kilómetros hay entre los dos puntos y si el modelo lo cree un apagado intencional. Un vacío también puede ser mala recepción.",
    fuente: "Global Fishing Watch",
    licencia: "CC BY-NC 4.0 (uso no comercial, con atribución)",
    fecha: fichasBarcos.hasta,
    columnas: ["barco", "bandera", "desde", "hasta", "horas", "km", "intencional_segun_el_modelo", "se_apaga_lon", "se_apaga_lat", "vuelve_lon", "vuelve_lat"],
    filas: () => fichasBarcos.fichas.flatMap((f) => f.apagones.lista.map((g) => [f.nombre, f.bandera, g.desde, g.hasta, g.horas, g.km, g.intencional ? "sí" : "no", g.apaga[0], g.apaga[1], g.vuelve[0], g.vuelve[1]])),
  },
  {
    clave: "mar-visitas-a-puerto",
    titulo: "Visitas a puerto de los barcos seguidos",
    tema: "Mar",
    que: "Una visita por fila: el barco, su bandera, el puerto, su país, el día y las horas que estuvo.",
    fuente: "Global Fishing Watch",
    licencia: "CC BY-NC 4.0 (uso no comercial, con atribución)",
    fecha: fichasBarcos.hasta,
    columnas: ["barco", "bandera", "puerto", "pais_del_puerto", "dia", "horas", "longitud", "latitud"],
    filas: () => fichasBarcos.fichas.flatMap((f) => f.puertos.lista.map((v) => [f.nombre, f.bandera, v.puerto, v.pais, v.dia, v.horas, v.lon, v.lat])),
  },
  {
    clave: "mar-posibles-manchas",
    titulo: "Posibles manchas de petróleo en el mar del Perú",
    tema: "Mar",
    que: `Las posibles manchas que el modelo de Cerulean ve en imágenes de radar dentro de las 200 millas, con confianza de ${mar.manchas.confianza_minima} o más y un posible origen cerca. No son derrames confirmados. Un punto por mancha, con su superficie y su año.`,
    fuente: "SkyTruth Cerulean",
    licencia: "CC BY-SA 4.0",
    fecha: mar.manchas.hasta,
    columnas: ["longitud", "latitud", "km2", "anio"],
    filas: () => mar.manchas.puntos.map(([lon, lat, km2, anio]) => [lon, lat, km2, anio]),
  },
  {
    clave: "mar-anchoveta-por-puerto",
    titulo: "Anchoveta descargada por puerto",
    tema: "Mar",
    que: "Las toneladas de anchoveta descargadas en cada puerto, por año. Sólo totales por puerto.",
    fuente: "Ministerio de la Producción (PRODUCE)",
    licencia: "ODC-BY (Plataforma Nacional de Datos Abiertos)",
    fecha: mar.anchoveta.corte ?? mar.consultado,
    columnas: ["puerto", "localidad", "ubigeo", "anio", "toneladas"],
    filas: () => mar.anchoveta.puertos.flatMap((p) => Object.entries(p.tm).map(([anio, tm]) => [p.puerto, p.localidad, p.ubigeo, Number(anio), tm])),
  },
  {
    clave: "mar-temperatura-por-anio",
    titulo: "Temperatura del mar en la orilla, por año",
    tema: "Mar",
    que: "El promedio anual de la temperatura superficial del mar que el IMARPE mide cada día en sus laboratorios costeros. Sólo los años con 330 días medidos o más.",
    fuente: "Instituto del Mar del Perú (IMARPE)",
    licencia: "ODC-BY (Plataforma Nacional de Datos Abiertos)",
    fecha: mar.temperatura.hasta,
    columnas: ["laboratorio", "anio", "grados_c"],
    filas: () => mar.temperatura.laboratorios.flatMap((l) => l.anios.map((t) => [l.laboratorio, t.anio, t.c])),
  },
  {
    clave: "concesiones-mineras-por-departamento",
    titulo: "Concesiones mineras por departamento",
    tema: "Minería",
    que: "Cuántas concesiones mineras tituladas y petitorios en trámite hay en cada departamento y cuántas hectáreas suman, según el catastro. Una concesión es un derecho, no una mina en operación. Sin nombres de titulares. Las hectáreas de una concesión que toca varios departamentos se reparten en partes iguales.",
    fuente: "INGEMMET, catastro minero (GEOCATMIN)",
    licencia: "Dato público; referencial, según el INGEMMET",
    fecha: catastro.consultado,
    columnas: ["ubigeo", "departamento", "tituladas", "tituladas_ha", "en_tramite", "en_tramite_ha", "extinguidas", "vigentes_metalicas", "vigentes_no_metalicas"],
    filas: () => catastro.departamentos.map((d) => [d.ubigeo, d.nombre, d.tituladas, d.tituladas_ha, d.en_tramite, d.en_tramite_ha, d.extinguidas, d.metalicas, d.no_metalicas]),
  },
  {
    clave: "concesiones-mineras-en-areas-protegidas",
    titulo: "Concesiones mineras dentro de áreas protegidas",
    tema: "Minería",
    que: "Cuántas concesiones mineras tituladas y en trámite caen dentro de cada área protegida, cuántas hectáreas del área cubren y qué porcentaje es. Cuenta una concesión si al menos la cuarta parte de ella, o 100 hectáreas, está dentro. No es por sí sola una falta: la concesión puede ser anterior al área. Sin nombres de titulares.",
    fuente: "INGEMMET, catastro minero (GEOCATMIN), cruzado con los límites del SERNANP",
    licencia: "Dato público; referencial, según el INGEMMET",
    fecha: catastroAnp.consultado,
    columnas: ["codigo", "area_protegida", "categoria", "tituladas", "en_tramite", "hectareas_del_area_con_concesion", "porcentaje_del_area"],
    filas: () => catastroAnp.areas.map((a) => [a.codigo, a.nombre, a.categoria, a.tituladas, a.en_tramite, a.ha, a.pct]),
  },
  {
    clave: "concesiones-mineras-por-distrito",
    titulo: "Concesiones mineras por distrito",
    tema: "Minería",
    que: "Cuántas concesiones mineras tituladas y en trámite tocan cada distrito y cuántas hectáreas suman, según el catastro. Una concesión que toca varios distritos se cuenta en cada uno y sus hectáreas se reparten en partes iguales: es una aproximación. Sin nombres de titulares.",
    fuente: "INGEMMET, catastro minero (GEOCATMIN)",
    licencia: "Dato público; referencial, según el INGEMMET",
    fecha: catastro.consultado,
    columnas: ["ubigeo", "departamento", "provincia", "distrito", "tituladas", "tituladas_ha", "en_tramite", "en_tramite_ha"],
    filas: () => catastro.distritos.map((d) => [d[0], DEPARTAMENTOS[d[0].slice(0, 2)] ?? null, nombreUbigeo(d[0].slice(0, 4)), nombreUbigeo(d[0]), d[1], d[2], d[3], d[4]]),
  },
  {
    clave: "mineria-desde-1985",
    titulo: "Minería por año y departamento, desde 1985",
    tema: "Minería",
    que: "Las hectáreas clasificadas como minería en cada departamento, cada año de 1985 a 2025. Es toda la minería que se ve desde el satélite (formal, informal e ilegal, sin distinguir), en todo el país.",
    fuente: "MapBiomas Perú, Colección 4",
    licencia: "CC BY 4.0",
    fecha: mineriaHistoria.consultado,
    columnas: ["ubigeo", "departamento", "anio", "hectareas"],
    filas: () => mineriaHistoria.departamentos.flatMap((d) => mineriaHistoria.anios.map((a, i) => [d.ubigeo, d.nombre, a, d.ha[i]])),
  },
  {
    clave: "lotes-de-hidrocarburos",
    titulo: "Lotes de petróleo y gas, y con qué se cruzan",
    tema: "Minería",
    que: "Un lote con contrato por fila: su operador, su tipo de contrato, su superficie, cuántas comunidades nativas y campesinas tienen su centro adentro y qué áreas protegidas se superponen. Tener un lote no es contaminar.",
    fuente: "Perupetro, geoportal",
    licencia: "Dato público; referencial, según Perupetro",
    fecha: petroleo.consultado,
    columnas: ["lote", "operador", "contrato", "zona", "suscrito", "hectareas", "comunidades_nativas_adentro", "comunidades_campesinas_adentro", "areas_protegidas_superpuestas", "focos_7d_adentro"],
    filas: () => petroleo.lotes.map((l) => [l.lote, l.operador, l.contrato, l.zona, l.suscrito, l.ha, l.nativas, l.campesinas, l.areas.map((a) => a.nombre).join("; "), l.focos]),
  },
  {
    clave: "convenios-de-conservacion",
    titulo: "Convenios de conservación con comunidades",
    tema: "Territorios indígenas",
    que: "Una comunidad por fila: si es nativa o campesina, su distrito, el año en que se afilió, las hectáreas de bosque que se comprometió a conservar y el estado de su convenio con el Programa Bosques. Sólo nombres de comunidades.",
    fuente: "Programa Nacional de Conservación de Bosques (MINAM), Geobosques",
    licencia: "Dato público; sin licencia declarada",
    fecha: convenios.consultado,
    columnas: ["comunidad", "tipo", "ubigeo", "departamento", "anio_afiliacion", "hectareas_comprometidas", "vigente", "estado", "longitud", "latitud"],
    filas: () => convenios.convenios.map((f) => [f[0], f[1] === "n" ? "nativa" : "campesina", f[2], f[2] ? DEPARTAMENTOS[f[2].slice(0, 2)] ?? null : null, f[3], f[4], f[5] ? "sí" : "no", f[6], f[7], f[8]]),
  },
  {
    clave: "concesiones-forestales",
    titulo: "Concesiones forestales, y con qué se cruzan",
    tema: "Bosques",
    que: "Una concesión por fila: su tipo, el código de su contrato, su región, su superficie, el plazo, cuántas comunidades tienen su centro adentro y qué áreas protegidas se superponen. El registro no trae titular. Una concesión no es una falta.",
    fuente: "SERFOR, geoportal",
    licencia: "Dato público; sin licencia declarada",
    fecha: concesiones.consultado,
    columnas: ["id", "tipo", "contrato", "ubigeo_departamento", "departamento", "hectareas", "anio_inicio", "anio_fin", "longitud", "latitud", "comunidades_adentro", "areas_protegidas_superpuestas", "focos_7d_adentro"],
    filas: () => concesiones.concesiones.map((f) => [f[0], nombreTipo(f[1]), f[2], f[3], f[3] ? DEPARTAMENTOS[f[3]] ?? null : null, f[4], f[5], f[6], f[7], f[8], f[9], f[10].map((c) => concesiones.areas.find((a) => a.codigo === c)?.nombre ?? c).join("; "), f[11]]),
  },
  {
    clave: "sitios-de-mineria-ilegal",
    titulo: "Sitios de minería ilegal en áreas protegidas",
    tema: "Minería",
    que: "Cada sitio que registra el SERNANP en las áreas protegidas y sus alrededores, con su tipo, su estado y su ubicación.",
    fuente: "SERNANP, geoservicios",
    licencia: "Dato abierto del Estado",
    fecha: anp.actualizado,
    columnas: ["area_protegida", "codigo_area", "lugar", "tipo", "estado", "lon", "lat"],
    filas: () => {
      const nombre = new Map(anp.areas.map((a) => [a.codigo, a.nombre]));
      return anp.mineria_ilegal.map((s) => [s.area ? nombre.get(s.area) ?? s.area : null, s.area, s.lugar, s.tipo, s.estado, s.lon, s.lat]);
    },
  },
  {
    clave: "areas-protegidas",
    titulo: "Áreas naturales protegidas del Perú",
    tema: "Áreas protegidas",
    que: "Las áreas nacionales, regionales y privadas: categoría, superficie, norma de creación, el bosque perdido adentro, los sitios de minería ilegal y las especies registradas.",
    fuente: "SERNANP (áreas, deforestación y minería); iNaturalist (especies)",
    licencia: "Dato abierto del Estado; el conteo de especies es de iNaturalist",
    fecha: anp.actualizado,
    columnas: ["codigo", "nombre", "categoria", "ambito", "departamentos", "hectareas", "norma", "fecha_norma", "bosque_perdido_ha_anio", "bosque_perdido_ha_desde_2001", "sitios_mineria_ilegal", "especies_inaturalist", "lon", "lat"],
    filas: () =>
      anp.areas.map((a) => [
        a.codigo, a.nombre, a.categoria, a.ambito, a.departamentos.join("; "), a.hectareas, a.norma, a.fecha_norma,
        a.deforestacion?.ha ?? null, a.deforestacion?.ha_desde_2001 ?? null, a.mineria_ilegal ?? 0, especiesAnp[a.codigo]?.especies ?? null, a.centro[0], a.centro[1],
      ]),
  },
  {
    clave: "focos-de-calor-por-anio",
    titulo: "Focos de calor por año y departamento, desde 2012",
    tema: "Incendios",
    que: "Los focos de calor de cada año en cada departamento, con un solo sensor (VIIRS de Suomi NPP, 375 m) para que los años se puedan comparar. Sólo los de confianza normal o alta sobre vegetación. El último año va a medias.",
    fuente: "NASA FIRMS, archivos anuales por país",
    licencia: "Datos abiertos de la NASA",
    fecha: incendiosHistoria.hasta,
    columnas: ["ubigeo", "departamento", "anio", "focos"],
    filas: () => incendiosHistoria.departamentos.flatMap((d) => incendiosHistoria.anios.map((a, i) => [d.ubigeo, d.nombre, a, d.focos[i]])),
  },
  {
    clave: "focos-de-calor",
    titulo: "Focos de calor de los últimos 7 días",
    tema: "Incendios",
    que: "Cada foco que vieron los satélites VIIRS: fecha y hora de Lima, potencia, confianza, departamento y área protegida si cae en una. Un foco puede ser un incendio forestal o una quema agrícola.",
    fuente: "NASA FIRMS",
    licencia: "Dato abierto de la NASA",
    fecha: incendios.ultimo_foco.slice(0, 10),
    columnas: ["fecha", "hora_lima", "lat", "lon", "satelite", "confianza", "potencia_mw", "departamento", "area_protegida"],
    filas: () => incendios.focos_7d.map((f) => [f.fecha, f.hora, f.lat, f.lon, f.satelite, f.confianza, f.frp, f.ubigeo ? incendios.departamentos?.[f.ubigeo] ?? f.ubigeo : null, f.anp ?? null]),
  },
  {
    clave: "sanciones-osinfor",
    titulo: "Sanciones del OSINFOR a personas jurídicas",
    tema: "Sanciones",
    que: "Todas las sanciones publicadas a titulares de concesiones y permisos forestales (empresas, comunidades, asociaciones). Una sanción puede haber sido apelada.",
    fuente: sanciones.osinfor.nombre,
    licencia: "Dato abierto del Estado",
    fecha: sanciones.osinfor.corte,
    columnas: ["nombre", "departamento", "anio", "titulo_habilitante", "medida", "multa_uit", "infraccion", "resolucion"],
    filas: () => sanciones.osinfor.empresas.map((x) => [x.nombre, x.departamento, x.anio, x.titulo, x.medida, x.multa_uit, x.infraccion, x.resolucion]),
  },
  {
    clave: "sanciones-oefa",
    titulo: "Sanciones del OEFA a empresas",
    tema: "Sanciones",
    que: "Las resoluciones de sanción por contaminar o incumplir obligaciones ambientales, con su sector y su multa.",
    fuente: sanciones.oefa.nombre,
    licencia: "Dato abierto del Estado",
    fecha: sanciones.oefa.corte,
    columnas: ["nombre", "ruc", "departamento", "fecha", "sector", "infracciones", "multa_uit", "medida", "infraccion", "resolucion"],
    filas: () => sanciones.oefa.empresas.map((x) => [x.nombre, sinRuc10(x.ruc), x.departamento, x.fecha, x.sector, x.infracciones, x.multa_uit, x.medida, x.infraccion, x.resolucion]),
  },
  {
    clave: "votaciones-del-congreso",
    titulo: "Cómo votó el Congreso las leyes forestal y mineras",
    tema: "Leyes y Congreso",
    que: "El voto de cada congresista en las votaciones de la Ley 31973 (forestal) y de las leyes que ampliaron el REINFO, según las actas del Pleno.",
    fuente: "Congreso de la República, actas del Pleno",
    licencia: "Documento público",
    fecha: votaciones.consultado,
    columnas: ["ley", "votacion", "fecha", "etapa", "organo", "aprobado", "congresista", "bancada", "voto", "fuente"],
    filas: () =>
      votaciones.leyes.flatMap((l) =>
        l.votaciones.flatMap((v) => (v.votos ?? []).map((x) => [l.ley, v.id, v.fecha, v.etapa, v.organo, v.aprobado ? "sí" : "no", x.congresista, x.bancada, x.voto, v.fuente.url])),
      ),
  },
  {
    clave: "normas-ambientales",
    titulo: "Normas ambientales publicadas en El Peruano",
    tema: "Leyes y Congreso",
    que: `Las normas del sector ambiente desde el ${normas.desde}, con su sumilla y su enlace. Sin designaciones ni renuncias.`,
    fuente: "El Peruano, normas legales",
    licencia: "Documento público",
    fecha: normas.consultado,
    columnas: ["fecha", "tipo", "numero", "entidad", "sumilla", "url"],
    filas: () => normas.normas.filter((n) => !n.personal).map((n) => [n.fecha, n.tipo, n.numero, n.entidad, n.sumilla, n.url]),
  },
  {
    clave: "leyes-clave",
    titulo: "Las leyes que protegen el bosque",
    tema: "Leyes y Congreso",
    que: "Las leyes y reglamentos de base, con su fecha, qué hacen y su texto oficial.",
    fuente: "El Peruano y archivo del Congreso",
    licencia: "Documento público",
    fecha: metas.leyes[metas.leyes.length - 1]?.fecha ?? "",
    columnas: ["norma", "nombre", "fecha", "que_hace", "url"],
    filas: () => metas.leyes.map((l) => [l.numero, l.nombre, l.fecha, l.que_dice, l.url]),
  },
  {
    clave: "sancionados",
    titulo: "Sancionados, uno por fila",
    tema: "Sanciones",
    que: "Cada persona jurídica con sus sanciones recientes del OSINFOR, el SERFOR y el OEFA sumadas: cuántas de cada entidad, sus multas y el año de la primera y la última.",
    fuente: "OSINFOR, SERFOR y OEFA, Plataforma Nacional de Datos Abiertos",
    licencia: "Dato abierto del Estado",
    fecha: sanciones.actualizado,
    columnas: ["nombre", "ruc", "tipo", "sanciones", "osinfor", "serfor", "oefa", "multa_uit", "primera", "ultima", "departamentos", "ficha"],
    filas: () => sancionados().map((s) => [s.nombre, sinRuc10(s.ruc), s.tipo, s.hechos.length, s.porFuente.osinfor, s.porFuente.serfor, s.porFuente.oefa, Math.round(s.multaUit * 100) / 100, s.primera, s.ultima, s.departamentos.join("; "), `https://naturaleza.gobserva.cloud/quien-incumple/${s.clave}`]),
  },
  {
    clave: "especies-por-region",
    titulo: "Especies por región",
    tema: "Flora y fauna",
    que: "En qué regiones se ha visto cada especie con ficha (amenazadas, endémicas y las más vistas): registros confirmados recientes en iNaturalist, hasta 400 por especie.",
    fuente: "iNaturalist, observaciones con grado de investigación",
    licencia: "Datos de iNaturalist (CC BY-NC en su mayoría); aquí sólo conteos",
    fecha: lugaresConsultado,
    columnas: ["id_inaturalist", "nombre", "cientifico", "grupo", "estado", "endemica", "ubigeo", "region", "registros"],
    filas: () => [...especiesPorId().values()].flatMap((e) => (lugaresDe(e.id)?.departamentos ?? []).map(([u, n]) => [e.id, e.nombre, e.cientifico, e.grupo, e.estado?.codigo ?? null, e.endemica ? "sí" : "no", u, DEPARTAMENTOS[u] ?? null, n])),
  },
  {
    clave: "especies-por-mes",
    titulo: "Especies por mes del año",
    tema: "Flora y fauna",
    que: "En qué meses se registra cada especie con ficha, juntando todos los años. Sirve para ver la temporada de cada una (y la de quienes salen a mirar).",
    fuente: "iNaturalist, observaciones con grado de investigación",
    licencia: "Datos de iNaturalist (CC BY-NC en su mayoría); aquí sólo conteos",
    fecha: lugaresConsultado,
    columnas: ["id_inaturalist", "nombre", "cientifico", "ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"],
    filas: () => [...especiesPorId().values()].flatMap((e) => { const l = lugaresDe(e.id); return l ? [[e.id, e.nombre, e.cientifico, ...l.meses]] : []; }),
  },
];

/** CSV con separador de coma, comillas dobles donde hace falta y BOM (para que Excel lea los acentos). */
export function aCsv(c: Conjunto): string {
  const celda = (v: Celda) => {
    if (v == null) return "";
    // Un número se deja tal cual; un texto que empieza con = + - @ (o tabulador) lleva un apóstrofo delante: Excel no lo
    // toma como fórmula.
    const t = typeof v === "string" && /^[=+\-@\t\r]/.test(v) ? `'${v}` : String(v);
    return /[",\n\r;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  return "﻿" + [c.columnas, ...c.filas()].map((f) => f.map(celda).join(",")).join("\r\n") + "\r\n";
}
