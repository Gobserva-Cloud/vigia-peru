"use client";

import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { ChevronLeft, ChevronRight, Columns2, Crosshair, Layers, MapPin, Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * El visor satelital de Gobserva Naturaleza (2026-11-27): Leaflet con capas abiertas y sin clave.
 *
 *   Fondo   Siempre debajo, el mosaico Blue Marble de NASA GIBS (sin huecos).
 *           «Ayer»: NASA GIBS, VIIRS de color real del día anterior (375 m; trae franjas negras donde no pasó).
 *           «30 m»: NASA GIBS, HLS (Sentinel-2 y Landsat armonizados) de un día elegido; donde ese día no pasó el
 *           satélite queda el de 375 m debajo.
 *   Capas   Alertas de Geobosques 2026 (MINAM, su servidor ArcGIS dibuja cada tesela).
 *           Alertas integradas de GFW de los últimos días (GLAD y RADD, diarias, CC BY 4.0): la tesela trae codificada
 *           la fecha de cada alerta (rojo × 255 + verde = días desde el 31-12-2014; azul: confianza e intensidad), se
 *           decodifica aquí y se pinta sólo la ventana elegida.
 *           Pérdida de bosque por año 2001–2025 (Hansen, Universidad de Maryland, en GFW, CC BY 4.0): el azul es el año;
 *           se pinta hasta el año elegido y «Reproducir» la recorre año por año.
 *           Áreas naturales protegidas (SERNANP), focos de calor de 7 días (NASA FIRMS) y los límites de los
 *           departamentos (public/peru-departments.json). Las capas de nombres de GIBS no sirven: en 3857 devuelven
 *           teselas negras opacas que tapan el mapa (2026-11-27).
 *   Lugares Los distritos con más alertas en la última entrega de Geobosques, cada uno con el día más claro de 30 m de
 *           ahora y de hace un año (scripts/naturaleza/geobosques.py): «Antes y ahora» los muestra uno sobre otro con
 *           una cortina que se arrastra.
 */

export interface LugarVisor {
  ubigeo: string;
  nombre: string;
  donde: string;
  alertas: number;
  centro: [number, number];
  ahora: { fecha: string; sensor: "S30" | "L30" } | null;
  antes: { fecha: string; sensor: "S30" | "L30" } | null;
}

type Capas = { geobosques: boolean; integradas: boolean; perdida: boolean; anp: boolean; focos: boolean; nombres: boolean };

const GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best";
const VIIRS = (fecha: string) => `${GIBS}/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/${fecha}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`;
const HLS = (fecha: string, sensor: string) => `${GIBS}/HLS_${sensor}_Nadir_BRDF_Adjusted_Reflectance/default/${fecha}/GoogleMapsCompatible_Level12/{z}/{y}/{x}.png`;
const MOSAICO = `${GIBS}/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpg`;
const GEOBOSQUES = "https://gis.bosques.gob.pe/server/rest/services/Interoperabilidad/alertas_tempranas_pt_2026/MapServer";
/**
 * Las alertas de Geobosques con nuestros colores (el servidor las dibuja): el año en naranja y la última entrega en
 * amarillo. Lejos, puntos de un píxel y transparentes (a escala de país, cuadros grandes tapaban regiones enteras);
 * cerca, cuadros de 3 px.
 */
function capasGeobosques(z: number): string {
  const tam = z >= 11 ? 2.25 : z >= 9 ? 1.5 : 0.75;
  const alfa = z >= 9 ? 235 : 150;
  return (
    "&dynamicLayers=" +
    encodeURIComponent(
      JSON.stringify(
        [
          [1, [255, 140, 40, alfa]],
          [0, [255, 226, 60, 255]],
        ].map(([id, color]) => ({
          id,
          source: { type: "mapLayer", mapLayerId: id },
          drawingInfo: { renderer: { type: "simple", symbol: { type: "esriSMS", style: "esriSMSSquare", color, size: tam, outline: { color: [0, 0, 0, 0], width: 0 } } } },
        })),
      ),
    )
  );
}
const SERNANP = "https://geoservicios.sernanp.gob.pe/arcgis/rest/services/servicios_ogc/peru_sernanp_0102/MapServer";
const GFW_ALERTAS = "https://tiles.globalforestwatch.org/gfw_integrated_alerts/latest/default/{z}/{x}/{y}.png";
const GFW_PERDIDA = "https://tiles.globalforestwatch.org/umd_tree_cover_loss/latest/dynamic/{z}/{x}/{y}.png";
const PERU: Leaflet.LatLngBoundsExpression = [[-18.4, -81.4], [0.1, -68.6]];
const DIA0 = Date.UTC(2014, 11, 31);
const DIA_MS = 86_400_000;
const PRIMER_ANIO = 2001;
const ULTIMO_ANIO = 2025;

const VENTANAS = [
  { dias: 7, texto: "7 días" },
  { dias: 30, texto: "30 días" },
  { dias: 90, texto: "90 días" },
];

/** Un color de globals.css (--nat-*), leído del marco del producto (data-producto), donde viven esas variables. */
function rgbVar(nombre: string): [number, number, number] {
  const el = document.querySelector("[data-producto='naturaleza']") ?? document.documentElement;
  const v = getComputedStyle(el).getPropertyValue(nombre).trim().split(/\s+/).map(Number);
  return [v[0] || 0, v[1] || 0, v[2] || 0];
}

function sumarDias(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function fechaLarga(iso: string): string {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

const SENSOR: Record<string, string> = { S30: "Sentinel-2", L30: "Landsat" };

/** Una capa de teselas que pide cada tesela al `export` de un MapServer de ArcGIS (Geobosques, SERNANP). */
function capaArcgis(L: typeof Leaflet, base: string, extra: string | ((z: number) => string), opciones: Leaflet.TileLayerOptions): Leaflet.TileLayer {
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

type TeselaCruda = HTMLCanvasElement & { _crudo?: Uint8ClampedArray; _z?: number };

/**
 * Una capa de GFW que se decodifica en el navegador: baja la tesela (con CORS), guarda sus bytes y la pinta con `pintar`.
 * `repintar()` vuelve a pintar las teselas ya bajadas (al cambiar el año o la ventana) sin pedirlas otra vez.
 */
type Pintor = (crudo: Uint8ClampedArray, salida: ImageData, z: number) => void;

function capaDecodificada(L: typeof Leaflet, url: string, pintar: Pintor, opciones: Leaflet.GridLayerOptions) {
  const Capa = L.GridLayer.extend({
    createTile(c: Leaflet.Coords, listo: (e: Error | null, t: HTMLElement) => void) {
      const tesela = document.createElement("canvas") as TeselaCruda;
      tesela._z = c.z;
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
  return { capa, repintar };
}

function pintarTesela(t: TeselaCruda, pintar: Pintor) {
  if (!t._crudo) return;
  const ctx = t.getContext("2d");
  if (!ctx) return;
  const salida = ctx.createImageData(t.width, t.height);
  pintar(t._crudo, salida, t._z ?? 10);
  ctx.putImageData(salida, 0, 0);
}

export default function VisorSateliteCliente({
  lugares,
  focos,
  ayer,
  inicial,
  capaInicial,
  zona,
}: {
  lugares: LugarVisor[];
  focos: [number, number][];
  /** El día de la imagen de 375 m (ayer, en Lima). */
  ayer: string;
  inicial?: string;
  /** Una capa que se enciende al abrir («focos» desde Incendios). */
  capaInicial?: keyof Capas;
  /** Una caja que se encuadra al abrir (un área protegida): oeste, sur, este, norte. */
  zona?: [number, number, number, number];
}) {
  const div = useRef<HTMLDivElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const arrastrando = useRef(false);
  const mapa = useRef<Leaflet.Map | null>(null);
  const Lr = useRef<typeof Leaflet | null>(null);
  const fondo30 = useRef<Leaflet.TileLayer | null>(null);
  const antesCapa = useRef<Leaflet.TileLayer | null>(null);
  const superpuestas = useRef<Partial<Record<keyof Capas, Leaflet.Layer>>>({});
  const repintes = useRef<{ integradas?: () => void; perdida?: () => void }>({});
  const estadoPintura = useRef({ ventana: 30, anio: ULTIMO_ANIO, hoyDia: 0 });

  const elegidoInicial = lugares.find((l) => l.ubigeo === inicial) ?? null;
  const [listo, setListo] = useState(false);
  const [pestana, setPestana] = useState<"lugares" | "capas">("lugares");
  const [base, setBase] = useState<"hoy" | "30m">(elegidoInicial?.ahora ? "30m" : "hoy");
  const [dia30, setDia30] = useState<string>(elegidoInicial?.ahora?.fecha ?? lugares.find((l) => l.ahora)?.ahora?.fecha ?? ayer);
  const [sensor30, setSensor30] = useState<"S30" | "L30">(elegidoInicial?.ahora?.sensor ?? "S30");
  const [capas, setCapas] = useState<Capas>(() => ({
    geobosques: true,
    integradas: false,
    perdida: false,
    anp: true,
    focos: false,
    nombres: true,
    ...(capaInicial ? { [capaInicial]: true } : {}),
  }));
  const [ventana, setVentana] = useState(30);
  const [anio, setAnio] = useState(ULTIMO_ANIO);
  const [corriendo, setCorriendo] = useState(false);
  const [lugar, setLugar] = useState<LugarVisor | null>(elegidoInicial);
  const [comparar, setComparar] = useState(!!(elegidoInicial?.ahora && elegidoInicial.antes));
  const [cortina, setCortina] = useState(50);

  // ── El mapa, una vez ──
  useEffect(() => {
    let vivo = true;
    (async () => {
      const L = (await import("leaflet")).default;
      if (!vivo || !div.current || mapa.current) return;
      Lr.current = L;
      const m = L.map(div.current, { zoomControl: false, minZoom: 4, maxZoom: 15, maxBounds: [[-24, -88], [5, -62]], preferCanvas: true, attributionControl: true });
      m.attributionControl.setPrefix(false);
      L.control.zoom({ position: "topright", zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(m);
      // Debajo de todo, el mosaico Blue Marble (sin huecos); encima, la imagen de ayer, que trae franjas negras donde ese
      // día no pasó el satélite.
      L.tileLayer(MOSAICO, { maxNativeZoom: 8, maxZoom: 15, zIndex: 1, attribution: "Imagen: NASA GIBS (Blue Marble, VIIRS, HLS)" }).addTo(m);
      // «antes» va sobre el fondo y bajo las capas (alertas, pérdida, áreas protegidas), que van en «capas».
      m.createPane("antes");
      m.getPane("antes")!.style.zIndex = "250";
      m.createPane("capas");
      m.getPane("capas")!.style.zIndex = "300";
      if (elegidoInicial) m.setView([elegidoInicial.centro[1], elegidoInicial.centro[0]], 12);
      else if (zona) m.fitBounds([[zona[1], zona[0]], [zona[3], zona[2]]], { padding: [24, 24], maxZoom: 12 });
      else m.fitBounds(PERU);
      mapa.current = m;
      setListo(true);
    })();
    return () => {
      vivo = false;
      mapa.current?.remove();
      mapa.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── El fondo de 30 m ──
  useEffect(() => {
    const L = Lr.current;
    const m = mapa.current;
    if (!L || !m) return;
    fondo30.current?.remove();
    fondo30.current = null;
    if (base === "hoy") {
      fondo30.current = L.tileLayer(VIIRS(ayer), { maxNativeZoom: 9, maxZoom: 15, zIndex: 2 }).addTo(m);
    }
    if (base === "30m") {
      fondo30.current = L.tileLayer(HLS(dia30, sensor30), { maxNativeZoom: 12, maxZoom: 15, zIndex: 3, attribution: "HLS: NASA, USGS y ESA (Copernicus Sentinel-2)" }).addTo(m);
    }
  }, [listo, base, dia30, sensor30, ayer]);

  // ── Antes y ahora: la imagen de hace un año en su panel, recortada por la cortina ──
  useEffect(() => {
    const L = Lr.current;
    const m = mapa.current;
    if (!L || !m) return;
    antesCapa.current?.remove();
    antesCapa.current = null;
    if (comparar && lugar?.antes && base === "30m") {
      antesCapa.current = L.tileLayer(HLS(lugar.antes.fecha, lugar.antes.sensor), { pane: "antes", maxNativeZoom: 12, maxZoom: 15 }).addTo(m);
    }
    const pane = m.getPane("antes")!;
    if (!antesCapa.current) pane.style.clip = "";
  }, [listo, comparar, lugar, base]);

  const recortar = useCallback(() => {
    const m = mapa.current;
    if (!m || !antesCapa.current) return;
    const pane = m.getPane("antes")!;
    const tam = m.getSize();
    const nw = m.containerPointToLayerPoint([0, 0]);
    const se = m.containerPointToLayerPoint(tam);
    const x = nw.x + (tam.x * cortina) / 100;
    pane.style.clip = `rect(${nw.y}px, ${x}px, ${se.y}px, ${nw.x}px)`;
  }, [cortina]);

  useEffect(() => {
    const m = mapa.current;
    if (!m) return;
    recortar();
    m.on("move", recortar);
    return () => {
      m.off("move", recortar);
    };
  }, [listo, recortar, comparar, lugar]);

  // ── Las capas de arriba ──
  useEffect(() => {
    const L = Lr.current;
    const m = mapa.current;
    if (!L || !m) return;
    const s = superpuestas.current;
    const poner = (clave: keyof Capas, crear: () => Leaflet.Layer) => {
      if (capas[clave] && !s[clave]) s[clave] = crear().addTo(m);
      if (!capas[clave] && s[clave]) {
        s[clave]!.remove();
        delete s[clave];
        if (clave === "integradas" || clave === "perdida") delete repintes.current[clave];
      }
    };
    poner("perdida", () => {
      const [r1, g1, b1] = rgbVar("--nat-perdida-2");
      const [r2, g2, b2] = rgbVar("--nat-alerta");
      const { capa, repintar } = capaDecodificada(
        L,
        GFW_PERDIDA,
        (crudo, salida, z) => {
          const hasta = estadoPintura.current.anio - 2000;
          const o = salida.data;
          for (let i = 0; i < crudo.length; i += 4) {
            const b = crudo[i + 2];
            if (b === 0 || b > hasta) continue;
            const nuevo = b === hasta;
            o[i] = nuevo ? r2 : r1;
            o[i + 1] = nuevo ? g2 : g1;
            o[i + 2] = nuevo ? b2 : b1;
            // Lejos, cada píxel junta muchos de 30 m: su opacidad sigue a la intensidad (rojo), para que poca pérdida se vea poca.
            o[i + 3] = z >= 11 ? 225 : Math.min(225, 25 + crudo[i] * 1.6);
          }
        },
        { pane: "capas", maxNativeZoom: 12, maxZoom: 15, zIndex: 6, attribution: "Pérdida: Hansen/UMD/Google/USGS/NASA en Global Forest Watch (CC BY 4.0)" },
      );
      repintes.current.perdida = repintar;
      return capa;
    });
    poner("integradas", () => {
      const [r, g, b] = rgbVar("--nat-fuego");
      const { capa, repintar } = capaDecodificada(
        L,
        GFW_ALERTAS,
        (crudo, salida, z) => {
          const desde = estadoPintura.current.hoyDia - estadoPintura.current.ventana;
          const o = salida.data;
          for (let i = 0; i < crudo.length; i += 4) {
            if (crudo[i + 3] === 0) continue;
            const dia = crudo[i] * 255 + crudo[i + 1];
            if (dia < desde) continue;
            o[i] = r;
            o[i + 1] = g;
            o[i + 2] = b;
            const intensidad = crudo[i + 2] % 100;
            o[i + 3] = z >= 11 ? 235 : Math.min(235, 70 + intensidad * 6);
          }
        },
        { pane: "capas", maxNativeZoom: 14, maxZoom: 15, zIndex: 7, attribution: "Alertas integradas: GLAD, RADD en Global Forest Watch (CC BY 4.0)" },
      );
      repintes.current.integradas = repintar;
      return capa;
    });
    poner("geobosques", () => capaArcgis(L, GEOBOSQUES, capasGeobosques, { pane: "capas", minZoom: 8, maxZoom: 15, zIndex: 8, attribution: "Alertas: Geobosques (MINAM)" }));
    poner("anp", () => capaArcgis(L, SERNANP, "", { pane: "capas", maxZoom: 15, zIndex: 5, opacity: 0.55, attribution: "Áreas protegidas: SERNANP" }));
    poner("nombres", () => {
      // Los límites de los departamentos (la misma geometría del resto de Gobserva), en una línea fina.
      const [r, g, b] = rgbVar("--nat-borde");
      const grupo = L.geoJSON(undefined, { pane: "capas", interactive: false, style: { color: `rgb(${r},${g},${b})`, weight: 1, opacity: 0.7, fill: false } });
      fetch("/peru-departments.json")
        .then((x) => (x.ok ? x.json() : null))
        .then((geo) => geo && grupo.addData(geo))
        .catch(() => undefined);
      return grupo;
    });
    poner("focos", () => {
      const [r, g, b] = rgbVar("--nat-fuego");
      const grupo = L.layerGroup();
      const lienzo = L.canvas({ padding: 0.3 });
      for (const [lat, lon] of focos) {
        L.circleMarker([lat, lon], { renderer: lienzo, radius: 3, stroke: false, fillOpacity: 0.95, fillColor: `rgb(${r},${g},${b})` }).addTo(grupo);
      }
      grupo.on("add", () => m.attributionControl.addAttribution("Focos: NASA FIRMS"));
      grupo.on("remove", () => m.attributionControl.removeAttribution("Focos: NASA FIRMS"));
      return grupo;
    });
  }, [listo, capas, focos]);

  // El día de hoy para la ventana de las alertas integradas.
  useEffect(() => {
    estadoPintura.current.hoyDia = Math.floor((Date.now() - DIA0) / DIA_MS);
  }, []);

  useEffect(() => {
    estadoPintura.current.ventana = ventana;
    repintes.current.integradas?.();
  }, [ventana]);

  useEffect(() => {
    estadoPintura.current.anio = anio;
    repintes.current.perdida?.();
  }, [anio]);

  // Reproducir la pérdida: un año cada 0,6 s, de 2001 a 2025.
  useEffect(() => {
    if (!corriendo) return;
    const t = window.setInterval(() => {
      setAnio((a) => {
        if (a >= ULTIMO_ANIO) {
          setCorriendo(false);
          return a;
        }
        return a + 1;
      });
    }, 600);
    return () => window.clearInterval(t);
  }, [corriendo]);

  const ir = (l: LugarVisor) => {
    setLugar(l);
    if (l.ahora) {
      setBase("30m");
      setDia30(l.ahora.fecha);
      setSensor30(l.ahora.sensor);
    }
    setComparar(!!(l.ahora && l.antes));
    setCortina(50);
    mapa.current?.flyTo([l.centro[1], l.centro[0]], 12, { duration: 1.2 });
  };

  const verPais = () => {
    setLugar(null);
    setComparar(false);
    mapa.current?.flyToBounds(PERU, { duration: 1 });
  };

  const alternar = (k: keyof Capas) => setCapas((c) => ({ ...c, [k]: !c[k] }));

  const filasCapas: { k: keyof Capas; titulo: string; texto: string; color: string }[] = useMemo(
    () => [
      { k: "geobosques", titulo: "Alertas de Geobosques 2026", texto: "Oficiales, del Ministerio del Ambiente: en naranja el año, en amarillo la última entrega. Se ven al acercarte a una región; llegan con unas semanas de retraso.", color: "--nat-perdida-3" },
      { k: "integradas", titulo: "Alertas de los últimos días", texto: "Global Forest Watch, diarias: lo más reciente que vio el satélite.", color: "--nat-fuego" },
      { k: "perdida", titulo: "Pérdida de bosque, año por año", texto: "2001 a 2025, Universidad de Maryland.", color: "--nat-perdida-2" },
      { k: "anp", titulo: "Áreas naturales protegidas", texto: "Sus límites, de SERNANP.", color: "--nat-bosque-3" },
      { k: "focos", titulo: "Focos de calor (7 días)", texto: `${focos.length.toLocaleString("es-PE")} en el Perú, NASA FIRMS.`, color: "--nat-fuego" },
      { k: "nombres", titulo: "Límites de los departamentos", texto: "Para ubicarte en el mapa.", color: "--nat-borde" },
    ],
    [focos.length],
  );

  return (
    <div className="nat-visor grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="min-w-0">
      <div ref={marco} className="relative min-w-0 overflow-hidden rounded-xl border border-line">
        <div ref={div} className="h-[62vh] min-h-[22rem] w-full bg-paperDeep lg:h-[calc(100vh-11rem)]" />
        {comparar && lugar?.antes && lugar.ahora && base === "30m" ? (
          <>
            <div aria-hidden className="pointer-events-none absolute inset-y-0 z-[450] w-0.5 bg-white/90" style={{ left: `${cortina}%` }} />
            {/* El asa de la cortina: 44 px, se arrastra con el dedo o el mouse (con teclado, la barra de abajo). */}
            <div
              aria-hidden
              onPointerDown={(e) => {
                arrastrando.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (!arrastrando.current || !marco.current) return;
                const r = marco.current.getBoundingClientRect();
                setCortina(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)));
              }}
              onPointerUp={() => (arrastrando.current = false)}
              onPointerCancel={() => (arrastrando.current = false)}
              className="absolute top-1/2 z-[455] grid h-11 w-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none place-items-center rounded-md border-2 border-white bg-black/60 text-white"
              style={{ left: `${cortina}%` }}
            >
              <Columns2 size={18} />
            </div>
            <div className="pointer-events-none absolute left-0 right-16 top-2 z-[460] flex justify-between gap-2 px-2 text-rotulo font-semibold">
              <span className="rounded bg-black/70 px-2 py-1 text-white">Antes: {fechaLarga(lugar.antes.fecha)}</span>
              <span className="rounded bg-black/70 px-2 py-1 text-white">Ahora: {fechaLarga(lugar.ahora.fecha)}</span>
            </div>
          </>
        ) : null}
      </div>
      {comparar && lugar?.antes && lugar.ahora && base === "30m" ? (
        // La cortina también con teclado (y para quien no arrastra el asa): fuera del mapa, para no tapar los créditos.
        <label className="mt-1 block">
          <span className="sr-only">Mover la cortina: a la izquierda, antes; a la derecha, ahora</span>
          <input type="range" min={0} max={100} value={cortina} onChange={(e) => setCortina(Number(e.target.value))} className="h-11 w-full accent-[rgb(var(--granate))]" />
        </label>
      ) : null}
      </div>

      <div className="min-w-0">
        <div role="tablist" aria-label="Panel del visor" className="grid grid-cols-2 gap-1 rounded-lg border border-line p-1">
          {(
            [
              ["lugares", "Dónde mirar", MapPin],
              ["capas", "Capas", Layers],
            ] as const
          ).map(([k, t, Icono]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={pestana === k}
              onClick={() => setPestana(k)}
              className={cn(
                "flex min-h-11 items-center justify-center gap-1.5 rounded-md text-dato font-semibold transition-colors duration-rapido",
                pestana === k ? "bg-granate text-paper" : "text-inkSoft hover:bg-paperSoft hover:text-ink",
              )}
            >
              <Icono size={15} aria-hidden /> {t}
            </button>
          ))}
        </div>

        {pestana === "lugares" ? (
          <div role="tabpanel" className="mt-3">
            <p className="text-meta text-inkSoft">Los distritos con más alertas en la última entrega de Geobosques. Cada uno abre con su imagen de 30 m más clara de este mes y la de hace un año.</p>
            <ol className="mt-2 divide-y divide-line border-y border-line">
              {lugares.map((l, i) => (
                <li key={l.ubigeo}>
                  <button
                    type="button"
                    onClick={() => ir(l)}
                    aria-current={lugar?.ubigeo === l.ubigeo ? "true" : undefined}
                    className={cn(
                      "flex min-h-14 w-full items-center gap-3 px-1 py-2 text-left transition-colors duration-rapido hover:bg-paperSoft",
                      lugar?.ubigeo === l.ubigeo && "bg-paperSoft",
                    )}
                  >
                    <span aria-hidden className="w-5 shrink-0 text-right font-display text-dato font-bold tabular-nums text-mute">{i + 1}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-dato font-semibold text-ink">{l.nombre}</span>
                      <span className="block truncate text-meta text-inkSoft">{l.donde}</span>
                    </span>
                    <span className="shrink-0 text-dato font-semibold tabular-nums text-[rgb(var(--nat-perdida-3))]">{l.alertas.toLocaleString("es-PE")}</span>
                  </button>
                </li>
              ))}
            </ol>
            <button type="button" onClick={verPais} className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-dato font-semibold text-granate hover:underline">
              <Crosshair size={15} aria-hidden /> Ver todo el Perú
            </button>
            {lugar?.ahora && lugar.antes ? (
              <button
                type="button"
                onClick={() => {
                  setBase("30m");
                  setComparar((c) => !c);
                }}
                aria-pressed={comparar}
                className={cn(
                  "mt-1 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border text-dato font-semibold transition-colors duration-rapido",
                  comparar ? "border-granate bg-granate text-paper" : "border-line text-ink hover:border-granate",
                )}
              >
                <Columns2 size={16} aria-hidden /> {comparar ? "Antes y ahora: arrastra la cortina" : "Comparar antes y ahora"}
              </button>
            ) : null}
          </div>
        ) : (
          <div role="tabpanel" className="mt-3">
            <fieldset>
              <legend className="text-meta font-semibold text-inkSoft">Imagen de fondo</legend>
              <div className="mt-1 grid grid-cols-2 gap-1">
                {(
                  [
                    ["hoy", "Ayer, 375 m"],
                    ["30m", "Un día, 30 m"],
                  ] as const
                ).map(([k, t]) => (
                  <button
                    key={k}
                    type="button"
                    aria-pressed={base === k}
                    onClick={() => setBase(k)}
                    className={cn(
                      "min-h-11 rounded-md border text-dato font-semibold transition-colors duration-rapido",
                      base === k ? "border-granate bg-granate/10 text-ink" : "border-line text-inkSoft hover:border-granate/60",
                    )}
                  >
                    {t}
                  </button>
                ))}
              </div>
              {base === "30m" ? (
                <div className="mt-2 flex items-center gap-1">
                  <button type="button" aria-label="Día anterior" onClick={() => setDia30((d) => sumarDias(d, -1))} className="grid h-11 w-11 place-items-center rounded-md border border-line text-ink hover:border-granate">
                    <ChevronLeft size={16} aria-hidden />
                  </button>
                  <label className="min-w-0 flex-1">
                    <span className="sr-only">Día de la imagen de 30 m</span>
                    <input type="date" value={dia30} max={ayer} min="2016-01-01" onChange={(e) => e.target.value && setDia30(e.target.value)} className="h-11 w-full rounded-md border border-line bg-paper px-2 text-destacado text-ink" />
                  </label>
                  <button type="button" aria-label="Día siguiente" onClick={() => setDia30((d) => (d < ayer ? sumarDias(d, 1) : d))} className="grid h-11 w-11 place-items-center rounded-md border border-line text-ink hover:border-granate">
                    <ChevronRight size={16} aria-hidden />
                  </button>
                  <select value={sensor30} onChange={(e) => setSensor30(e.target.value as "S30" | "L30")} aria-label="Satélite" className="h-11 rounded-md border border-line bg-paper px-1 text-dato text-ink">
                    <option value="S30">Sentinel-2</option>
                    <option value="L30">Landsat</option>
                  </select>
                </div>
              ) : null}
              {base === "30m" ? <p className="mt-1 text-meta text-inkSoft">El satélite pasa cada 2 a 5 días y las nubes tapan mucho: si no ves nada, prueba otro día o el otro satélite.</p> : null}
            </fieldset>

            <ul className="mt-4 divide-y divide-line border-y border-line">
              {filasCapas.map((f) => (
                <li key={f.k}>
                  <label className="flex min-h-14 cursor-pointer items-start gap-3 py-2">
                    <input type="checkbox" checked={capas[f.k]} onChange={() => alternar(f.k)} className="mt-1 h-4 w-4 shrink-0 accent-[rgb(var(--granate))]" />
                    <span aria-hidden className="mt-1 h-3 w-3 shrink-0" style={{ background: `rgb(var(${f.color}))` }} />
                    <span className="min-w-0">
                      <span className="block text-dato font-semibold text-ink">{f.titulo}</span>
                      <span className="block text-meta text-inkSoft">{f.texto}</span>
                    </span>
                  </label>
                  {f.k === "integradas" && capas.integradas ? (
                    <div className="mb-2 ml-7 grid grid-cols-3 gap-1">
                      {VENTANAS.map((v) => (
                        <button
                          key={v.dias}
                          type="button"
                          aria-pressed={ventana === v.dias}
                          onClick={() => setVentana(v.dias)}
                          className={cn("min-h-11 rounded-md border text-dato", ventana === v.dias ? "border-granate bg-granate/10 font-semibold text-ink" : "border-line text-inkSoft")}
                        >
                          {v.texto}
                        </button>
                      ))}
                    </div>
                  ) : null}
                  {f.k === "perdida" && capas.perdida ? (
                    <div className="mb-2 ml-7">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (!corriendo && anio >= ULTIMO_ANIO) setAnio(PRIMER_ANIO);
                            setCorriendo((c) => !c);
                          }}
                          aria-label={corriendo ? "Pausar" : "Reproducir año por año"}
                          className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-granate text-paper"
                        >
                          {corriendo ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
                        </button>
                        <label className="min-w-0 flex-1">
                          <span className="sr-only">Hasta el año</span>
                          <input type="range" min={PRIMER_ANIO} max={ULTIMO_ANIO} value={anio} onChange={(e) => setAnio(Number(e.target.value))} className="w-full accent-[rgb(var(--granate))]" />
                        </label>
                        <span className="w-12 shrink-0 text-right font-display text-bloque font-bold tabular-nums text-ink">{anio}</span>
                      </div>
                      <p className="mt-1 text-meta text-inkSoft">Lo perdido de 2001 hasta {anio}; encendido, lo de {anio}.</p>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
}
