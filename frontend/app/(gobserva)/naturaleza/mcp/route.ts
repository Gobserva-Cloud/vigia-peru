import especiesAnpJson from "@/data/naturaleza/anp_especies.json";
import votacionesJson from "@/data/naturaleza/votaciones.json";
import { indice } from "@/lib/naturaleza-buscar";
import { CATEGORIAS } from "@/lib/naturaleza-categorias";
import { CONJUNTOS } from "@/lib/naturaleza-conjuntos";
import { LEYES_DETALLE } from "@/lib/naturaleza-leyes";
import { regiones, ubigeoDe } from "@/lib/naturaleza-regiones";
import { anp, anpExtra, metas } from "@/lib/naturaleza-resumen";

/**
 * El servidor MCP de Gobserva Naturaleza (https://naturaleza.gobserva.cloud/mcp), abierto y sin cuenta (2026-11-28, el
 * usuario: «tenemos que construir algún MCP de ello»). Habla JSON-RPC 2.0 sobre HTTP (el transporte «Streamable HTTP» del
 * Model Context Protocol, sin estado: cada POST se responde con un JSON) y expone siete herramientas de sólo lectura sobre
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
// Lo que escribe quien llama se recorta a 120 caracteres: nadie busca con más, y así no se le hace trabajar de más al servidor.
const texto = (a: Args, k: string) => (typeof a[k] === "string" ? (a[k] as string).trim().slice(0, 120) : "");

const HERRAMIENTAS: { name: string; description: string; inputSchema: object; run: (a: Args) => unknown }[] = [
  {
    name: "buscar",
    description: "Busca por nombre en todo Gobserva Naturaleza: regiones, áreas protegidas, distritos con alertas de deforestación, leyes, secciones y tablas de datos. Devuelve el tipo, una línea de contexto y el enlace. Úsala primero cuando sólo tengas un nombre.",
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
      return { ...r, areas: r.areas.slice(0, 20), url: `${H}/regiones/${r.ubigeo}`, fuentes: "Geobosques (MINAM), Amazon Mining Watch, NASA FIRMS, SERNANP, OSINFOR, OEFA, INGEMMET", nota: "Una alerta es un punto donde el satélite vio desaparecer el bosque, no una medida de hectáreas. Un área que cruza dos regiones cuenta en las dos." };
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
        codigo: x.codigo, nombre: x.nombre, categoria: x.categoria, que_es: CATEGORIAS[x.categoria]?.que, que_se_puede_hacer: CATEGORIAS[x.categoria]?.permite, ambito: x.ambito, departamentos: x.departamentos,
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

function responder(p: Peticion): object | null {
  if (!p || typeof p !== "object") return { jsonrpc: "2.0", id: null, error: { code: -32600, message: "Pedido inválido." } };
  const ok = (result: unknown) => ({ jsonrpc: "2.0", id: p.id ?? null, result });
  const mal = (code: number, message: string) => ({ jsonrpc: "2.0", id: p.id ?? null, error: { code, message } });
  switch (p.method) {
    case "initialize":
      return ok({
        protocolVersion: p.params?.protocolVersion ?? "2025-03-26",
        capabilities: { tools: {} },
        serverInfo: { name: "gobserva-naturaleza", title: "Gobserva Naturaleza", version: "1.0.0" },
        instructions: "Datos abiertos sobre los bosques, la minería, las áreas protegidas, los incendios, las sanciones y las leyes ambientales del Perú. Empieza por «buscar» si sólo tienes un nombre. Cita siempre la fuente y el enlace que trae cada respuesta. Una alerta de deforestación es un punto, no hectáreas; un foco de calor no siempre es un incendio; una sanción puede haber sido apelada.",
      });
    case "ping":
      return ok({});
    case "tools/list":
      return ok({ tools: HERRAMIENTAS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema, annotations: { readOnlyHint: true, openWorldHint: false } })) });
    case "tools/call": {
      const h = HERRAMIENTAS.find((x) => x.name === p.params?.name);
      if (!h) return mal(-32602, `No existe la herramienta «${p.params?.name}».`);
      try {
        const r = h.run(p.params?.arguments ?? {});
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
    const r = cuerpo.map((p) => responder(p as Peticion)).filter(Boolean);
    return r.length ? Response.json(r, { headers: CORS }) : new Response(null, { status: 202, headers: CORS });
  }
  const r = responder(cuerpo as Peticion);
  return r ? Response.json(r, { headers: CORS }) : new Response(null, { status: 202, headers: CORS });
}
