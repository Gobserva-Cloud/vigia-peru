"use client";

import { useEffect, useState, type RefObject } from "react";
import type * as Leaflet from "leaflet";
import { MOSAICO, PERU, rgbVar } from "../mapa/capas";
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
export function volar(base: MapaBase | null, a: { caja?: [number, number, number, number]; limites?: Leaflet.LatLngBounds; punto?: [number, number]; zoom?: number }) {
  if (!base) return;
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
