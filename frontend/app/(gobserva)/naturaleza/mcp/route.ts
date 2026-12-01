import especiesAnpJson from "@/data/naturaleza/anp_especies.json";
import votacionesJson from "@/data/naturaleza/votaciones.json";
import incendiosHistoriaJson from "@/data/naturaleza/incendios_historia.json";
import mineriaHistoriaJson from "@/data/naturaleza/mineria_historia.json";
import petroleoJson from "@/data/naturaleza/petroleo.json";
import { aqui } from "@/lib/naturaleza/aqui";
import { concesiones, nombreTipo } from "@/lib/naturaleza/concesiones";
import { enAnillo } from "@/lib/naturaleza/geo";
import { comunidades, territorios } from "@/lib/naturaleza/territorios";
import { perdidaHa, resumenPerdida } from "@/lib/naturaleza/bosque";
import { indice } from "@/lib/naturaleza/buscar";
import { catastro, catastroAnp, catastroDe, catastroDeArea } from "@/lib/naturaleza/catastro";
import { CATEGORIAS } from "@/lib/naturaleza/categorias";
import { derechosEn } from "@/lib/naturaleza/derechos";
import { CONJUNTOS } from "@/lib/naturaleza/conjuntos";
import { distritos } from "@/lib/naturaleza/distritos";
import { FUENTES_SANCION, sancionados } from "@/lib/naturaleza/empresas";
import { CATEGORIA_UICN, especiesPorId, lugaresDe } from "@/lib/naturaleza/especies";
import { novedades } from "@/lib/naturaleza/hoy";
import { LEYES_DETALLE } from "@/lib/naturaleza/leyes";
import { barcos, fichasBarcos, mar, nombreBandera } from "@/lib/naturaleza/mar";
import { cruzar, permisoDe, permisos } from "@/lib/naturaleza/permisos";
import { mineria } from "@/lib/naturaleza/mineria";
import { provincias } from "@/lib/naturaleza/provincias";
import { centroConcesion, codigoValido, estadoConcesion, leerConcesion, leerEnLista, sustanciaTexto, urlConcesion, urlConcesionesLugar, type ConcesionEnLista, type ConcesionFicha } from "@/lib/naturaleza/catastro-minero";
import { lugarDe } from "@/lib/naturaleza/ubigeos";
import { concesionesDeSancionado } from "@/lib/naturaleza/titulares-servidor";
import titularesMinerosJson from "@/data/naturaleza/mineria_titulares.json";

const titularesMineros = titularesMinerosJson as unknown as { consultado: string; nota: string; fuente: { nombre: string; url: string }; totales: Record<string, number>; empresas: unknown[]; personas: unknown[]; familias: unknown[] };
import { crucesConcesion } from "@/lib/naturaleza/cruces-concesion";
import { enSoles, medidasDe, partir, parteOefa } from "@/lib/naturaleza/sancion";
import { ramsar } from "@/lib/naturaleza/ramsar";
import { DEPARTAMENTOS, regiones, ubigeoDe } from "@/lib/naturaleza/regiones";
import { anp, anpExtra, metas } from "@/lib/naturaleza/resumen";

/**
 * El servidor MCP de Gobserva Naturaleza (https://naturaleza.gobserva.cloud/mcp), abierto y sin cuenta (2026-11-28, el
 * usuario: «tenemos que construir algún MCP de ello»). Habla JSON-RPC 2.0 sobre HTTP (el transporte «Streamable HTTP» del
 * Model Context Protocol, sin estado: cada POST se responde con un JSON) y expone veinticuatro herramientas de sólo lectura sobre
 * los mismos datos que el sitio. Cada respuesta trae su fuente y el enlace a la página, para que el asistente cite.
 *
 * Privacidad: lo mismo que el sitio. Las sanciones sólo nombran personas jurídicas; no hay DNI ni RUC 10; los congresistas
 * figuran por sus votos, que son actos públicos.
 */
export const dynamic = "force-dynamic";

const H = "https://naturaleza.gobserva.cloud";
const CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "content-type, mcp-session-id, mcp-protocol-version, authorization", "access-control-allow-methods": "POST, OPTIONS" };
const limpio = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").trim();
const especiesAnp = (especiesAnpJson as unknown as { areas: Record<string, { especies: number; destacadas: { nombre: string; cientifico: string; grupo: string; n: number }[] }> }).areas;
const votaciones = votacionesJson as unknown as {
  leyes: { ley: string; titulo: string; publicada: string; resumen: string; votaciones: { id: string; fecha: string; etapa: string; organo: string; aprobado: boolean; resultado: { si: number; no: number; abstencion: number }; nota?: string; fuente: { url: string }; votos?: { congresista: string; bancada: string | null; voto: string }[] }[] }[];
};

type Args = Record<string, unknown>;
const petroleo = petroleoJson as unknown as { consultado: string; fuente: { nombre: string; url: string }; nota: string; totales: Record<string, number>; lotes: { lote: string; operador: string | null; contrato: string | null; zona: string | null; suscrito: string | null; ha: number; nativas: number; campesinas: number; areas: { codigo: string; nombre: string }[]; anillos: number[][] }[]; oleoducto: { km: number; nativas_a_5km: number } };
const loteCorto = (l: (typeof petroleo.lotes)[number]) => ({ lote: l.lote, operador: l.operador, contrato: l.contrato, zona: l.zona, suscrito: l.suscrito, hectareas: l.ha, comunidades_nativas_adentro: l.nativas, comunidades_campesinas_adentro: l.campesinas, areas_protegidas_superpuestas: l.areas.map((x) => x.nombre) });
const areaDeConcesion = (c: string) => concesiones.areas.find((x) => x.codigo === c)?.nombre ?? c;
const concesionCorta = (f: (typeof concesiones.concesiones)[number]) => ({ contrato: f[2], tipo: nombreTipo(f[1]), region: f[3] ? DEPARTAMENTOS[f[3]] ?? null : null, hectareas: f[4], inicio: f[5], fin: f[6], lat: f[8], lon: f[7], comunidades_adentro: f[9], areas_protegidas_superpuestas: f[10].map(areaDeConcesion) });
const incendiosHistoria = incendiosHistoriaJson as unknown as { anios: number[]; pais: number[]; hasta: string; departamentos: { ubigeo: string; nombre: string; focos: number[] }[]; nota: string; fuente: { nombre: string; url: string } };
const mineriaHistoria = mineriaHistoriaJson as unknown as { anios: number[]; pais: number[]; departamentos: { ubigeo: string; nombre: string; ha: number[] }[]; nota: string; fuente: { nombre: string; url: string } };
// Lo que escribe quien llama se recorta a 120 caracteres: nadie busca con más, y así no se le hace trabajar de más al servidor.
const texto = (a: Args, k: string) => (typeof a[k] === "string" ? (a[k] as string).trim().slice(0, 120) : "");

const HERRAMIENTAS: { name: string; description: string; inputSchema: object; run: (a: Args) => unknown | Promise<unknown> }[] = [
  {
    name: "buscar",
    description: "Busca por nombre en todo Gobserva Naturaleza: regiones, áreas protegidas, distritos con alertas de deforestación, especies, personas jurídicas sancionadas, leyes, secciones y tablas de datos. Devuelve el tipo, una línea de contexto y el enlace. Úsala primero cuando sólo tengas un nombre.",
    inputSchema: { type: "object", properties: { texto: { type: "string", description: "Lo que se busca: «Tambopata», «Ucayali», «Ley 31973»." } }, required: ["texto"] },
    run: (a) => {
      const palabras = limpio(texto(a, "texto")).split(/\s+/).filter(Boolean);
      if (!palabras.length) return { error: "Escribe qué buscar." };
      const r = indice().filter((x) => palabras.every((p) => limpio(`${x.n} ${x.d}`).includes(p))).slice(0, 15);
      return { resultados: r.map((x) => ({ tipo: x.t, nombre: x.n, contexto: x.d, url: `${H}${x.r}` })), total: r.length };
    },
  },
  {
    name: "ficha_region",
    description: "Todo lo que se sabe de una región (departamento) del Perú: alertas de pérdida de bosque del año y sus distritos, minería vista por satélite, focos de calor de 7 días, áreas protegidas, sitios de minería ilegal, sanciones y mineros en formalización, con su puesto entre las 25. Sin argumento, lista las 25.",
    inputSchema: { type: "object", properties: { region: { type: "string", description: "Nombre («Madre de Dios») o ubigeo de dos cifras («17»)." } } },
    run: (a) => {
      const q = texto(a, "region");
      const todas = regiones();
      if (!q) return { regiones: todas.map((r) => ({ ubigeo: r.ubigeo, nombre: r.nombre, alertas_bosque: r.alertas, mineria_ha: r.mineriaHa, focos_7d: r.focos7d, areas_protegidas: r.areas.length })) };
      const r = todas.find((x) => x.ubigeo === q || x.ubigeo === ubigeoDe(q));
      if (!r) return { error: `No hay una región «${q}».`, regiones: todas.map((x) => x.nombre) };
      const cat = catastroDe(r.ubigeo);
      return { ...r, areas: r.areas.slice(0, 20), concesiones_mineras: cat ? { tituladas: cat.tituladas, tituladas_ha: cat.tituladas_ha, en_tramite: cat.en_tramite, en_tramite_ha: cat.en_tramite_ha, nota: catastro.nota, consultado: catastro.consultado } : null, url: `${H}/regiones/${r.ubigeo}`, fuentes: "Geobosques (MINAM), Amazon Mining Watch, NASA FIRMS, SERNANP, OSINFOR, OEFA, INGEMMET", nota: "Una alerta es un punto donde el satélite vio desaparecer el bosque, no una medida de hectáreas. Un área que cruza dos regiones cuenta en las dos." };
    },
  },
  {
    name: "ficha_area_protegida",
    description: "La ficha de un área natural protegida: categoría y qué se puede hacer adentro, superficie, norma de creación, bosque perdido adentro por año, sitios de minería ilegal, especies registradas (iNaturalist) y resumen.",
    inputSchema: { type: "object", properties: { area: { type: "string", description: "Nombre o parte del nombre («Tambopata») o código («rn09»)." } }, required: ["area"] },
    run: (a) => {
      const q = limpio(texto(a, "area"));
      const hallados = anp.areas.filter((x) => x.codigo === q || limpio(x.nombre).includes(q));
      if (!hallados.length) return { error: `No hay un área protegida «${texto(a, "area")}».` };
      if (hallados.length > 1 && !hallados.some((x) => x.codigo === q || limpio(x.nombre) === q)) return { varias: hallados.slice(0, 15).map((x) => ({ codigo: x.codigo, nombre: x.nombre })), nota: "Pide una por su código." };
      const x = hallados.find((y) => y.codigo === q || limpio(y.nombre) === q) ?? hallados[0];
      const vida = especiesAnp[x.codigo];
      return {
        codigo: x.codigo, nombre: x.nombre, categoria: x.categoria, concesiones_mineras_adentro: (() => { const c = catastroDeArea(x.codigo); return c ? { tituladas: c.tituladas, en_tramite: c.en_tramite, hectareas: c.ha, porcentaje_del_area: c.pct, nota: catastroAnp.nota } : { tituladas: 0, en_tramite: 0 }; })(), que_es: CATEGORIAS[x.categoria]?.que, que_se_puede_hacer: CATEGORIAS[x.categoria]?.permite, ambito: x.ambito, departamentos: x.departamentos,
        hectareas: x.hectareas, norma: x.norma, fecha_norma: x.fecha_norma, centro: x.centro,
        bosque_perdido_adentro: x.deforestacion ? { anio: x.deforestacion.anio, ha: x.deforestacion.ha, ha_desde_2001: x.deforestacion.ha_desde_2001, por_anio: x.deforestacion.por_anio } : "Fuera del monitoreo de deforestación del SERNANP",
        sitios_mineria_ilegal: anp.mineria_ilegal.filter((s) => s.area === x.codigo).map((s) => ({ lugar: s.lugar, tipo: s.tipo, estado: s.estado })),
        especies_registradas: vida ? { total: vida.especies, mas_registradas: vida.destacadas.map((e) => ({ nombre: e.nombre, cientifico: e.cientifico, grupo: e.grupo, registros: e.n })) } : null,
        resumen: anpExtra[x.codigo]?.wikipedia?.resumen ?? null,
        url: `${H}/areas-protegidas/${x.codigo}`, fuentes: "SERNANP; iNaturalist (especies, en el rectángulo que encierra el área); Wikipedia (resumen)",
      };
    },
  },
  {
    name: "lo_ultimo",
    description: "Lo más reciente de cada fuente, en titulares: alertas de pérdida de bosque de la última entrega, focos de calor de 7 días, minería nueva del año, bosque perdido en áreas protegidas, normas de la semana y sanciones forestales recientes. Cada uno con su cifra, su fecha, su fuente y la advertencia para no leerlo mal. Úsala para «qué pasó esta semana».",
    inputSchema: { type: "object", properties: { tema: { type: "string", description: "Opcional: «bosque», «fuego», «mineria», «areas», «normas» o «sanciones»." } } },
    run: (a) => {
      const t = limpio(texto(a, "tema"));
      const todas = novedades();
      const elegidas = t ? todas.filter((n) => n.clave === t || limpio(n.tema).includes(t)) : todas;
      if (!elegidas.length) return { error: `No hay un tema «${texto(a, "tema")}».`, temas: todas.map((n) => n.clave) };
      return { novedades: elegidas.map((n) => ({ tema: n.tema, cifra: `${n.cifra} ${n.cuenta}`, titular: n.titular, datos: n.datos.map((d) => ({ que: d.texto, valor: d.valor, ...(d.ruta ? { url: `${H}${d.ruta}` } : {}) })), ojo: n.ojo, fecha: n.fecha, fuente: n.fuente, url: `${H}${n.ruta}` })), url: `${H}/hoy` };
    },
  },
  {
    name: "bosque_perdido",
    description: "Cuántas hectáreas de bosque húmedo amazónico se perdieron cada año de 2001 a 2024, en todo el Perú o en un departamento, según la tabla oficial de Geobosques: la serie anual, el total, el año más alto, el bosque que quedaba en pie y el cambio del último año frente a los cinco anteriores. Úsala para cifras de deforestación en hectáreas; las alertas del año en curso no son hectáreas.",
    inputSchema: { type: "object", properties: { region: { type: "string", description: "Nombre o ubigeo de un departamento con bosque amazónico («Ucayali», «25»). Sin él, el país y el ranking de departamentos." } } },
    run: (a) => {
      const q = texto(a, "region");
      const fuente = { nombre: perdidaHa.fuente.nombre, url: perdidaHa.fuente.url, consultado: perdidaHa.consultado, nota: perdidaHa.nota };
      const serie = (ha: number[]) => perdidaHa.anios.map((anio, i) => ({ anio, hectareas: ha[i] }));
      if (!q) {
        return {
          pais: { ...resumenPerdida(perdidaHa.pais.ha), bosque_en_pie_2024_ha: perdidaHa.pais.bosque_2024, por_anio: serie(perdidaHa.pais.ha) },
          departamentos: perdidaHa.departamentos.map((d) => ({ ubigeo: d.ubigeo, nombre: d.nombre, total_ha: d.total, ultimo_anio_ha: d.ha[d.ha.length - 1], bosque_en_pie_2024_ha: d.bosque_2024 })),
          url: `${H}/deforestacion/hectareas`,
          fuente,
        };
      }
      const d = perdidaHa.departamentos.find((x) => x.ubigeo === q || x.ubigeo === ubigeoDe(q));
      if (!d) return { error: `«${q}» no tiene bosque húmedo amazónico en la tabla de Geobosques.`, departamentos: perdidaHa.departamentos.map((x) => x.nombre) };
      return { ubigeo: d.ubigeo, nombre: d.nombre, ...resumenPerdida(d.ha), bosque_en_pie_2024_ha: d.bosque_2024, por_anio: serie(d.ha), url: `${H}/regiones/${d.ubigeo}`, fuente };
    },
  },
  {
    name: "ficha_distrito",
    description: "Un distrito con alertas de pérdida de bosque, por su nombre o su ubigeo de seis cifras: sus alertas del año, su puesto en el país y en su región, y lo que hay a 25 km de su centro (área protegida, focos de calor, minería ilegal, especies). Sin argumento, los 20 distritos con más alertas.",
    inputSchema: { type: "object", properties: { distrito: { type: "string", description: "Nombre («Inambari») o ubigeo («170102»)." } } },
    run: (a) => {
      const q = texto(a, "distrito");
      const todos = distritos();
      const corto = (d: (typeof todos)[number]) => ({ ubigeo: d.ubigeo, nombre: d.nombre, provincia: d.provincia, region: d.region, alertas: d.alertas, puesto_pais: d.puestoPais, url: `${H}/distritos/${d.ubigeo}` });
      if (!q) return { distritos: todos.slice(0, 20).map(corto), total: todos.length };
      const limpia = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
      const hallados = todos.filter((d) => d.ubigeo === q || limpia(d.nombre) === limpia(q));
      const lista = hallados.length ? hallados : todos.filter((d) => limpia(d.nombre).includes(limpia(q)));
      if (!lista.length) return { error: `No hay un distrito con alertas llamado «${q}». Sólo figuran los que tienen alertas de pérdida de bosque este año.` };
      if (lista.length > 1) return { varios: lista.slice(0, 10).map(corto), nota: "Hay más de un distrito con ese nombre: repite la llamada con el ubigeo." };
      const d = lista[0];
      const r = aqui(d.centro[0], d.centro[1]);
      return {
        ...corto(d),
        puesto_region: d.puestoRegion,
        distritos_con_alertas_en_la_region: d.deRegion,
        alertas_ultima_entrega: d.ultima,
        centro: { lon: d.centro[0], lat: d.centro[1] },
        alrededor: { area_protegida: r.area, area_protegida_mas_cercana: r.areaCercana, focos_de_calor_7d: r.focos, mineria: r.mineria, especies: r.especies.map((e) => ({ nombre: e.nombre, cientifico: e.cientifico, estado: e.estado, url: `${H}/flora-y-fauna/${e.id}` })) },
        nota: "Lo de alrededor se mide a 25 km del centro del distrito, no dentro de su límite. Una alerta es un punto, no una medida de hectáreas.",
      };
    },
  },
  {
    name: "mar",
    description: "El mar del Perú hasta las 200 millas: horas de pesca por bandera dentro y en la franja de alta mar pegada al límite (Global Fishing Watch), detecciones por radar de barcos sin señal, posibles manchas de petróleo (SkyTruth Cerulean), áreas marinas protegidas, anchoveta descargada por puerto y temperatura del mar. Sin argumento, el resumen; con `tema`, el detalle.",
    inputSchema: { type: "object", properties: { tema: { type: "string", description: "«barcos», «manchas», «anchoveta» o «temperatura»." }, anio: { type: "number", description: "Para «barcos»: el año (2020 en adelante)." } } },
    run: (a) => {
      const tema = texto(a, "tema").toLowerCase();
      const m = mar.manchas;
      const banderas = (l: { bandera: string; horas: number; barcos: number }[]) => l.map((b) => ({ bandera: b.bandera, pais: nombreBandera(b.bandera), horas_de_pesca: b.horas, barcos: b.barcos }));
      if (tema === "barcos") {
        const anio = Number(a.anio) || barcos.franja[barcos.franja.length - 2].anio;
        const afuera = barcos.franja.find((x) => x.anio === anio);
        if (!afuera) return { error: `No hay datos de ${anio}.`, anios: barcos.franja.map((x) => x.anio) };
        return {
          anio,
          franja_de_alta_mar: { hasta_millas_del_limite: barcos.franja_millas, banderas: banderas(afuera.banderas) },
          dentro_de_las_200_millas: { banderas: banderas(barcos.dentro.find((x) => x.anio === anio)?.banderas ?? []) },
          barcos_sin_senal_vistos_por_radar_dentro: barcos.radar.dentro.find((x) => x.anio === anio)?.detecciones ?? null,
          url: `${H}/mar?ver=barcos`,
          fuente: barcos.fuente,
          atribucion: barcos.atribucion,
          nota: `${barcos.nota} Pescar en la franja de alta mar es legal. Las horas de dentro y de afuera no se comparan: la mayor parte de la flota peruana usa otro sistema de seguimiento. Licencia CC BY-NC 4.0: uso no comercial.`,
        };
      }
      if (tema === "manchas") return { total: m.total, desde: m.desde, hasta: m.hasta, por_anio: m.por_anio, recientes: m.recientes, mayores: m.mayores, url: `${H}/mar?ver=manchas`, fuente: m.fuente, nota: m.nota };
      if (tema === "anchoveta") return { ...mar.anchoveta, url: `${H}/mar?ver=pesca` };
      if (tema === "temperatura") return { ...mar.temperatura, url: `${H}/mar?ver=temperatura` };
      const ultimo = barcos.franja[barcos.franja.length - 2];
      return {
        mar_hasta_las_200_millas_km2: mar.limite.km2,
        barcos: { anio: ultimo.anio, en_la_franja_de_alta_mar: banderas(ultimo.banderas.slice(0, 5)) },
        posibles_manchas_de_petroleo: { total: m.total, desde: m.desde, por_anio: m.por_anio },
        anchoveta_descargada: mar.anchoveta.por_anio,
        temas: ["barcos", "manchas", "anchoveta", "temperatura"],
        url: `${H}/mar`,
        nota: "Las manchas son posibles, no derrames confirmados. Pide el detalle con `tema`.",
      };
    },
  },
  {
    name: "barcos_de_pesca",
    description: "Los barcos de pesca que la señal AIS dejó ver frente al Perú en los últimos doce meses, uno por uno (Global Fishing Watch): cuántas horas pescó cada uno dentro de las 200 millas y en la franja de alta mar de afuera, su bandera, sus permisos en registros públicos, a qué puertos entró, con qué barcos se encontró en altamar y cuándo dejó de transmitir. Úsala para «¿qué barcos chinos pescan frente al Perú?», «¿entró algún barco extranjero a las 200 millas?», «ficha del barco X» o «¿qué barcos apagaron su señal?». Sin `nombre` da la lista (filtra con `bandera` y `zona`); con `nombre` o `mmsi` da la ficha completa. No trae dueños ni armadores.",
    inputSchema: {
      type: "object",
      properties: {
        nombre: { type: "string", description: "Opcional: nombre del barco, o parte." },
        mmsi: { type: "string", description: "Opcional: el MMSI de 9 dígitos." },
        bandera: { type: "string", description: "Opcional: código de tres letras (CHN, PER, ECU, ESP…) o el país en español." },
        zona: { type: "string", enum: ["dentro", "franja"], description: "Opcional: «dentro» de las 200 millas o en la «franja» de alta mar de afuera." },
        orden: { type: "string", enum: ["horas", "vacios", "encuentros"], description: "Opcional: por horas de pesca (por defecto), por vacíos de señal o por encuentros." },
      },
    },
    run: (a) => {
      const d = fichasBarcos;
      const q = limpio(texto(a, "nombre"));
      const mmsi = texto(a, "mmsi").replace(/\D/g, "");
      const b = texto(a, "bandera");
      const zona = texto(a, "zona");
      const orden = texto(a, "orden");
      const corta = (f: (typeof d.fichas)[number]) => ({
        nombre: f.nombre,
        bandera: f.bandera,
        pais: nombreBandera(f.bandera ?? "SIN"),
        mmsi: f.mmsi,
        arte_de_pesca: f.arte,
        horas_de_pesca_dentro_de_las_200_millas: f.horas_dentro,
        horas_de_pesca_en_la_franja_de_afuera: f.horas_franja,
        encuentros_con_otros_barcos: f.encuentros.total,
        vacios_de_senal: f.apagones.total,
        visitas_a_puerto: f.puertos.total,
        url: `${H}/mar/barcos/${f.id}`,
      });
      const comun = { periodo: { desde: d.desde, hasta: d.hasta }, fuente: { ...d.fuente, consultado: d.consultado }, atribucion: "Powered by Global Fishing Watch. Licencia CC BY-NC 4.0: uso no comercial.", nota: `${d.nota} La pesca es aparente: la estima un modelo por cómo se mueve el barco. Pescar fuera de las 200 millas es legal. Un vacío de señal no prueba un apagado a propósito.` };
      if (q || mmsi) {
        const hallados = d.fichas.filter((f) => (mmsi ? f.mmsi === mmsi : limpio(f.nombre ?? "").includes(q)));
        if (!hallados.length) return { error: "No hay un barco con ese nombre o MMSI entre los que tienen ficha.", cuantos_con_ficha: d.fichas.length, url: `${H}/mar?ver=buscar` };
        if (hallados.length > 1) return { coincidencias: hallados.slice(0, 15).map(corta), nota: "Hay varios: repite la consulta con el MMSI." };
        const f = hallados[0];
        return {
          ...corta(f),
          numero_omi: f.imo,
          senal_de_llamada: f.senal,
          eslora_m: f.eslora_m,
          tonelaje_bruto_gt: f.tonelaje_gt,
          transmite_desde: f.transmite_desde,
          permisos_en_registros_publicos: f.permisos,
          eventos_de_pesca: { total: f.pesca.total, los_mas_largos: f.pesca.puntos.slice(0, 15).map((x) => ({ lon: x[0], lat: x[1], dia: x[2], horas: x[3] })) },
          encuentros: { total: f.encuentros.total, lista: f.encuentros.lista.map((e) => ({ dia: e.dia, lon: e.lon, lat: e.lat, horas: e.horas, con: e.con, bandera_del_otro: e.bandera_con ? nombreBandera(e.bandera_con) : null })) },
          vacios_de_senal: { total: f.apagones.total, lista: f.apagones.lista.map((x) => ({ desde: x.desde, hasta: x.hasta, horas: x.horas, km_hasta_reaparecer: x.km, posible_apagado_a_proposito: x.intencional })) },
          puertos: { total_de_visitas: f.puertos.total, lista: f.puertos.lista.slice(0, 20).map((x) => ({ dia: x.dia, puerto: x.puerto, pais: x.pais ? nombreBandera(x.pais) : null, horas: x.horas })) },
          veces_casi_quieto_lejos_de_puerto: f.merodeos,
          permiso_de_pesca_del_peru: (() => {
            if (f.bandera === "PER") return { aplica: false, por_que: "Lleva bandera peruana: su permiso es el de la flota nacional." };
            const dias = f.pesca.puntos.filter((x) => enAnillo(x[0], x[1], mar.limite.anillo)).map((x) => x[2]);
            if (!dias.length) return { aplica: false, por_que: "No tiene pesca registrada dentro de las 200 millas." };
            const pb = permisoDe(f.mmsi, f.nombre);
            if (!pb) return { aplica: true, consultado: false };
            const c = cruzar(pb, dias);
            return { aplica: true, consultado: true, tiene_resolucion_que_otorga_o_renueva: c.tienePermiso, dias_de_pesca_dentro: c.dias.total, dias_dentro_de_un_plazo_publicado: c.dias.cubiertos, dias_sin_plazo_publicado: c.dias.sinCubrir, resoluciones: pb.resoluciones, fuente: permisos.fuente, nota: permisos.nota };
          })(),
          ...comun,
        };
      }
      const cod = b ? (/^[A-Za-z]{3}$/.test(b) ? b.toUpperCase() : d.fichas.map((f) => f.bandera).find((c) => c && limpio(nombreBandera(c)) === limpio(b)) ?? "???") : null;
      let lista = d.fichas.filter((f) => (!cod || f.bandera === cod) && (!zona || f.zonas.includes(zona as "dentro" | "franja")));
      lista = [...lista].sort((x, y) => (orden === "vacios" ? y.apagones.total - x.apagones.total : orden === "encuentros" ? y.encuentros.total - x.encuentros.total : y.horas_dentro + y.horas_franja - (x.horas_dentro + x.horas_franja)));
      const porBandera = new Map<string, number>();
      for (const f of d.fichas) porBandera.set(f.bandera ?? "SIN", (porBandera.get(f.bandera ?? "SIN") ?? 0) + 1);
      return {
        barcos_con_ficha: d.fichas.length,
        por_bandera: [...porBandera].sort((x, y) => y[1] - x[1]).map(([c, n]) => ({ bandera: c, pais: nombreBandera(c), barcos: n })),
        hallados: lista.length,
        // recorte: los 25 primeros según el orden pedido; la tabla descargable los trae todos.
        barcos: lista.slice(0, 25).map(corta),
        tabla_completa: `${H}/datos/mar-barcos-fichas`,
        url: `${H}/mar?ver=buscar`,
        ...comun,
      };
    },
  },
  {
    name: "mineria_y_politica",
    description: "Los inscritos en el REINFO (mineros en formalización) en lo declarado a la ONPE: cuántos aportaron a organizaciones políticas, a cuáles, desde qué regiones, en qué años y con cuánto; cuántos fueron candidatos y por qué organización; y si alguna empresa minera aportó. Las personas salen con un apellido tapado y sin documento. Con `lista`, cada aporte o cada candidato.",
    inputSchema: { type: "object", properties: { lista: { type: "string", description: "«aportes» o «candidatos», para ver cada uno." }, organizacion: { type: "string", description: "Filtra la lista por una organización política." } } },
    run: (a) => {
      const f = mineria.financia;
      if (!f) return { error: "No hay datos de aportes." };
      const lista = texto(a, "lista").toLowerCase();
      const org = texto(a, "organizacion").toUpperCase();
      const nota = "Estar en el REINFO es estar en formalización: no prueba minería ilegal. Aportar a un partido y postular son legales. Sólo se cuenta lo declarado a la ONPE.";
      if (lista === "aportes") return { aportes: f.lista_aportes.filter((x) => !org || x.organizacion.includes(org)).slice(0, 100), url: `${H}/aportes?ver=aportes`, nota };
      if (lista === "candidatos") return { candidatos: f.lista_candidatos.filter((x) => !org || x.organizacion.includes(org)).slice(0, 120), url: `${H}/aportes?ver=lista`, nota };
      return {
        inscritos_en_el_reinfo: { personas: f.inscritos_personas, empresas: f.inscritos_empresas },
        aportes: { aportantes: f.aportantes, aportes: f.aportes, monto_soles: f.monto, organizaciones: f.organizaciones, por_region: f.por_departamento, por_anio: f.por_anio, por_tipo: f.por_tipo, por_tamano: f.por_rango },
        contexto: { ...f.contexto, parte_del_dinero_que_es_del_reinfo: `${((f.monto / Math.max(1, f.contexto.monto)) * 100).toFixed(2)} %` },
        candidatos: { ...f.candidatos },
        empresas_del_reinfo_que_aportaron: f.empresas,
        url: `${H}/aportes`,
        fuentes: f.fuentes,
        consultado: f.consultado,
        nota,
      };
    },
  },
  {
    name: "ficha_provincia",
    description: "Una provincia con alertas de pérdida de bosque, por su nombre o su ubigeo de cuatro cifras: la suma de sus distritos (alertas del año y focos de calor de 7 días), su puesto en el país y en su región, y la lista de sus distritos. Sin argumento, las 20 con más alertas.",
    inputSchema: { type: "object", properties: { provincia: { type: "string", description: "Nombre («Tambopata») o ubigeo («1701»)." } } },
    run: (a) => {
      const q = texto(a, "provincia");
      const todas = provincias();
      const corta = (p: (typeof todas)[number]) => ({ ubigeo: p.ubigeo, nombre: p.nombre, region: p.region, alertas: p.alertas, focos_7d: p.focos7d, puesto_pais: p.puestoPais, url: `${H}/provincias/${p.ubigeo}` });
      if (!q) return { provincias: todas.slice(0, 20).map(corta), total: todas.length };
      const limpia = (t: string) => t.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
      const halladas = todas.filter((p) => p.ubigeo === q || limpia(p.nombre) === limpia(q));
      if (!halladas.length) return { error: `No hay una provincia con alertas llamada «${q}».` };
      if (halladas.length > 1) return { varias: halladas.map(corta), nota: "Hay más de una con ese nombre: repite con el ubigeo." };
      const p = halladas[0];
      return { ...corta(p), puesto_region: p.puestoRegion, alertas_ultima_entrega: p.ultima, distritos: p.distritos.map((d) => ({ ubigeo: d.ubigeo, nombre: d.nombre, alertas: d.alertas, url: `${H}/distritos/${d.ubigeo}` })), nota: "La provincia suma lo de sus distritos con alertas. Una alerta es un punto, no una medida de hectáreas." };
    },
  },
  {
    name: "series_historicas",
    description: "Series largas por año, del país o de un departamento: «mineria» (hectáreas de minería desde 1985, MapBiomas Perú: toda la minería que se ve desde el satélite, formal e ilegal) o «focos» (focos de calor desde 2012, NASA FIRMS, un solo sensor). Para el bosque perdido en hectáreas usa `bosque_perdido`.",
    inputSchema: { type: "object", properties: { tema: { type: "string", description: "«mineria» o «focos»." }, region: { type: "string", description: "Nombre o ubigeo de un departamento. Sin él, el país." } }, required: ["tema"] },
    run: (a) => {
      const tema = texto(a, "tema").toLowerCase();
      const q = texto(a, "region");
      const u = q ? (/^\d{2}$/.test(q) ? q : ubigeoDe(q)) : null;
      if (tema.startsWith("miner")) {
        const d = u ? mineriaHistoria.departamentos.find((x) => x.ubigeo === u) : null;
        if (q && !d) return { error: `No hay minería registrada en «${q}».`, departamentos: mineriaHistoria.departamentos.map((x) => x.nombre) };
        const ha = d ? d.ha : mineriaHistoria.pais;
        return { tema: "Hectáreas de minería por año", lugar: d ? d.nombre : "Perú", por_anio: mineriaHistoria.anios.map((anio, i) => ({ anio, hectareas: ha[i] })), url: `${H}/mineria-ilegal?p=historia`, fuente: mineriaHistoria.fuente, nota: mineriaHistoria.nota };
      }
      if (tema.startsWith("foco") || tema.startsWith("incend") || tema.startsWith("fuego")) {
        const d = u ? incendiosHistoria.departamentos.find((x) => x.ubigeo === u) : null;
        if (q && !d) return { error: `No hay focos registrados en «${q}».`, departamentos: incendiosHistoria.departamentos.map((x) => x.nombre) };
        const focos = d ? d.focos : incendiosHistoria.pais;
        return { tema: "Focos de calor por año", lugar: d ? d.nombre : "Perú", por_anio: incendiosHistoria.anios.map((anio, i) => ({ anio, focos: focos[i] })), hasta: incendiosHistoria.hasta, url: `${H}/incendios?p=anios`, fuente: incendiosHistoria.fuente, nota: incendiosHistoria.nota };
      }
      return { error: "Da tema «mineria» o «focos».", temas: ["mineria", "focos"] };
    },
  },
  {
    name: "que_hay_aqui",
    description: "Qué hay en un punto del Perú, por sus coordenadas: la región y el distrito con sus alertas de pérdida de bosque, el área protegida que lo contiene o la más cercana, los focos de calor de 7 días y los sitios de minería ilegal a 25 km, las especies registradas cerca, y quién tiene derechos ahí: el lote de hidrocarburos y la concesión forestal que lo contienen y la comunidad indígena más cercana (a 15 km). Úsala cuando tengas una latitud y una longitud.",
    inputSchema: { type: "object", properties: { lat: { type: "number", description: "Latitud en grados decimales (negativa en el Perú): -12.97." }, lon: { type: "number", description: "Longitud en grados decimales (negativa): -70.02." } }, required: ["lat", "lon"] },
    run: (a) => {
      const lat = Number(a.lat);
      const lon = Number(a.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lon < -82 || lon > -68 || lat < -19 || lat > 0.5) return { error: "Da lat y lon en grados decimales dentro del Perú (lat entre -19 y 0, lon entre -82 y -68)." };
      const r = aqui(Math.round(lon * 100) / 100, Math.round(lat * 100) / 100);
      const lote = petroleo.lotes.find((l) => l.anillos.some((an) => enAnillo(lon, lat, an)));
      const concesion = concesiones.concesiones.find((f) => f[12].some((an) => enAnillo(lon, lat, an)));
      return {
        ...r,
        lote_de_hidrocarburos: lote ? loteCorto(lote) : null,
        concesion_forestal: concesion ? concesionCorta(concesion) : null,
        comunidad_indigena_mas_cercana: (() => { const c = derechosEn(lon, lat).comunidad; return c ? { nombre: c.nombre, tipo: c.tipo, pueblo: c.pueblo, km: c.km, url: `${H}/territorios-indigenas/${c.id}` } : null; })(),
        especies: r.especies.map((e) => ({ nombre: e.nombre, cientifico: e.cientifico, estado: e.estado, registros_cerca: e.n, url: `${H}/flora-y-fauna/${e.id}` })),
        urls: { satelite: `${H}/satelite?c=${r.lon},${r.lat},11`, region: r.region ? `${H}/regiones/${r.region.ubigeo}` : null, area_protegida: r.area ? `${H}/areas-protegidas/${r.area.codigo}` : null },
        nota: "El área protegida se decide por su límite oficial, simplificado a unos 220 m: a menos de esa distancia del borde puede fallar. Las alertas son puntos, no hectáreas. Las especies son registros de iNaturalist a unos 15 km.",
      };
    },
  },
  {
    name: "derechos_sobre_el_territorio",
    description: "Quién tiene derechos sobre el suelo y con qué se cruzan: las comunidades indígenas (nativas y campesinas) con su pueblo, los lotes de petróleo y gas con su operador, y las concesiones forestales por tipo. Úsala para «¿qué comunidades hay en Ucayali?», «¿qué lotes petroleros tienen comunidades adentro?» o «¿cuánto bosque está concesionado para madera?». Un lote o una concesión no es una falta: el cruce dice dónde coinciden. Las concesiones no traen titular; de las comunidades sólo va el nombre colectivo.",
    inputSchema: { type: "object", properties: { que: { type: "string", enum: ["comunidades", "lotes", "concesiones"], description: "Qué consultar." }, region: { type: "string", description: "Opcional: nombre o ubigeo de 2 dígitos de la región (para comunidades y concesiones)." }, nombre: { type: "string", description: "Opcional: nombre o parte del nombre de una comunidad o de un pueblo indígena, o el número de un lote." } }, required: ["que"] },
    run: (a) => {
      const que = String(a.que ?? "");
      const q = limpio(String(a.nombre ?? ""));
      const reg = String(a.region ?? "").trim();
      const cod = reg ? (/^\d{2}$/.test(reg) ? reg : ubigeoDe(reg)) : null;
      if (reg && !cod) return { error: "No reconozco esa región. Da su nombre o su ubigeo de 2 dígitos." };
      if (que === "lotes") {
        const lista = q ? petroleo.lotes.filter((l) => limpio(l.lote).includes(q) || limpio(l.operador ?? "").includes(q)) : petroleo.lotes;
        return { totales: petroleo.totales, oleoducto_norperuano: { km: petroleo.oleoducto.km, comunidades_nativas_a_5km: petroleo.oleoducto.nativas_a_5km }, lotes: lista.map((l) => ({ ...loteCorto(l), url: `${H}/petroleo/lotes/${encodeURIComponent(l.lote)}` })), fuente: { ...petroleo.fuente, consultado: petroleo.consultado }, nota: petroleo.nota, url: `${H}/petroleo` };
      }
      if (que === "concesiones") {
        const lista = concesiones.concesiones.filter((f) => !cod || f[3] === cod);
        return {
          totales: cod ? { n: lista.length, ha: lista.reduce((s, f) => s + f[4], 0) } : concesiones.totales,
          por_tipo: cod ? concesiones.por_tipo.map((t) => ({ tipo: t.nombre, n: lista.filter((f) => f[1] === t.clave).length, ha: lista.filter((f) => f[1] === t.clave).reduce((s, f) => s + f[4], 0) })).filter((t) => t.n) : concesiones.por_tipo.map((t) => ({ tipo: t.nombre, n: t.n, ha: t.ha, sobre_area_protegida: t.con_areas, con_comunidades_adentro: t.con_comunidades })),
          por_region: cod ? undefined : concesiones.por_region.map((r) => ({ ubigeo: r.codigo, region: r.nombre, n: r.n, ha: r.ha })),
          sobre_areas_protegidas: lista.filter((f) => f[10].length).slice(0, 30).map(concesionCorta),
          las_mas_grandes: lista.slice(0, 10).map(concesionCorta),
          fuente: { ...concesiones.fuente, consultado: concesiones.consultado },
          nota: concesiones.nota,
          url: `${H}/concesiones-forestales`,
        };
      }
      if (que === "comunidades") {
        const todas = comunidades();
        const lista = todas.filter((c) => (!cod || c.ubigeo?.slice(0, 2) === cod) && (!q || limpio(c.nombre).includes(q) || limpio(c.pueblo ?? "").includes(q)));
        const corta = (c: (typeof todas)[number]) => ({ nombre: c.nombre, tipo: c.tipo, pueblo: c.pueblo, region: c.region, con_titulo: c.titulada, hectareas: c.ha, focos_de_calor_7d_adentro: c.focos, sitios_de_mineria_ilegal_adentro: c.sitios, url: `${H}/territorios-indigenas/${c.id}` });
        return {
          totales: !cod && !q ? territorios.totales : { comunidades: lista.length, ha: lista.reduce((s, c) => s + c.ha, 0), nativas: lista.filter((c) => c.tipo === "nativa").length, campesinas: lista.filter((c) => c.tipo === "campesina").length },
          pueblos: !cod && !q ? territorios.por_pueblo.slice(0, 30) : undefined,
          comunidades: [...lista].sort((x, y) => y.focos + y.sitios - (x.focos + x.sitios) || y.ha - x.ha).slice(0, 25).map(corta),
          mostradas: Math.min(25, lista.length),
          fuente: { ...territorios.fuente, consultado: territorios.consultado },
          nota: `${territorios.nota} Se muestran hasta 25: primero las que tienen focos de calor o minería adentro, luego las más grandes.`,
          url: `${H}/territorios-indigenas`,
        };
      }
      return { error: "Di qué consultar: comunidades, lotes o concesiones." };
    },
  },
  {
    name: "ficha_especie",
    description: "Una especie de la flora o la fauna del Perú: nombre común y científico, estado de conservación (Lista Roja) explicado, si es endémica, registros confirmados en iNaturalist, en qué regiones y áreas protegidas se la ha visto y en qué meses. Con «amenazadas: true» lista las amenazadas; con «region», las vistas en esa región.",
    inputSchema: { type: "object", properties: { especie: { type: "string", description: "Nombre común o científico: «oso de anteojos», «Tremarctos ornatus»." }, region: { type: "string", description: "Lista las especies vistas en una región: «Cusco»." }, amenazadas: { type: "boolean", description: "true para listar las especies amenazadas." } } },
    run: (a) => {
      const todas = [...especiesPorId().values()];
      const corta = (e: (typeof todas)[number]) => ({ nombre: e.nombre, cientifico: e.cientifico, grupo: e.grupo, estado: e.estado?.nombre ?? null, url: `${H}/flora-y-fauna/${e.id}` });
      const reg = texto(a, "region");
      if (reg) {
        const u = /^\d\d$/.test(reg) ? reg : ubigeoDe(reg);
        if (!u || !DEPARTAMENTOS[u]) return { error: `No hay una región «${reg}».` };
        const vistas = todas.map((e) => ({ e, n: lugaresDe(e.id)?.departamentos.find(([x]) => x === u)?.[1] ?? 0 })).filter((x) => x.n > 0).sort((x, y) => y.n - x.n);
        return { region: DEPARTAMENTOS[u], especies: vistas.slice(0, 40).map(({ e, n }) => ({ ...corta(e), registros_en_la_region: n })), total: vistas.length, nota: "Sólo las especies con ficha (amenazadas, endémicas y las más vistas del país), según sus registros recientes en iNaturalist." };
      }
      const q = limpio(texto(a, "especie"));
      if (!q) {
        const lista = a.amenazadas === true ? todas.filter((e) => ["CR", "EN", "VU"].includes(e.estado?.codigo ?? "")) : todas;
        return { especies: lista.map(corta), total: lista.length };
      }
      const hallados = todas.filter((e) => limpio(e.nombre).includes(q) || limpio(e.cientifico).includes(q));
      if (!hallados.length) return { error: `No hay una especie «${texto(a, "especie")}» entre las que tienen ficha.`, nota: "Hay ficha de las amenazadas, las endémicas y las más vistas de cada grupo." };
      const exacta = hallados.find((e) => limpio(e.nombre) === q || limpio(e.cientifico) === q);
      if (hallados.length > 1 && !exacta) return { varias: hallados.slice(0, 15).map(corta) };
      const e = exacta ?? hallados[0];
      const l = lugaresDe(e.id);
      return {
        nombre: e.nombre, cientifico: e.cientifico, grupo: e.grupo, endemica_del_peru: e.endemica,
        estado: e.estado ? { codigo: e.estado.codigo, nombre: e.estado.nombre, segun: e.estado.ambito === "Perú" ? "lista del Perú" : "Lista Roja de la UICN", que_significa: CATEGORIA_UICN[e.estado.codigo] } : null,
        resumen: e.resumen, registros_confirmados_en_peru: e.observaciones,
        donde: l ? { registros_leidos: l.leidas, regiones: l.departamentos.filter(([u]) => DEPARTAMENTOS[u]).map(([u, n]) => ({ region: DEPARTAMENTOS[u], registros: n })), areas_protegidas: l.areas.map(([c, n]) => ({ area: anp.areas.find((x) => x.codigo === c)?.nombre ?? c, registros: n, url: `${H}/areas-protegidas/${c}` })), con_lugar_difuminado: l.difusas } : null,
        meses: l ? Object.fromEntries(["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"].map((m, i) => [m, l.meses[i] ?? 0])) : null,
        foto: e.foto.grande ? { url: e.foto.grande, autor: e.foto.autor, licencia: e.foto.licencia } : null,
        url: `${H}/flora-y-fauna/${e.id}`, fuente: `iNaturalist (${e.url})`, nota: "Los registros dicen dónde hay gente mirando, no toda el área donde vive la especie. Un área protegida cuenta si el registro cae en el rectángulo que la encierra.",
      };
    },
  },
  {
    name: "sancionado",
    description: "Las sanciones ambientales a una persona jurídica (empresa, comunidad, asociación, municipalidad) en los registros del OSINFOR (bosques), el SERFOR (infractores forestales) y el OEFA (contaminación): cada sanción con su fecha, medida, multa en UIT, infracción y resolución. Por nombre o RUC 20. Sin argumento, lista las que más sanciones suman. No hay personas naturales.",
    inputSchema: { type: "object", properties: { nombre: { type: "string", description: "Nombre o parte del nombre, o un RUC que empiece por 20." } } },
    run: (a) => {
      const q = limpio(texto(a, "nombre"));
      const todos = sancionados();
      const corta = (s: (typeof todos)[number]) => ({ nombre: s.nombre, ruc: s.ruc, tipo: s.tipo, sanciones: s.hechos.length, multa_uit: Math.round(s.multaUit * 100) / 100, url: `${H}/quien-incumple/${s.clave}` });
      if (!q) return { los_que_mas_suman: todos.slice(0, 20).map(corta), total_con_nombre: todos.length };
      if (/^1\d{10}$/.test(q)) return { error: "Un RUC que empieza por 10 es de una persona natural: no se busca ni se muestra." };
      const hallados = todos.filter((s) => s.ruc === q || limpio(s.nombre).includes(q));
      if (!hallados.length) return { error: `No hay sanciones recientes a una persona jurídica «${texto(a, "nombre")}».`, nota: "Están todas las sanciones a personas jurídicas que cada entidad publica; el registro del OEFA llega hasta abril de 2024." };
      const exacto = hallados.find((s) => s.ruc === q || limpio(s.nombre) === q);
      if (hallados.length > 1 && !exacto) return { varios: hallados.slice(0, 15).map(corta) };
      const s = exacto ?? hallados[0];
      return {
        ...corta(s), departamentos: s.departamentos, primera: s.primera, ultima: s.ultima, en_todo_el_registro: s.enRegistro,
        por_entidad: Object.fromEntries((Object.keys(FUENTES_SANCION) as (keyof typeof FUENTES_SANCION)[]).filter((f) => s.porFuente[f]).map((f) => [FUENTES_SANCION[f].sigla, { sanciones: s.porFuente[f], que_vigila: FUENTES_SANCION[f].que }])),
        concesiones_mineras: (() => {
          const m = concesionesDeSancionado(s.nombres);
          return m ? { concesiones: m.n, tituladas: m.tituladas, en_tramite: m.en_tramite, hectareas_vigentes: m.ha, desde: m.desde, hasta: m.hasta, url: `${H}/concesiones-mineras/titulares?t=${m.id}`, nota: "Cruzado por el nombre con el catastro del INGEMMET." } : null;
        })(),
        sanciones_detalle: s.hechos.slice(0, 30).map((h) => {
          const plata = h.multaUit ? enSoles(h.multaUit, h.fecha) : null;
          return {
            entidad: FUENTES_SANCION[h.fuente].sigla,
            fecha: h.fecha,
            medida: h.medida,
            que_significa: medidasDe(h.medida).map((m) => `${m.nombre}: ${m.que}`),
            multa_uit: h.multaUit,
            multa_soles_aprox: plata ? { soles: plata.soles, con_la_uit_de: plata.anio, nota: "Se paga con la UIT del día del pago." } : null,
            infraccion: h.infraccion,
            por_que: h.fuente === "osinfor" ? partir(h.infraccion).map((n) => ({ norma: n.nombre ?? n.clave, numerales: n.items.map((i) => ({ numeral: i.codigo, dice: i.texto, gravedad: i.gravedad, multa_uit: i.multa })) })) : undefined,
            detalle_oefa: h.fuente === "oefa" && h.resolucion ? `${H}/naturaleza/sanciones-oefa/${parteOefa(h.resolucion)}.json` : undefined,
            resolucion: h.resolucion,
            permiso: h.permiso?.codigo ? h.permiso : undefined,
            lugar: h.lugar?.distrito ? h.lugar : undefined,
            recursos: h.recursos,
            departamento: h.departamento,
            detalle: h.detalle,
          };
        }),
        contratos_con_el_estado: s.ruc ? `https://vigia.gobserva.cloud/empresa/${s.ruc}` : null,
        nota: "Una sanción puede haber sido apelada o anulada después; la resolución permite comprobarlo. Son todas las que cada entidad publica en sus datos abiertos; el registro del OEFA llega hasta abril de 2024.",
      };
    },
  },
  {
    name: "ley",
    description: "Una ley ambiental clave del Perú explicada: qué dice en puntos, su línea de tiempo, con qué normas y entidades se conecta, y el texto oficial. Sin argumento, lista las leyes disponibles.",
    inputSchema: { type: "object", properties: { ley: { type: "string", description: "Número («31973», «Ley 29763») o clave («ley-26834»)." } } },
    run: (a) => {
      const q = limpio(texto(a, "ley")).replace(/^ley\s*/, "");
      const lista = LEYES_DETALLE.map((d) => ({ clave: d.clave, numero: d.numero, nombre: metas.leyes.find((l) => l.numero === d.numero)?.nombre }));
      if (!q) return { leyes: lista };
      const d = LEYES_DETALLE.find((x) => x.clave === q || x.clave === `ley-${q}` || limpio(x.numero).includes(q));
      if (!d) return { error: `No está la ley «${texto(a, "ley")}».`, leyes: lista };
      const l = metas.leyes.find((x) => x.numero === d.numero);
      return { numero: d.numero, nombre: l?.nombre, fecha: l?.fecha, en_breve: d.en_breve, puntos_clave: d.claves, linea_de_tiempo: d.hitos, conexiones: d.red, texto_oficial: l?.url, url: `${H}/normas/ley/${d.clave}`, nota: "El resumen es de Gobserva; manda el texto oficial." };
    },
  },
  {
    name: "votacion_congreso",
    description: "Cómo votó el Congreso del Perú una ley ambiental (Ley 31973 forestal; 31388, 32213 y 32537 del REINFO): cada votación con su resultado, el voto por bancada y, si se pide, el voto de cada congresista. Fuente: actas del Pleno.",
    inputSchema: { type: "object", properties: { ley: { type: "string", description: "Número de la ley: «31973»." }, nominal: { type: "boolean", description: "true para incluir el voto de cada congresista." } }, required: ["ley"] },
    run: (a) => {
      const q = texto(a, "ley").replace(/\D/g, "");
      const l = votaciones.leyes.find((x) => x.ley === q);
      if (!l) return { error: `No hay votaciones de la ley «${texto(a, "ley")}».`, leyes: votaciones.leyes.map((x) => x.ley) };
      return {
        ley: l.ley, titulo: l.titulo, publicada: l.publicada, resumen: l.resumen,
        votaciones: l.votaciones.map((v) => {
          const porBancada: Record<string, { si: number; no: number; abstencion: number }> = {};
          for (const x of v.votos ?? []) {
            const b = (porBancada[x.bancada ?? "sin confirmar"] ??= { si: 0, no: 0, abstencion: 0 });
            if (x.voto === "si" || x.voto === "no" || x.voto === "abstencion") b[x.voto]++;
          }
          return { fecha: v.fecha, etapa: v.etapa, organo: v.organo, aprobado: v.aprobado, resultado: v.resultado, por_bancada: porBancada, nota: v.nota, fuente: v.fuente.url, ...(a.nominal === true ? { votos: v.votos ?? "El documento oficial sólo permite leer los totales." } : {}) };
        }),
        url: `${H}/normas?ver=votos`,
      };
    },
  },
  {
    name: "permisos_de_pesca",
    description: "Los permisos de pesca que el Ministerio de la Producción (PRODUCE) dio a los barcos de bandera extranjera que pescaron dentro de las 200 millas del Perú: por cada barco, las resoluciones directorales publicadas, qué resuelven (otorga, renueva, no procede) y su plazo, cruzadas con sus días de pesca. Úsala para «¿ese barco tiene permiso para pescar en el Perú?» o «¿qué barcos extranjeros pescaron sin una resolución publicada?». Sin `nombre` da el resumen de todos. No trae la empresa ni su representante.",
    inputSchema: { type: "object", properties: { nombre: { type: "string", description: "Opcional: nombre del barco, o parte." }, mmsi: { type: "string", description: "Opcional: el MMSI de 9 dígitos." } } },
    run: (a) => {
      const q = limpio(texto(a, "nombre"));
      const mmsi = texto(a, "mmsi").replace(/\D/g, "");
      const dias = (m: string | null, nombre: string | null) => {
        const f = fichasBarcos.fichas.find((x) => (m && x.mmsi === m) || (!!nombre && x.nombre === nombre));
        return f ? { id: f.id, dias: f.pesca.puntos.filter((x) => enAnillo(x[0], x[1], mar.limite.anillo)).map((x) => x[2]) } : { id: null, dias: [] as string[] };
      };
      const fila = (b: (typeof permisos.barcos)[number], detalle: boolean) => {
        const d = dias(b.mmsi, b.nombre);
        const c = cruzar(b, d.dias);
        return {
          barco: b.nombre,
          bandera: b.bandera,
          pais: nombreBandera(b.bandera ?? "SIN"),
          mmsi: b.mmsi,
          tiene_resolucion_que_otorga_o_renueva: c.tienePermiso,
          resoluciones_halladas: b.resoluciones.length,
          dias_de_pesca_dentro_de_las_200_millas: c.dias.total,
          dias_dentro_de_un_plazo_publicado: c.periodos.length ? c.dias.cubiertos : null,
          ...(detalle ? { dias_sin_plazo_publicado: c.dias.sinCubrir, resoluciones: b.resoluciones } : {}),
          url: d.id ? `${H}/mar/barcos/${d.id}` : `${H}/mar?ver=barcos-tabla`,
        };
      };
      const comun = { fuente: { ...permisos.fuente, consultado: permisos.consultado }, nota: `${permisos.nota} Un día «sin plazo publicado» no es una infracción probada.` };
      if (q || mmsi) {
        const hallados = permisos.barcos.filter((b) => (mmsi ? b.mmsi === mmsi : limpio(b.nombre).includes(q)));
        if (!hallados.length) return { error: "Ese barco no está entre los de bandera extranjera que pescaron dentro de las 200 millas en el último año.", consultados: permisos.consultados, ...comun };
        return { barcos: hallados.map((b) => fila(b, true)), ...comun };
      }
      return { barcos_consultados: permisos.consultados, con_resolucion: permisos.con_resoluciones, barcos: permisos.barcos.map((b) => fila(b, false)), tabla: `${H}/datos/mar-permisos-de-pesca-produce`, ...comun };
    },
  },
  {
    name: "concesion_minera",
    description: "Una concesión minera del catastro del INGEMMET por su código (nueve a doce cifras): su estado (titulada, petitorio en trámite o extinguida), sustancia, hectáreas, el día y la hora en que se pidió, dónde está, su carta nacional, la resolución que la extinguió si la hay, y con qué se cruza su centro (área protegida, comunidad indígena, concesión forestal, lote de hidrocarburos). Úsala para «¿qué es la concesión 580012225?» o «¿desde cuándo existe esa concesión?». Sin el titular ni el nombre de la concesión. Si el catastro no responde, lo dice.",
    inputSchema: { type: "object", properties: { codigo: { type: "string", description: "El código del derecho minero, como sale en el mapa: «580012225»." } }, required: ["codigo"] },
    run: async (a) => {
      const codigo = texto(a, "codigo").toUpperCase().replace(/\s+/g, "");
      if (!codigoValido(codigo)) return { error: "Ese no es un código de derecho minero: son nueve a doce cifras." };
      let c: ConcesionFicha | null = null;
      try {
        const r = await fetch(urlConcesion(codigo), { signal: AbortSignal.timeout(9000) });
        const d = (await r.json()) as { features?: { attributes: Record<string, unknown>; geometry?: { rings?: number[][][] } }[] };
        c = d.features?.[0] ? leerConcesion(d.features[0]) : null;
        if (!c) return { error: `El catastro del INGEMMET no tiene una concesión con el código ${codigo}.` };
      } catch {
        return { error: "El catastro del INGEMMET no respondió. Prueba en un momento o abre la ficha.", url: `${H}/concesiones-mineras/${codigo}` };
      }
      const centro = centroConcesion(c);
      const cerca = centro ? crucesConcesion({ ...aqui(Math.round(centro[0] * 100) / 100, Math.round(centro[1] * 100) / 100), derechos: derechosEn(centro[0], centro[1]) }) : [];
      return {
        codigo: c.codigo,
        estado: estadoConcesion(c.leyenda).texto,
        estado_segun_ingemmet: c.tipoEstado,
        sustancia: sustanciaTexto(c.sustancia),
        hectareas: c.ha,
        pedida: c.pedido,
        hora_del_pedido: c.hora,
        departamento: c.departamento,
        provincia: c.provincia,
        distrito: c.distrito,
        ubigeo: c.ubigeo,
        carta_nacional: c.carta,
        zona_utm: c.zona,
        extincion: c.extincion,
        actualizado_por_ingemmet: c.actualizado,
        centro: centro ? { lon: Math.round(centro[0] * 1e4) / 1e4, lat: Math.round(centro[1] * 1e4) / 1e4 } : null,
        alrededor: cerca.map((x) => ({ que: x.titulo, detalle: x.texto, url: x.href ? `${H}${x.href.split("?")[0]}` : null })),
        url: `${H}/concesiones-mineras/${c.codigo}`,
        fuente: { nombre: "Catastro Minero del INGEMMET (GEOCATMIN)", url: "https://geocatmin.ingemmet.gob.pe/geocatmin/" },
        nota: "Una concesión es un derecho a explorar o explotar, no una mina en operación; un petitorio en trámite todavía no da derechos. No se piden ni se muestran el titular ni el nombre de la concesión.",
      };
    },
  },
  {
    name: "concesiones_mineras_de_un_distrito",
    description: "Las concesiones mineras de un distrito según el catastro del INGEMMET: cuántas hay tituladas, en trámite y extinguidas, cuántas hectáreas suman, cuántos pedidos llegaron cada año y la lista (las más nuevas primero) con su código para pedir su ficha con `concesion_minera`. Recibe el ubigeo de seis cifras del distrito («081203» es Camanti, Cusco). Sin titulares.",
    inputSchema: { type: "object", properties: { ubigeo: { type: "string", description: "El ubigeo del distrito, de seis cifras." }, limite: { type: "number", description: "Cuántas concesiones listar (hasta 100; 20 si no se dice)." } }, required: ["ubigeo"] },
    run: async (a) => {
      const ubigeo = texto(a, "ubigeo").replace(/\D/g, "");
      if (ubigeo.length !== 6) return { error: "Hace falta el ubigeo de seis cifras del distrito." };
      const limite = Math.min(100, Math.max(1, Number(a.limite) || 20));
      let lista: ConcesionEnLista[];
      try {
        const r = await fetch(urlConcesionesLugar(ubigeo), { signal: AbortSignal.timeout(12000) });
        const d = (await r.json()) as { features?: { attributes: Record<string, unknown> }[] };
        if (!Array.isArray(d.features)) throw new Error("sin datos");
        lista = d.features.map((f) => leerEnLista(f.attributes)).filter((x) => x.codigo);
      } catch {
        return { error: "El catastro del INGEMMET no respondió. Prueba en un momento.", url: `${H}/concesiones-mineras?distrito=${ubigeo}` };
      }
      const de = (re: RegExp) => lista.filter((x) => re.test(x.leyenda));
      const suma = (l: ConcesionEnLista[]) => Math.round(l.reduce((s, x) => s + x.ha, 0));
      const porAnio: Record<string, number> = {};
      for (const x of lista) if (x.pedido) porAnio[x.pedido.slice(0, 4)] = (porAnio[x.pedido.slice(0, 4)] ?? 0) + 1;
      return {
        ubigeo,
        lugar: lugarDe(ubigeo),
        total: lista.length,
        tituladas: { n: de(/TITUL/).length, hectareas: suma(de(/TITUL/)) },
        en_tramite: { n: de(/TR[AÁ]MITE/).length, hectareas: suma(de(/TR[AÁ]MITE/)) },
        extinguidas: { n: de(/EXTIN/).length, hectareas: suma(de(/EXTIN/)) },
        pedidos_por_anio: porAnio,
        concesiones: lista.slice(0, limite).map((x) => ({ codigo: x.codigo, estado: estadoConcesion(x.leyenda).texto, sustancia: sustanciaTexto(x.sustancia), hectareas: x.ha, pedida: x.pedido, url: `${H}/concesiones-mineras/${x.codigo}` })),
        url: `${H}/concesiones-mineras?distrito=${ubigeo}`,
        fuente: { nombre: "Catastro Minero del INGEMMET (GEOCATMIN)", url: "https://geocatmin.ingemmet.gob.pe/geocatmin/" },
        nota: "Una concesión es un derecho, no una mina en operación. Sin titulares ni nombres de concesión.",
      };
    },
  },
  {
    name: "titulares_mineros",
    description: "Quién pide las concesiones mineras del Perú según el catastro del INGEMMET: las empresas y las personas con más concesiones (cuántas tituladas, en trámite y sus hectáreas vigentes, de qué año a qué año, en qué regiones) y las familias: dos a nueve personas con los mismos dos apellidos (casi siempre hermanos). Las personas naturales salen con el apellido materno tapado («QUISPE ••• JUAN»), como en Vigía. Úsala para «¿quién tiene más concesiones mineras?» o «¿hay familias que concentran concesiones?». `tipo`: empresas, personas o familias.",
    inputSchema: { type: "object", properties: { tipo: { type: "string", enum: ["empresas", "personas", "familias"], description: "Qué lista: empresas (por defecto), personas o familias." }, limite: { type: "number", description: "Cuántos (hasta 100; 20 si no se dice)." } } },
    run: (a) => {
      const tipo = texto(a, "tipo") === "personas" ? "personas" : texto(a, "tipo") === "familias" ? "familias" : "empresas";
      const limite = Math.min(100, Math.max(1, Number(a.limite) || 20));
      const lista = (titularesMineros[tipo] as { id: number }[]).slice(0, limite);
      return {
        totales: titularesMineros.totales,
        [tipo]: lista.map((x) => ({ ...x, url: `${H}/concesiones-mineras/titulares?${tipo === "familias" ? "f" : "t"}=${x.id}` })),
        nota: titularesMineros.nota,
        fuente: { ...titularesMineros.fuente, consultado: titularesMineros.consultado },
      };
    },
  },
  {
    name: "sitios_ramsar",
    description: "Los humedales del Perú inscritos en la Convención de Ramsar como de importancia internacional (lagos, pantanos, manglares, bosques inundables): su superficie, dónde están, cuántas comunidades indígenas tienen adentro y los focos de calor de la semana. Úsala para «¿qué humedales protege el Perú?» o «¿hay fuego en Pacaya Samiria?».",
    inputSchema: { type: "object", properties: { nombre: { type: "string", description: "Opcional: nombre del humedal, o parte." } } },
    run: (a) => {
      const q = limpio(texto(a, "nombre"));
      const lista = ramsar.sitios.filter((s) => !q || limpio(s.nombre).includes(q));
      return {
        total: ramsar.total,
        hectareas: ramsar.ha,
        sitios: lista.map((s) => ({ nombre: s.nombre, ubicacion: s.donde, hectareas: s.ha, superficie_calculada_del_limite: s.ha_calculada, norma: s.norma, lat: s.lat, lon: s.lon, comunidades_indigenas_adentro: s.comunidades, focos_de_calor_7_dias: s.focos, url: `${H}/areas-protegidas/ramsar/${s.id}` })),
        fuente: { ...ramsar.fuente, consultado: ramsar.consultado },
        nota: ramsar.nota,
      };
    },
  },
  {
    name: "tablas",
    description: "Lista las tablas de datos abiertos de Gobserva Naturaleza (alertas de deforestación, minería, áreas protegidas, focos de calor, sanciones, votaciones, normas) con sus columnas, su fuente y su licencia.",
    inputSchema: { type: "object", properties: {} },
    run: () => ({ tablas: CONJUNTOS.map((c) => ({ clave: c.clave, titulo: c.titulo, tema: c.tema, que: c.que, columnas: c.columnas, filas: c.filas().length, fuente: c.fuente, licencia: c.licencia, fecha: c.fecha, csv: `${H}/datos/${c.clave}` })) }),
  },
  {
    name: "consultar_tabla",
    description: "Lee filas de una tabla de datos (usa «tablas» para ver cuáles hay). Se puede filtrar por un texto que debe aparecer en la fila y ordenar por una columna numérica. Devuelve hasta 50 filas.",
    inputSchema: {
      type: "object",
      properties: {
        tabla: { type: "string", description: "La clave de la tabla: «alertas-por-distrito»." },
        contiene: { type: "string", description: "Texto que debe aparecer en la fila: «Ucayali»." },
        ordenar_por: { type: "string", description: "Columna por la que ordenar de mayor a menor." },
        limite: { type: "number", description: "Cuántas filas (máximo 50; por defecto 20)." },
      },
      required: ["tabla"],
    },
    run: (a) => {
      const c = CONJUNTOS.find((x) => x.clave === texto(a, "tabla"));
      if (!c) return { error: "No existe esa tabla.", tablas: CONJUNTOS.map((x) => x.clave) };
      let filas = c.filas();
      const q = limpio(texto(a, "contiene"));
      if (q) filas = filas.filter((f) => limpio(f.join(" ")).includes(q));
      const col = c.columnas.indexOf(texto(a, "ordenar_por"));
      if (col >= 0) filas = [...filas].sort((x, y) => (Number(y[col]) || 0) - (Number(x[col]) || 0));
      const limite = Math.min(50, Math.max(1, Number(a.limite) || 20));
      return { tabla: c.clave, titulo: c.titulo, que: c.que, fuente: c.fuente, licencia: c.licencia, fecha: c.fecha, total: filas.length, filas: filas.slice(0, limite).map((f) => Object.fromEntries(c.columnas.map((k, i) => [k, f[i] ?? null]))) };
    },
  },
];

interface Peticion {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: { name?: string; arguments?: Args; protocolVersion?: string };
}

async function responder(p: Peticion): Promise<object | null> {
  if (!p || typeof p !== "object") return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Pedido inválido." } };
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id: p.id ?? null, result });
  const mal = (code: number, message: string) => ({ jsonrpc: "2.0", id: p.id ?? null, error: { code, message } });
  switch (p.method) {
    case "initialize":
      return ok({
        protocolVersion: p.params?.protocolVersion ?? "2025-03-26",
        capabilities: { tools: {} },
        serverInfo: { name: "gobserva-naturaleza", title: "Gobserva Naturaleza", version: "1.9.0" },
        instructions: "Datos abiertos sobre los bosques, la minería, las áreas protegidas, los incendios, las sanciones y las leyes ambientales del Perú. Empieza por «buscar» si sólo tienes un nombre y por «lo_ultimo» si te preguntan qué pasó hace poco. Cita siempre la fuente y el enlace que trae cada respuesta. Una alerta de deforestación es un punto, no hectáreas; un foco de calor no siempre es un incendio; una sanción puede haber sido apelada.",
      });
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: HERRAMIENTAS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema, annotations: { readOnlyHint: true, openWorldHint: false } })) });
    case "tools/call": {
      const h = HERRAMIENTAS.find((x) => x.name === p.params?.name);
      if (!h) return mal(-32602, `No existe la herramienta «${p.params?.name}».`);
      try {
        const r = await h.run(p.params?.arguments ?? {});
        return ok({ content: [{ type: "text", text: JSON.stringify(r) }], isError: !!(r && typeof r === "object" && "error" in r) });
      } catch (e) {
        return ok({ content: [{ type: "text", text: `No se pudo responder: ${e instanceof Error ? e.message : "error"}` }], isError: true });
      }
    }
    default:
      // Las notificaciones (sin id) no se responden.
      return p.id === undefined ? null : mal(-32601, `Método no soportado: ${p.method}`);
  }
}

export function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS });
}

export function GET() {
  return Response.json(
    { nombre: "Gobserva Naturaleza, servidor MCP", como_conectar: `Agrega ${H}/mcp como servidor MCP remoto (HTTP) en tu asistente. Sin cuenta.`, herramientas: HERRAMIENTAS.map((h) => ({ nombre: h.name, que_hace: h.description })) },
    { headers: CORS },
  );
}

export async function POST(req: Request) {
  let cuerpo: unknown;
  try {
    // Un pedido de MCP es chico: más de 32 KB no es un pedido.
    const crudo = await req.text();
    if (crudo.length > 32_768) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Pedido demasiado grande." } }, { status: 413, headers: CORS });
    cuerpo = JSON.parse(crudo);
  } catch {
    return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "JSON inválido." } }, { status: 400, headers: CORS });
  }
  if (Array.isArray(cuerpo)) {
    if (cuerpo.length > 10) return Response.json({ jsonrpc: "2.0", id: null, error: { code: -32600, message: "Hasta 10 pedidos por lote." } }, { status: 400, headers: CORS });
    const r = (await Promise.all(cuerpo.map((p) => responder(p as Peticion)))).filter(Boolean);
    return r.length ? Response.json(r, { headers: CORS }) : new Response(null, { status: 202, headers: CORS });
  }
  const r = await responder(cuerpo as Peticion);
  return r ? Response.json(r, { headers: CORS }) : new Response(null, { status: 202, headers: CORS });
}
