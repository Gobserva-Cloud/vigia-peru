"use client";

import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { rutaEn } from "@/lib/gobserva";
import { RESPONSABLES } from "@/lib/naturaleza/responsables";
import { cn } from "@/lib/utils";
import { Responsables } from "../piezas/Responsables";
import { IconoPixel } from "../pixel/IconoPixel";
import { CAMINOS, CAMINOS_LINEAS, GEOBOSQUES, GFW_ALERTAS, GFW_PERDIDA, SERNANP, SERNANP_BORDES, capaArcgis, capaDecodificada, capasGeobosques, rgbVar, esc } from "../mapa/capas";
import { Aviso, Bloque, CifraViva, Segmentos } from "../piezas/Bloques";
import { Espacio, FilaLugar, InterruptorCapa, PanelApp } from "./Espacio";
import { PerdidaAnual, type SeriePerdida } from "./PerdidaAnual";
import { useMapaBase, volar } from "./useMapaBase";

/**
 * La app de deforestación de Gobserva Naturaleza (2026-11-27, el usuario: «que se note tipo app»). El mapa:
 *   Regiones     Lejos (zoom menor a 8), cada departamento pintado según sus alertas de 2026; se toca para elegirlo.
 *   Alertas      De cerca, cada alerta de Geobosques (MINAM): en naranja las del año, en amarillo la última entrega (el
 *                servidor de Geobosques dibuja cada tesela; lejos se amontonan y no se piden).
 *   Pérdida      2001 a 2025, Hansen (Universidad de Maryland) en Global Forest Watch: la tesela trae el año en el azul; se
 *                pinta hasta el año elegido, con «Reproducir» año por año.
 *   Últimos días Alertas integradas de GFW (GLAD y RADD), la fecha en rojo × 255 + verde; se pinta la ventana elegida.
 *   Imagen       La foto de 30 m (HLS) del distrito elegido, cuando la hay.
 * El panel: las regiones, los distritos (con buscador, de diez en diez y su detalle), las alertas por mes y las capas.
 */

const GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best";
const ANIO_COLOR: [number, number, number] = [255, 110, 20];
const ULTIMA_COLOR: [number, number, number] = [255, 240, 70];
const PRIMER_ANIO = 2001;
const ULTIMO_ANIO = 2025;
const DIA0 = Date.UTC(2014, 11, 31);
const DIA_MS = 86_400_000;
const VENTANAS = [7, 30, 90];
const TAMANO = 10;
const ZOOM_PUNTOS = 8;
/** Las cinco clases de las regiones pintadas (de menos a más alertas), en opacidad del mismo tono. */
const OPACIDADES = [0.12, 0.28, 0.44, 0.62, 0.82];

/** La clase (0 a 4) de cada valor: quintiles de los departamentos con alertas. */
function clases(valores: number[]): (v: number) => number {
  const ord = valores.filter((v) => v > 0).sort((a, b) => a - b);
  const corte = [0.2, 0.4, 0.6, 0.8].map((q) => ord[Math.min(ord.length - 1, Math.floor(q * ord.length))] ?? 0);
  return (v) => corte.filter((c) => v >= c).length;
}

export interface ImagenDistrito {
  fecha: string;
  sensor: string;
}

const formatoKm = (n: number) => new Intl.NumberFormat("es-PE").format(Math.round(n));

export interface DatosDeforestacion {
  /** Los caminos abiertos en el bosque que detecta Geobosques, por año. */
  caminos: { anio: number; km: number; tramos: number }[];
  /** Hectáreas de bosque perdidas en el país cada año (Geobosques), por año. */
  perdidaHa?: Record<number, number>;
  /** Las series de hectáreas perdidas (el país y cada departamento con bosque amazónico), para la pestaña «Bosque perdido». */
  series?: SeriePerdida[];
  aniosPerdida?: number[];
  anio: number;
  alertas: number;
  ultima: { desde: string; hasta: string; alertas: number; rango: string; hastaLargo: string };
  porMes: { mes: number; corto: string; largo: string; alertas: number }[];
  departamentos: { ubigeo: string; nombre: string; alertas: number; ultima: number }[];
  distritos: {
    ubigeo: string;
    distrito: string;
    provincia: string | null;
    departamento: string | null;
    alertas: number;
    ultima: number;
    centro: [number, number];
    caja: [number, number, number, number];
    ahora: ImagenDistrito | null;
    antes: ImagenDistrito | null;
  }[];
  consultado: string;
}

const formato = new Intl.NumberFormat("es-PE");
const n = (x: number) => formato.format(x);
const MESES = ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "set.", "oct.", "nov.", "dic."];
const fechaCorta = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} ${MESES[m - 1]} ${a}`;
};
const sinTildes = (s: string) =>
  s
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase();

export default function AppDeforestacion({
  datos,
  base,
  departamentoInicial,
  historia,
}: {
  datos: DatosDeforestacion;
  base: string;
  departamentoInicial: string | null;
  historia: boolean;
}) {
  const div = useRef<HTMLDivElement>(null);
  const mb = useMapaBase(div, { maxZoom: 16 });
  const [capas, setCapas] = useState({ regiones: !historia, geobosques: true, perdida: historia, integradas: false, anp: false, imagen: true, caminos: false, resaltar: true });
  const [pestana, setPestana] = useState(departamentoInicial ? "distritos" : "regiones");
  const [depto, setDepto] = useState<string | null>(departamentoInicial);
  // Qué se cuenta en la lista de regiones y si se ven todas.
  const [medida, setMedida] = useState<"anio" | "ultima">("anio");
  const [todasRegiones, setTodasRegiones] = useState(false);
  const [distrito, setDistrito] = useState<string | null>(null);
  const [busca, setBusca] = useState("");
  const [pagina, setPagina] = useState(1);
  const [mes, setMes] = useState<number | null>(null);
  const [anio, setAnio] = useState(ULTIMO_ANIO);
  const [corriendo, setCorriendo] = useState(false);
  const [ventana, setVentana] = useState(30);
  const [zoom, setZoom] = useState(5);
  const [leyendaAbierta, setLeyendaAbierta] = useState(false);
  const pintura = useRef({ anio: ULTIMO_ANIO, ventana: 30, hoyDia: Math.floor((Date.now() - DIA0) / DIA_MS) });
  const capasRef = useRef<Partial<Record<"geobosques" | "perdida" | "integradas" | "anp" | "imagen" | "regiones" | "caminos", Leaflet.Layer>>>({});
  const repintes = useRef<{ perdida?: () => void; integradas?: () => void }>({});
  const regionesRef = useRef<Leaflet.GeoJSON | null>(null);
  const yaVolo = useRef(false);

  const maxDep = Math.max(1, ...datos.departamentos.map((d) => d.alertas));
  const maxMes = Math.max(1, ...datos.porMes.map((m) => m.alertas));
  const nombreDepto = depto ? datos.departamentos.find((d) => d.ubigeo === depto)?.nombre ?? null : null;
  const elegido = distrito ? datos.distritos.find((d) => d.ubigeo === distrito) ?? null : null;
  const filtrados = useMemo(() => {
    const q = sinTildes(busca.trim());
    return datos.distritos.filter((d) => (!depto || d.ubigeo.startsWith(depto)) && (!q || sinTildes(`${d.distrito} ${d.provincia ?? ""}`).includes(q)));
  }, [datos.distritos, depto, busca]);
  const paginas = Math.max(1, Math.ceil(filtrados.length / TAMANO));
  const pag = Math.min(pagina, paginas);
  const visibles = filtrados.slice((pag - 1) * TAMANO, pag * TAMANO);
  const maxDis = Math.max(1, ...filtrados.map((d) => d.alertas));
  const imagen = elegido?.ahora ?? null;

  useEffect(() => {
    if (window.innerWidth >= 640) setLeyendaAbierta(true);
  }, []);

  // El zoom, para pasar de las regiones pintadas a cada alerta.
  useEffect(() => {
    if (!mb) return;
    const alMover = () => setZoom(mb.mapa.getZoom());
    alMover();
    mb.mapa.on("zoomend", alMover);
    return () => {
      mb.mapa.off("zoomend", alMover);
    };
  }, [mb]);

  const elegirDepto = useCallback(
    (ubigeo: string | null, conVuelo = true) => {
      setDepto(ubigeo);
      setDistrito(null);
      setPagina(1);
      if (!ubigeo || !conVuelo) return;
      const lim = mb?.departamentos.get(ubigeo);
      if (lim) volar(mb, { limites: lim, zoom: 9 });
    },
    [mb],
  );

  // ?departamento=XX: cuando llegan los límites, el mapa va ahí una vez.
  useEffect(() => {
    if (!mb || !departamentoInicial || yaVolo.current) return;
    const lim = mb.departamentos.get(departamentoInicial);
    if (!lim) return;
    yaVolo.current = true;
    mb.mapa.fitBounds(lim, { padding: [32, 32], maxZoom: 9 });
  }, [mb, departamentoInicial]);

  // Las regiones pintadas por sus alertas (lejos); se tocan para elegirlas.
  useEffect(() => {
    if (!mb) return;
    let vivo = true;
    const { L, mapa } = mb;
    const porCodigo = new Map(datos.departamentos.map((d) => [d.ubigeo, d]));
    const clase = clases(datos.departamentos.map((d) => d.alertas));
    fetch("/peru-departments.json")
      .then((r) => r.json())
      .then((geo) => {
        if (!vivo) return;
        const [r, g, b] = rgbVar("--nat-perdida-3");
        const capa = L.geoJSON(geo, {
          pane: "capas",
          style: (f) => {
            const d = porCodigo.get(f?.properties?.code);
            return { color: `rgb(${r},${g},${b})`, weight: 0, fillColor: `rgb(${r},${g},${b})`, fillOpacity: d && d.alertas > 0 ? OPACIDADES[clase(d.alertas)] : 0 };
          },
          onEachFeature: (f, capaF) => {
            const d = porCodigo.get(f.properties?.code);
            capaF.bindTooltip(`<b>${esc(d?.nombre ?? f.properties?.name)}</b><br/>${d ? `${n(d.alertas)} alertas en ${datos.anio}` : "Sin alertas"}`, { sticky: true, className: "nat-popup" });
            capaF.on("click", () => {
              if (d) {
                elegirDepto(d.ubigeo);
                setPestana("distritos");
              }
            });
          },
        });
        regionesRef.current = capa;
        if (capas.regiones && mapa.getZoom() < ZOOM_PUNTOS) capa.addTo(mapa);
      })
      .catch(() => undefined);
    return () => {
      vivo = false;
      regionesRef.current?.remove();
      regionesRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mb]);

  useEffect(() => {
    if (!mb || !regionesRef.current) return;
    const c = regionesRef.current;
    const ver = capas.regiones && zoom < ZOOM_PUNTOS;
    if (ver && !mb.mapa.hasLayer(c)) c.addTo(mb.mapa);
    if (!ver && mb.mapa.hasLayer(c)) c.remove();
    // El departamento elegido, con borde del acento.
    const [r, g, b] = rgbVar("--granate");
    c.eachLayer((l) => {
      const f = (l as Leaflet.GeoJSON & { feature?: GeoJSON.Feature }).feature;
      const sel = f?.properties?.code === depto;
      (l as Leaflet.Path).setStyle({ weight: sel ? 2.5 : 0, color: sel ? `rgb(${r},${g},${b})` : undefined });
    });
  }, [mb, capas.regiones, zoom, depto]);

  // Las demás capas.
  useEffect(() => {
    if (!mb) return;
    const { L, mapa } = mb;
    const s = capasRef.current;
    const poner = (clave: "geobosques" | "perdida" | "integradas" | "anp" | "caminos", crear: () => Leaflet.Layer) => {
      if (capas[clave] && !s[clave]) s[clave] = crear().addTo(mapa);
      if (!capas[clave] && s[clave]) {
        s[clave]!.remove();
        delete s[clave];
        if (clave === "perdida" || clave === "integradas") delete repintes.current[clave];
      }
    };
    poner("perdida", () => {
      const [r1, g1, b1] = rgbVar("--nat-mapa-perdida");
      const [r2, g2, b2] = rgbVar("--nat-mapa-nueva");
      const { capa, repintar } = capaDecodificada(
        L,
        GFW_PERDIDA,
        (crudo, salida, z) => {
          const hasta = pintura.current.anio - 2000;
          const o = salida.data;
          for (let i = 0; i < crudo.length; i += 4) {
            const b = crudo[i + 2];
            if (b === 0 || b > hasta) continue;
            const nuevo = b === hasta;
            o[i] = nuevo ? r2 : r1;
            o[i + 1] = nuevo ? g2 : g1;
            o[i + 2] = nuevo ? b2 : b1;
            // Lejos, cada píxel junta muchos de 30 m: la opacidad sigue a la intensidad, para que poca pérdida se vea poca.
            // El piso de opacidad es alto: con 25 la pérdida dispersa no se veía sobre el verde.
            o[i + 3] = z >= 11 ? 225 : Math.min(225, (nuevo ? 170 : 80) + crudo[i] * 1.6);
          }
        },
        { pane: "capas", maxNativeZoom: 12, maxZoom: 16, zIndex: 6, attribution: "Pérdida: Hansen/UMD/Google/USGS/NASA en Global Forest Watch (CC BY 4.0)" },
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
          const desde = pintura.current.hoyDia - pintura.current.ventana;
          const o = salida.data;
          for (let i = 0; i < crudo.length; i += 4) {
            if (crudo[i + 3] === 0) continue;
            const dia = crudo[i] * 255 + crudo[i + 1];
            if (dia < desde) continue;
            o[i] = r;
            o[i + 1] = g;
            o[i + 2] = b;
            o[i + 3] = z >= 11 ? 235 : Math.min(235, 70 + (crudo[i + 2] % 100) * 6);
          }
        },
        { pane: "capas", maxNativeZoom: 14, maxZoom: 16, zIndex: 7, attribution: "Alertas integradas: GLAD, RADD en Global Forest Watch (CC BY 4.0)" },
      );
      repintes.current.integradas = repintar;
      return capa;
    });
    poner("geobosques", () => capaArcgis(L, GEOBOSQUES, capasGeobosques, { pane: "capas", minZoom: ZOOM_PUNTOS, maxZoom: 16, zIndex: 8, attribution: "Alertas: Geobosques (MINAM)" }));
    poner("caminos", () => capaArcgis(L, CAMINOS, CAMINOS_LINEAS, { pane: "capas", maxZoom: 16, zIndex: 9, attribution: "Caminos: Geobosques (MINAM)" }));
    poner("anp", () => capaArcgis(L, SERNANP, SERNANP_BORDES, { pane: "bordes", maxZoom: 16, opacity: 0.9, attribution: "Áreas protegidas: SERNANP" }));
  }, [mb, capas]);

  // «Resaltar»: la imagen de fondo pierde color y brillo, y la pérdida y las alertas pintadas encima se notan.
  useEffect(() => {
    if (!mb) return;
    const filtro = capas.resaltar ? "saturate(0.55) brightness(0.82)" : "";
    for (const nombre of ["tilePane", "imagen"]) {
      const pane = mb.mapa.getPane(nombre);
      if (pane) pane.style.filter = filtro;
    }
  }, [mb, capas.resaltar]);

  // La imagen de 30 m del distrito elegido.
  useEffect(() => {
    if (!mb) return;
    const s = capasRef.current;
    s.imagen?.remove();
    delete s.imagen;
    if (!imagen || !capas.imagen) return;
    s.imagen = mb.L.tileLayer(`${GIBS}/HLS_${imagen.sensor}_Nadir_BRDF_Adjusted_Reflectance/default/${imagen.fecha}/GoogleMapsCompatible_Level12/{z}/{y}/{x}.png`, {
      pane: "imagen",
      maxNativeZoom: 12,
      maxZoom: 16,
      attribution: "Imagen de 30 m: NASA HLS (Landsat y Sentinel-2)",
    }).addTo(mb.mapa);
  }, [mb, imagen, capas.imagen]);

  useEffect(() => {
    pintura.current.anio = anio;
    repintes.current.perdida?.();
  }, [anio]);
  useEffect(() => {
    pintura.current.ventana = ventana;
    repintes.current.integradas?.();
  }, [ventana]);

  // Reproducir la pérdida: un año cada 0,7 s.
  useEffect(() => {
    if (!corriendo) return;
    const t = window.setInterval(() => {
      setAnio((a) => {
        if (a >= ULTIMO_ANIO) {
          setCorriendo(false);
          return ULTIMO_ANIO;
        }
        return a + 1;
      });
    }, 700);
    return () => window.clearInterval(t);
  }, [corriendo]);

  const elegirDistrito = (d: DatosDeforestacion["distritos"][number]) => {
    setDistrito(d.ubigeo);
    volar(mb, { caja: d.caja, zoom: 11 });
  };

  const verZoomPuntos = capas.geobosques && zoom < ZOOM_PUNTOS;

  const mapa = (
    <div className="nat-visor nat-app-mapa absolute inset-0 scroll-mt-16">
      <div ref={div} className="absolute inset-0" role="region" aria-label="Mapa de la deforestación en el Perú" />
      {!mb && <div aria-hidden className="absolute inset-0 animate-pulse bg-paperDeep" />}
      <div
        className="nat-app-ctrl group pointer-events-auto absolute left-3 top-3 z-[500] max-w-[16rem] rounded-xl"
      >
        <button type="button" aria-expanded={leyendaAbierta} onClick={() => setLeyendaAbierta((v) => !v)} className="flex min-h-10 w-full items-center gap-2 px-3 text-micro font-semibold text-ink">
          <IconoPixel nombre="alerta" tamano={12} className="text-granate" /> Qué se ve
          <span aria-hidden className={cn("ml-auto text-mute transition-transform", leyendaAbierta && "rotate-180")}>▾</span>
        </button>
        <div className={cn("px-3 pb-3", !leyendaAbierta && "hidden")}>
          <ul className="space-y-1.5 text-micro text-ink">
            {capas.regiones && zoom < ZOOM_PUNTOS ? (
              <li>
                <span className="block">Regiones, por sus alertas de {datos.anio}</span>
                <span className="mt-1 flex items-center gap-1.5 text-inkSoft">
                  Menos
                  <span aria-hidden className="flex gap-0.5">
                    {OPACIDADES.map((o) => (
                      <span key={o} className="h-3 w-4 rounded-[2px]" style={{ background: `rgb(var(--nat-perdida-3) / ${o})` }} />
                    ))}
                  </span>
                  Más
                </span>
              </li>
            ) : null}
            {capas.geobosques ? (
              <>
                <li className="flex items-center gap-2">
                  <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border border-black/50" style={{ background: `rgb(${ANIO_COLOR.join(",")})` }} /> Naranja: alerta de {datos.anio}
                </li>
                <li className="flex items-center gap-2">
                  <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border border-black/50" style={{ background: `rgb(${ULTIMA_COLOR.join(",")})` }} /> Amarillo: la última entrega, {datos.ultima.rango}
                </li>
              </>
            ) : null}
            {capas.perdida ? (
              <>
                <li className="flex items-center gap-2">
                  <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border border-black/50 bg-[rgb(var(--nat-mapa-perdida))]" /> Rosa: bosque perdido de {PRIMER_ANIO} a {anio - 1}
                </li>
                <li className="flex items-center gap-2">
                  <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border border-black/50 bg-[rgb(var(--nat-mapa-nueva))]" /> Blanco: perdido en {anio}
                  {datos.perdidaHa?.[anio] ? <span className="text-inkSoft">({n(datos.perdidaHa[anio])} ha)</span> : null}
                </li>
              </>
            ) : null}
            {capas.integradas ? (
              <li className="flex items-center gap-2">
                <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border border-black/50 bg-[rgb(var(--nat-fuego))]" /> Rojo: alertas de los últimos {ventana} días
              </li>
            ) : null}
            <li className="flex items-center gap-2 text-inkSoft">
              <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border border-black/50 bg-[rgb(40_90_50)]" /> Verde: bosque en pie, en la imagen
            </li>
          </ul>
          <button
            type="button"
            aria-pressed={capas.resaltar}
            onClick={() => setCapas((c) => ({ ...c, resaltar: !c.resaltar }))}
            className="mt-2 flex min-h-9 w-full items-center gap-2 rounded-lg border border-line px-2 text-micro font-semibold text-ink hover:border-granate"
          >
            <span aria-hidden className={cn("h-3 w-3 rounded-[2px] border border-ink/50", capas.resaltar ? "bg-granate" : "bg-transparent")} />
            {capas.resaltar ? "Fondo atenuado, para que resalte" : "Atenuar el fondo, para que resalte"}
          </button>
          {verZoomPuntos ? <p className="mt-2 border-t border-line pt-2 text-micro leading-snug text-inkSoft">Acércate a una región para ver cada alerta.</p> : null}
          {imagen && capas.imagen ? <p className="mt-2 border-t border-line pt-2 font-mono text-micro text-inkSoft">Imagen: {fechaCorta(imagen.fecha)}</p> : null}
        </div>
      </div>

      {capas.perdida ? (
        <div className="pointer-events-none absolute inset-x-3 bottom-7 z-[500] flex justify-center">
          <div className="nat-app-ctrl pointer-events-auto flex w-full max-w-[34rem] items-center gap-3 rounded-2xl p-1.5 pr-4">
            <button
              type="button"
              onClick={() => {
                if (corriendo) return setCorriendo(false);
                setAnio(PRIMER_ANIO);
                setCorriendo(true);
              }}
              aria-label={corriendo ? "Pausar" : `Ver la pérdida año por año, de ${PRIMER_ANIO} a ${ULTIMO_ANIO}`}
              className="nat-boton grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-granate text-paper"
            >
              <IconoPixel nombre={corriendo ? "pausa" : "play"} tamano={16} />
            </button>
            <label className="min-w-0 flex-1">
              <span className="sr-only">Año de la pérdida de bosque</span>
              <input
                type="range"
                min={PRIMER_ANIO}
                max={ULTIMO_ANIO}
                value={anio}
                onChange={(e) => {
                  setCorriendo(false);
                  setAnio(Number(e.target.value));
                }}
                className="h-11 w-full accent-[rgb(var(--granate))]"
              />
            </label>
            <span aria-live="polite" className="shrink-0 text-right">
              <span className="block font-mono text-bloque font-bold leading-none tabular-nums text-ink">{anio}</span>
              <span className="block whitespace-nowrap text-micro text-inkSoft">{datos.perdidaHa?.[anio] ? `${n(datos.perdidaHa[anio])} ha ese año` : "pérdida hasta"}</span>
            </span>
          </div>
        </div>
      ) : verZoomPuntos ? (
        <div className="pointer-events-none absolute inset-x-3 bottom-7 z-[500] flex justify-center">
          <p className="nat-app-ctrl rounded-full px-4 py-2 text-micro font-semibold text-ink">Toca una región o acércate para ver cada alerta</p>
        </div>
      ) : null}
    </div>
  );

  // «Bosque perdido»: las hectáreas de cada año; al abrirla, el mapa pasa a la pérdida año por año.
  useEffect(() => {
    if (pestana === "perdida") setCapas((c) => (c.perdida ? c : { ...c, perdida: true, regiones: false }));
  }, [pestana]);
  const panelPerdida =
    datos.series?.length && datos.aniosPerdida ? (
      <div>
        <p className="text-meta leading-relaxed text-inkSoft">Las hectáreas de bosque húmedo amazónico perdidas cada año, según la tabla oficial de Geobosques. En el mapa, mueve el año de abajo para ver dónde.</p>
        <PerdidaAnual key={depto ?? "pais"} className="mt-3" anios={datos.aniosPerdida} series={datos.series} elegir inicial={depto && datos.series.some((x) => x.clave === depto) ? depto : "pais"} />
        <a href={rutaEn(base, "/deforestacion/hectareas?desde=deforestacion")} className="nat-boton mt-3 flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-paper px-4 text-dato font-semibold text-ink hover:border-granate">
          Los 15 departamentos, ordenados <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
        </a>
      </div>
    ) : null;

  const ordenadas = [...datos.departamentos].sort((a, b) => (medida === "ultima" ? b.ultima - a.ultima : b.alertas - a.alertas));
  const maxMedida = Math.max(1, ...ordenadas.map((d) => (medida === "ultima" ? d.ultima : d.alertas)));
  const elDepto = depto ? datos.departamentos.find((d) => d.ubigeo === depto) ?? null : null;
  const totalAnio = datos.departamentos.reduce((s2, d) => s2 + d.alertas, 0);
  const totalUltima = datos.departamentos.reduce((s2, d) => s2 + d.ultima, 0);

  const regiones = (
    <div className="space-y-3">
      <CifraViva
        valor={n(elDepto ? (medida === "ultima" ? elDepto.ultima : elDepto.alertas) : medida === "ultima" ? totalUltima : totalAnio)}
        texto={
          <>
            alertas de pérdida de bosque {medida === "ultima" ? "en la última entrega" : `en ${datos.anio}`}, {elDepto ? <b className="font-semibold text-ink">en {elDepto.nombre}</b> : "en todo el país"}. Datos hasta el {datos.ultima.hastaLargo}.
          </>
        }
        filtrado={!!depto}
        alQuitar={() => elegirDepto(null)}
      />

      <Bloque icono="incendios" titulo="Qué contar" pista="Todo lo del año, o sólo lo que llegó en la última entrega de quince días." id="def-medida">
        <Segmentos
          etiqueta="Medida"
          columnas={2}
          valor={medida}
          alCambiar={setMedida}
          opciones={[
            { clave: "anio", texto: `Todo ${datos.anio}`, cuenta: totalAnio },
            { clave: "ultima", texto: "La última entrega", cuenta: totalUltima },
          ]}
        />
      </Bloque>

      <Bloque icono="lugar" titulo="Por región" pista="Toca una y el mapa va ahí; la pestaña Distritos muestra los suyos." id="def-regiones">
        <div className="-mx-1.5">
          {/* recorte: diez regiones; el botón de abajo las abre todas. */}
          {(todasRegiones ? ordenadas : ordenadas.slice(0, 10)).map((d) => (
            <FilaLugar
              key={d.ubigeo}
              titulo={d.nombre}
              detalle={medida === "ultima" ? `${n(d.alertas)} en todo ${datos.anio}` : d.ultima ? `${n(d.ultima)} en la última entrega` : "Ninguna en la última entrega"}
              cifra={n(medida === "ultima" ? d.ultima : d.alertas)}
              barra={(medida === "ultima" ? d.ultima : d.alertas) / maxMedida}
              tono="perdida"
              activa={depto === d.ubigeo}
              onClick={() => {
                elegirDepto(d.ubigeo);
              }}
            />
          ))}
        </div>
        {ordenadas.length > 10 ? (
          <button type="button" onClick={() => setTodasRegiones((v) => !v)} aria-expanded={todasRegiones} className="nat-boton mt-2 flex min-h-11 w-full items-center justify-center rounded-xl border border-line bg-paperSoft px-4 text-meta font-semibold text-ink hover:border-granate/60">
            {todasRegiones ? "Ver sólo las 10 primeras" : `Ver las ${ordenadas.length}`}
          </button>
        ) : null}
      </Bloque>

      <Aviso titulo="Una alerta no es una hectárea.">Es un punto donde el satélite vio caer bosque este año: avisa pronto. La hectárea es la medida oficial de cada año y llega después.</Aviso>
    </div>
  );

  const distritos = (
    <div className="space-y-4">
      {elegido ? (
        <div className="rounded-2xl border border-granate/40 bg-granate-50 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="font-display text-bloque font-bold leading-tight text-ink">{elegido.distrito}</p>
              <p className="text-micro text-inkSoft">
                {[elegido.provincia, elegido.departamento].filter(Boolean).join(", ")}
              </p>
            </div>
            <button type="button" onClick={() => setDistrito(null)} aria-label="Cerrar el detalle" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-inkSoft hover:bg-paper">
              <IconoPixel nombre="cerrar" tamano={14} />
            </button>
          </div>
          <dl className="mt-3 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-line bg-paper px-3 py-2.5">
              <dd className="font-display text-bloque font-bold leading-none tabular-nums text-[rgb(var(--nat-perdida-3))]">{n(elegido.alertas)}</dd>
              <dt className="mt-1 text-micro text-inkSoft">alertas en {datos.anio}</dt>
            </div>
            <div className="rounded-xl border border-line bg-paper px-3 py-2.5">
              <dd className="font-display text-bloque font-bold leading-none tabular-nums text-ink">{n(elegido.ultima)}</dd>
              <dt className="mt-1 text-micro text-inkSoft">en la última entrega</dt>
            </div>
          </dl>
          {elegido.ahora ? (
            <a
              href={rutaEn(
                base,
                `/satelite?c=${elegido.centro[0]},${elegido.centro[1]},12&v=hls-${elegido.ahora.fecha}-${elegido.ahora.sensor}${elegido.antes ? `&a=hls-${elegido.antes.fecha}-${elegido.antes.sensor}` : ""}`,
              )}
              className="nat-boton group mt-3 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-granate px-4 text-dato font-bold text-paper"
            >
              <IconoPixel nombre="satelite" tamano={15} /> Antes y ahora en el visor
              <IconoPixel nombre="flecha" tamano={11} className="transition-transform duration-rapido group-hover:translate-x-1" />
            </a>
          ) : (
            <a
              href={rutaEn(base, `/satelite?desde=deforestacion&c=${elegido.centro[0]},${elegido.centro[1]},12`)}
              className="nat-boton mt-3 flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-paper px-4 text-dato font-semibold text-ink hover:border-granate"
            >
              <IconoPixel nombre="satelite" tamano={15} className="text-granate" /> Verlo en el visor satelital
            </a>
          )}
          <a href={rutaEn(base, `/distritos/${elegido.ubigeo}?desde=deforestacion`)} className="nat-boton mt-2 flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-paper px-4 text-dato font-semibold text-ink hover:border-granate">
            <IconoPixel nombre="lugar" tamano={15} className="text-granate" /> La ficha del distrito: qué hay alrededor
          </a>
          {elegido.ahora ? <p className="mt-2 text-micro text-inkSoft">En el mapa, su imagen de 30 m del {fechaCorta(elegido.ahora.fecha)}.</p> : null}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-0 flex-1">
          <span className="sr-only">Buscar un distrito</span>
          <input
            type="search"
            value={busca}
            onChange={(e) => {
              setBusca(e.target.value);
              setPagina(1);
            }}
            placeholder="Buscar distrito"
            className="h-11 w-full rounded-xl border border-line bg-paperSoft px-3 text-destacado text-ink placeholder:text-mute focus:border-granate focus:outline-none"
          />
        </label>
        {nombreDepto ? (
          <button
            type="button"
            onClick={() => elegirDepto(null)}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-granate/40 bg-granate-50 px-3 text-meta font-semibold text-ink hover:bg-paperSoft"
          >
            {nombreDepto}
            <IconoPixel nombre="cerrar" tamano={11} className="text-inkSoft" />
            <span className="sr-only">Quitar el filtro de departamento</span>
          </button>
        ) : null}
      </div>
      <p className="text-micro text-inkSoft">
        {n(filtrados.length)} distritos con alertas{nombreDepto ? ` en ${nombreDepto}` : ""}, de más a menos.
      </p>
      {visibles.length ? (
        <div className="-mx-3">
          {visibles.map((d) => (
            <FilaLugar
              key={d.ubigeo}
              titulo={d.distrito}
              detalle={`${[d.provincia, d.departamento].filter(Boolean).join(", ")}${d.ultima ? `. ${n(d.ultima)} en la última entrega` : ""}`}
              cifra={n(d.alertas)}
              barra={d.alertas / maxDis}
              tono="perdida"
              activa={distrito === d.ubigeo}
              onClick={() => elegirDistrito(d)}
            />
          ))}
        </div>
      ) : (
        <p className="rounded-xl border border-line bg-paperSoft p-4 text-meta text-inkSoft">Ningún distrito con alertas coincide con «{busca}».</p>
      )}
      {paginas > 1 ? (
        <nav aria-label="Páginas de distritos" className="flex items-center justify-between gap-2 rounded-xl border border-line bg-paperSoft p-1.5">
          <button
            type="button"
            onClick={() => setPagina((p) => Math.max(1, p - 1))}
            disabled={pag <= 1}
            className="min-h-10 rounded-lg px-3 text-meta font-semibold text-ink hover:bg-paper disabled:opacity-40"
          >
            Anterior
          </button>
          <span className="font-mono text-micro tabular-nums text-inkSoft">
            {pag} de {paginas}
          </span>
          <button
            type="button"
            onClick={() => setPagina((p) => Math.min(paginas, p + 1))}
            disabled={pag >= paginas}
            className="min-h-10 rounded-lg px-3 text-meta font-semibold text-ink hover:bg-paper disabled:opacity-40"
          >
            Siguiente
          </button>
        </nav>
      ) : null}
    </div>
  );

  const mesElegido = mes != null ? datos.porMes.find((m) => m.mes === mes) ?? null : null;
  const maxKm = Math.max(1, ...datos.caminos.map((x) => x.km));
  const panelCaminos = (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-paperSoft p-3">
        <p className="font-display text-cifra font-bold leading-none tabular-nums text-ink">{formatoKm(datos.caminos.reduce((t, x) => t + x.km, 0))} km</p>
        <p className="mt-1 text-meta leading-snug text-inkSoft">
          de caminos abiertos dentro del bosque amazónico, detectados por satélite de {datos.caminos[0]?.anio} a {datos.caminos[datos.caminos.length - 1]?.anio}. Por un camino nuevo suelen entrar la tala y los cultivos.
        </p>
      </div>
      <ul className="space-y-1.5">
        {datos.caminos.map((x) => (
          <li key={x.anio} className="flex items-center gap-3 rounded-xl px-1 py-1">
            <span className="w-10 shrink-0 font-mono text-dato tabular-nums text-ink">{x.anio}</span>
            <span aria-hidden className="h-2.5 min-w-0 flex-1 overflow-hidden rounded-sm bg-paperDeep">
              <span className="block h-full bg-ink" style={{ width: `${Math.round((x.km / maxKm) * 100)}%` }} />
            </span>
            <span className="w-28 shrink-0 text-right text-dato font-semibold tabular-nums text-ink">
              {formatoKm(x.km)} km
              <span className="block text-micro font-normal text-inkSoft">{formatoKm(x.tramos)} tramos</span>
            </span>
          </li>
        ))}
      </ul>
      <button
        type="button"
        aria-pressed={capas.caminos}
        onClick={() => setCapas((c) => ({ ...c, caminos: !c.caminos }))}
        className="nat-boton flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-granate px-4 text-dato font-bold text-paper"
      >
        {capas.caminos ? "Ocultar los caminos del mapa" : "Ver los caminos en el mapa"}
      </button>
      <p className="text-micro leading-relaxed text-mute">Fuente: Geobosques (MINAM), capa «caminos detectados». Acércate a una región: son líneas finas.</p>
    </div>
  );
  const porMes = (
    <div className="space-y-4">
      <div className="rounded-2xl border border-line bg-paperSoft p-4">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-display text-bloque font-bold text-ink">Alertas por mes, {datos.anio}</p>
          <span className="text-micro text-inkSoft">toca un mes</span>
        </div>
        <div className="mt-3 flex h-36 items-end gap-1.5">
          {datos.porMes.map((m) => {
            const sel = mes === m.mes;
            return (
              <button
                key={m.mes}
                type="button"
                onClick={() => setMes(sel ? null : m.mes)}
                aria-pressed={sel}
                aria-label={`${m.largo}: ${n(m.alertas)} alertas`}
                title={`${m.largo}: ${n(m.alertas)} alertas`}
                className="group flex h-full min-w-0 flex-1 flex-col justify-end"
              >
                <span
                  className={cn(
                    "block w-full rounded-t-[3px] transition-colors",
                    sel ? "bg-[rgb(var(--nat-alerta))]" : "bg-[rgb(var(--nat-perdida-2)/0.75)] group-hover:bg-[rgb(var(--nat-perdida-2))]",
                  )}
                  style={{ height: `${Math.max(4, (m.alertas / maxMes) * 100)}%` }}
                />
                <span className={cn("mt-1 block text-center font-mono text-micro", sel ? "font-bold text-ink" : "text-mute")}>{m.corto.slice(0, 3)}</span>
              </button>
            );
          })}
        </div>
        <p aria-live="polite" className="mt-3 text-meta leading-relaxed text-inkSoft">
          {mesElegido ? (
            <>
              En {mesElegido.largo}, Geobosques marcó <b className="font-semibold text-ink">{n(mesElegido.alertas)} alertas</b>.
            </>
          ) : (
            <>
              En total, <b className="font-semibold text-ink">{n(datos.alertas)} alertas</b> hasta el {datos.ultima.hastaLargo}. El mes con más fue{" "}
              {datos.porMes.reduce((a, b) => (b.alertas > a.alertas ? b : a)).largo}.
            </>
          )}
        </p>
      </div>
      <div className="rounded-2xl border border-line bg-paper p-4">
        <p className="flex items-center gap-2 text-dato font-semibold text-ink">
          <IconoPixel nombre="alerta" tamano={14} className="text-granate" /> Qué es una alerta
        </p>
        <p className="mt-1.5 text-meta leading-relaxed text-inkSoft">
          Un punto donde el satélite vio desaparecer el bosque. No es una medida de hectáreas: dos alertas no son el doble de área. Geobosques las publica cada dos
          semanas, con unas semanas de retraso.
        </p>
      </div>
      <div className="rounded-2xl border border-line bg-paper p-4">
        <p className="text-dato font-semibold text-ink">La última entrega</p>
        <p className="mt-1 text-meta leading-relaxed text-inkSoft">
          <b className="font-semibold text-ink">{n(datos.ultima.alertas)} alertas</b> {datos.ultima.rango}, en amarillo en el mapa.
        </p>
      </div>
    </div>
  );

  const panelCapas = (
    <div className="space-y-3">
      <div className="-mx-3 space-y-0.5">
        <InterruptorCapa
          activa={capas.resaltar}
          alCambiar={(v) => setCapas((c) => ({ ...c, resaltar: v }))}
          color="rgb(var(--granate))"
          nombre="Resaltar la pérdida"
          texto="Atenúa la imagen de fondo para que las alertas y el bosque perdido se noten."
        />
        <InterruptorCapa
          activa={capas.regiones}
          alCambiar={(v) => setCapas((c) => ({ ...c, regiones: v }))}
          color="rgb(var(--nat-perdida-3))"
          nombre="Regiones por alertas"
          texto={`Lejos del suelo, cada departamento según sus alertas de ${datos.anio}.`}
        />
        <InterruptorCapa
          activa={capas.geobosques}
          alCambiar={(v) => setCapas((c) => ({ ...c, geobosques: v }))}
          color={`rgb(${ANIO_COLOR.join(",")})`}
          nombre={`Alertas de Geobosques ${datos.anio}`}
          texto="Ministerio del Ambiente. Se ven al acercarte a una región; en amarillo, la última entrega."
        />
        <InterruptorCapa
          activa={capas.perdida}
          alCambiar={(v) => setCapas((c) => ({ ...c, perdida: v, regiones: v ? false : c.regiones }))}
          color="rgb(var(--nat-mapa-perdida))"
          nombre="Pérdida de bosque, año por año"
          texto="2001 a 2025, Universidad de Maryland en Global Forest Watch (CC BY 4.0)."
        />
        <InterruptorCapa
          activa={capas.integradas}
          alCambiar={(v) => setCapas((c) => ({ ...c, integradas: v }))}
          color="rgb(var(--nat-fuego))"
          nombre="Alertas de los últimos días"
          texto="Global Forest Watch (GLAD y RADD), diarias: lo más reciente que vio el satélite."
        />
      </div>
      {capas.integradas ? (
        <div role="group" aria-label="Ventana de las alertas de los últimos días" className="flex gap-1 rounded-xl border border-line bg-paperSoft p-1">
          {VENTANAS.map((v) => (
            <button
              key={v}
              type="button"
              aria-pressed={ventana === v}
              onClick={() => setVentana(v)}
              className={cn("min-h-10 flex-1 rounded-lg text-meta font-semibold", ventana === v ? "bg-paper text-ink ring-1 ring-inset ring-granate/40" : "text-inkSoft hover:text-ink")}
            >
              {v} días
            </button>
          ))}
        </div>
      ) : null}
      <div className="-mx-3 space-y-0.5">
        <InterruptorCapa
          activa={capas.caminos}
          alCambiar={(v) => setCapas((c) => ({ ...c, caminos: v }))}
          color="rgb(255 255 255)"
          nombre="Caminos abiertos en el bosque"
          texto={`Geobosques: ${formatoKm(datos.caminos.reduce((s2, x) => s2 + x.km, 0))} km detectados por satélite de ${datos.caminos[0]?.anio} a ${datos.caminos[datos.caminos.length - 1]?.anio}. Por un camino nuevo suele entrar la tala.`}
        />
        <InterruptorCapa activa={capas.anp} alCambiar={(v) => setCapas((c) => ({ ...c, anp: v }))} color="rgb(120 230 150)" nombre="Áreas protegidas" texto="SERNANP, sólo el borde." />
        <InterruptorCapa
          activa={capas.imagen}
          alCambiar={(v) => setCapas((c) => ({ ...c, imagen: v }))}
          color="rgb(70 110 60)"
          nombre="Imagen de 30 m"
          texto="NASA HLS: la del distrito elegido, cuando tiene una clara de este mes."
        />
      </div>
    </div>
  );

  const top = datos.departamentos[0];
  const panel = (
    <PanelApp
      criatura="arbol"
      icono="deforestacion"
      titulo="Deforestación"
      bajada="Una alerta es un punto donde el satélite vio caer bosque este año: avisa pronto. La hectárea es la medida oficial de cada año: llega después. No son lo mismo."
      cifras={[
        { valor: n(datos.alertas), etiqueta: `alertas en ${datos.anio}`, tono: "acento" },
        { valor: n(datos.ultima.alertas), etiqueta: `última entrega, ${datos.ultima.rango}` },
        { valor: top?.nombre ?? "", etiqueta: "la región con más" },
      ]}
      activa={pestana}
      alCambiar={setPestana}
      pestanas={[
        { clave: "regiones", texto: `Alertas ${datos.anio}`, contenido: regiones },
        { clave: "distritos", texto: "Distritos", contenido: distritos },
        { clave: "mes", texto: "Por mes", contenido: porMes },
        ...(panelPerdida ? [{ clave: "perdida", texto: "Bosque perdido", contenido: panelPerdida }] : []),
        { clave: "caminos", texto: "Caminos", contenido: panelCaminos },
        { clave: "quien", texto: "Quién responde", contenido: <Responsables lista={RESPONSABLES.deforestacion} votos={{ href: rutaEn(base, "/normas?ver=votos&desde=deforestacion"), texto: "Cómo votó el Congreso el cambio a la Ley Forestal (Ley 31973)" }} /> },
      ]}
      descarga={{ href: rutaEn(base, "/datos/alertas-por-distrito"), texto: "Bajar las alertas por distrito (CSV)" }}
      pie={<>Geobosques (MINAM) y Global Forest Watch. Consultado el {fechaCorta(datos.consultado)}.</>}
    />
  );

  return <Espacio mapa={mapa} capas={panelCapas} mb={mb} panel={panel} />;
}
