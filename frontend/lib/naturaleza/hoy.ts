/**
 * «Lo último» de Gobserva Naturaleza: lo más reciente de cada fuente, en titulares con su cifra, sus tres o cuatro datos,
 * su fecha y su fuente (2026-11-28, para ONG y periodistas: qué cambió sin recorrer ocho secciones). Lo usan la página
 * /hoy, que además lo deja copiar como texto, y el MCP. Sólo servidor.
 */
import "server-only";
import { hectareas } from "@/components/naturaleza/marco/comun";
import type { NombreIconoPixel } from "@/components/naturaleza/pixel/iconosPixel";
import { numero } from "../formato";
import { alertas, fechaCorta, rangoFechas } from "./datos";
import { claveSancionado } from "./empresas";
import { mineria } from "./mineria";
import { barcos, fichasBarcos, mar, nombreBandera } from "./mar";
import { permisos } from "./permisos";
import { anp, incendios, normas, sanciones } from "./resumen";

export interface Novedad {
  clave: string;
  tema: string;
  icono: NombreIconoPixel;
  tono: "acento" | "fuego" | "oro" | "perdida";
  /** La cifra grande y lo que cuenta. */
  cifra: string;
  cuenta: string;
  titular: string;
  datos: { texto: string; valor: string; ruta?: string }[];
  /** Hasta cuándo llega el dato (ISO). */
  fecha: string;
  fuente: string;
  ruta: string;
  enlace: string;
  /** Lo que hay que saber para no leer mal la cifra. */
  ojo?: string;
}

/** Kilómetros cuadrados con un decimal: las manchas chicas no deben salir como «0». */
const km2 = (v: number) => (v < 0.1 ? "menos de 0,1" : v.toLocaleString("es-PE", { maximumFractionDigits: 1 }));

const MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];

/** La pesca junto a las 200 millas en el último mes cerrado, contra el anterior. */
function pesca(): Novedad[] {
  const ultimo = barcos.franja_mensual.at(-1);
  const previo = barcos.franja_mensual.at(-2);
  if (!ultimo) return [];
  const suma = (x: { horas: Record<string, number> }) => Object.values(x.horas).reduce((s, v) => s + v, 0);
  const total = suma(ultimo);
  const antes = previo ? suma(previo) : 0;
  const orden = Object.entries(ultimo.horas).sort((a, b) => b[1] - a[1]);
  const mes = `${MES[Number(ultimo.mes.slice(5)) - 1]} de ${ultimo.mes.slice(0, 4)}`;
  const cambio = antes ? Math.round(((total - antes) / antes) * 100) : null;
  return [
    {
      clave: "pesca",
      tema: "Pesca",
      icono: "ave",
      tono: "fuego",
      cifra: numero(Math.round(total)),
      cuenta: `horas de pesca en ${mes}, en la franja de alta mar pegada a las 200 millas`,
      titular: `${orden[0] ? `${Math.round((orden[0][1] / Math.max(1, total)) * 100)} % fueron de barcos de ${nombreBandera(orden[0][0])}` : "Sin pesca registrada"}${cambio != null ? `; ${cambio >= 0 ? `${numero(cambio)} % más` : `${numero(-cambio)} % menos`} que el mes anterior` : ""}`,
      // recorte: las cuatro banderas con más horas ese mes.
      datos: [...orden.slice(0, 4).map(([b, h]) => ({ texto: nombreBandera(b), valor: `${numero(Math.round(h))} h` })), { texto: "Barcos con página propia", valor: numero(fichasBarcos.fichas.length), ruta: "/mar?ver=entran" }],
      fecha: barcos.hasta,
      fuente: "Global Fishing Watch (CC BY-NC)",
      ruta: "/mar",
      enlace: "Ver el año mes a mes en el mapa",
      ojo: "Es pesca aparente, estimada por cómo se mueve cada barco que transmite su posición. Pescar fuera de las 200 millas es legal.",
    },
  ];
}

/** Los permisos de pesca que PRODUCE publicó para barcos de otra bandera: el más reciente y cuántos barcos lo tienen. */
function permisosDePesca(): Novedad[] {
  const todas = permisos.barcos.flatMap((b) => b.resoluciones.filter((r) => r.publicada).map((r) => ({ ...r, barco: b.nombre })));
  if (!todas.length) return [];
  todas.sort((a, b) => ((a.publicada as string) < (b.publicada as string) ? 1 : -1));
  const con = permisos.barcos.filter((b) => b.resoluciones.some((r) => r.tipo === "otorga" || r.tipo === "renueva")).length;
  const verbo = { otorga: "otorga el permiso a", renueva: "renueva el permiso de", "no procede": "no da el permiso a", termina: "termina el permiso de", otra: "resuelve sobre" } as const;
  return [
    {
      clave: "permisos-pesca",
      tema: "Permisos de pesca",
      icono: "normas",
      tono: "acento",
      cifra: `${con} de ${permisos.consultados}`,
      cuenta: "barcos de otra bandera que pescaron dentro de las 200 millas tienen un permiso de PRODUCE publicado",
      titular: `La más reciente, del ${fechaCorta(todas[0].publicada as string)}, ${verbo[todas[0].tipo]} ${todas[0].barco}`,
      // recorte: las cuatro resoluciones más recientes.
      datos: todas.slice(0, 4).map((r) => ({ texto: `${r.barco}, ${fechaCorta(r.publicada as string)}`, valor: r.tipo === "otorga" ? "Otorga" : r.tipo === "renueva" ? "Renueva" : r.tipo === "no procede" ? "No procede" : "Otro" })),
      fecha: todas[0].publicada as string,
      fuente: "Ministerio de la Producción, resoluciones de la DGPCHDI",
      ruta: "/mar?ver=barcos-tabla",
      enlace: "Ver barco por barco",
      ojo: "Que no se halle una resolución no prueba pesca sin permiso: puede estar publicada con otro nombre.",
    },
  ];
}

export function novedades(): Novedad[] {
  const u = alertas.ultima;
  const mesAnterior = alertas.anio.por_mes.at(-2);
  const mesUltimo = alertas.anio.por_mes.at(-1);
  const pico = [...incendios.por_dia].sort((a, b) => b.n - a.n)[0];
  const amw = mineria.amw.anios.at(-1)!;
  const amwAntes = mineria.amw.anios.at(-2);
  const def = anp.totales.deforestacion;
  const recientes = normas.normas.filter((n) => !n.personal);
  const semana = recientes.filter((n) => n.fecha >= new Date(new Date(normas.actualizado).getTime() - 7 * 864e5).toISOString().slice(0, 10));
  const serfor = sanciones.serfor.empresas.filter((x) => x.fecha).slice(0, 3);
  const manchas = [...mar.manchas.lista].sort((x, y) => (x.fecha < y.fecha ? 1 : -1));

  return [
    {
      clave: "bosque",
      tema: "Bosque",
      icono: "deforestacion",
      tono: "perdida",
      cifra: numero(u.alertas),
      cuenta: `alertas de pérdida de bosque, ${rangoFechas(u.desde, u.hasta)}`,
      titular: `${u.por_departamento[0].nombre} y ${u.distritos[0].distrito} encabezan la última entrega de alertas`,
      datos: [
        ...u.por_departamento.slice(0, 3).map((d) => ({ texto: d.nombre, valor: numero(d.alertas), ruta: `/regiones/${d.ubigeo}` })),
        { texto: `Distrito con más: ${u.distritos[0].distrito}, ${u.distritos[0].provincia}`, valor: numero(u.distritos[0].alertas), ruta: `/deforestacion?departamento=${u.distritos[0].ubigeo.slice(0, 2)}&p=distritos` },
        { texto: `En todo ${alertas.anio.anio}`, valor: numero(alertas.anio.alertas) },
      ],
      fecha: u.hasta,
      fuente: "Geobosques, Ministerio del Ambiente",
      ruta: "/deforestacion",
      enlace: "Ver las alertas en el mapa",
      ojo: mesAnterior && mesUltimo ? `Una alerta es un punto de 30 m donde el satélite vio desaparecer el bosque, no una hectárea. En el último mes completo hubo ${numero(mesUltimo.alertas)}; en el anterior, ${numero(mesAnterior.alertas)}.` : undefined,
    },
    {
      clave: "fuego",
      tema: "Fuego",
      icono: "incendios",
      tono: "fuego",
      cifra: numero(incendios.total_7d),
      cuenta: "focos de calor en los últimos 7 días",
      titular: `${incendios.por_departamento_7d[0].departamento} concentra ${numero(incendios.por_departamento_7d[0].n)} de los ${numero(incendios.total_7d)} focos de la semana`,
      datos: [
        { texto: "En las últimas 24 horas", valor: numero(incendios.total_24h) },
        ...incendios.por_departamento_7d.slice(0, 3).map((d) => ({ texto: d.departamento, valor: numero(d.n), ruta: `/regiones/${d.ubigeo}` })),
        { texto: "Dentro de áreas protegidas", valor: numero(incendios.dentro_de_anp_7d) },
        ...(incendios.por_anp_7d[0] ? [{ texto: `La más afectada: ${incendios.por_anp_7d[0].nombre}`, valor: numero(incendios.por_anp_7d[0].n), ruta: `/areas-protegidas/${incendios.por_anp_7d[0].codigo}` }] : []),
      ],
      fecha: incendios.actualizado,
      fuente: "NASA FIRMS, satélites VIIRS",
      ruta: "/incendios",
      enlace: "Ver los focos en el mapa",
      ojo: `Un foco es calor visto desde el satélite: puede ser una quema agrícola y no un incendio forestal. El día con más focos fue el ${fechaCorta(pico.fecha)}, con ${numero(pico.n)}.`,
    },
    {
      clave: "mineria",
      tema: "Minería",
      icono: "mineria",
      tono: "oro",
      cifra: hectareas(amw.ha_nuevas),
      cuenta: `de minería nueva en la Amazonía peruana en ${amw.anio}${amw.anio === new Date().getFullYear() ? ", hasta lo confirmado" : ""}`,
      titular: `La minería vista por el satélite ya cubre ${hectareas(amw.ha_acumuladas)}`,
      datos: [
        ...(amwAntes ? [{ texto: `Nuevas en ${amwAntes.anio}`, valor: hectareas(amwAntes.ha_nuevas) }] : []),
        ...mineria.amw.por_departamento.slice(0, 2).map((d) => ({ texto: d.nombre.replace(/\bDe\b/g, "de"), valor: hectareas(d.ha), ruta: `/regiones/${d.ubigeo}` })),
        { texto: "Sitios de minería ilegal dentro de áreas protegidas (SERNANP)", valor: `${numero(mineria.sernanp.dentro)}, ${numero(mineria.sernanp.por_area.reduce((t, a) => t + a.activos, 0))} activos` },
        { texto: "Inscripciones vigentes en el REINFO", valor: numero(mineria.reinfo.total) },
      ],
      fecha: mineria.sernanp.actualizado,
      fuente: "Amazon Mining Watch; SERNANP; INGEMMET",
      ruta: "/mineria-ilegal",
      enlace: "Ver la minería año por año",
      ojo: "El satélite ve la cicatriz de la minería, no si tiene permiso: no toda esa superficie es ilegal.",
    },
    {
      clave: "areas",
      tema: "Áreas protegidas",
      icono: "areas",
      tono: "acento",
      cifra: hectareas(def.ha),
      cuenta: `de bosque perdido dentro de áreas protegidas en ${def.anio}`,
      titular: `${numero(def.areas_con_hallazgos)} de las ${numero(def.areas_monitoreadas)} áreas vigiladas perdieron bosque adentro este año`,
      datos: def.por_causa.slice(0, 4).map((c) => ({ texto: `Por ${c.causa.toLowerCase()}`, valor: hectareas(c.ha) })),
      fecha: def.hasta,
      fuente: "SERNANP",
      ruta: "/areas-protegidas",
      enlace: "Ver qué pasa en cada área",
    },
    {
      clave: "normas",
      tema: "Normas",
      icono: "normas",
      tono: "acento",
      cifra: numero(semana.length),
      cuenta: "normas ambientales en El Peruano en la última semana",
      titular: recientes[0] ? `Lo último: ${recientes[0].sumilla.replace(/\.$/, "")}` : "Sin normas nuevas",
      datos: recientes.slice(0, 4).map((n) => ({ texto: `${n.tipo} ${n.numero}`, valor: fechaCorta(n.fecha) })),
      fecha: normas.actualizado,
      fuente: "Diario Oficial El Peruano",
      ruta: "/normas?ver=normas",
      enlace: "Leer las normas",
    },
    ...(manchas[0]
      ? [
          {
            clave: "mar",
            tema: "Mar",
            icono: "satelite" as const,
            tono: "oro" as const,
            cifra: numero(mar.manchas.total),
            cuenta: `posibles manchas de petróleo dentro de las 200 millas, desde ${mar.manchas.desde.slice(0, 4)}`,
            titular: `La más reciente es del ${fechaCorta(manchas[0].fecha)}: unos ${km2(manchas[0].km2)} km²`,
            datos: manchas.slice(0, 4).map((m) => ({ texto: fechaCorta(m.fecha), valor: `${km2(m.km2)} km²` })),
            fecha: mar.manchas.hasta,
            fuente: "SkyTruth Cerulean, sobre imágenes de radar Sentinel-1",
            ruta: "/mar?ver=manchas-tabla",
            enlace: "Ver cada mancha con su imagen de radar",
            ojo: "Las ve un modelo en imágenes de radar: una mancha no es un derrame confirmado.",
          },
        ]
      : []),
    ...pesca(),
    ...permisosDePesca(),
    {
      clave: "sanciones",
      tema: "Sanciones",
      icono: "quien",
      tono: "fuego",
      cifra: numero(sanciones.osinfor.total + sanciones.serfor.total),
      cuenta: "sanciones forestales en los registros del OSINFOR y el SERFOR",
      titular: serfor[0] ? `La sanción forestal más reciente es del ${fechaCorta(serfor[0].fecha!)}` : "Sanciones forestales",
      datos: [
        ...serfor.map((x) => ({ texto: x.nombre, valor: fechaCorta(x.fecha!), ruta: claveSancionado(x.nombre) ? `/quien-incumple/${claveSancionado(x.nombre)}` : undefined })),
        { texto: "Multas del OSINFOR, en total", valor: `${numero(Math.round(sanciones.osinfor.multa_total_uit))} UIT` },
      ],
      fecha: sanciones.serfor.corte,
      fuente: "OSINFOR y SERFOR, Plataforma Nacional de Datos Abiertos",
      ruta: "/quien-incumple?ver=forestal",
      enlace: "Ver quién incumple",
      ojo: `El registro del OEFA (contaminación) no se actualiza desde el ${fechaCorta(sanciones.oefa.corte)}: por eso no está aquí.`,
    },
  ];
}

/** Las novedades como texto llano, para pegar en un informe o un boletín: cada una con su fecha y su fuente. */
export function novedadesComoTexto(sitio: string): string {
  return [
    "Lo último de la naturaleza del Perú, según Gobserva Naturaleza",
    "",
    ...novedades().flatMap((n) => [
      `${n.tema.toUpperCase()}: ${n.cifra} ${n.cuenta}.`,
      `${n.titular}.`,
      ...n.datos.map((d) => `  ${d.texto}: ${d.valor}`),
      ...(n.ojo ? [`Ojo: ${n.ojo}`] : []),
      `Fuente: ${n.fuente}, al ${fechaCorta(n.fecha)}. ${sitio}${n.ruta}`,
      "",
    ]),
  ].join("\n");
}
