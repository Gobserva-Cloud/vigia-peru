/**
 * La procedencia de cada cifra de Gobserva Naturaleza (v2, Fase 1): de qué fuente sale, hasta qué fecha llegan sus datos
 * (fecha de corte), cuándo se generó el archivo y cada cuánto se espera que la fuente se actualice. Con eso el componente
 * `Cifra` muestra fuente y fecha, el indicador dice «al día» o «con retraso», y el botón «Citar» arma su texto.
 *
 * Los archivos de data/naturaleza guardan la fuente como `fuente: { nombre, url }`, la fecha de corte como `actualizado`
 * (o un campo propio: `hasta`, `corte`) y la de generación como `consultado`. Aquí se leen tal cual y se entregan con un
 * solo nombre. Sin dependencias ni alias, para que la prueba del CI pueda cargarlo.
 */
export type Frecuencia = "diaria" | "semanal" | "mensual" | "anual" | "fija";

export type ClaveProcedencia =
  | "alertas"
  | "bosque-ha"
  | "caminos"
  | "focos"
  | "mineria-satelite"
  | "mineria-sitios"
  | "reinfo"
  | "aportes"
  | "areas"
  | "especies"
  | "especies-oficial"
  | "sanciones"
  | "sanciones-osinfor"
  | "sanciones-serfor"
  | "sanciones-oefa"
  | "normas"
  | "metas"
  | "votaciones"
  | "mar-manchas"
  | "mar-anchoveta"
  | "mar-temperatura"
  | "mar-barcos"
  | "territorios";

export interface Procedencia {
  clave: ClaveProcedencia;
  /** Qué mide, en pocas palabras (para la cita y para la lista de fuentes). */
  que: string;
  fuente: string;
  url: string;
  /** Hasta qué fecha llegan los datos (AAAA-MM-DD). */
  corte: string;
  /** Cuándo se generó el archivo (AAAA-MM-DD). */
  generado: string;
  frecuencia: Frecuencia;
}

/** Días que puede pasar desde la fecha de corte antes de decir «con retraso». Lo anual cuenta el año que cierra más el tiempo que la fuente tarda en publicarlo. */
export const UMBRAL_DIAS: Record<Frecuencia, number> = { diaria: 3, semanal: 14, mensual: 62, anual: 730, fija: Infinity };
export const FRECUENCIA_TEXTO: Record<Frecuencia, string> = { diaria: "cada día", semanal: "cada semana", mensual: "cada mes", anual: "cada año", fija: "no cambia" };

type J = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Arma la lista a partir de los archivos ya leídos: `datos.alertas` es alertas.json, `datos.perdida_ha` es perdida_ha.json… */
export function procedencias(datos: Record<string, J>): Procedencia[] {
  const { alertas, perdida_ha, caminos, incendios, mineria, anp, especies, sanciones, normas, metas, votaciones, mar, mar_barcos, territorios } = datos;
  const dia = (s: unknown) => String(s ?? "").slice(0, 10);
  const lista: Procedencia[] = [
    { clave: "alertas", que: "Alertas de pérdida de bosque", fuente: alertas.fuente.nombre, url: alertas.fuente.url, corte: dia(alertas.anio.hasta), generado: dia(alertas.consultado), frecuencia: "mensual" },
    { clave: "bosque-ha", que: "Bosque húmedo amazónico perdido, en hectáreas", fuente: perdida_ha.fuente.nombre, url: perdida_ha.fuente.url, corte: `${perdida_ha.anios[perdida_ha.anios.length - 1]}-12-31`, generado: dia(perdida_ha.consultado), frecuencia: "anual" },
    { clave: "caminos", que: "Caminos abiertos en el bosque", fuente: caminos.fuente.nombre, url: caminos.fuente.url, corte: `${caminos.anios[caminos.anios.length - 1].anio}-12-31`, generado: dia(caminos.consultado), frecuencia: "anual" },
    { clave: "focos", que: "Focos de calor", fuente: incendios.fuente.nombre, url: incendios.fuente.url, corte: dia(incendios.ultimo_foco ?? incendios.actualizado), generado: dia(incendios.consultado), frecuencia: "diaria" },
    { clave: "mineria-satelite", que: "Minería vista por el satélite", fuente: mineria.amw.fuente.nombre, url: mineria.amw.fuente.url, corte: dia(mineria.consultado), generado: dia(mineria.consultado), frecuencia: "anual" },
    { clave: "mineria-sitios", que: "Sitios de minería ilegal en áreas protegidas", fuente: mineria.sernanp.fuente.nombre, url: mineria.sernanp.fuente.url, corte: dia(mineria.sernanp.actualizado), generado: dia(mineria.consultado), frecuencia: "mensual" },
    { clave: "reinfo", que: "Inscripciones vigentes en el REINFO", fuente: mineria.reinfo.fuente.nombre, url: mineria.reinfo.fuente.url, corte: dia(mineria.reinfo.actualizado), generado: dia(mineria.consultado), frecuencia: "mensual" },
    { clave: "areas", que: "Áreas protegidas y bosque perdido adentro", fuente: anp.fuente.nombre, url: anp.fuente.url, corte: dia(anp.actualizado), generado: dia(anp.consultado), frecuencia: "mensual" },
    { clave: "especies", que: "Especies registradas y avistamientos", fuente: especies.fuente.nombre, url: especies.fuente.url, corte: dia(especies.consultado), generado: dia(especies.consultado), frecuencia: "mensual" },
    { clave: "especies-oficial", que: "Cifras oficiales de diversidad biológica", fuente: especies.oficiales.fuente.nombre, url: especies.oficiales.fuente.url, corte: "2019-12-31", generado: dia(especies.consultado), frecuencia: "fija" },
    { clave: "sanciones", que: "Sanciones ambientales del OSINFOR, el SERFOR y el OEFA", fuente: sanciones.fuente.nombre, url: sanciones.fuente.url, corte: dia(sanciones.actualizado), generado: dia(sanciones.consultado), frecuencia: "anual" },
    { clave: "sanciones-osinfor", que: "Sanciones del OSINFOR", fuente: sanciones.osinfor.nombre, url: sanciones.osinfor.url, corte: dia(sanciones.osinfor.corte), generado: dia(sanciones.consultado), frecuencia: "anual" },
    { clave: "sanciones-serfor", que: "Sanciones del SERFOR", fuente: sanciones.serfor.nombre, url: sanciones.serfor.url, corte: dia(sanciones.serfor.corte), generado: dia(sanciones.consultado), frecuencia: "anual" },
    { clave: "sanciones-oefa", que: "Sanciones del OEFA", fuente: sanciones.oefa.nombre, url: sanciones.oefa.url, corte: dia(sanciones.oefa.corte), generado: dia(sanciones.consultado), frecuencia: "anual" },
    { clave: "normas", que: "Normas ambientales publicadas", fuente: normas.fuente.nombre, url: normas.fuente.url, corte: dia(normas.actualizado), generado: dia(normas.consultado), frecuencia: "semanal" },
    { clave: "metas", que: "Metas climáticas y emisiones", fuente: metas.fuente.nombre, url: metas.fuente.url, corte: dia(metas.actualizado), generado: dia(metas.consultado), frecuencia: "anual" },
    { clave: "votaciones", que: "Votaciones del Congreso", fuente: "Congreso de la República, actas del Pleno", url: "https://www.congreso.gob.pe/", corte: dia(votaciones.consultado), generado: dia(votaciones.consultado), frecuencia: "fija" },
  ];
  if (mar) {
    lista.push(
      { clave: "mar-manchas", que: "Posibles manchas de petróleo en el mar", fuente: mar.manchas.fuente.nombre, url: mar.manchas.fuente.url, corte: dia(mar.manchas.hasta), generado: dia(mar.consultado), frecuencia: "mensual" },
      { clave: "mar-anchoveta", que: "Anchoveta descargada por puerto", fuente: mar.anchoveta.fuente.nombre, url: mar.anchoveta.fuente.url, corte: dia(mar.anchoveta.corte ?? mar.consultado), generado: dia(mar.consultado), frecuencia: "anual" },
      { clave: "mar-temperatura", que: "Temperatura del mar en la orilla", fuente: mar.temperatura.fuente.nombre, url: mar.temperatura.fuente.url, corte: dia(mar.temperatura.hasta), generado: dia(mar.consultado), frecuencia: "mensual" },
    );
  }
  if (mar_barcos) {
    // «hasta» es el primer día que ya no entra: el corte es el día anterior.
    const corte = new Date(Date.parse(`${dia(mar_barcos.hasta)}T00:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
    lista.push({ clave: "mar-barcos", que: "Horas de pesca aparente por bandera, dentro y junto a las 200 millas", fuente: mar_barcos.fuente.nombre, url: mar_barcos.fuente.url, corte, generado: dia(mar_barcos.consultado), frecuencia: "mensual" });
  }
  if (territorios) {
    lista.push({ clave: "territorios", que: "Comunidades nativas y campesinas, y reservas indígenas", fuente: territorios.fuente.nombre, url: territorios.fuente.url, corte: dia(territorios.consultado), generado: dia(territorios.consultado), frecuencia: "anual" });
  }
  if (mineria.financia) {
    lista.push({ clave: "aportes", que: "Aportes a la política de personas del REINFO", fuente: "REINFO (INGEMMET y MINEM) y ONPE Claridad", url: mineria.financia.fuentes[1].url, corte: dia(mineria.financia.consultado), generado: dia(mineria.financia.consultado), frecuencia: "anual" });
  }
  return lista;
}

export interface Frescura {
  estado: "al-dia" | "retraso";
  texto: string;
  /** Días desde la fecha de corte. */
  dias: number;
}

/** «Al día» si la fecha de corte está dentro del umbral de su frecuencia; si no, «con retraso». `hoy` en AAAA-MM-DD. */
export function frescura(p: Pick<Procedencia, "corte" | "frecuencia">, hoy: string): Frescura {
  const dias = Math.max(0, Math.round((Date.parse(`${hoy}T00:00:00Z`) - Date.parse(`${p.corte}T00:00:00Z`)) / 86_400_000));
  const tarde = dias > UMBRAL_DIAS[p.frecuencia];
  return { estado: tarde ? "retraso" : "al-dia", texto: tarde ? "Con retraso" : "Al día", dias };
}

/** El texto de una cita: la fuente original, la fecha de corte, «vía Gobserva Naturaleza», la URL exacta y la fecha de consulta. */
export function textoCita(p: Pick<Procedencia, "que" | "fuente" | "url" | "corte">, opciones: { valor?: string; urlVista: string; consultado: string }): string {
  const fecha = (s: string) => {
    const [a, m, d] = s.split("-").map(Number);
    const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
    return `${d} de ${MES[m - 1]} de ${a}`;
  };
  return `${p.que}${opciones.valor ? `: ${opciones.valor}` : ""}. Fuente: ${p.fuente} (${p.url}), datos al ${fecha(p.corte)}. Vía Gobserva Naturaleza, ${opciones.urlVista}, consultado el ${fecha(opciones.consultado)}.`;
}
