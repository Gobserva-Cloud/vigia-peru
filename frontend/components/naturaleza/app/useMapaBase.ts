"use client";

import { useEffect, useState, type RefObject } from "react";
import type * as Leaflet from "leaflet";
import { ultimaClara } from "../fechasSatelite";
import { MOSAICO, PERU, esc, recorte, rgbVar } from "../mapa/capas";
import { guardarUrl, leerUrl } from "./Volver";

/**
 * El mapa base de las apps de Gobserva Naturaleza: Leaflet sobre el mosaico Blue Marble de NASA GIBS (sin huecos), con el
 * zoom arriba a la derecha, la atribución abajo, los paneles «imagen» (la foto de 30 m), «capas» (lo que se dibuja encima)
 * y «puntos», y los bordes de los departamentos (public/peru-departments.json), que además dan la caja de cada uno para
 * llevar el mapa ahí desde el panel. Sólo en el navegador (Leaflet toca `window`).
 */
export interface MapaBase {
  L: typeof Leaflet;
  mapa: Leaflet.Map;
  /** La caja de cada departamento por su código de dos cifras («17»), cuando termina de bajar. */
  departamentos: Map<string, Leaflet.LatLngBounds>;
}

export function useMapaBase(div: RefObject<HTMLDivElement>, opciones?: { encuadre?: Leaflet.LatLngBoundsExpression; maxZoom?: number }): MapaBase | null {
  const [base, setBase] = useState<MapaBase | null>(null);
  useEffect(() => {
    let vivo = true;
    let mapa: Leaflet.Map | null = null;
    (async () => {
      const L = (await import("leaflet")).default;
      if (!vivo || !div.current) return;
      mapa = L.map(div.current, { zoomControl: false, minZoom: 4, maxZoom: opciones?.maxZoom ?? 15, maxBounds: [[-24, -88], [5, -62]], preferCanvas: true });
      mapa.attributionControl.setPrefix(false);
      L.control.zoom({ position: "topright", zoomInTitle: "Acercar", zoomOutTitle: "Alejar" }).addTo(mapa);
      L.tileLayer(MOSAICO, { maxNativeZoom: 8, maxZoom: 15, zIndex: 1, attribution: "Imagen: NASA GIBS" }).addTo(mapa);
      for (const [nombre, z] of [["imagen", 220], ["capas", 300], ["bordes", 350], ["puntos", 450]] as const) {
        mapa.createPane(nombre);
        mapa.getPane(nombre)!.style.zIndex = String(z);
      }
      // La vista guardada en la URL (al volver con «atrás» o por un enlace compartido) manda sobre el encuadre inicial.
      const m0 = (leerUrl("m") ?? "").split(",").map(Number);
      if (m0.length === 3 && m0.every(Number.isFinite)) mapa.setView([m0[1], m0[0]], m0[2]);
      else mapa.fitBounds(opciones?.encuadre ?? PERU);
      let espera = 0;
      mapa.on("moveend", () => {
        window.clearTimeout(espera);
        espera = window.setTimeout(() => {
          if (!mapa) return;
          const c = mapa.getCenter();
          guardarUrl({ m: `${c.lng.toFixed(3)},${c.lat.toFixed(3)},${mapa.getZoom()}` });
        }, 400);
      });
      responder(L, mapa);
      const departamentos = new Map<string, Leaflet.LatLngBounds>();
      const estado: MapaBase = { L, mapa, departamentos };
      setBase(estado);
      // Los bordes de los departamentos, finos y en la tinta del modo; su caja, para volar ahí.
      try {
        const geo = await (await fetch("/peru-departments.json")).json();
        if (!vivo || !mapa) return;
        const [r, g, b] = rgbVar("--ink");
        const capa = L.geoJSON(geo, { pane: "bordes", interactive: false, style: { color: `rgb(${r},${g},${b})`, weight: 0.8, opacity: 0.45, fill: false } }).addTo(mapa);
        capa.eachLayer((l) => {
          const f = (l as Leaflet.GeoJSON & { feature?: GeoJSON.Feature }).feature;
          const codigo = f?.properties?.code as string | undefined;
          if (codigo) departamentos.set(codigo, (l as Leaflet.Polygon).getBounds());
        });
        setBase({ ...estado });
      } catch {
        // Sin bordes también se puede usar.
      }
    })();
    return () => {
      vivo = false;
      mapa?.remove();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return base;
}

/** Lleva el mapa a una caja [oeste, sur, este, norte] o a un punto con su zoom, con un vuelo corto. */
export function volar(
  base: MapaBase | null,
  a: {
    caja?: [number, number, number, number];
    limites?: Leaflet.LatLngBounds;
    punto?: [number, number];
    zoom?: number;
    /** La forma del lugar, para dibujarla un momento: líneas o anillos planos (lon, lat, lon, lat…). */
    lineas?: number[][];
    anillos?: number[][];
  },
) {
  if (!base) return;
  destacar(base, a);
  const quieto = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const op = { duration: quieto ? 0 : 0.8, animate: !quieto };
  if (a.limites) base.mapa.flyToBounds(a.limites, { ...op, padding: [32, 32], maxZoom: a.zoom ?? 11 });
  else if (a.caja) base.mapa.flyToBounds([[a.caja[1], a.caja[0]], [a.caja[3], a.caja[2]]], { ...op, padding: [32, 32], maxZoom: a.zoom ?? 12 });
  else if (a.punto) base.mapa.flyTo([a.punto[1], a.punto[0]], a.zoom ?? 12, op);
  // En el celular el mapa queda arriba: se sube para verlo.
  if (window.innerWidth < 1024) base.mapa.getContainer().scrollIntoView({ behavior: quieto ? "auto" : "smooth", block: "start" });
}

/**
 * «Resaltar»: la imagen de fondo pierde color y brillo para que lo pintado encima (alertas, minería, focos) se note.
 * Lo usan las apps de mapa, cada una con su interruptor.
 */
export function atenuarFondo(base: MapaBase | null, activa: boolean) {
  if (!base) return;
  const filtro = activa ? "saturate(0.55) brightness(0.82)" : "";
  for (const nombre of ["tilePane", "imagen"]) {
    const pane = base.mapa.getPane(nombre);
    if (pane) pane.style.filter = filtro;
  }
}

/**
 * La respuesta visible a «llévame ahí»: un aro que late en el destino y, si se conoce, la forma del lugar dibujada en
 * blanco un momento (un tramo del oleoducto, un lote, una caja). Se borra sola; sólo hay un destello a la vez.
 */
const destellos = new WeakMap<Leaflet.Map, { capa: Leaflet.LayerGroup; reloj: number }>();
export function destacar(base: MapaBase, a: { caja?: [number, number, number, number]; limites?: Leaflet.LatLngBounds; punto?: [number, number]; lineas?: number[][]; anillos?: number[][] }) {
  const { L, mapa } = base;
  const viejo = destellos.get(mapa);
  if (viejo) {
    window.clearTimeout(viejo.reloj);
    viejo.capa.remove();
  }
  const grupo = L.layerGroup();
  const pares = (plano: number[]) => {
    const s: [number, number][] = [];
    for (let i = 0; i < plano.length; i += 2) s.push([plano[i + 1], plano[i]]);
    return s;
  };
  const trazo = { pane: "bordes", color: "rgb(255 255 255)", weight: 4, opacity: 1, fill: false, interactive: false, className: "nat-destello" };
  for (const l of a.lineas ?? []) L.polyline(pares(l), trazo).addTo(grupo);
  for (const an of a.anillos ?? []) L.polygon(pares(an), trazo).addTo(grupo);
  const caja = a.limites ? ([a.limites.getWest(), a.limites.getSouth(), a.limites.getEast(), a.limites.getNorth()] as const) : a.caja;
  if (caja && !a.anillos?.length && !a.lineas?.length) L.rectangle([[caja[1], caja[0]], [caja[3], caja[2]]], { ...trazo, weight: 2.5, dashArray: "6 6" }).addTo(grupo);
  // El aro: en el punto, o en el medio de la forma.
  let centro: [number, number] | null = a.punto ? [a.punto[1], a.punto[0]] : null;
  if (!centro && a.lineas?.[0]?.length) {
    const l = a.lineas[0];
    const k = Math.floor(l.length / 4) * 2;
    centro = [l[k + 1], l[k]];
  }
  if (!centro && caja) centro = [(caja[1] + caja[3]) / 2, (caja[0] + caja[2]) / 2];
  if (centro && !a.anillos?.length) L.marker(centro, { pane: "puntos", interactive: false, keyboard: false, icon: L.divIcon({ className: "nat-pulso", iconSize: [44, 44], iconAnchor: [22, 22], html: "<span></span><span></span>" }) }).addTo(grupo);
  grupo.addTo(mapa);
  // La forma parpadea (el mapa dibuja en lienzo: no hay clase que animar, se cambia su trazo).
  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    let k = 0;
    const late = window.setInterval(() => {
      k++;
      grupo.eachLayer((l) => (l as Leaflet.Path).setStyle?.({ opacity: k % 2 ? 0.25 : 1 }));
      if (k >= 8 || !mapa.hasLayer(grupo)) window.clearInterval(late);
    }, 380);
  }
  destellos.set(mapa, { capa: grupo, reloj: window.setTimeout(() => grupo.remove(), 4200) });
}

/**
 * La leyenda del mapa: abierta en la computadora y cerrada en el celular, donde abierta tapaba el mapa entero
 * (2026-11-29). Nace abierta para que el servidor y el navegador dibujen lo mismo, y se cierra al montar si la pantalla
 * es angosta.
 */
export function useLeyenda(): [boolean, (v: boolean | ((x: boolean) => boolean)) => void] {
  const [abierta, setAbierta] = useState(true);
  useEffect(() => {
    if (window.innerWidth < 1024) setAbierta(false);
  }, []);
  return [abierta, setAbierta];
}

/**
 * Que el mapa responda (2026-11-29, el usuario: «no hay feedback visual para nada, no se colorea, no se delimita»):
 *   al pasar el cursor por algo que se puede tocar (un polígono, un punto), se ilumina: más trazo y más relleno;
 *   al tocarlo (cuando abre su ventana), queda delimitado en blanco, con un aro en el punto, hasta que la ventana se cierra.
 * Se engancha una sola vez a cada capa cuando entra al mapa, así vale para todas las apps sin tocarlas.
 */
export function responder(L: typeof Leaflet, mapa: Leaflet.Map) {
  type Forma = Leaflet.Path & { _natListo?: boolean; _containsPoint?: (p: Leaflet.Point) => boolean; getLatLngs?: () => unknown; getLatLng?: () => Leaflet.LatLng; getRadius?: () => number; getBounds?: () => Leaflet.LatLngBounds };
  let elegida: Leaflet.LayerGroup | null = null;

  /**
   * Qué hay bajo un punto del mapa, mirando TODAS las capas. Hace falta porque el mapa dibuja en varios lienzos apilados
   * (uno por plano) y el de arriba se queda con los clics aunque ahí esté vacío: los lotes, las concesiones o las reservas,
   * que van debajo, no respondían. Gana lo del plano más alto y, a igual plano, lo más chico (un punto sobre un polígono).
   */
  const golpe = (punto: Leaflet.Point): Forma | null => {
    let mejor: Forma | null = null;
    let nota = -Infinity;
    mapa.eachLayer((l) => {
      const c = l as Forma;
      if (typeof c._containsPoint !== "function" || typeof c.setStyle !== "function" || c.options.interactive === false) return;
      let adentro = false;
      try {
        adentro = c._containsPoint(punto);
      } catch {
        adentro = false;
      }
      if (!adentro) return;
      const plano = Number(mapa.getPane(c.options.pane ?? "overlayPane")?.style.zIndex || 400);
      const b = c.getBounds?.();
      const tamano = b ? Math.abs(b.getEast() - b.getWest()) + Math.abs(b.getNorth() - b.getSouth()) : 0;
      const n = plano * 1000 - tamano;
      if (n > nota) {
        nota = n;
        mejor = c;
      }
    });
    return mejor;
  };

  // Al pasar el cursor: lo que hay debajo se ilumina y el cursor cambia a mano.
  let sobre: Forma | null = null;
  let antes: { weight?: number; fillOpacity?: number } | null = null;
  let ultimo = 0;
  const soltar = () => {
    if (sobre && antes && mapa.hasLayer(sobre)) sobre.setStyle(antes);
    sobre = null;
    antes = null;
  };
  mapa.on("mousemove", (e) => {
    const ahora = Date.now();
    if (ahora - ultimo < 60) return;
    ultimo = ahora;
    const c = golpe(e.layerPoint);
    if (c === sobre) return;
    soltar();
    mapa.getContainer().style.cursor = c ? "pointer" : "";
    if (!c) return;
    sobre = c;
    antes = { weight: c.options.weight, fillOpacity: c.options.fillOpacity };
    c.setStyle({ weight: (c.options.weight ?? 1) + 2, fillOpacity: Math.min(0.85, (c.options.fillOpacity ?? 0.2) + 0.25) });
  });
  mapa.on("mouseout", soltar);
  mapa.on("zoomstart", soltar);

  // Al hacer clic: si el lienzo de arriba no encontró nada, se le entrega el clic a lo que de verdad está debajo.
  let atendido = false;
  mapa.on("layeradd", (e) => {
    const c = e.layer as Forma;
    if (c._natListo || typeof c.setStyle !== "function" || c.options.interactive === false) return;
    c._natListo = true;
    c.on("click", () => {
      atendido = true;
    });
  });
  mapa.on("click", (e) => {
    if (atendido) {
      atendido = false;
      return;
    }
    const c = golpe(e.layerPoint);
    if (!c) return;
    c.fire("click", { latlng: e.latlng, layerPoint: e.layerPoint, containerPoint: e.containerPoint, originalEvent: e.originalEvent, target: c });
    atendido = false;
    if (c.getPopup() && !c.isPopupOpen()) c.openPopup(e.latlng);
  });
  mapa.on("popupopen", (e) => {
    elegida?.remove();
    elegida = L.layerGroup();
    const origen = (e.popup as Leaflet.Popup & { _source?: Forma })._source;
    const trazo = { pane: "bordes", color: "rgb(255 255 255)", weight: 3.5, opacity: 1, fill: false, interactive: false };
    if (origen?.getLatLngs) {
      const puntos = origen.getLatLngs() as Leaflet.LatLngExpression[];
      (origen instanceof L.Polygon ? L.polygon(puntos, trazo) : L.polyline(puntos, trazo)).addTo(elegida);
    } else if (origen?.getLatLng && origen.getRadius) {
      L.circleMarker(origen.getLatLng(), { ...trazo, pane: "puntos", radius: origen.getRadius() + 5 }).addTo(elegida);
    }
    // El hueco de la imagen de satélite (capas.ts, huecoImagen): se llena una vez, con la de 30 m más clara.
    const hueco = e.popup.getElement()?.querySelector<HTMLElement>("[data-imagen-de]");
    if (hueco && !hueco.dataset.lista) {
      hueco.dataset.lista = "1";
      const [lon, lat] = (hueco.dataset.imagenDe ?? "").split(",").map(Number);
      const titulo = hueco.dataset.titulo ?? "Imagen de satélite";
      const ayer = new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10);
      ultimaClara(lon, lat, ayer, new AbortController().signal)
        .then((x) => {
          // La ventana pudo redibujarse mientras se buscaba: se llena el hueco que esté a la vista.
          const vivo = e.popup.getElement()?.querySelector<HTMLElement>("[data-imagen-de]") ?? hueco;
          vivo.dataset.lista = "1";
          vivo.innerHTML = x
            ? `${recorte((z, tx, ty) => `https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/HLS_${x.sensor}_Nadir_BRDF_Adjusted_Reflectance/default/${x.fecha}/GoogleMapsCompatible_Level12/${z}/${ty}/${tx}.png`, lon, lat, 11, 260, 150, { titulo: `${titulo}: imagen del ${x.fecha.split("-").reverse().join("/")}`, zmax: 12 })}<p class="nat-popup-pie">Imagen del ${esc(x.fecha.split("-").reverse().join("/"))}, unos 20 km de ancho (NASA, 30 m). Tócala para ampliarla.</p>`
            : `<p class="nat-popup-pie">No hay una imagen de 30 m despejada de este punto en los últimos meses (nubes).</p>`;
        })
        .catch(() => {
          hueco.innerHTML = `<p class="nat-popup-pie">No se pudo cargar la imagen de satélite.</p>`;
        });
    }
    const donde = e.popup.getLatLng();
    if (donde) L.marker(donde, { pane: "puntos", interactive: false, keyboard: false, icon: L.divIcon({ className: "nat-pulso", iconSize: [44, 44], iconAnchor: [22, 22], html: "<span></span><span></span>" }) }).addTo(elegida);
    elegida.addTo(mapa);
  });
  mapa.on("popupclose", () => {
    elegida?.remove();
    elegida = null;
  });
}
