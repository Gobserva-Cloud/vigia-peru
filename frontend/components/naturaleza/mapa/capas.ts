import type * as Leaflet from "leaflet";
import { GIBS } from "../fechasSatelite";
import { leerConcesion, urlConcesion, type ConcesionFicha } from "@/lib/naturaleza-catastro-minero";

/**
 * Las capas de Leaflet que comparten el visor satelital y las apps de Gobserva Naturaleza (minería, deforestación,
 * incendios, áreas protegidas): el mosaico de fondo de NASA GIBS, las capas de ArcGIS que dibuja el servidor (Geobosques,
 * SERNANP), las de GFW que se decodifican en el navegador y los colores de globals.css. Sólo para el navegador.
 */

export const MOSAICO = `${GIBS}/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpg`;
export const GEOBOSQUES = "https://gis.bosques.gob.pe/server/rest/services/Interoperabilidad/alertas_tempranas_pt_2026/MapServer";
/**
 * Las alertas de Geobosques con nuestros colores (el servidor las dibuja): el año en naranja y la última entrega en
 * amarillo. Lejos, puntos de un píxel y transparentes (a escala de país, cuadros grandes tapaban regiones enteras);
 * cerca, cuadros de 4 a 5 px con borde oscuro, para que se distingan sobre el bosque y sobre el suelo claro.
 */
export function capasGeobosques(z: number): string {
  const tam = z >= 12 ? 5 : z >= 11 ? 4 : z >= 9 ? 2.75 : z >= 8 ? 1.75 : 1;
  const alfa = z >= 8 ? 245 : 170;
  // De cerca, un borde oscuro separa cada cuadro del verde y del suelo claro; de lejos lo emborronaría.
  const borde = z >= 10 ? { color: [20, 16, 10, 220], width: 0.6 } : { color: [0, 0, 0, 0], width: 0 };
  return (
    "&dynamicLayers=" +
    encodeURIComponent(
      JSON.stringify(
        [
          [1, [255, 110, 20, alfa]],
          [0, [255, 240, 70, 255]],
        ].map(([id, color]) => ({
          id,
          source: { type: "mapLayer", mapLayerId: id },
          drawingInfo: { renderer: { type: "simple", symbol: { type: "esriSMS", style: "esriSMSSquare", color, size: tam, outline: borde } } },
        })),
      ),
    )
  );
}
/** Los caminos abiertos en el bosque que detecta Geobosques (un grupo por año, 2017 a 2024), como líneas blancas. */
export const CAMINOS = "https://gis.bosques.gob.pe/server/rest/services/Interoperabilidad/caminos_detectados/MapServer";
export const CAMINOS_LINEAS =
  "&dynamicLayers=" +
  encodeURIComponent(
    JSON.stringify(
      [0, 1, 2, 3, 4, 5, 6, 7].map((id) => ({
        id,
        source: { type: "mapLayer", mapLayerId: id },
        drawingInfo: { renderer: { type: "simple", symbol: { type: "esriSLS", style: "esriSLSSolid", color: id === 0 ? [255, 255, 255, 255] : [255, 255, 255, 190], width: id === 0 ? 2 : 1.4 } } },
      })),
    ),
  );
export const SERNANP = "https://geoservicios.sernanp.gob.pe/arcgis/rest/services/servicios_ogc/peru_sernanp_0102/MapServer";
/**
 * Las áreas protegidas sólo con su borde (el servidor de SERNANP las rellena con el color de cada categoría, y ese relleno
 * tapaba la imagen del satélite: parecía una mancha amarilla en todas las fechas). Nacionales en verde, transitorias,
 * regionales y privadas en verde claro, con línea punteada las privadas.
 */
export const SERNANP_BORDES =
  "&dynamicLayers=" +
  encodeURIComponent(
    JSON.stringify(
      [
        [0, [120, 230, 150, 255], "esriSLSSolid", 1.5],
        [1, [190, 240, 160, 255], "esriSLSDash", 1.2],
        [2, [190, 240, 160, 255], "esriSLSSolid", 1.2],
        [3, [190, 240, 160, 255], "esriSLSDot", 1],
      ].map(([id, color, estilo, ancho]) => ({
        id,
        source: { type: "mapLayer", mapLayerId: id },
        drawingInfo: {
          renderer: { type: "simple", symbol: { type: "esriSFS", style: "esriSFSNull", color: [0, 0, 0, 0], outline: { type: "esriSLS", style: estilo, color, width: ancho } } },
        },
      })),
    ),
  );
export const GFW_ALERTAS = "https://tiles.globalforestwatch.org/gfw_integrated_alerts/latest/default/{z}/{x}/{y}.png";
export const GFW_PERDIDA = "https://tiles.globalforestwatch.org/umd_tree_cover_loss/latest/dynamic/{z}/{x}/{y}.png";
export const PERU: Leaflet.LatLngBoundsExpression = [[-18.4, -81.4], [0.1, -68.6]];
/** Un color de globals.css (--nat-*), leído del marco del producto (data-producto), donde viven esas variables. */
export function rgbVar(nombre: string): [number, number, number] {
  const el = document.querySelector("[data-producto='naturaleza']") ?? document.documentElement;
  const v = getComputedStyle(el).getPropertyValue(nombre).trim().split(/\s+/).map(Number);
  return [v[0] || 0, v[1] || 0, v[2] || 0];
}

/**
 * El catastro minero del INGEMMET, dibujado por su propio servidor: sólo las concesiones tituladas (amarillo) y los
 * petitorios en trámite (celeste). Se le pide con un estilo propio y SIN etiquetas: el servidor rotula por defecto con el
 * nombre de la concesión y del titular, que muchas veces son personas, y eso aquí no se muestra.
 */
export const INGEMMET = "https://geocatmin.ingemmet.gob.pe/arcgis/rest/services/SERV_CATASTRO_MINERO_WGS84/MapServer";
export const COLOR_TITULADA = [255, 200, 60] as const;
export const COLOR_TRAMITE = [120, 200, 255] as const;
const simboloCatastro = (c: readonly number[]) => ({ type: "esriSFS", style: "esriSFSSolid", color: [...c, 70], outline: { type: "esriSLS", style: "esriSLSSolid", color: [...c, 255], width: 1 } });
export const INGEMMET_CONCESIONES =
  "&dynamicLayers=" +
  encodeURIComponent(
    JSON.stringify([
      {
        id: 0,
        source: { type: "mapLayer", mapLayerId: 0 },
        definitionExpression: "LEYENDA IN ('TITULADO','TRAMITE')",
        drawingInfo: {
          showLabels: false,
          renderer: {
            type: "uniqueValue",
            field1: "LEYENDA",
            uniqueValueInfos: [
              { value: "TITULADO", symbol: simboloCatastro(COLOR_TITULADA) },
              { value: "TRAMITE", symbol: simboloCatastro(COLOR_TRAMITE) },
            ],
          },
        },
      },
    ]),
  );

/** Las concesiones forestales, dibujadas por el servidor del SERFOR con su propia leyenda (un color por tipo). Sin titular. */
export const SERFOR = "https://geo.serfor.gob.pe/geoservicios/rest/services/Servicios_OGC/Modalidad_Acceso/MapServer";
export const SERFOR_CONCESIONES = "&layers=show:6";
/**
 * Los sitios Ramsar (humedales de importancia internacional), del servidor del MINAM. El Mapa Nacional de Ecosistemas del
 * mismo servidor no va como capa: tarda más de diez segundos por tesela; se consulta por punto en «Aquí» (PanelAqui).
 */
export const MINAM_RAMSAR = "https://geoservidorperu.minam.gob.pe/arcgis/rest/services/Servicios_GeoPERU/ServicioSitiosRAMSAR_MINAM/MapServer";
/** Los lotes de petróleo y gas con contrato, por el WMS abierto de Perupetro. */
export const PERUPETRO_WMS = "https://geoportal.perupetro.com.pe/geoserver/wms";
export const PERUPETRO_LOTES = "cartografia_pp:lote_contrato";

/** Una capa de teselas que pide cada tesela al `export` de un MapServer de ArcGIS (Geobosques, SERNANP). */
export function capaArcgis(L: typeof Leaflet, base: string, extra: string | ((z: number) => string), opciones: Leaflet.TileLayerOptions): Leaflet.TileLayer {
  const retina = typeof window !== "undefined" && window.devicePixelRatio > 1;
  const Capa = L.TileLayer.extend({
    getTileUrl(c: Leaflet.Coords) {
      const o = Math.PI * 6378137;
      const s = (2 * o) / 2 ** c.z;
      const x0 = -o + c.x * s;
      const y1 = o - c.y * s;
      const lado = retina ? 512 : 256;
      const mas = typeof extra === "function" ? extra(c.z) : extra;
      return `${base}/export?bbox=${x0},${y1 - s},${x0 + s},${y1}&bboxSR=3857&imageSR=3857&size=${lado},${lado}&dpi=${retina ? 192 : 96}&format=png32&transparent=true&f=image${mas}`;
    },
  });
  return new (Capa as unknown as new (u: string, o: Leaflet.TileLayerOptions) => Leaflet.TileLayer)("", opciones);
}

export type TeselaCruda = HTMLCanvasElement & { _crudo?: Uint8ClampedArray; _z?: number };

/**
 * Una capa de GFW que se decodifica en el navegador: baja la tesela (con CORS), guarda sus bytes y la pinta con `pintar`.
 * `repintar()` vuelve a pintar las teselas ya bajadas (al cambiar el año o la ventana) sin pedirlas otra vez.
 */
export type Pintor = (crudo: Uint8ClampedArray, salida: ImageData, z: number) => void;

export function capaDecodificada(
  L: typeof Leaflet,
  url: string,
  pintar: Pintor,
  opciones: Leaflet.GridLayerOptions,
  /** Si se sabe qué teselas existen (las propias, con su índice), las demás no se piden. */
  existe?: (z: number, x: number, y: number) => boolean,
) {
  const Capa = L.GridLayer.extend({
    createTile(c: Leaflet.Coords, listo: (e: Error | null, t: HTMLElement) => void) {
      const tesela = document.createElement("canvas") as TeselaCruda;
      tesela._z = c.z;
      if (existe && !existe(c.z, c.x, c.y)) {
        tesela.width = tesela.height = 1;
        window.setTimeout(() => listo(null, tesela), 0);
        return tesela;
      }
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        tesela.width = img.width;
        tesela.height = img.height;
        const ctx = tesela.getContext("2d", { willReadFrequently: true });
        if (!ctx) return listo(null, tesela);
        ctx.drawImage(img, 0, 0);
        tesela._crudo = new Uint8ClampedArray(ctx.getImageData(0, 0, img.width, img.height).data);
        pintarTesela(tesela, pintar);
        listo(null, tesela);
      };
      img.onerror = () => listo(null, tesela);
      img.src = url.replace("{z}", String(c.z)).replace("{x}", String(c.x)).replace("{y}", String(c.y));
      return tesela;
    },
  });
  const capa = new (Capa as unknown as new (o: Leaflet.GridLayerOptions) => Leaflet.GridLayer)(opciones);
  const repintar = () => {
    const teselas = (capa as unknown as { _tiles: Record<string, { el: TeselaCruda }> })._tiles ?? {};
    for (const t of Object.values(teselas)) pintarTesela(t.el, pintar);
  };
  /** Los bytes de la tesela bajo un punto (rojo, verde, azul, alfa), si ya se bajó: para decir qué hay donde se tocó. */
  const leer = (mapa: Leaflet.Map, punto: Leaflet.LatLng): [number, number, number, number] | null => {
    const interno = capa as unknown as { _tiles: Record<string, { el: TeselaCruda; coords: Leaflet.Coords }>; _tileZoom?: number };
    const z = interno._tileZoom;
    if (z == null) return null;
    const p = mapa.project(punto, z);
    const tam = 256;
    const tx = Math.floor(p.x / tam);
    const ty = Math.floor(p.y / tam);
    const t = interno._tiles[`${tx}:${ty}:${z}`]?.el;
    if (!t?._crudo || t.width < 2) return null;
    const escala = t.width / tam;
    const px = Math.floor((p.x - tx * tam) * escala);
    const py = Math.floor((p.y - ty * tam) * escala);
    const k = (py * t.width + px) * 4;
    return [t._crudo[k], t._crudo[k + 1], t._crudo[k + 2], t._crudo[k + 3]];
  };
  return { capa, repintar, leer };
}

export function pintarTesela(t: TeselaCruda, pintar: Pintor) {
  if (!t._crudo) return;
  const ctx = t.getContext("2d");
  if (!ctx) return;
  const salida = ctx.createImageData(t.width, t.height);
  pintar(t._crudo, salida, t._z ?? 10);
  ctx.putImageData(salida, 0, 0);
}

/**
 * Escapa un texto para meterlo en el HTML de un globo o una etiqueta de Leaflet (que se arman como cadena). Todo dato que
 * venga de una fuente (un nombre del SERNANP, un satélite de la NASA) pasa por aquí: si la fuente publicara una etiqueta,
 * se vería como texto y no se ejecutaría.
 */
export function esc(v: unknown): string {
  return String(v ?? "").replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * El recorte de una imagen de satélite centrado en un punto, para la ventana de un dato del mapa: las teselas que hacen
 * falta, puestas de modo que el punto quede en el medio, con un aro que lo marca. `urlDe` arma la dirección de cada tesela.
 * Si una tesela no existe (el satélite no pasó, o aún no se publica), se esconde y queda el fondo.
 */
export function recorte(urlDe: (z: number, x: number, y: number) => string, lon: number, lat: number, z: number, ancho = 260, alto = 150, mas?: { titulo?: string; zmax?: number }): string {
  const n = 2 ** z;
  const px = ((lon + 180) / 360) * n * 256;
  const r = (lat * Math.PI) / 180;
  const py = ((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * n * 256;
  const x0 = px - ancho / 2;
  const y0 = py - alto / 2;
  let teselas = "";
  for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + alto) / 256); ty++)
    for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + ancho) / 256); tx++)
      teselas += `<img alt="" loading="lazy" src="${esc(urlDe(z, tx, ty))}" style="left:${Math.round(tx * 256 - x0)}px;top:${Math.round(ty * 256 - y0)}px" onerror="this.style.visibility='hidden'">`;
  // La receta para la lupa (LupaImagen): la misma dirección con sus tres números marcados, el punto y hasta qué zoom hay.
  const p = urlDe(111111, 222222, 333333).replace("111111", "{z}").replace("222222", "{x}").replace("333333", "{y}");
  const receta = esc(JSON.stringify({ p, lon, lat, z, zmax: mas?.zmax ?? z }));
  return `<div class="nat-popup-img" role="button" tabindex="0" aria-label="Ampliar la imagen" title="Ampliar la imagen" data-mosaico="${receta}" data-titulo="${esc(mas?.titulo ?? "Imagen de satélite")}" style="width:${ancho}px;height:${alto}px">${teselas}<span aria-hidden="true"></span><b aria-hidden="true">Ampliar</b></div>`;
}

/**
 * El hueco para la imagen de satélite de un lugar, dentro de la ventana de un polígono o un punto (un lote, una concesión,
 * una reserva): cuando la ventana se abre, el mapa lo llena con la imagen de 30 m más clara de los últimos meses
 * (useMapaBase, `responder`). Así cada cosa del mapa viene con su foto real sin que cada app repita el código.
 */
export function huecoImagen(lon: number, lat: number, titulo: string): string {
  // Mientras se busca la reciente, se ve ya el mosaico Landsat de 2000 (sin nubes y al instante): nunca un cuadro vacío.
  const base = recorte((z, x, y) => `${GIBS}/Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual/default/2000-12-01/GoogleMapsCompatible_Level12/${z}/${y}/${x}.jpg`, lon, lat, 11, 260, 150, { titulo: `${titulo}: mosaico Landsat de 2000`, zmax: 12 });
  return `<div data-imagen-de="${lon.toFixed(4)},${lat.toFixed(4)}" data-titulo="${esc(titulo)}">${base}<p class="nat-popup-pie">Imagen de 2000 (NASA, Landsat). Buscando la más reciente sin nubes…</p></div>`;
}

export interface ConcesionMinera {
  /** El código del derecho minero: lleva a su ficha. */
  codigo: string | null;
  estado: string;
  /** «M» metálica, «N» no metálica. */
  sustancia: string | null;
  ha: number;
  anio: number | null;
}

/**
 * Las concesiones mineras que cubren un punto, preguntadas al catastro del INGEMMET al tocar el mapa. Sólo se piden el
 * código, el estado, la sustancia, las hectáreas y la fecha de formulación: el nombre de la concesión y el de su titular (muchas veces
 * una persona) no se piden, así que nunca llegan al navegador. El servidor no permite pedidos entre sitios, pero sí
 * responde como script (JSONP), que es como se le pregunta aquí.
 */
export function consultarCatastro(lon: number, lat: number): Promise<ConcesionMinera[]> {
  return new Promise((bien, mal) => {
    const nombre = `__catastro_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
    const s = document.createElement("script");
    const limpiar = () => {
      delete (window as unknown as Record<string, unknown>)[nombre];
      s.remove();
      window.clearTimeout(tope);
    };
    const tope = window.setTimeout(() => {
      limpiar();
      mal(new Error("el catastro no respondió"));
    }, 15000);
    (window as unknown as Record<string, unknown>)[nombre] = (d: { features?: { attributes: Record<string, unknown> }[] }) => {
      limpiar();
      bien(
        (d.features ?? []).map((f) => {
          const a = f.attributes;
          const fecha = typeof a.FEC_DENU === "number" ? new Date(a.FEC_DENU).getUTCFullYear() : null;
          return { codigo: a.CODIGOU ? String(a.CODIGOU).trim() : null, estado: String(a.LEYENDA ?? "").trim(), sustancia: a.SUSTANCIA ? String(a.SUSTANCIA).trim() : null, ha: Number(a.HECTAGIS) || 0, anio: fecha && fecha > 1900 ? fecha : null };
        }),
      );
    };
    s.onerror = () => {
      limpiar();
      mal(new Error("el catastro no respondió"));
    };
    s.src = `${INGEMMET}/0/query?geometry=${lon.toFixed(5)},${lat.toFixed(5)}&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=CODIGOU,LEYENDA,SUSTANCIA,HECTAGIS,FEC_DENU&returnGeometry=false&f=json&callback=${nombre}`;
    document.head.appendChild(s);
  });
}

/**
 * Una concesión minera por su código, con su límite, preguntada al catastro del INGEMMET como script (JSONP), igual que
 * consultarCatastro. Sólo los campos sin nombres (lib/naturaleza-catastro-minero.ts). Devuelve null si el código no existe.
 */
export function consultarConcesion(codigo: string): Promise<ConcesionFicha | null> {
  return new Promise((bien, mal) => {
    const nombre = `__concesion_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
    const s = document.createElement("script");
    const limpiar = () => {
      delete (window as unknown as Record<string, unknown>)[nombre];
      s.remove();
      window.clearTimeout(tope);
    };
    const tope = window.setTimeout(() => {
      limpiar();
      mal(new Error("el catastro no respondió"));
    }, 20000);
    (window as unknown as Record<string, unknown>)[nombre] = (d: { features?: { attributes: Record<string, unknown>; geometry?: { rings?: number[][][] } }[] }) => {
      limpiar();
      const f = d.features?.[0];
      bien(f ? leerConcesion(f) : null);
    };
    s.onerror = () => {
      limpiar();
      mal(new Error("el catastro no respondió"));
    };
    s.src = urlConcesion(codigo, nombre);
    document.head.appendChild(s);
  });
}
