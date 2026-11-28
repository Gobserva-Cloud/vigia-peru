"use client";

import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { rutaEn } from "@/lib/gobserva";
import { RESPONSABLES } from "@/lib/naturaleza-responsables";
import { cn } from "@/lib/utils";
import { Responsables } from "./Responsables";
import { ultimaClara, type Sensor } from "../fechasSatelite";
import { IconoPixel } from "../IconoPixel";
import { SERNANP, SERNANP_BORDES, capaArcgis, capaDecodificada, esc } from "../mapa/capas";
import { Espacio, FilaLugar, InterruptorCapa, PanelApp } from "./Espacio";
import { useMapaBase, volar } from "./useMapaBase";
import { guardarUrl, leerUrl } from "./Volver";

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
  anios: { anio: number; ha_nuevas: number; ha_acumuladas: number }[];
  departamentos: { ubigeo: string; nombre: string; ha: number }[];
  lugares: { nombre: string; donde: string; centro: [number, number]; ha: number; desde: number; imagen: { fecha: string; sensor: string } | null }[];
  areas: { codigo: string; nombre: string; sitios: number; activos: number; caja: [number, number, number, number] | null }[];
  sitios: { lon: number; lat: number; area: string | null; nombreArea: string | null; tipo: string; estado: string; lugar: string | null }[];
  reinfo: { total: number; actualizado: string | null };
  /** Aportes a la política: personas del REINFO que aportaron a organizaciones políticas (ONPE). Sólo totales. */
  financia: {
    inscritos: number;
    aportantes: number;
    aportes: number;
    monto: number;
    consultado: string;
    minimo: number;
    total: number;
    procesos: string[];
    organizaciones: { nombre: string; procesos: string[]; aportantes: number; monto: number }[];
    otras: { organizaciones: number; monto: number };
    departamentos: { nombre: string; aportantes: number; monto: number }[];
    fuentes: { nombre: string; url: string }[];
  } | null;
  consultado: string;
}

const soles = new Intl.NumberFormat("es-PE", { style: "currency", currency: "PEN", maximumFractionDigits: 0 });
const TIPO_PROCESO: Record<string, string> = { EG: "Generales", ERM: "Regionales y municipales", ECE: "Congresales 2020", EMC: "Municipales complementarias", IFA: "Informe anual" };
/** «EG2021» → «Generales 2021», «IFA2022» → «Informe anual 2022». */
const proceso = (codigo: string) => {
  const m = /^([A-Z]+)(\d{4})$/.exec(codigo);
  if (!m) return codigo;
  return m[1] === "ECE" ? TIPO_PROCESO.ECE : `${TIPO_PROCESO[m[1]] ?? m[1]} ${m[2]}`;
};

const formato = new Intl.NumberFormat("es-PE");
const ha = (n: number) => `${formato.format(Math.round(n))} ha`;
const MESES = ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "set.", "oct.", "nov.", "dic."];
const fechaCorta = (iso: string) => {
  const [a, m, d] = iso.split("-").map(Number);
  return `${d} ${MESES[m - 1]} ${a}`;
};

export default function AppMineria({ datos, base }: { datos: DatosMineria; base: string }) {
  const div = useRef<HTMLDivElement>(null);
  const mb = useMapaBase(div, { encuadre: [[-13.6, -71.6], [-12.2, -68.9]], maxZoom: 16 });
  const primero = datos.anios[0].anio;
  const ultimo = datos.anios[datos.anios.length - 1].anio;
  const [anio, setAnio] = useState(ultimo);
  const [corriendo, setCorriendo] = useState(false);
  const [capas, setCapas] = useState({ cicatrices: true, sitios: true, anp: true, imagen: true });
  const [pestana, setPestana] = useState("resumen");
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
            `<p class="nat-popup-t">${esc(s.tipo || "Minería ilegal")}</p><p class="nat-popup-d">${esc(s.estado || "Sin estado")}${s.nombreArea ? ` en ${esc(s.nombreArea)}` : ""}</p>${s.lugar ? `<p class="nat-popup-d">${esc(s.lugar)}</p>` : ""}<p class="nat-popup-d nat-popup-m">SERNANP</p>`,
            { className: "nat-popup" },
          )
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

  const resumen = (
    <div className="space-y-6">
      <section aria-labelledby="m-anios">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="m-anios" className="font-display text-bloque font-bold text-ink">
            Cuánto crece cada año
          </h2>
          <span className="text-micro text-inkSoft">toca un año</span>
        </div>
        <p className="mt-1 text-micro text-inkSoft">La primera barra junta todo lo que había hasta {primero}.</p>
        <div className="mt-3 flex h-28 items-end gap-1.5">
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
        <p className="mt-3 text-meta leading-relaxed text-inkSoft">
          En {anio}, el satélite vio <b className="font-semibold text-ink">{ha(fila.ha_nuevas)}</b> {anio === primero ? "de minería, todo lo que ya había hasta entonces" : "nuevas de minería"}; en total, {ha(fila.ha_acumuladas)} hasta ese año.
        </p>
      </section>
      <section aria-labelledby="m-dep">
        <h2 id="m-dep" className="font-display text-bloque font-bold text-ink">
          Por departamento
        </h2>
        <div className="mt-2 -mx-3">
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
      </section>
      <p className="rounded-xl bg-paperSoft p-3 text-meta leading-relaxed text-inkSoft">
        Aparte, {formato.format(datos.reinfo.total)} mineros están inscritos en el proceso de formalización (REINFO, INGEMMET)
        {datos.reinfo.actualizado ? ` al ${fechaCorta(datos.reinfo.actualizado)}` : ""}. Estar inscrito no es tener permiso para minar en cualquier lugar.
      </p>
    </div>
  );

  const f = datos.financia;
  const financia = f ? (
    <div className="space-y-4">
      <p className="text-meta leading-relaxed text-inkSoft">
        ¿Los mineros en formalización aportan a las campañas? Cruzamos el REINFO con los aportes que los partidos declaran a la ONPE. La respuesta corta: en lo declarado, muy poco.
      </p>
      <dl className="grid grid-cols-2 gap-2">
        {[
          [formato.format(f.aportantes), `de ${formato.format(f.inscritos)} personas del REINFO aportaron`],
          [soles.format(f.monto), `en ${formato.format(f.aportes)} aportes declarados`],
          [formato.format(f.total), "organizaciones políticas los recibieron"],
          [`${((f.aportantes / Math.max(1, f.inscritos)) * 100).toLocaleString("es-PE", { maximumFractionDigits: 2 })} %`, "de los inscritos figura como aportante"],
        ].map(([valor, etiqueta]) => (
          <div key={etiqueta} className="rounded-xl border border-line bg-paperSoft px-3 py-2.5">
            <dd className="font-display text-bloque font-bold leading-none tabular-nums text-ink">{valor}</dd>
            <dt className="mt-1 text-micro leading-snug text-inkSoft">{etiqueta}</dt>
          </div>
        ))}
      </dl>
      <section aria-labelledby="m-fin-org">
        <h2 id="m-fin-org" className="font-display text-bloque font-bold text-ink">
          A quién aportaron
        </h2>
        <p className="mt-1 text-micro leading-relaxed text-inkSoft">Sólo se nombran las organizaciones con {f.minimo} aportantes o más.</p>
        <ul className="mt-2 divide-y divide-paperDeep">
          {f.organizaciones.map((o) => (
            <li key={o.nombre} className="flex items-start gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block text-dato font-semibold text-ink [overflow-wrap:anywhere]">{o.nombre}</span>
                <span className="block text-micro text-inkSoft">
                  {o.aportantes} aportantes. {o.procesos.map(proceso).join(", ")}
                </span>
              </span>
              <span className="shrink-0 text-dato font-semibold tabular-nums text-ink">{soles.format(o.monto)}</span>
            </li>
          ))}
          {f.otras.organizaciones ? (
            <li className="flex items-start gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block text-dato font-semibold text-ink">Otras {formato.format(f.otras.organizaciones)} organizaciones</span>
                <span className="block text-micro text-inkSoft">Con uno o dos aportantes cada una: van juntas para no señalar a nadie.</span>
              </span>
              <span className="shrink-0 text-dato font-semibold tabular-nums text-ink">{soles.format(f.otras.monto)}</span>
            </li>
          ) : null}
        </ul>
      </section>
      {f.departamentos.length ? (
        <section aria-labelledby="m-fin-dep">
          <h2 id="m-fin-dep" className="font-display text-bloque font-bold text-ink">
            De dónde son
          </h2>
          <p className="mt-1 text-micro leading-relaxed text-inkSoft">El departamento donde cada uno tiene su inscripción minera.</p>
          <ul className="mt-2 space-y-2">
            {f.departamentos.map((d) => (
              <li key={d.nombre}>
                <div className="flex items-baseline justify-between gap-3 text-meta">
                  <span className="font-semibold text-ink">{d.nombre}</span>
                  <span className="shrink-0 tabular-nums text-inkSoft">
                    {d.aportantes} aportantes, {soles.format(d.monto)}
                  </span>
                </div>
                <span aria-hidden className="mt-1 block h-2 overflow-hidden rounded-sm bg-paperDeep">
                  <span className="block h-full bg-[rgb(var(--nat-oro))]" style={{ width: `${(d.aportantes / Math.max(1, ...f.departamentos.map((x) => x.aportantes))) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <a href={rutaEn(base, "/aportes?desde=mineria")} className="nat-boton flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line bg-paper px-4 text-dato font-semibold text-ink hover:border-granate">
        La página completa de aportes <IconoPixel nombre="flecha" tamano={11} className="text-granate" />
      </a>
      <div className="rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">
        <p>
          <b className="font-semibold text-ink">Cómo leerlo.</b> Estar en el REINFO es estar en formalización: no prueba minería ilegal, y aportar a un partido es legal. El cruce sólo ve lo que
          los partidos declararon a la ONPE ({f.procesos.map(proceso).join(", ")}); el dinero que no se declara no aparece aquí, y tampoco los aportes de empresas.
        </p>
        <p className="mt-1.5">
          No mostramos nombres. Un mismo aporte declarado en la campaña y en el informe anual se cuenta una vez. Datos al {fechaCorta(f.consultado)}.
        </p>
        <p className="mt-1.5">
          Fuentes:{" "}
          {f.fuentes.map((x, i) => (
            <span key={x.url}>
              {i ? "; " : ""}
              <a href={x.url} target="_blank" rel="noreferrer" className="font-semibold text-granate hover:underline">
                {x.nombre}
              </a>
            </span>
          ))}
          .
        </p>
      </div>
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
      icono="mineria"
      titulo="Minería ilegal"
      bajada="El oro que se come la Amazonía, visto por el satélite."
      cifras={[
        { valor: ha(datos.anios[datos.anios.length - 1].ha_acumuladas), etiqueta: "de minería en la Amazonía", tono: "oro" },
        { valor: formato.format(dentro), etiqueta: "sitios ilegales en áreas protegidas" },
        { valor: formato.format(activos), etiqueta: "de ellos, activos", tono: "fuego" },
      ]}
      activa={pestana}
      alCambiar={setPestana}
      pestanas={[
        { clave: "resumen", texto: "Resumen", contenido: resumen },
        { clave: "lugares", texto: "Dónde", contenido: lugares },
        { clave: "areas", texto: "Áreas protegidas", contenido: areas },
        { clave: "capas", texto: "Capas", contenido: panelCapas },
        ...(financia ? [{ clave: "aportes", texto: "Aportes", contenido: financia }] : []),
        { clave: "quien", texto: "Quién responde", contenido: <Responsables lista={RESPONSABLES.mineria} votos={{ href: rutaEn(base, "/normas?ver=votos&desde=mineria"), texto: "Cómo votó el Congreso las tres leyes que alargaron el plazo de la formalización minera" }} /> },
      ]}
      pie={<>Amazon Mining Watch, SERNANP e INGEMMET. Consultado el {fechaCorta(datos.consultado)}.</>}
    />
  );

  return <Espacio mapa={mapa} panel={panel} />;
}
