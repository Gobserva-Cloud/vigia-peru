"use client";

import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type * as Leaflet from "leaflet";
import { IconoPixel } from "../pixel/IconoPixel";
import { CalendarDays, Check, Columns2, Crosshair, Info, Link2, MapPin, Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { etiquetaCorta, etiquetaImagen, leerImagen, nativo, textoImagen, ultimaClara, urlImagen, type Imagen } from "./fechasSatelite";
import { GEOBOSQUES, GFW_ALERTAS, GFW_PERDIDA, INGEMMET, INGEMMET_CONCESIONES, MINAM_RAMSAR, MOSAICO, PERU, PERUPETRO_LOTES, PERUPETRO_WMS, SERFOR, SERFOR_CONCESIONES, SERNANP, SERNANP_BORDES, capaArcgis, capaDecodificada, capasGeobosques, rgbVar } from "../mapa/capas";
import { PanelAqui, type CifrasPais } from "./PanelAqui";
import { PanelFechas } from "./PanelFechas";

/**
 * El visor satelital de Gobserva Naturaleza (2026-11-27): Leaflet con capas abiertas y sin clave.
 *
 *   Fondo   Siempre debajo, el mosaico Blue Marble de NASA GIBS (sin huecos). Encima, la imagen elegida
 *           (fechasSatelite.ts): un día de 30 m (HLS, Sentinel-2 y Landsat), un mosaico Landsat de 1985, 1990 o 2000,
 *           o un día cualquiera desde 2000 en 250 a 375 m (MODIS, VIIRS). La pestaña «Fechas» (PanelFechas) busca los
 *           días despejados del lugar, mes a mes o año a año, y los recorre en «el paso del tiempo».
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
  /** En qué lista va: los distritos con alertas, las zonas mineras o las áreas protegidas que pierden bosque. */
  grupo?: "bosque" | "mineria" | "areas";
  /** La cifra al margen, ya escrita («25 582 ha»); si falta, las alertas. */
  cifra?: string;
  /** Si no hay «antes» de 30 m: el año del mosaico Landsat con que se compara (2000). */
  antesLandsat?: number;
}

const GRUPOS: { k: NonNullable<LugarVisor["grupo"]>; texto: string; que: string }[] = [
  { k: "bosque", texto: "Bosque", que: "Los distritos con más alertas en la última entrega de Geobosques. Cada uno abre con su imagen de 30 m más clara de este mes y la de hace un año." },
  { k: "mineria", texto: "Minería", que: "Las zonas mineras más grandes que ve el satélite en la Amazonía. Cada una abre con su imagen más clara y, al otro lado de la cortina, el mismo lugar en 2000." },
  { k: "areas", texto: "Áreas protegidas", que: "Las áreas protegidas que más bosque perdieron adentro este año, con la imagen de 2000 al otro lado de la cortina." },
];

type Capas = { geobosques: boolean; integradas: boolean; perdida: boolean; anp: boolean; focos: boolean; nombres: boolean; mineras: boolean; forestales: boolean; lotes: boolean; ramsar: boolean };

const DIA0 = Date.UTC(2014, 11, 31);
const DIA_MS = 86_400_000;
const PRIMER_ANIO = 2001;
const ULTIMO_ANIO = 2025;

const VENTANAS = [
  { dias: 7, texto: "7 días" },
  { dias: 30, texto: "30 días" },
  { dias: 90, texto: "90 días" },
];

export default function VisorSateliteCliente({
  lugares,
  focos,
  ayer,
  inicial,
  capaInicial,
  zona,
  encabezado,
  pais,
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
  /** El título de la app, arriba del panel. */
  encabezado?: ReactNode;
  /** Las cifras del país, para la pestaña «Aquí» cuando el mapa está de lejos. */
  pais: CifrasPais;
}) {
  const div = useRef<HTMLDivElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const arrastrando = useRef(false);
  const mapa = useRef<Leaflet.Map | null>(null);
  const Lr = useRef<typeof Leaflet | null>(null);
  const fondo = useRef<Leaflet.TileLayer | null>(null);
  const antesCapa = useRef<Leaflet.TileLayer | null>(null);
  const superpuestas = useRef<Partial<Record<keyof Capas, Leaflet.Layer>>>({});
  const repintes = useRef<{ integradas?: () => void; perdida?: () => void }>({});
  const estadoPintura = useRef({ ventana: 30, anio: ULTIMO_ANIO, hoyDia: 0 });

  const elegidoInicial = lugares.find((l) => l.ubigeo === inicial) ?? null;
  // Una vista compartida (?c=lon,lat,zoom&v=…&a=…) manda sobre el lugar: se abre tal cual se copió.
  const [compartida] = useState(() => {
    const q = new URLSearchParams(window.location.search);
    const c = (q.get("c") ?? "").split(",").map(Number);
    return {
      centro: c.length === 3 && c.every(Number.isFinite) ? (c as [number, number, number]) : null,
      vista: leerImagen(q.get("v")),
      antes: leerImagen(q.get("a")),
    };
  });
  const [listo, setListo] = useState(false);
  const [pestana, setPestana] = useState<"aqui" | "lugares" | "fechas" | "capas">(compartida.centro || elegidoInicial || zona ? "aqui" : "lugares");
  const [grupo, setGrupo] = useState<NonNullable<LugarVisor["grupo"]>>(elegidoInicial?.grupo ?? "bosque");
  // Lo que se ve (vista) y lo que queda del otro lado de la cortina (antes): un día de 30 m, un mosaico Landsat o un día
  // de 250 a 375 m (fechasSatelite.ts).
  const [vista, setVista] = useState<Imagen>(
    compartida.vista ?? (elegidoInicial?.ahora ? { tipo: "hls", ...elegidoInicial.ahora } : { tipo: "diaria", fecha: ayer }),
  );
  const [antes, setAntes] = useState<Imagen | null>(compartida.antes ?? (elegidoInicial?.antes ? { tipo: "hls", ...elegidoInicial.antes } : null));
  const [comparar, setComparar] = useState(!!compartida.antes || !!(elegidoInicial?.ahora && elegidoInicial.antes));
  const [encuadre, setEncuadre] = useState<[number, number, number] | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [cortina, setCortina] = useState(50);
  const [centro, setCentro] = useState<[number, number] | null>(null);
  const [cargandoImagen, setCargandoImagen] = useState(false);
  const [tl, setTl] = useState<{ corriendo: boolean; cuadros: Imagen[]; i: number }>({ corriendo: false, cuadros: [], i: 0 });
  const [capas, setCapas] = useState<Capas>(() => ({
    geobosques: true,
    integradas: false,
    perdida: false,
    anp: true,
    focos: false,
    nombres: true,
    mineras: false,
    forestales: false,
    lotes: false,
    ramsar: false,
    ...(capaInicial ? { [capaInicial]: true } : {}),
  }));
  const [ventana, setVentana] = useState(30);
  const [anio, setAnio] = useState(ULTIMO_ANIO);
  const [corriendo, setCorriendo] = useState(false);
  const [lugar, setLugar] = useState<LugarVisor | null>(elegidoInicial);
  const viendoCortina = comparar && !!antes && !tl.corriendo;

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
      // Debajo de todo, el mosaico Blue Marble (sin huecos): donde la imagen elegida no tiene dato, se ve éste.
      L.tileLayer(MOSAICO, { maxNativeZoom: 8, maxZoom: 15, zIndex: 1, attribution: "Imagen: NASA GIBS (Blue Marble, MODIS, VIIRS, HLS, Landsat WELD)" }).addTo(m);
      // «antes» va sobre el fondo y bajo las capas (alertas, pérdida, áreas protegidas), que van en «capas».
      m.createPane("antes");
      m.getPane("antes")!.style.zIndex = "250";
      m.createPane("capas");
      m.getPane("capas")!.style.zIndex = "300";
      if (compartida.centro) m.setView([compartida.centro[1], compartida.centro[0]], Math.min(15, Math.max(4, compartida.centro[2])));
      else if (elegidoInicial) m.setView([elegidoInicial.centro[1], elegidoInicial.centro[0]], 12);
      else if (zona) m.fitBounds([[zona[1], zona[0]], [zona[3], zona[2]]], { padding: [24, 24], maxZoom: 12 });
      else m.fitBounds(PERU);
      // El centro, para buscar las fechas de ese lugar (sólo de cerca: a escala de región no hay «un lugar»).
      const alMover = () => {
        const c = m.getCenter();
        setCentro(m.getZoom() >= 8 ? [Number(c.lng.toFixed(4)), Number(c.lat.toFixed(4))] : null);
        setEncuadre([Number(c.lng.toFixed(4)), Number(c.lat.toFixed(4)), m.getZoom()]);
      };
      m.on("moveend", alMover);
      // Tocar un punto del mapa lo marca y lo lleva al centro: «Aquí» dice entonces qué hay justo ahí.
      let marca: Leaflet.Marker | null = null;
      m.on("click", (e) => {
        marca?.remove();
        marca = L.marker(e.latlng, { interactive: false, keyboard: false, icon: L.divIcon({ className: "nat-pulso nat-pulso-fijo", iconSize: [44, 44], iconAnchor: [22, 22], html: "<span></span><span></span><i></i>" }) }).addTo(m);
        if (m.getZoom() < 9) m.setView(e.latlng, 10);
        else m.panTo(e.latlng);
        setPestana("aqui");
      });
      alMover();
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

  // ── La imagen que se ve: la nueva entra encima y la anterior se va cuando la nueva terminó de cargar (sin parpadeo) ──
  useEffect(() => {
    const L = Lr.current;
    const m = mapa.current;
    if (!L || !m) return;
    const anterior = fondo.current;
    const capa = L.tileLayer(urlImagen(vista), { maxNativeZoom: nativo(vista), maxZoom: 15, zIndex: 3, attribution: vista.tipo === "hls" ? "HLS: NASA, USGS y ESA (Copernicus Sentinel-2)" : undefined });
    fondo.current = capa;
    setCargandoImagen(true);
    let quitado = false;
    const quitarAnterior = () => {
      if (quitado) return;
      quitado = true;
      anterior?.remove();
      if (fondo.current === capa) setCargandoImagen(false);
    };
    capa.on("load", quitarAnterior);
    const respaldo = window.setTimeout(quitarAnterior, 6000);
    capa.addTo(m);
    return () => window.clearTimeout(respaldo);
  }, [listo, vista]);

  // ── Antes y ahora: la otra imagen en su panel, recortada por la cortina ──
  useEffect(() => {
    const L = Lr.current;
    const m = mapa.current;
    if (!L || !m) return;
    antesCapa.current?.remove();
    antesCapa.current = null;
    if (viendoCortina && antes) {
      antesCapa.current = L.tileLayer(urlImagen(antes), { pane: "antes", maxNativeZoom: nativo(antes), maxZoom: 15 }).addTo(m);
    }
    const pane = m.getPane("antes")!;
    if (!antesCapa.current) pane.style.clip = "";
  }, [listo, viendoCortina, antes]);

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
  }, [listo, recortar, viendoCortina, antes]);

  // ── La vista en la URL (sin recargar): copiar el enlace la abre igual, con sus fechas y su cortina ──
  useEffect(() => {
    if (!encuadre || tl.corriendo) return;
    const q = new URLSearchParams(window.location.search);
    q.delete("lugar");
    q.delete("anp");
    q.set("c", encuadre.join(","));
    q.set("v", textoImagen(vista));
    if (comparar && antes) q.set("a", textoImagen(antes));
    else q.delete("a");
    window.history.replaceState(window.history.state, "", `${window.location.pathname}?${q}`);
  }, [encuadre, vista, antes, comparar, tl.corriendo]);

  const compartir = async () => {
    const enlace = window.location.href;
    const titulo = `${comparar && antes ? `${etiquetaCorta(antes)} y ${etiquetaCorta(vista)}` : etiquetaCorta(vista)}, desde el satélite`;
    try {
      if (navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: titulo, url: enlace });
        return;
      }
      await navigator.clipboard.writeText(enlace);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2500);
    } catch {
      /* cancelado o sin permiso: no pasa nada */
    }
  };

  // ── El paso del tiempo: una imagen cada 1,8 s, de la más vieja a la más nueva ──
  useEffect(() => {
    if (!tl.corriendo) return;
    const t = window.setTimeout(() => {
      if (tl.i >= tl.cuadros.length) {
        setTl((x) => ({ ...x, corriendo: false }));
        return;
      }
      setVista(tl.cuadros[tl.i]);
      setTl((x) => ({ ...x, i: x.i + 1 }));
    }, tl.i === 0 ? 0 : 1800);
    return () => window.clearTimeout(t);
  }, [tl]);

  /** En el celular el panel queda debajo del mapa: al elegir una imagen, la página sube al mapa para verla. */
  const mostrarMapa = () => {
    const el = marco.current;
    if (!el || window.innerWidth >= 1024) return;
    const r = el.getBoundingClientRect();
    if (r.top < 0 || r.top > window.innerHeight * 0.4) el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  };

  const alternarTimelapse = (cuadros: Imagen[]) => {
    if (!tl.corriendo) mostrarMapa();
    setTl((x) => (x.corriendo ? { ...x, corriendo: false } : { corriendo: true, cuadros, i: 0 }));
  };

  const elegir = (i: Imagen, como: "ver" | "antes") => {
    manual.current = true;
    setTl((x) => ({ ...x, corriendo: false }));
    mostrarMapa();
    if (como === "antes") {
      setAntes(i);
      setComparar(true);
      setCortina(50);
    } else {
      setVista(i);
    }
  };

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
      const [r1, g1, b1] = rgbVar("--nat-mapa-perdida");
      const [r2, g2, b2] = rgbVar("--nat-mapa-nueva");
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
    poner("anp", () => capaArcgis(L, SERNANP, SERNANP_BORDES, { pane: "capas", maxZoom: 15, zIndex: 5, opacity: 0.9, attribution: "Áreas protegidas: SERNANP" }));
    // Quién tiene derechos sobre el suelo: cada servidor oficial dibuja su capa. La minera va sin etiquetas (sin nombres).
    poner("mineras", () => capaArcgis(L, INGEMMET, INGEMMET_CONCESIONES, { pane: "capas", minZoom: 7, maxZoom: 15, zIndex: 4, opacity: 0.95, attribution: "Concesiones mineras: INGEMMET" }));
    poner("forestales", () => capaArcgis(L, SERFOR, SERFOR_CONCESIONES, { pane: "capas", minZoom: 6, maxZoom: 15, zIndex: 3, opacity: 0.55, attribution: "Concesiones forestales: SERFOR" }));
    poner("ramsar", () => capaArcgis(L, MINAM_RAMSAR, "&layers=show:0", { pane: "capas", maxZoom: 15, zIndex: 4, opacity: 0.75, attribution: "Sitios Ramsar: MINAM" }));
    poner("lotes", () => L.tileLayer.wms(PERUPETRO_WMS, { layers: PERUPETRO_LOTES, format: "image/png", transparent: true, version: "1.1.1", pane: "capas", maxZoom: 15, zIndex: 2, opacity: 0.55, attribution: "Lotes de hidrocarburos: Perupetro" }));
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
    setTl((x) => ({ ...x, corriendo: false }));
    setLugar(l);
    if (l.ahora) setVista({ tipo: "hls", ...l.ahora });
    const otro: Imagen | null = l.antes ? { tipo: "hls", ...l.antes } : l.antesLandsat ? { tipo: "landsat", anio: l.antesLandsat } : null;
    setAntes(otro);
    setComparar(!!(l.ahora && otro));
    setCortina(50);
    mapa.current?.flyTo([l.centro[1], l.centro[0]], 12, { duration: 1.2 });
  };

  const verPais = () => {
    setLugar(null);
    setComparar(false);
    mapa.current?.flyToBounds(PERU, { duration: 1 });
  };

  const alternar = (k: keyof Capas) => setCapas((c) => ({ ...c, [k]: !c[k] }));
  const [verCapas, setVerCapas] = useState(capaInicial != null);
  const [completa, setCompleta] = useState(false);
  const [avisoMapa, setAvisoMapa] = useState("");
  useEffect(() => {
    const al = () => setCompleta(document.fullscreenElement === marco.current);
    document.addEventListener("fullscreenchange", al);
    return () => document.removeEventListener("fullscreenchange", al);
  }, []);
  useEffect(() => {
    if (!avisoMapa) return;
    const x = window.setTimeout(() => setAvisoMapa(""), 3600);
    return () => window.clearTimeout(x);
  }, [avisoMapa]);
  const pantalla = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void marco.current?.requestFullscreen?.().catch(() => setAvisoMapa("Este navegador no deja ampliar el mapa."));
  };
  const miUbicacion = () => {
    if (!navigator.geolocation) return setAvisoMapa("Este navegador no da la ubicación.");
    setAvisoMapa("Buscando tu ubicación…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { longitude: lon, latitude: lat } = pos.coords;
        if (lon < -82 || lon > -68 || lat < -19 || lat > 0.5) return setAvisoMapa("Estás fuera del Perú: el mapa sólo cubre el Perú.");
        mapa.current?.flyTo([lat, lon], 11, { duration: 0.8 });
        setPestana("aqui");
        setAvisoMapa("Estás aquí. Tu ubicación no sale de tu navegador.");
      },
      () => setAvisoMapa("No se pudo leer tu ubicación."),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  };
  // De cerca, la imagen de ayer (375 m) se ve borrosa o con nubes: mientras nadie elija otra fecha, el visor busca solo
  // la imagen nítida de 30 m más reciente del lugar y la pone. Una vez por zona, para no pedir de más.
  const manual = useRef(false);
  const probadas = useRef(new Set<string>());
  useEffect(() => {
    if (!centro || manual.current || vista.tipo !== "diaria") return;
    const clave = `${centro[0].toFixed(1)},${centro[1].toFixed(1)}`;
    if (probadas.current.has(clave)) return;
    const control = new AbortController();
    const x = window.setTimeout(() => {
      probadas.current.add(clave);
      setAvisoMapa("Buscando la imagen nítida más reciente…");
      ultimaClara(centro[0], centro[1], ayer, control.signal)
        .then((r) => {
          if (control.signal.aborted || manual.current) return;
          if (!r) return setAvisoMapa("No hay imagen nítida reciente aquí (nubes): queda la de ayer.");
          setVista({ tipo: "hls", fecha: r.fecha, sensor: r.sensor });
          setAvisoMapa("Imagen nítida de 30 m puesta. En «Fechas» puedes elegir otra.");
        })
        .catch(() => undefined);
    }, 700);
    return () => {
      window.clearTimeout(x);
      control.abort();
    };
  }, [centro, vista.tipo, ayer]);

  const filasCapas: { k: keyof Capas; titulo: string; texto: string; color: string }[] = useMemo(
    () => [
      { k: "geobosques", titulo: "Alertas de Geobosques 2026", texto: "Oficiales, del Ministerio del Ambiente: en naranja el año, en amarillo la última entrega. Se ven al acercarte a una región; llegan con unas semanas de retraso.", color: "--nat-perdida-3" },
      { k: "integradas", titulo: "Alertas de los últimos días", texto: "Global Forest Watch, diarias: lo más reciente que vio el satélite.", color: "--nat-fuego" },
      { k: "perdida", titulo: "Pérdida de bosque, año por año", texto: "2001 a 2025, Universidad de Maryland. En rosa lo perdido; en blanco, lo del año elegido.", color: "--nat-mapa-perdida" },
      { k: "anp", titulo: "Áreas naturales protegidas", texto: "Sus límites, de SERNANP: línea continua las nacionales y regionales, punteada las privadas.", color: "--nat-bosque-3" },
      { k: "focos", titulo: "Focos de calor (7 días)", texto: `${focos.length.toLocaleString("es-PE")} en el Perú, NASA FIRMS.`, color: "--nat-fuego" },
      { k: "mineras", titulo: "Concesiones mineras", texto: "INGEMMET: tituladas en amarillo y petitorios en trámite en celeste, sin nombres de titulares. Se ven al acercarte. Una concesión es un derecho, no una mina en operación.", color: "--nat-oro" },
      { k: "forestales", titulo: "Concesiones forestales", texto: "SERFOR: el bosque público dado en concesión, con un color por tipo. Se ven al acercarte.", color: "--nat-bosque-3" },
      { k: "lotes", titulo: "Lotes de petróleo y gas", texto: "Perupetro: los lotes con contrato, con su número.", color: "--nat-pixel" },
      { k: "ramsar", titulo: "Sitios Ramsar", texto: "MINAM: los 20 humedales de importancia internacional del Perú.", color: "--nat-pixel" },
      { k: "nombres", titulo: "Límites de los departamentos", texto: "Para ubicarte en el mapa.", color: "--nat-borde" },
    ],
    [focos.length],
  );

  const listaCapas = (
            <ul className="divide-y divide-line border-y border-line">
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
  );

  return (
    <div className="nat-visor nat-app-mapa lg:grid lg:h-[calc(100dvh-4.25rem)] lg:grid-cols-[minmax(0,1fr)_minmax(23rem,27rem)] lg:overflow-hidden">
      <div className="flex min-w-0 flex-col lg:h-full lg:min-h-0">
        <div ref={marco} className="relative min-w-0 overflow-hidden lg:min-h-0 lg:flex-1">
          <div ref={div} className="h-[58svh] min-h-[22rem] w-full bg-paperDeep lg:h-full" />
          {/* La mira: «Aquí» habla de este punto, el centro del mapa. */}
          {centro ? <span aria-hidden className="nat-mira-centro pointer-events-none absolute left-1/2 top-1/2 z-[440]" /> : null}
          {/* Los botones del mapa, bajo el zoom: capas, todo el Perú, mi ubicación y pantalla completa. */}
          <div className="pointer-events-none absolute right-3 top-[6.25rem] z-[600] flex flex-col items-end gap-2">
            {(
              [
                ["capas", verCapas ? "cerrar" : "capas", verCapas ? "Cerrar las capas" : "Capas del mapa", () => setVerCapas((v) => !v), verCapas],
                ["peru", "inicio", "Ver todo el Perú", () => mapa.current?.flyToBounds(PERU, { duration: 0.8 }), false],
                ["ubicacion", "ubicacion", "Mi ubicación", miUbicacion, false],
                ["pantalla", "ampliar", completa ? "Salir de pantalla completa" : "Ver el mapa en pantalla completa", pantalla, completa],
              ] as const
            ).map(([k, icono, rotulo, al, activo]) => (
              <button key={k} type="button" aria-label={rotulo} aria-pressed={activo} data-rotulo={rotulo} onClick={al} className={cn("nat-app-ctrl nat-mapa-boton nat-mapa-rotulo pointer-events-auto grid h-10 w-10 place-items-center rounded-xl text-ink", activo && "nat-mapa-boton-activo")}>
                <IconoPixel nombre={icono} tamano={18} />
              </button>
            ))}
          </div>
          {verCapas ? (
            <div role="region" aria-label="Capas del mapa" className="nat-app-ctrl nat-capas-cuadro pointer-events-auto absolute right-[4.25rem] top-[6.25rem] z-[600] w-[min(23rem,calc(100%-5.5rem))] rounded-2xl">
              <p className="flex items-center gap-2 border-b border-line px-3.5 py-2.5 font-display text-dato font-bold text-ink">
                <IconoPixel nombre="capas" tamano={14} className="text-granate" /> Capas del mapa
              </p>
              <div className="max-h-[min(58svh,28rem)] overflow-y-auto px-3.5">{listaCapas}</div>
            </div>
          ) : null}
          {avisoMapa ? (
            <p role="status" className="nat-app-ctrl nat-mapa-aviso pointer-events-none absolute left-1/2 top-12 z-[700] max-w-[min(22rem,calc(100%-7rem))] -translate-x-1/2 rounded-xl px-3.5 py-2 text-center text-meta font-semibold text-ink">
              {avisoMapa}
            </p>
          ) : null}
          {viendoCortina && antes ? (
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
                <span className="rounded bg-black/70 px-2 py-1 text-white">Antes: {etiquetaCorta(antes)}</span>
                <span className="rounded bg-black/70 px-2 py-1 text-right text-white">Ahora: {etiquetaCorta(vista)}</span>
              </div>
            </>
          ) : (
            // Qué imagen se ve: en el paso del tiempo, la fecha grande.
            <div className="pointer-events-none absolute left-2 top-2 z-[460] flex max-w-[calc(100%-4.5rem)] items-center gap-2 rounded bg-black/70 px-2 py-1 text-white" aria-live="polite">
              <span className={cn("font-semibold", tl.corriendo ? "font-display text-bloque tabular-nums" : "text-rotulo")}>{etiquetaImagen(vista)}</span>
              {cargandoImagen ? <span aria-hidden className="inline-block h-2 w-2 animate-pulse bg-white" /> : null}
            </div>
          )}
        </div>
        {viendoCortina ? (
          // La cortina también con teclado (y para quien no arrastra el asa): fuera del mapa, para no tapar los créditos.
          <label className="block border-t border-line bg-paper px-3">
            <span className="sr-only">Mover la cortina: a la izquierda, antes; a la derecha, ahora</span>
            <input type="range" min={0} max={100} value={cortina} onChange={(e) => setCortina(Number(e.target.value))} className="h-11 w-full accent-[rgb(var(--granate))]" />
          </label>
        ) : null}
        <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-paper px-3 py-2">
          {/* Las alertas tapan la imagen al comparar: se apagan y prenden aquí mismo, sin ir a «Capas». */}
          <button
            type="button"
            onClick={() => alternar("geobosques")}
            aria-pressed={capas.geobosques}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line px-4 text-dato font-semibold text-ink transition-colors duration-rapido hover:border-granate"
          >
            <span aria-hidden className="h-3 w-3" style={{ background: capas.geobosques ? "rgb(255,140,40)" : "transparent", boxShadow: "inset 0 0 0 1.5px rgb(255,140,40)" }} />
            {capas.geobosques ? "Ocultar las alertas" : "Mostrar las alertas"}
          </button>
          <button
            type="button"
            onClick={() => {
              setPestana("aqui");
              document.getElementById("nat-panel-visor")?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-granate/50 bg-granate-50 px-4 text-dato font-semibold text-ink transition-colors duration-rapido hover:border-granate"
          >
            <Info size={15} aria-hidden className="text-granate" /> Qué hay aquí
          </button>
          <button
            type="button"
            onClick={compartir}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-line px-4 text-dato font-semibold text-ink transition-colors duration-rapido hover:border-granate"
          >
            {copiado ? <Check size={15} aria-hidden className="text-granate" /> : <Link2 size={15} aria-hidden />}
            <span aria-live="polite">{copiado ? "Enlace copiado" : "Compartir esta vista"}</span>
          </button>
        </div>
      </div>

      {/* En la computadora el panel se desplaza por dentro, a la altura del mapa: elegir una fecha no saca el mapa de la vista. */}
      <div id="nat-panel-visor" className="min-w-0 scroll-mt-20 border-line bg-paper px-4 py-4 sm:px-5 lg:overflow-y-auto lg:border-l">
        {encabezado}
        <div role="tablist" aria-label="Panel del visor" className="grid grid-cols-3 gap-1 rounded-lg border border-line p-1">
          {(
            [
              ["aqui", "Aquí", Info],
              ["lugares", "Dónde", MapPin],
              ["fechas", "Fechas", CalendarDays],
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

        {pestana === "aqui" || pestana === "capas" ? (
          <PanelAqui
            centro={centro}
            pais={pais}
            verLugares={() => setPestana("lugares")}
            verClaro={
              vista.tipo === "diaria" && centro
                ? async () => {
                    try {
                      const r = await ultimaClara(centro[0], centro[1], ayer, new AbortController().signal);
                      if (!r) return false;
                      setVista({ tipo: "hls", fecha: r.fecha, sensor: r.sensor });
                      return true;
                    } catch {
                      return false;
                    }
                  }
                : undefined
            }
          />
        ) : pestana === "lugares" ? (
          <div role="tabpanel" className="mt-3">
            <div className="grid grid-cols-3 gap-1" role="group" aria-label="Qué lugares ver">
              {GRUPOS.map((g) => (
                <button
                  key={g.k}
                  type="button"
                  aria-pressed={grupo === g.k}
                  onClick={() => setGrupo(g.k)}
                  className={cn("min-h-11 rounded-lg border px-1 text-meta font-semibold transition-colors duration-rapido", grupo === g.k ? "border-granate bg-granate-50 text-ink" : "border-line text-inkSoft hover:text-ink")}
                >
                  {g.texto}
                </button>
              ))}
            </div>
            <p className="mt-2 text-meta text-inkSoft">{GRUPOS.find((g) => g.k === grupo)!.que}</p>
            <ol className="mt-2 divide-y divide-line border-y border-line">
              {lugares.filter((l) => (l.grupo ?? "bosque") === grupo).map((l, i) => (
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
                    <span className={cn("shrink-0 text-dato font-semibold tabular-nums", l.grupo === "mineria" ? "text-[rgb(var(--nat-oro))]" : "text-[rgb(var(--nat-perdida-3))]")}>{l.cifra ?? l.alertas.toLocaleString("es-PE")}</span>
                  </button>
                </li>
              ))}
            </ol>
            <div className="mt-2 flex flex-wrap gap-x-4">
              <button type="button" onClick={verPais} className="inline-flex min-h-11 items-center gap-1.5 text-dato font-semibold text-granate hover:underline">
                <Crosshair size={15} aria-hidden /> Ver todo el Perú
              </button>
              {lugar ? (
                <button type="button" onClick={() => setPestana("aqui")} className="inline-flex min-h-11 items-center gap-1.5 text-dato font-semibold text-granate hover:underline">
                  <Info size={15} aria-hidden /> Qué hay en {lugar.nombre}
                </button>
              ) : null}
            </div>
            {antes ? (
              <button
                type="button"
                onClick={() => setComparar((c) => !c)}
                aria-pressed={comparar}
                className={cn(
                  "mt-1 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border text-dato font-semibold transition-colors duration-rapido",
                  comparar ? "border-granate bg-granate text-paper" : "border-line text-ink hover:border-granate",
                )}
              >
                <Columns2 size={16} aria-hidden /> {comparar ? "Antes y ahora: arrastra la cortina" : "Comparar antes y ahora"}
              </button>
            ) : null}
            <button type="button" onClick={() => setPestana("fechas")} className="mt-1 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-line text-dato font-semibold text-ink hover:border-granate">
              <CalendarDays size={16} aria-hidden /> Más fechas de este lugar
            </button>
          </div>
        ) : pestana === "fechas" ? (
          <div role="tabpanel">
            <PanelFechas
              centro={centro}
              ayer={ayer}
              vista={vista}
              antes={antes}
              elegir={elegir}
              timelapse={{ corriendo: tl.corriendo, alternar: alternarTimelapse }}
              irALugares={() => setPestana("lugares")}
            />
            {antes ? (
              <button
                type="button"
                onClick={() => setComparar((c) => !c)}
                aria-pressed={comparar}
                className={cn(
                  "mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border text-dato font-semibold transition-colors duration-rapido",
                  comparar ? "border-granate bg-granate text-paper" : "border-line text-ink hover:border-granate",
                )}
              >
                <Columns2 size={16} aria-hidden /> {comparar ? "Quitar la cortina" : "Comparar con el «antes»"}
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}
