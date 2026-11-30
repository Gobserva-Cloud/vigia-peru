import { CONJUNTOS } from "@/lib/naturaleza/conjuntos";

/**
 * La descripción OpenAPI 3.1 de la API abierta de Gobserva Naturaleza (/datos/openapi): las tablas para descargar, qué hay
 * en un punto del mapa, las fichas de los barcos, el índice del buscador y las novedades. Sirve para que un programa, un
 * cuaderno de datos o un asistente arme sus llamadas sin leer el sitio. Todo es de sólo lectura, sin cuenta y con CORS abierto.
 */
export const revalidate = 3600;

const H = "https://naturaleza.gobserva.cloud";
const json = (descripcion: string, esquema: object = { type: "object" }) => ({ description: descripcion, content: { "application/json": { schema: esquema } } });

export function GET() {
  const claves = CONJUNTOS.map((c) => c.clave);
  return Response.json(
    {
      openapi: "3.1.0",
      info: {
        title: "Gobserva Naturaleza: datos abiertos",
        version: "1.6.0",
        summary: "La naturaleza del Perú en datos públicos: bosque, minería, mar, áreas protegidas, territorios y sanciones.",
        description:
          "API de sólo lectura, sin cuenta ni clave. Cada respuesta trae su fuente oficial: cítala. Privacidad: no hay DNI ni RUC de personas naturales; las sanciones nombran sólo personas jurídicas; los barcos van sin dueño ni armador. Los datos de pesca son de Global Fishing Watch (CC BY-NC 4.0, uso no comercial). También hay un servidor MCP en /mcp con las mismas consultas para asistentes.",
        license: { name: "Cada conjunto declara su licencia; el código es abierto", url: `${H}/fuentes` },
      },
      servers: [{ url: H }],
      tags: [{ name: "Tablas" }, { name: "Lugares" }, { name: "Mar" }, { name: "Novedades" }],
      paths: {
        "/datos/catalogo": {
          get: { tags: ["Tablas"], operationId: "catalogo", summary: "Qué tablas hay y cómo pedirlas", description: "La lista de conjuntos con sus columnas, su fuente, su licencia y cuántas filas traen, y las leyes clave con su línea de tiempo y sus votaciones.", responses: { "200": json("El catálogo.") } },
        },
        "/datos/{conjunto}": {
          get: {
            tags: ["Tablas"],
            operationId: "tabla",
            summary: "Una tabla, en CSV o en JSON",
            description: "Sin parámetros baja el CSV. Con `formato=json` responde un objeto con `columnas`, `total` y `filas`; pagina con `desde` y `limite`.",
            parameters: [
              { name: "conjunto", in: "path", required: true, schema: { type: "string", enum: claves }, description: "La clave de la tabla." },
              { name: "formato", in: "query", schema: { type: "string", enum: ["json"] }, description: "`json` para un objeto; sin él, CSV." },
              { name: "desde", in: "query", schema: { type: "integer", minimum: 0, default: 0 }, description: "Desde qué fila (sólo JSON)." },
              { name: "limite", in: "query", schema: { type: "integer", minimum: 1, maximum: 5000, default: 1000 }, description: "Cuántas filas (sólo JSON)." },
            ],
            responses: {
              "200": {
                description: "La tabla.",
                content: {
                  "text/csv": { schema: { type: "string" } },
                  "application/json": {
                    schema: {
                      type: "object",
                      properties: { conjunto: { type: "string" }, titulo: { type: "string" }, tema: { type: "string" }, que: { type: "string" }, fuente: { type: "string" }, licencia: { type: "string" }, fecha: { type: "string" }, columnas: { type: "array", items: { type: "string" } }, total: { type: "integer" }, desde: { type: "integer" }, filas: { type: "array", items: { type: "object" } } },
                    },
                  },
                },
              },
              "404": json("No existe esa tabla; la respuesta lista las claves válidas."),
            },
          },
        },
        "/satelite/aqui": {
          get: {
            tags: ["Lugares"],
            operationId: "queHayAqui",
            summary: "Qué hay en un punto del Perú",
            description: "La región y el distrito, el área protegida (o la más cercana), los focos de calor y la minería a 25 km, las especies vistas cerca, y quién tiene derechos ahí: lote de petróleo, concesión forestal y comunidad más cercana. Las coordenadas se redondean a 0,01°.",
            parameters: [
              { name: "lon", in: "query", required: true, schema: { type: "number", minimum: -90, maximum: -60 }, description: "Longitud en grados." },
              { name: "lat", in: "query", required: true, schema: { type: "number", minimum: -25, maximum: 6 }, description: "Latitud en grados." },
            ],
            responses: { "200": json("Lo que hay en ese punto."), "400": json("Faltan las coordenadas o caen fuera del Perú.") },
          },
        },
        "/buscar/indice": {
          get: { tags: ["Lugares"], operationId: "indice", summary: "Todo lo que se puede abrir por su nombre", description: "Regiones, provincias, distritos, áreas protegidas, comunidades, lotes, barcos, concesiones, especies, leyes y tablas: cada cosa con su tipo (`t`), su nombre (`n`), una línea de contexto (`d`) y su ruta (`r`).", responses: { "200": json("El índice.", { type: "array", items: { type: "object", properties: { t: { type: "string" }, n: { type: "string" }, d: { type: "string" }, r: { type: "string" }, u: { type: "string" } } } }) } },
        },
        "/mar/barcos": {
          get: { tags: ["Mar"], operationId: "barcos", summary: "Las fichas de los barcos de pesca", description: "Cada barco que la señal AIS dejó ver frente al Perú en doce meses: identidad de la nave, permisos, eventos de pesca con posición, encuentros, vacíos de señal y puertos. Global Fishing Watch, CC BY-NC 4.0.", responses: { "200": json("Las fichas.") } },
        },
        "/mar/extra": {
          get: { tags: ["Mar"], operationId: "marExtra", summary: "La pesca mes a mes, el radar y las artes", description: "La pesca de cada cuadro de 0,1° en cada uno de los últimos doce meses, los cuadros donde el radar vio barcos sin señal, las horas por mes dentro de las 200 millas y las horas por arte de pesca. Global Fishing Watch, CC BY-NC 4.0.", responses: { "200": json("Los datos.") } },
        },
        "/embeber/region/{ubigeo}": {
          get: { tags: ["Lugares"], operationId: "tarjetaRegion", summary: "La tarjeta de una región, para insertar", description: "Un documento HTML mínimo, sin scripts, con las cifras de la región. Es lo único del sitio que se deja meter en un iframe; también hay /embeber/area/{codigo}.", parameters: [{ name: "ubigeo", in: "path", required: true, schema: { type: "string", pattern: "^\\d{2}$" } }], responses: { "200": { description: "La tarjeta.", content: { "text/html": { schema: { type: "string" } } } } } },
        },
        "/hoy.xml": {
          get: { tags: ["Novedades"], operationId: "novedades", summary: "Lo último de cada fuente, en RSS", description: "Las novedades del país. Cada región tiene la suya en /regiones/{ubigeo}/hoy.xml (ubigeo de 2 cifras).", responses: { "200": { description: "El canal RSS.", content: { "application/rss+xml": { schema: { type: "string" } } } } } },
        },
        "/regiones/{ubigeo}/hoy.xml": {
          get: { tags: ["Novedades"], operationId: "novedadesDeRegion", summary: "Lo último de una región, en RSS", parameters: [{ name: "ubigeo", in: "path", required: true, schema: { type: "string", pattern: "^\\d{2}$" }, description: "El ubigeo de 2 cifras (17 es Madre de Dios)." }], responses: { "200": { description: "El canal RSS.", content: { "application/rss+xml": { schema: { type: "string" } } } } } },
        },
      },
      externalDocs: { description: "El servidor MCP, para asistentes", url: `${H}/mcp` },
    },
    { headers: { "access-control-allow-origin": "*", "cache-control": "public, max-age=3600" } },
  );
}
