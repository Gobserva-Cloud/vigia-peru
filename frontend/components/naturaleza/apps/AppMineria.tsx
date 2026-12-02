"use client";

import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { rutaEn } from "@/lib/gobserva";
import { consultarCatastro } from "@/lib/naturaleza/catastro-minero";
import { titularesDe } from "@/lib/naturaleza/titulares";
import { RESPONSABLES } from "@/lib/naturaleza/responsables";
import { cn } from "@/lib/utils";
import { Responsables } from "../piezas/Responsables";
import { ultimaClara, type Sensor } from "../satelite/fechasSatelite";
import { IconoPixel } from "../pixel/IconoPixel";
import { Capturable } from "../piezas/Capturable";
import { SERNANP, SERNANP_BORDES, COLOR_EXTINGUIDA, COLOR_TITULADA, COLOR_TRAMITE, INGEMMET, INGEMMET_CONCESIONES, capaArcgis, capaDecodificada, esc, recorte } from "../mapa/capas";
import { Aviso, Bloque, CifraViva } from "../piezas/Bloques";
import { Espacio, FilaLugar, InterruptorCapa, PanelApp } from "./Espacio";
import { MineriaHistoria, type SerieMineria } from "./MineriaHistoria";
import { BuscarMineria } from "./BuscarMineria";
import { atenuarFondo, useMapaBase, volar } from "./useMapaBase";
import { guardarUrl, leerUrl } from "../piezas/Volver";

/**
 * La app de minería ilegal de Gobserva Naturaleza (2026-11-27, el usuario: «mapa de minería ilegal no hay ni nada… que se
 * note tipo app»). El mapa:
 *   Cicatrices  Amazon Mining Watch (Earth Genome, CC BY 4.0), en teselas propias (scripts/naturaleza/mineria_teselas.py):
 *               cada píxel trae el año en que el satélite vio minería por primera vez; aquí se pintan sólo hasta el año
 *               elegido, en naranja lo de antes y en amarillo lo nuevo de ese año. Tocar una cicatriz dice desde cuándo.
 *   Sitios      Los sitios de minería ilegal que registra el SERNANP en áreas protegidas y sus zonas de amortiguamiento.
 *   Límites     Las áreas protegidas (SERNANP), sólo el borde.
 *   Imagen      La foto de 30 m (HLS) más clara de los últimos meses del lugar elegido; donde no hay, el mosaico de fondo.
 * El panel: el resumen por año y por departamento, los lugares con más minería y las áreas protegidas con sitios.
 */

const GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best";
const NUEVA: [number, number, number] = [255, 232, 70];
const ANTES: [number, number, number] = [240, 118, 36];
const ACTIVO = "#ff4d4d";

export interface DatosMineria {
  /** La minería desde 1985 (MapBiomas Perú): el país y cada departamento, para la pestaña «Desde 1985». */
  historia?: { anios: number[]; series: SerieMineria[]; fuente: { nombre: string; url: string }; nota: string };
  anios: { anio: number; ha_nuevas: number; ha_acumuladas: number }[];
  departamentos: { ubigeo: string; nombre: string; ha: number }[];
  lugares: { nombre: string; donde: string; centro: [number, number]; ha: number; desde: number; imagen: { fecha: string; sensor: string } | null }[];
  areas: { codigo: string; nombre: string; sitios: number; activos: number; caja: [number, number, number, number] | null }[];
  sitios: { lon: number; lat: number; area: string | null; nombreArea: string | null; tipo: string; estado: string; lugar: string | null }[];
  reinfo: { total: number; actualizado: string | null };
  /** Las concesiones mineras del catastro del INGEMMET, en sumas: sin nombres de titulares. */
  catastro?: { tituladas: string; tituladasHa: string; enTramite: string; enTramiteHa: string; metalicas: string; noMetalicas: string; regiones: { ubigeo: string; nombre: string; tituladas: number; ha: number; haTexto: string }[]; distritos: { ubigeo: string; nombre: string; donde: string; tituladas: number; ha: number; haTexto: string; conFicha: boolean }[]; sobreAreas: { total: string; concesiones: string; ha: string; lista: { codigo: string; nombre: string; n: number; ha: number; haTexto: string; pct: string }[] }; fuente: { nombre: string; url: string }; consultado: string };
  /** Aportes a la política: sólo para el enlace a su sección (/aportes). */
  financia: { aportantes: number } | null;
  consultado: string;
}


const formato = new Intl.NumberFormat("es-PE");
const ha = (n: number) => `${formato.format(Math.round(n))} ha`;
const MESES = ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "set.", "oct.", "nov.", "dic."];
const fechaCorta = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} ${MESES[m - 1]} ${a}`;
};

export default function AppMineria({ datos, base }: { datos: DatosMineria; base: string }) {
  const div = useRef<HTMLDivElement>(null);
  // El encuadre inicial, en la llanura minera de Madre de Dios: más al oeste entraban los Andes, casi siempre con nubes en la
  // imagen del día (2026-12-02, el usuario: «tienen nubes todas»).
  const mb = useMapaBase(div, { encuadre: [[-13.25, -70.75], [-12.45, -69.3]], maxZoom: 16 });
  const primero = datos.anios[0].anio;
  const ultimo = datos.anios[datos.anios.length - 1].anio;
  const [anio, setAnio] = useState(ultimo);
  const [corriendo, setCorriendo] = useState(false);
  const [capas, setCapas] = useState({ cicatrices: true, sitios: true, anp: true, imagen: true });
  // «Resaltar»: atenúa la imagen de fondo para que lo pintado encima se note.
  const [resaltar, setResaltar] = useState(false);
  useEffect(() => atenuarFondo(mb, resaltar), [mb, resaltar]);
  const [pestana, setPestana] = useState("resumen");
  const [verCatastro, setVerCatastro] = useState(false);

  // Las concesiones mineras del catastro: se prenden solas al abrir su pestaña, para que lo que se lee se vea.
  useEffect(() => {
    if (pestana === "concesiones") setVerCatastro(true);
  }, [pestana]);
  useEffect(() => {
    if (!mb || !verCatastro) return;
    const capa = capaArcgis(mb.L, INGEMMET, INGEMMET_CONCESIONES, { pane: "capas", minZoom: 7, maxZoom: 16, opacity: 0.95, attribution: "Concesiones mineras: INGEMMET" }).addTo(mb.mapa);
    // Tocar el mapa con las concesiones a la vista pregunta al catastro qué concesiones cubren ese punto.
    const { L, mapa } = mb;
    const alTocar = (e: Leaflet.LeafletMouseEvent) => {
      if (mapa.getZoom() < 7) return;
      const ventana = L.popup({ className: "nat-popup", maxWidth: 300, minWidth: 250 }).setLatLng(e.latlng).setContent('<p class="nat-popup-t">Consultando el catastro…</p>').openOn(mapa);
      consultarCatastro(e.latlng.lng, e.latlng.lat)
        .then((lista) => {
          if (!lista.length) {
            ventana.setContent('<p class="nat-popup-t">Sin concesión minera aquí</p><p class="nat-popup-d">El catastro del INGEMMET no tiene una concesión titulada ni un petitorio sobre este punto.</p>');
            return;
          }
          const estado = (x: string) => (/TITUL/i.test(x) ? "Concesión titulada" : /TR[AÁ]MITE/i.test(x) ? "Petitorio en trámite" : /EXTIN/i.test(x) ? "Concesión extinguida" : x ? x.charAt(0) + x.slice(1).toLowerCase() : "Concesión");
          // recorte: hasta cuatro concesiones sobre el mismo punto; cada una lleva a su ficha.
          const cuatro = lista.slice(0, 4);
          // El globo se arma dos veces: enseguida con el estado, y otra vez cuando llegan sus titulares (public/naturaleza/titulares-mineros).
          const armar = (quien: Record<string, string>) => {
            const filas = cuatro
              .map(
                (x) =>
                  `<div class="nat-popup-datos"><span><b>${esc(estado(x.estado))}</b>estado</span><span><b>${x.ha.toLocaleString("es-PE", { maximumFractionDigits: 0 })} ha</b>${x.sustancia === "M" ? "metálica" : x.sustancia === "N" ? "no metálica" : "sustancia sin dato"}</span><span><b>${x.anio ?? "Sin dato"}</b>año del pedido</span></div>` +
                  (x.codigo && quien[x.codigo] ? `<p class="nat-popup-d"><b>Titular:</b> ${esc(quien[x.codigo])}</p>` : "") +
                  (x.codigo ? `<a class="nat-popup-a nat-popup-ficha" href="${rutaEn(base, `/concesiones-mineras/${encodeURIComponent(x.codigo)}?desde=mineria`)}">Ver ficha de la concesión ${esc(x.codigo)}</a>` : ""),
              )
              .join("");
            ventana.setContent(`<p class="nat-popup-t">${lista.length === 1 ? "Una concesión minera cubre este punto" : `${lista.length} concesiones mineras cubren este punto`}</p>${filas}<p class="nat-popup-d">Una concesión es un derecho a explorar o explotar: no es una mina en operación.</p><p class="nat-popup-pie">Catastro del INGEMMET. Si el titular es una persona, va con el apellido materno tapado, como en Vigía.</p>`);
          };
          armar({});
          Promise.all(cuatro.map((x) => (x.codigo ? titularesDe(x.codigo).then((ts) => [x.codigo!, ts.map((t) => `${t.nombre}${t.n > 1 ? ` (${t.n.toLocaleString("es-PE")} concesiones)` : ""}`).join("; ")] as const) : Promise.resolve(null))))
            .then((pares) => {
              const quien = Object.fromEntries(pares.filter((x): x is readonly [string, string] => !!x && !!x[1]));
              if (Object.keys(quien).length && ventana.isOpen()) armar(quien);
            })
            .catch(() => undefined);
        })
        .catch(() => ventana.setContent('<p class="nat-popup-t">El catastro no respondió</p><p class="nat-popup-d">El servidor del INGEMMET tarda a veces. Toca otra vez en un momento.</p>'));
    };
    mapa.on("click", alTocar);
    return () => {
      mapa.off("click", alTocar);
      capa.remove();
    };
  }, [mb, verCatastro, base]);
  const [area, setArea] = useState<string | null>(null);
  const [lugar, setLugar] = useState<number | null>(null);
  const [depto, setDepto] = useState<string | null>(null);
  const [imagen, setImagen] = useState(datos.lugares.find((l) => l.imagen)?.imagen ?? null);
  const anioRef = useRef(anio);
  // La imagen de 30 m del año elegido (cuando no es el último): se busca la más clara de ese año donde está el mapa.
  const [imagenAnio, setImagenAnio] = useState<{ fecha: string; sensor: Sensor } | null>(null);
  const [buscaImagen, setBuscaImagen] = useState<"" | "buscando" | "sin">("");
  const imagenesAnio = useRef(new Map<string, { fecha: string; sensor: Sensor } | null>());
  const leido = useRef(false);
  const cicatrices = useRef<ReturnType<typeof capaDecodificada> | null>(null);
  const capasRef = useRef<Partial<Record<"sitios" | "anp" | "imagen", Leaflet.Layer>>>({});
  const indice = useRef<Record<string, Set<string>> | null>(null);
  const [listoIndice, setListoIndice] = useState(false);
  // La leyenda, abierta en la computadora y plegada en el celular (tapaba medio mapa).
  const [leyendaAbierta, setLeyendaAbierta] = useState(false);
  useEffect(() => {
    if (window.innerWidth >= 640) setLeyendaAbierta(true);
  }, []);

  const fila = datos.anios.find((x) => x.anio === anio) ?? datos.anios[datos.anios.length - 1];
  const maxNuevas = Math.max(...datos.anios.map((x) => x.ha_nuevas));
  const maxDep = Math.max(1, ...datos.departamentos.map((d) => d.ha));
  const sitiosDeArea = useMemo(() => (area ? datos.sitios.filter((s) => s.area === area) : []), [area, datos.sitios]);
  const activos = datos.sitios.filter((s) => s.estado === "Activo").length;
  // Bajo «sitios en áreas protegidas» van los activos DENTRO de las áreas (20 de los 22; auditoría del 2026-12-02).
  const activosDentro = datos.sitios.filter((s) => s.area && s.estado === "Activo").length;
  const dentro = datos.sitios.filter((s) => s.area).length;

  // El índice de teselas que existen (no se piden las vacías).
  useEffect(() => {
    fetch("/naturaleza/mineria/indice.json")
      .then((r) => r.json())
      .then((j: Record<string, string[]>) => {
        indice.current = Object.fromEntries(Object.entries(j).map(([z, l]) => [z, new Set(l)]));
        setListoIndice(true);
      })
      .catch(() => setListoIndice(true));
  }, []);

  // Las cicatrices, decodificadas: sólo hasta el año elegido.
  useEffect(() => {
    if (!mb || !listoIndice) return;
    const { L, mapa } = mb;
    const capa = capaDecodificada(
      L,
      "/naturaleza/mineria/{z}/{x}/{y}.png",
      (crudo, salida) => {
        const a = anioRef.current - 2000;
        const d = salida.data;
        for (let k = 0; k < crudo.length; k += 4) {
          if (crudo[k + 1] !== 255 || crudo[k] > a) continue;
          // Más opaco cuanto más del píxel es minería (lejos, un píxel junta cientos del ráster): el área no se exagera.
          const c = crudo[k] === a ? NUEVA : ANTES;
          d[k] = c[0];
          d[k + 1] = c[1];
          d[k + 2] = c[2];
          d[k + 3] = 95 + Math.round(150 * Math.sqrt(crudo[k + 2] / 255));
        }
      },
      { pane: "capas", maxNativeZoom: 13, minNativeZoom: 5, maxZoom: 16, attribution: "Minería: Amazon Mining Watch (CC BY 4.0)" },
      (z, x, y) => !indice.current || !!indice.current[String(z)]?.has(`${x}/${y}`),
    );
    cicatrices.current = capa;
    capa.capa.addTo(mapa);
    // Tocar una cicatriz: desde cuándo la ve el satélite.
    const alTocar = (e: Leaflet.LeafletMouseEvent) => {
      const px = capa.leer(mapa, e.latlng);
      if (!px || px[1] !== 255 || px[0] + 2000 > anioRef.current) return;
      const desde = px[0] + 2000;
      const lon = e.latlng.lng.toFixed(4);
      const lat = e.latlng.lat.toFixed(4);
      L.popup({ className: "nat-popup" })
        .setLatLng(e.latlng)
        .setContent(
          `<p class="nat-popup-t">Minería vista desde ${desde}</p><p class="nat-popup-d">Amazon Mining Watch detecta aquí una cicatriz de minería en la imagen de ${desde}.</p><p class="nat-popup-d nat-popup-m">${lat}, ${lon}</p><a class="nat-popup-a" href="${rutaEn(base, `/satelite?c=${lon},${lat},14&desde=mineria`)}">Ver en el visor satelital</a>`,
        )
        .openOn(mapa);
    };
    mapa.on("click", alTocar);
    return () => {
      mapa.off("click", alTocar);
      capa.capa.remove();
      cicatrices.current = null;
    };
  }, [mb, listoIndice, base]);

  useEffect(() => {
    anioRef.current = anio;
    cicatrices.current?.repintar();
    // El año de la URL se lee una vez, antes de empezar a guardarlo (si no, el primer guardado lo borraba).
    if (!leido.current) {
      leido.current = true;
      const a0 = Number(leerUrl("a"));
      if (a0 !== anio && datos.anios.some((x) => x.anio === a0)) {
        setAnio(a0);
        return;
      }
    }
    if (!corriendo) guardarUrl({ a: anio === ultimo ? null : anio });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anio, corriendo, ultimo]);

  useEffect(() => {
    if (!mb || !cicatrices.current) return;
    const c = cicatrices.current.capa;
    if (capas.cicatrices && !mb.mapa.hasLayer(c)) c.addTo(mb.mapa);
    if (!capas.cicatrices && mb.mapa.hasLayer(c)) c.remove();
  }, [mb, capas.cicatrices, listoIndice]);

  // Los sitios del SERNANP, los límites de las áreas protegidas y la imagen de 30 m.
  // Lo que se ve de fondo: la imagen del lugar en el último año; la del año elegido en los anteriores.
  const mostrada = anio === ultimo ? imagen : imagenAnio;
  useEffect(() => {
    if (!mb) return;
    const { L, mapa } = mb;
    const poner = (clave: "sitios" | "anp" | "imagen", activa: boolean, crear: () => Leaflet.Layer) => {
      const ya = capasRef.current[clave];
      if (activa && !ya) capasRef.current[clave] = crear().addTo(mapa);
      if (!activa && ya) {
        ya.remove();
        delete capasRef.current[clave];
      }
    };
    poner("anp", capas.anp, () => capaArcgis(L, SERNANP, SERNANP_BORDES, { pane: "bordes", maxZoom: 16, opacity: 0.9, attribution: "Áreas protegidas: SERNANP" }));
    poner("sitios", capas.sitios, () => {
      const grupo = L.layerGroup([], { attribution: "Sitios: SERNANP" });
      for (const s of datos.sitios) {
        const activo = s.estado === "Activo";
        L.circleMarker([s.lat, s.lon], {
          pane: "puntos",
          radius: activo ? 6 : 5,
          color: activo ? "#ffffff" : "#1b1b1b",
          weight: 1.5,
          fillColor: activo ? ACTIVO : "#ffffff",
          fillOpacity: 0.95,
        })
          .bindPopup(
            `<p class="nat-popup-t">${esc(s.tipo || "Minería ilegal")}</p><p class="nat-popup-d">${esc(s.estado || "Sin estado")}${s.nombreArea ? ` en ${esc(s.nombreArea)}` : ""}</p>${s.lugar ? `<p class="nat-popup-d">${esc(s.lugar)}</p>` : ""}<div data-imagen><div class="nat-popup-img" style="width:260px;height:150px"></div><p class="nat-popup-pie">Buscando la imagen de satélite más clara…</p></div><p class="nat-popup-d nat-popup-m">SERNANP</p>`,
            { className: "nat-popup", maxWidth: 290, minWidth: 262 },
          )
          .on("popupopen", (e) => {
            // La imagen real del sitio: la de 30 m más clara de los últimos meses, centrada en el punto.
            const caja = e.popup.getElement()?.querySelector<HTMLElement>("[data-imagen]");
            if (!caja || caja.dataset.lista) return;
            caja.dataset.lista = "1";
            const ayer = new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10);
            ultimaClara(s.lon, s.lat, ayer, new AbortController().signal)
              .then((x) => {
                caja.innerHTML = x
                  ? `${recorte((z, tx, ty) => `${GIBS}/HLS_${x.sensor}_Nadir_BRDF_Adjusted_Reflectance/default/${x.fecha}/GoogleMapsCompatible_Level12/${z}/${ty}/${tx}.png`, s.lon, s.lat, 11, 260, 150, { titulo: `${s.tipo || "Minería ilegal"}: imagen del ${fechaCorta(x.fecha)}`, zmax: 12 })}<p class="nat-popup-pie">Imagen del ${esc(fechaCorta(x.fecha))}, unos 10 km de ancho (NASA, 30 m). El suelo removido se ve claro; el agua de las pozas, turbia.</p>`
                  : `<p class="nat-popup-pie">No hay una imagen de 30 m despejada de este punto en los últimos meses.</p>`;
              })
              .catch(() => {
                caja.innerHTML = `<p class="nat-popup-pie">No se pudo cargar la imagen de satélite.</p>`;
              });
          })
          .addTo(grupo);
      }
      return grupo;
    });
    // Al cambiar de lugar cambia la fecha: se rehace la capa de la imagen.
    const ya = capasRef.current.imagen;
    if (ya) {
      ya.remove();
      delete capasRef.current.imagen;
    }
    if (mostrada)
      poner("imagen", capas.imagen, () =>
        L.tileLayer(`${GIBS}/HLS_${mostrada.sensor}_Nadir_BRDF_Adjusted_Reflectance/default/${mostrada.fecha}/GoogleMapsCompatible_Level12/{z}/{y}/{x}.png`, {
          pane: "imagen",
          maxNativeZoom: 12,
          maxZoom: 16,
          attribution: "Imagen de 30 m: NASA HLS (Landsat y Sentinel-2)",
        }),
      );
  }, [mb, capas, datos.sitios, mostrada]);

  // Al elegir un año anterior (y con el paso del tiempo en pausa), el fondo pasa a ser la imagen de ese año: así la
  // evolución se ve aquí mismo, sin ir al visor. Se busca de nuevo si el mapa se mueve lejos.
  useEffect(() => {
    if (!mb || anio === ultimo || corriendo || !capas.imagen) {
      setBuscaImagen("");
      return;
    }
    let control: AbortController | null = null;
    const buscar = () => {
      const c = mb.mapa.getCenter();
      const clave = `${anio}|${(Math.round(c.lng * 5) / 5).toFixed(1)},${(Math.round(c.lat * 5) / 5).toFixed(1)}`;
      if (imagenesAnio.current.has(clave)) {
        const x = imagenesAnio.current.get(clave) ?? null;
        setImagenAnio(x);
        setBuscaImagen(x ? "" : "sin");
        return;
      }
      control?.abort();
      control = new AbortController();
      const senal = control.signal;
      setBuscaImagen("buscando");
      ultimaClara(c.lng, c.lat, `${anio}-12-31`, senal)
        .then((x) => {
          if (senal.aborted) return;
          const img = x ? { fecha: x.fecha, sensor: x.sensor } : null;
          imagenesAnio.current.set(clave, img);
          setImagenAnio(img);
          setBuscaImagen(img ? "" : "sin");
        })
        .catch(() => !senal.aborted && setBuscaImagen("sin"));
    };
    buscar();
    mb.mapa.on("moveend", buscar);
    return () => {
      mb.mapa.off("moveend", buscar);
      control?.abort();
    };
  }, [mb, anio, ultimo, corriendo, capas.imagen]);

  // El paso del tiempo: un año cada 1,2 s.
  useEffect(() => {
    if (!corriendo) return;
    const t = window.setInterval(() => {
      setAnio((a) => {
        if (a >= ultimo) {
          setCorriendo(false);
          return ultimo;
        }
        return a + 1;
      });
    }, 1200);
    return () => window.clearInterval(t);
  }, [corriendo, ultimo]);

  const reproducir = useCallback(() => {
    if (corriendo) return setCorriendo(false);
    setAnio(primero);
    setCorriendo(true);
  }, [corriendo, primero]);

  const irALugar = (i: number) => {
    const l = datos.lugares[i];
    setLugar(i);
    setArea(null);
    setDepto(null);
    if (l.imagen) setImagen(l.imagen);
    volar(mb, { punto: l.centro, zoom: 12 });
  };
  const irAArea = (codigo: string) => {
    const a = datos.areas.find((x) => x.codigo === codigo);
    setArea(codigo);
    setLugar(null);
    setDepto(null);
    if (a?.caja) volar(mb, { caja: a.caja, zoom: 12 });
  };
  const irASitio = (s: DatosMineria["sitios"][number]) => {
    volar(mb, { punto: [s.lon, s.lat], zoom: 14 });
    const capa = capasRef.current.sitios as Leaflet.LayerGroup | undefined;
    capa?.eachLayer((l) => {
      const m = l as Leaflet.CircleMarker;
      const p = m.getLatLng();
      if (Math.abs(p.lat - s.lat) < 1e-6 && Math.abs(p.lng - s.lon) < 1e-6) window.setTimeout(() => m.openPopup(), 900);
    });
  };
  const irADepto = (ubigeo: string) => {
    setDepto(ubigeo);
    setLugar(null);
    setArea(null);
    const lim = mb?.departamentos.get(ubigeo);
    if (lim) volar(mb, { limites: lim, zoom: 10 });
  };

  const mapa = (
    <div className="nat-visor nat-app-mapa absolute inset-0 scroll-mt-16">
      <div ref={div} className="absolute inset-0" role="region" aria-label="Mapa de la minería en la Amazonía peruana" />
      {!mb && <div aria-hidden className="absolute inset-0 animate-pulse bg-paperDeep" />}
      {/* La leyenda, arriba a la izquierda. */}
      <div className="nat-app-ctrl pointer-events-auto absolute left-3 top-3 z-[500] max-w-[15rem] rounded-xl">
        <button
          type="button"
          aria-expanded={leyendaAbierta}
          onClick={() => setLeyendaAbierta((v) => !v)}
          className="flex min-h-10 w-full items-center gap-2 px-3 text-micro font-semibold text-ink"
        >
          <IconoPixel nombre="alerta" tamano={12} className="text-granate" /> Qué se ve
          <span aria-hidden className={cn("ml-auto text-mute transition-transform", leyendaAbierta && "rotate-180")}>▾</span>
        </button>
        <div className={cn("px-3 pb-3", !leyendaAbierta && "hidden")}>
        <ul className="space-y-1.5 text-micro text-ink">
          <li className="flex items-center gap-2">
            <span aria-hidden className="h-3 w-3 rounded-[2px]" style={{ background: `rgb(${NUEVA.join(",")})` }} /> Minería nueva en {anio}
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="h-3 w-3 rounded-[2px]" style={{ background: `rgb(${ANTES.join(",")})` }} /> Minería de antes
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="h-3 w-3 rounded-full border border-white" style={{ background: ACTIVO }} /> Sitio ilegal activo (SERNANP)
          </li>
          <li className="flex items-center gap-2">
            <span aria-hidden className="h-3 w-3 rounded-full border border-ink/60 bg-white" /> Otro sitio registrado
          </li>
          {verCatastro ? (
            <>
              <li className="flex items-center gap-2">
                <span aria-hidden className="h-3 w-3 rounded-[2px] border" style={{ borderColor: `rgb(${COLOR_TITULADA.join(" ")})`, backgroundColor: `rgb(${COLOR_TITULADA.join(" ")} / 0.35)` }} /> Concesión minera titulada
              </li>
              <li className="flex items-center gap-2">
                <span aria-hidden className="h-3 w-3 rounded-[2px] border" style={{ borderColor: `rgb(${COLOR_TRAMITE.join(" ")})`, backgroundColor: `rgb(${COLOR_TRAMITE.join(" ")} / 0.35)` }} /> Petitorio en trámite (pedida, todavía sin título)
              </li>
              <li className="flex items-center gap-2">
                <span aria-hidden className="h-3 w-3 rounded-[2px] border border-dashed" style={{ borderColor: `rgb(${COLOR_EXTINGUIDA.join(" ")})` }} /> Concesión extinguida
              </li>
              <li className="text-inkSoft">Las concesiones se ven al acercarte.</li>
            </>
          ) : null}
        </ul>
        {capas.imagen && (mostrada || buscaImagen) ? (
          <p className="mt-2 border-t border-line pt-2 font-mono text-micro text-inkSoft" aria-live="polite">
            {buscaImagen === "buscando" ? `Buscando la imagen de ${anio}…` : buscaImagen === "sin" ? `Sin imagen clara de ${anio} aquí` : mostrada ? `Imagen: ${fechaCorta(mostrada.fecha)}` : null}
          </p>
        ) : null}
        </div>
      </div>
      {/* La línea de los años, abajo. */}
      <div className="pointer-events-none absolute inset-x-3 bottom-7 z-[500] flex justify-center">
        <div className="nat-app-ctrl pointer-events-auto flex max-w-full items-center gap-2 rounded-2xl p-1.5 pr-3">
          <button
            type="button"
            onClick={reproducir}
            aria-label={corriendo ? "Pausar" : `Ver cómo creció, de ${primero} a ${ultimo}`}
            className="nat-boton grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-granate text-paper"
          >
            <IconoPixel nombre={corriendo ? "pausa" : "play"} tamano={16} />
          </button>
          <div role="group" aria-label="Año" className="flex min-w-0 gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {datos.anios.map((x) => (
              <button
                key={x.anio}
                type="button"
                aria-pressed={x.anio === anio}
                onClick={() => {
                  setCorriendo(false);
                  setAnio(x.anio);
                }}
                className={cn(
                  "min-h-11 shrink-0 rounded-lg px-2.5 font-mono text-dato tabular-nums transition-colors duration-rapido",
                  x.anio === anio ? "bg-ink font-bold text-paper" : x.anio < anio ? "text-ink hover:bg-paperSoft" : "text-mute hover:bg-paperSoft",
                )}
              >
                {x.anio}
              </button>
            ))}
          </div>
          <span aria-live="polite" className="hidden shrink-0 border-l border-line pl-3 text-right sm:block">
            <span className="block font-display text-bloque font-bold leading-none tabular-nums text-ink">{ha(fila.ha_acumuladas)}</span>
            <span className="block text-micro text-inkSoft">hasta {anio}</span>
          </span>
        </div>
      </div>
    </div>
  );

  const elDepto = depto ? datos.departamentos.find((d) => d.ubigeo === depto) ?? null : null;
  const resumen = (
    <div className="space-y-3">
      <CifraViva
        valor={elDepto ? ha(elDepto.ha) : ha(fila.ha_acumuladas)}
        texto={
          elDepto ? (
            <>
              de minería vista por el satélite <b className="font-semibold text-ink">en {elDepto.nombre}</b>, en total.
            </>
          ) : (
            <>
              de minería vista por el satélite en la Amazonía <b className="font-semibold text-ink">hasta {anio}</b>{anio === primero ? "" : `; ${ha(fila.ha_nuevas)} son de ese año`}.
            </>
          )
        }
        filtrado={anio !== ultimo || !!depto}
        alQuitar={() => {
          setCorriendo(false);
          setAnio(ultimo);
          setDepto(null);
        }}
      />
      <Bloque
        icono="incendios"
        titulo="Cuánto crece cada año"
        pista={`Toca un año y el mapa muestra hasta ahí; el botón de la línea de años, en el mapa, lo reproduce. La primera barra junta todo lo que había hasta ${primero}.`}
        id="m-anios"
      >
        <div className="flex h-28 items-end gap-1.5">
          {datos.anios.map((x) => (
            <button
              key={x.anio}
              type="button"
              onClick={() => {
                setCorriendo(false);
                setAnio(x.anio);
              }}
              aria-label={`${x.anio}: ${ha(x.ha_nuevas)} nuevas`}
              aria-pressed={x.anio === anio}
              title={`${x.anio}: ${ha(x.ha_nuevas)} nuevas`}
              className="group flex h-full min-w-0 flex-1 flex-col justify-end"
            >
              <span
                className={cn("block w-full rounded-t-[3px] transition-colors", x.anio === anio ? "bg-[rgb(var(--nat-oro))]" : x.anio < anio ? "bg-[rgb(var(--nat-oro)/0.45)] group-hover:bg-[rgb(var(--nat-oro)/0.7)]" : "bg-paperDeep group-hover:bg-line")}
                style={{ height: `${Math.max(4, (x.ha_nuevas / maxNuevas) * 100)}%` }}
              />
              <span className={cn("mt-1 block text-center font-mono text-micro tabular-nums", x.anio === anio ? "font-bold text-ink" : "text-mute")}>{String(x.anio).slice(2)}</span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-micro leading-relaxed text-inkSoft">
          En {anio}, el satélite vio <b className="font-semibold text-ink">{ha(fila.ha_nuevas)}</b> {anio === primero ? "de minería, todo lo que ya había hasta entonces" : "nuevas de minería"}.
        </p>
      </Bloque>
      <Bloque icono="lugar" titulo="Por departamento" pista="Toca uno y el mapa va ahí." id="m-dep">
        <div className="-mx-1.5">
          {datos.departamentos.map((d) => (
            <FilaLugar
              key={d.ubigeo}
              titulo={d.nombre}
              cifra={ha(d.ha)}
              barra={d.ha / maxDep}
              tono="oro"
              activa={depto === d.ubigeo}
              onClick={() => irADepto(d.ubigeo)}
            />
          ))}
        </div>
      </Bloque>
      <Aviso titulo="Estar inscrito no es tener permiso para minar en cualquier lugar.">
        Aparte, el proceso de formalización (REINFO, INGEMMET) tiene {formato.format(datos.reinfo.total)} inscripciones vigentes
        {datos.reinfo.actualizado ? ` al ${fechaCorta(datos.reinfo.actualizado)}` : ""}: míralas en{" "}
        <a href={rutaEn(base, "/reinfo?desde=mineria")} className="font-semibold text-granate underline-offset-2 hover:underline">
          la sección del REINFO
        </a>
        .
      </Aviso>
      {datos.financia ? (
        <a href={rutaEn(base, "/aportes?desde=mineria")} className="nat-boton group flex min-h-14 items-center gap-3 rounded-xl border border-line bg-paper px-3.5 py-2.5 hover:border-granate/50">
          <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-granate-50 text-granate">
            <IconoPixel nombre="normas" tamano={18} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-dato font-semibold text-ink">Aportes políticos</span>
            <span className="block text-micro text-inkSoft">
              {formato.format(datos.financia.aportantes)} personas del REINFO aportaron a partidos. Tiene su propia sección.
            </span>
          </span>
          <IconoPixel nombre="flecha" tamano={12} className="shrink-0 text-granate transition-transform group-hover:translate-x-1" />
        </a>
      ) : null}
    </div>
  );

  const cat = datos.catastro;
  const panelCatastro = cat ? (
    <div>
      <div className="-mx-3 mb-2">
        <InterruptorCapa activa={verCatastro} alCambiar={setVerCatastro} color={`rgb(${COLOR_TITULADA.join(" ")})`} nombre="Ver las concesiones en el mapa" texto="Tituladas en amarillo, petitorios en trámite en celeste y extinguidas en gris. Acércate y toca una para ver su estado, quién la pidió y su ficha." />
      </div>
      <p className="text-meta leading-relaxed text-inkSoft">Lo que el Estado ya entregó para minería, según el catastro del INGEMMET. No es lo mismo que la minería que ve el satélite: una concesión es un derecho, no una mina en operación.</p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        {[
          [cat.tituladas, `concesiones tituladas: ${cat.tituladasHa}`],
          [cat.enTramite, `petitorios en trámite: ${cat.enTramiteHa}`],
          [cat.metalicas, "vigentes para minerales metálicos"],
          [cat.noMetalicas, "vigentes para no metálicos"],
        ].map(([v, e]) => (
          <div key={e} className="rounded-xl border border-line bg-paperSoft px-3 py-2.5">
            <p className="font-display text-bloque font-bold leading-none tabular-nums text-ink">{v}</p>
            <p className="mt-1 text-micro leading-snug text-inkSoft">{e}</p>
          </div>
        ))}
      </div>
      <h2 className="mt-4 font-display text-bloque font-bold text-ink">Las 10 regiones con más superficie titulada</h2>
      <div className="mt-2 -mx-3">
        {cat.regiones.slice(0, 10).map((r) => (
          <FilaLugar key={r.ubigeo} titulo={r.nombre} detalle={`${formato.format(r.tituladas)} concesiones tituladas`} cifra={r.haTexto} barra={r.ha / Math.max(1, cat.regiones[0]?.ha ?? 1)} tono="oro" activa={depto === r.ubigeo} onClick={() => irADepto(r.ubigeo)} />
        ))}
      </div>
      <h2 className="mt-5 font-display text-bloque font-bold text-ink">Los 10 distritos con más superficie titulada</h2>
      <p className="mt-1 text-meta leading-relaxed text-inkSoft">Toca uno para abrir su ficha; si el distrito no tiene ficha propia, se abre la de su región.</p>
      <div className="mt-2 -mx-3">
        {cat.distritos.map((d) => (
          <FilaLugar key={d.ubigeo} titulo={d.nombre} detalle={`${d.donde}. ${formato.format(d.tituladas)} concesiones tituladas`} cifra={d.haTexto} barra={d.ha / Math.max(1, cat.distritos[0]?.ha ?? 1)} tono="oro" onClick={() => window.location.assign(rutaEn(base, d.conFicha ? `/distritos/${d.ubigeo}?desde=mineria` : `/regiones/${d.ubigeo.slice(0, 2)}?desde=mineria`))} />
        ))}
      </div>
      <h2 className="mt-5 font-display text-bloque font-bold text-ink">Dentro de áreas protegidas</h2>
      <p className="mt-1 text-meta leading-relaxed text-inkSoft">
        {cat.sobreAreas.concesiones} concesiones tituladas o en trámite caen dentro de {cat.sobreAreas.total} áreas protegidas: {cat.sobreAreas.ha}. Estas son las 10 con más superficie. Toca una para abrir su ficha.
      </p>
      <div className="mt-2 -mx-3">
        {cat.sobreAreas.lista.slice(0, 10).map((a) => (
          <FilaLugar key={a.codigo} titulo={a.nombre} detalle={`${formato.format(a.n)} concesiones, ${a.pct} del área`} cifra={a.haTexto} barra={a.ha / Math.max(1, cat.sobreAreas.lista[0]?.ha ?? 1)} tono="fuego" onClick={() => window.location.assign(rutaEn(base, `/areas-protegidas/${a.codigo}?desde=mineria`))} />
        ))}
      </div>
      <p className="mt-3 rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">
        <b className="font-semibold text-ink">No es por sí sola una falta:</b> la concesión puede ser anterior a la creación del área, y la categoría del área decide qué se permite. Cuenta si al menos la cuarta parte de la concesión, o 100 hectáreas, cae adentro.
      </p>
      <p className="mt-3 rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">
        <b className="font-semibold text-ink">Ojo:</b> una concesión que toca varias regiones se cuenta en cada una y sus hectáreas se reparten en partes iguales, así que la cifra por región es aproximada. Las personas titulares salen con un apellido tapado; las empresas, con su nombre.
      </p>
      <div className="mt-2 flex flex-wrap gap-x-4">
        <a href={rutaEn(base, "/datos/concesiones-mineras-por-distrito")} className="inline-flex min-h-9 items-center gap-1.5 text-micro font-semibold text-granate hover:underline">
          Bajar la tabla por distrito <IconoPixel nombre="flecha" tamano={10} />
        </a>
        <a href={rutaEn(base, "/datos/concesiones-mineras-en-areas-protegidas")} className="inline-flex min-h-9 items-center gap-1.5 text-micro font-semibold text-granate hover:underline">
          Bajar la tabla por área protegida <IconoPixel nombre="flecha" tamano={10} />
        </a>
        <a href={cat.fuente.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center gap-1.5 text-micro font-semibold text-granate hover:underline">
          {cat.fuente.nombre} <IconoPixel nombre="flecha" tamano={10} />
        </a>
      </div>
    </div>
  ) : null;

  const panelHistoria = datos.historia ? (
    <div>
      <p className="text-meta leading-relaxed text-inkSoft">
        El mapa empieza en {primero}. Para mirar más atrás, estas son las hectáreas de minería de cada año desde {datos.historia.anios[0]}, según MapBiomas Perú. Toca un año.
      </p>
<Capturable nombre="mineria-desde-1985" titulo="Hectáreas de minería en el Perú, desde 1985" fuente="Fuente: MapBiomas Perú, Colección 4. Toda la minería que ve el satélite: formal, informal e ilegal.">
        <MineriaHistoria className="mt-3" anios={datos.historia.anios} series={datos.historia.series} desdeMapa={primero} />
      </Capturable>
      <p className="mt-3 rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">
        <b className="font-semibold text-ink">Ojo:</b> {datos.historia.nota} Por eso no coincide con la cifra del mapa, que sólo cuenta la Amazonía.
      </p>
      <a href={datos.historia.fuente.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-9 items-center gap-1.5 text-micro font-semibold text-granate hover:underline">
        {datos.historia.fuente.nombre} <IconoPixel nombre="flecha" tamano={10} />
      </a>
    </div>
  ) : null;

  const lugares = (
    <div>
      <p className="text-meta leading-relaxed text-inkSoft">Los seis lugares con más minería vista por el satélite. Al elegir uno, el mapa va ahí con su imagen de 30 m más clara.</p>
      <div className="mt-3 -mx-3">
        {datos.lugares.map((l, i) => (
          <FilaLugar
            key={i}
            titulo={l.nombre}
            detalle={`${l.donde}. Desde ${l.desde}`}
            cifra={ha(l.ha)}
            barra={l.ha / Math.max(...datos.lugares.map((x) => x.ha))}
            tono="oro"
            activa={lugar === i}
            onClick={() => irALugar(i)}
          />
        ))}
      </div>
    </div>
  );

  const areas = (
    <div>
      <p className="text-meta leading-relaxed text-inkSoft">
        El SERNANP registra {formato.format(datos.sitios.length)} sitios de minería ilegal; {formato.format(dentro)} dentro de áreas protegidas y {formato.format(activos)} activos.
      </p>
      <div className="mt-3 -mx-3">
        {datos.areas.map((a) => (
          <div key={a.codigo}>
            <FilaLugar
              titulo={a.nombre}
              detalle={`${a.activos} activos`}
              cifra={`${a.sitios} sitios`}
              barra={a.sitios / Math.max(...datos.areas.map((x) => x.sitios))}
              tono="fuego"
              activa={area === a.codigo}
              onClick={() => irAArea(a.codigo)}
            />
            {area === a.codigo ? (
              <ul className="mb-2 ml-3 mr-1 mt-1 divide-y divide-line rounded-xl border border-line">
                {/* recorte: los diez primeros; el resto está en el mapa y lo dice la última fila. */}
                {sitiosDeArea.slice(0, 10).map((s, k) => (
                  <li key={k}>
                    <button type="button" onClick={() => irASitio(s)} className="flex w-full items-center gap-2.5 px-3 py-2 text-left hover:bg-paperSoft">
                      <span aria-hidden className={cn("h-2.5 w-2.5 shrink-0 rounded-full", s.estado !== "Activo" && "border border-ink/50 bg-white")} style={s.estado === "Activo" ? { background: ACTIVO } : undefined} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-meta font-semibold text-ink">{s.tipo || "Minería ilegal"}</span>
                        <span className="block truncate text-micro text-inkSoft">
                          {s.estado || "Sin estado"}
                          {s.lugar ? `, ${s.lugar}` : ""}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
                {sitiosDeArea.length > 10 ? <li className="px-3 py-2 text-micro text-inkSoft">Y {sitiosDeArea.length - 10} más en el mapa.</li> : null}
              </ul>
            ) : null}
          </div>
        ))}
      </div>
    </div>
  );

  const panelCapas = (
    <div className="-mx-3 space-y-0.5">
      <InterruptorCapa activa={resaltar} alCambiar={setResaltar} color="rgb(var(--granate))" nombre="Resaltar sobre el fondo" texto="Atenúa la imagen del satélite para que lo pintado encima se note más." />
      <InterruptorCapa
        activa={capas.cicatrices}
        alCambiar={(v) => setCapas((c) => ({ ...c, cicatrices: v }))}
        color={`rgb(${ANTES.join(",")})`}
        nombre="Cicatrices de minería"
        texto="Amazon Mining Watch (Earth Genome), CC BY 4.0. Lo que el satélite ve como suelo removido por minería, año por año."
      />
      <InterruptorCapa
        activa={capas.sitios}
        alCambiar={(v) => setCapas((c) => ({ ...c, sitios: v }))}
        color={ACTIVO}
        nombre="Sitios de minería ilegal"
        texto="SERNANP: los que registra en áreas protegidas y sus alrededores, con su estado."
      />
      <InterruptorCapa activa={verCatastro} alCambiar={setVerCatastro} color={`rgb(${COLOR_TITULADA.join(" ")})`} nombre="Concesiones mineras" texto="INGEMMET: tituladas en amarillo, petitorios en trámite en celeste y extinguidas en gris. Se ven al acercarte." />
      <InterruptorCapa activa={capas.anp} alCambiar={(v) => setCapas((c) => ({ ...c, anp: v }))} color="rgb(120 230 150)" nombre="Áreas protegidas" texto="SERNANP, sólo el borde." />
      <InterruptorCapa
        activa={capas.imagen}
        alCambiar={(v) => setCapas((c) => ({ ...c, imagen: v }))}
        color="rgb(70 110 60)"
        nombre="Imagen de 30 m"
        texto={mostrada ? `NASA HLS del ${fechaCorta(mostrada.fecha)}. Al elegir un año, cambia a la imagen más clara de ese año. Fuera de su franja se ve el mosaico de fondo.` : "NASA HLS. Al elegir un año, cambia a la imagen más clara de ese año."}
      />
    </div>
  );

  const panel = (
    <PanelApp
      criatura="draga"
      icono="mineria"
      titulo="Minería ilegal"
      bajada="El oro que se come la Amazonía, visto por el satélite."
      cifras={[
        { valor: ha(datos.anios[datos.anios.length - 1].ha_acumuladas), etiqueta: "de minería en la Amazonía, legal e ilegal", tono: "oro" },
        { valor: formato.format(dentro), etiqueta: "sitios de minería ilegal en áreas protegidas" },
        { valor: formato.format(activosDentro), etiqueta: "de ellos, activos", tono: "fuego" },
      ]}
      activa={pestana}
      alCambiar={setPestana}
      pestanas={[
        { clave: "resumen", texto: "Resumen", contenido: resumen },
        { clave: "buscar", texto: "Buscar", contenido: <BuscarMineria mb={mb} base={base} /> },
        ...(panelHistoria ? [{ clave: "historia", texto: "Desde 1985", contenido: panelHistoria }] : []),
        { clave: "lugares", texto: "Dónde", contenido: lugares },
        ...(panelCatastro ? [{ clave: "concesiones", texto: "Concesiones", contenido: panelCatastro }] : []),
        { clave: "areas", texto: "Áreas protegidas", contenido: areas },
        { clave: "quien", texto: "Quién responde", contenido: <Responsables lista={RESPONSABLES.mineria} votos={{ href: rutaEn(base, "/normas?ver=votos&desde=mineria"), texto: "Cómo votó el Congreso las tres leyes que alargaron el plazo de la formalización minera" }} /> },
      ]}
      descarga={{ href: rutaEn(base, "/datos/mineria-por-departamento"), texto: "Bajar la minería por región (CSV)" }}
      pie={<>Amazon Mining Watch, SERNANP e INGEMMET. Consultado el {fechaCorta(datos.consultado)}.</>}
    />
  );

  return <Espacio mapa={mapa} capas={panelCapas} mb={mb} panel={panel} />;
}
