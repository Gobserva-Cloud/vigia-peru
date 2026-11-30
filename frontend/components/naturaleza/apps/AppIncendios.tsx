"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import { rutaEn } from "@/lib/gobserva";
import { RESPONSABLES } from "@/lib/naturaleza/responsables";
import { cn } from "@/lib/utils";
import { Responsables } from "../piezas/Responsables";
import { IconoPixel } from "../pixel/IconoPixel";
import { Capturable } from "../piezas/Capturable";
import { GIBS } from "../satelite/fechasSatelite";
import { SERNANP, SERNANP_BORDES, capaArcgis, rgbVar, esc, recorte } from "../mapa/capas";
import { Aviso, Bloque, CifraViva, Segmentos } from "../piezas/Bloques";
import { Espacio, FilaLugar, InterruptorCapa, PanelApp } from "./Espacio";
import { HistoriaFocos, type SerieFocos } from "./HistoriaFocos";
import { atenuarFondo, useMapaBase, volar } from "./useMapaBase";

/**
 * La app de incendios de Gobserva Naturaleza (2026-11-27, el usuario: «que se note tipo app»). El mapa:
 *   Focos     Los focos de calor VIIRS de NASA FIRMS de los últimos 7 días, en círculos sobre canvas: el tamaño es la
 *             potencia (FRP) y el color la antigüedad (las últimas 24 h brillantes; uno a dos días, el fuego; más viejos,
 *             apagados). Se filtran por ventana (24 h o 7 días), por confianza, por día y sólo dentro de áreas protegidas.
 *             Tocar un foco dice cuándo, qué satélite, con qué confianza y potencia, y dónde cae.
 *   Límites   Las áreas protegidas (SERNANP), sólo el borde.
 *   Imagen    La imagen VIIRS de ayer de NASA GIBS (375 m), para ver el humo.
 * El panel: por región, por área protegida, los más intensos, por día y las capas.
 */

/** Un foco: lat, lon, potencia (MW), antigüedad (0: últimas 24 h; 1: uno a dos días; 2: más), confianza (0 baja, 1 nominal,
 *  2 alta), satélite, departamento, área protegida, el día (índice en `dias`) y la hora. */
export type FocoApp = [number, number, number, 0 | 1 | 2, 0 | 1 | 2, string, string | null, string | null, number, string];

export interface DatosIncendios {
  /** Los focos de cada año desde 2012 (un solo sensor), para la pestaña «Años». */
  historia?: { anios: number[]; series: SerieFocos[]; porMes: number[][]; ultimoParcial?: string; nota: string; fuente: { nombre: string; url: string } };
  focos: FocoApp[];
  dias: { fecha: string; corto: string; largo: string; n: number }[];
  departamentos: { ubigeo: string; nombre: string; n: number }[];
  areas: { codigo: string; nombre: string; n: number; caja: [number, number, number, number] | null }[];
  nombresDep: Record<string, string>;
  nombresAnp: Record<string, string>;
  total24: number;
  total7: number;
  dentro: number;
  ultimo: string;
  nota: string;
  ayer: string;
  ayerTexto: string;
  consultado: string;
  fuente: { nombre: string; url: string };
  historico: { nombre: string; url: string } | null;
}

const formato = new Intl.NumberFormat("es-PE");
const CONFIANZA = ["baja", "nominal", "alta"];
/** Las últimas 24 h, en amarillo fuego (se lee sobre la imagen de día y de noche). */
const RECIENTE: [number, number, number] = [255, 214, 74];

/** El radio por la potencia y el zoom: a escala de país, chicos (si no, cientos de focos se vuelven una mancha). */
function radio(frp: number, zoom: number): number {
  const escala = zoom <= 5 ? 0.45 : zoom === 6 ? 0.6 : zoom === 7 ? 0.8 : 1;
  return Math.max(2, Math.min(13, 2.6 + Math.sqrt(frp) * 0.85) * escala);
}

export default function AppIncendios({ datos, base }: { datos: DatosIncendios; base: string }) {
  const div = useRef<HTMLDivElement>(null);
  const mb = useMapaBase(div, { maxZoom: 13 });
  const [ventana, setVentana] = useState<"24h" | "7d">("7d");
  const [sinBaja, setSinBaja] = useState(false);
  const [soloAnp, setSoloAnp] = useState(false);
  const [dia, setDia] = useState<number | null>(null);
  const [capas, setCapas] = useState({ focos: true, anp: true, viirs: false });
  // «Resaltar»: atenúa la imagen de fondo para que lo pintado encima se note.
  const [resaltar, setResaltar] = useState(true);
  useEffect(() => atenuarFondo(mb, resaltar), [mb, resaltar]);
  const [pestana, setPestana] = useState("regiones");
  const [depto, setDepto] = useState<string | null>(null);
  const [area, setArea] = useState<string | null>(null);
  const [todasDep, setTodasDep] = useState(false);
  const [todasAnp, setTodasAnp] = useState(false);
  const [controlesAbiertos, setControlesAbiertos] = useState(false);
  const capasRef = useRef<Partial<Record<"focos" | "anp" | "viirs", Leaflet.Layer>>>({});

  useEffect(() => {
    if (window.innerWidth >= 640) setControlesAbiertos(true);
  }, []);

  const visibles = useMemo(
    () =>
      datos.focos.filter((f) => {
        if (dia != null) {
          if (f[8] !== dia) return false;
        } else if (ventana === "24h" && f[3] !== 0) return false;
        if (sinBaja && f[4] === 0) return false;
        if (soloAnp && !f[7]) return false;
        return true;
      }),
    [datos.focos, ventana, sinBaja, soloAnp, dia],
  );
  const intensos = useMemo(() => [...datos.focos].sort((a, b) => b[2] - a[2]).slice(0, 10), [datos.focos]);
  const maxFrp = intensos[0]?.[2] ?? 1;
  const maxDep = Math.max(1, ...datos.departamentos.map((d) => d.n));
  const maxAnp = Math.max(1, ...datos.areas.map((d) => d.n));
  const maxDia = Math.max(1, ...datos.dias.map((d) => d.n));
  const porConfianza = useMemo(() => {
    const n = [0, 0, 0];
    for (const f of datos.focos) n[f[4]]++;
    return n;
  }, [datos.focos]);
  const filtros = (ventana === "24h" && dia == null ? 1 : 0) + (sinBaja ? 1 : 0) + (soloAnp ? 1 : 0) + (dia != null ? 1 : 0);

  const contenido = (f: FocoApp) => {
    const [lat, lon, frp, , conf, sat, dep, anp, d, hora] = f;
    const dondeAnp = anp ? datos.nombresAnp[anp] ?? anp : null;
    return `<div class="nat-popup-t">${dondeAnp ? "Foco de calor en un área protegida" : "Foco de calor"}</div><div class="nat-popup-d">${esc(datos.dias[d]?.largo ?? "")}, ${esc(hora)} (hora de Lima)</div>${datos.dias[d]?.fecha ? `${recorte((z, x, y) => `${GIBS}/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/${datos.dias[d].fecha}/GoogleMapsCompatible_Level9/${z}/${y}/${x}.jpg`, lon, lat, 8, 260, 150, { titulo: `Foco de calor: la imagen del ${datos.dias[d].largo}`, zmax: 9 })}<p class="nat-popup-pie">La imagen de ese día, unos 80 km de ancho (NASA, VIIRS). El humo se ve gris azulado. En negro: el satélite aún no publica esa pasada.</p>` : ""}<div class="nat-popup-d">Satélite ${esc(sat)}, confianza ${CONFIANZA[conf]}</div><div class="nat-popup-d">Potencia: <b>${formato.format(frp)} MW</b></div><div class="nat-popup-d">${esc(dep ? datos.nombresDep[dep] ?? dep : "Sin departamento")}${dondeAnp ? `, dentro de ${esc(dondeAnp)}` : ""}</div><div class="nat-popup-d nat-popup-m">${lat.toFixed(4)}, ${lon.toFixed(4)}</div><a class="nat-popup-a" href="${rutaEn(base, `/satelite?c=${lon.toFixed(4)},${lat.toFixed(4)},12&capa=focos&desde=incendios`)}">Ver en el visor satelital</a>`;
  };

  // Los focos, en canvas: se rehacen al cambiar los filtros.
  useEffect(() => {
    if (!mb) return;
    const { L, mapa } = mb;
    capasRef.current.focos?.remove();
    delete capasRef.current.focos;
    if (!capas.focos) return;
    const [r, g, b] = rgbVar("--nat-fuego");
    const lienzo = L.canvas({ padding: 0.3, pane: "puntos" });
    const grupo = L.layerGroup([], { attribution: "Focos: NASA FIRMS (VIIRS)" });
    const circulos: [Leaflet.CircleMarker, number][] = [];
    const z0 = mapa.getZoom();
    // Los viejos primero: los recientes quedan encima.
    const orden = [...visibles].sort((a, b2) => b2[3] - a[3] || a[2] - b2[2]);
    for (const f of orden) {
      const edad = f[3];
      const color = edad === 0 ? `rgb(${RECIENTE.join(",")})` : `rgb(${r},${g},${b})`;
      L.circleMarker([f[0], f[1]], {
        renderer: lienzo,
        pane: "puntos",
        radius: radio(f[2], z0),
        color: edad === 0 ? "#ffffff" : `rgb(${r},${g},${b})`,
        weight: edad === 0 ? 1.5 : 0.6,
        opacity: edad === 2 ? 0.5 : 0.95,
        fillColor: color,
        fillOpacity: edad === 0 ? 0.95 : edad === 1 ? 0.78 : 0.38,
      })
        .bindPopup(() => contenido(f), { className: "nat-popup", maxWidth: 290, minWidth: 262 })
        .addTo(grupo);
      circulos.push([grupo.getLayers()[grupo.getLayers().length - 1] as Leaflet.CircleMarker, f[2]]);
    }
    grupo.addTo(mapa);
    capasRef.current.focos = grupo;
    const alZoom = () => {
      const z = mapa.getZoom();
      for (const [c, frp] of circulos) c.setRadius(radio(frp, z));
    };
    mapa.on("zoomend", alZoom);
    return () => {
      mapa.off("zoomend", alZoom);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mb, visibles, capas.focos]);

  // Los límites de las áreas protegidas y la imagen de ayer.
  useEffect(() => {
    if (!mb) return;
    const { L, mapa } = mb;
    const poner = (clave: "anp" | "viirs", activa: boolean, crear: () => Leaflet.Layer) => {
      const ya = capasRef.current[clave];
      if (activa && !ya) capasRef.current[clave] = crear().addTo(mapa);
      if (!activa && ya) {
        ya.remove();
        delete capasRef.current[clave];
      }
    };
    poner("anp", capas.anp, () => capaArcgis(L, SERNANP, SERNANP_BORDES, { pane: "bordes", maxZoom: 13, opacity: 0.9, attribution: "Áreas protegidas: SERNANP" }));
    poner("viirs", capas.viirs, () =>
      L.tileLayer(`${GIBS}/VIIRS_NOAA20_CorrectedReflectance_TrueColor/default/${datos.ayer}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`, {
        pane: "imagen",
        maxNativeZoom: 9,
        maxZoom: 13,
        attribution: "Imagen de ayer: NASA GIBS (VIIRS)",
      }),
    );
  }, [mb, capas.anp, capas.viirs, datos.ayer]);

  const abrir = (f: FocoApp) => {
    volar(mb, { punto: [f[1], f[0]], zoom: 11 });
    window.setTimeout(() => {
      if (!mb) return;
      mb.L.popup({ className: "nat-popup" }).setLatLng([f[0], f[1]]).setContent(contenido(f)).openOn(mb.mapa);
    }, 900);
  };
  const irADepto = (ubigeo: string) => {
    setDepto(ubigeo);
    setArea(null);
    const lim = mb?.departamentos.get(ubigeo);
    if (lim) volar(mb, { limites: lim, zoom: 9 });
  };
  const irAArea = (a: DatosIncendios["areas"][number]) => {
    setArea(a.codigo);
    setDepto(null);
    if (a.caja) volar(mb, { caja: a.caja, zoom: 11 });
  };

  const segmento = (activo: boolean) =>
    cn("min-h-9 flex-1 rounded-lg px-2.5 text-micro font-semibold transition-colors duration-rapido", activo ? "bg-ink text-paper" : "text-inkSoft hover:bg-paperSoft hover:text-ink");

  const mapa = (
    <div className="nat-visor nat-app-mapa absolute inset-0 scroll-mt-16">
      <div ref={div} className="absolute inset-0" role="region" aria-label="Mapa de los focos de calor de los últimos 7 días en el Perú" />
      {!mb && <div aria-hidden className="absolute inset-0 animate-pulse bg-paperDeep" />}
      {/* Filtros y leyenda, arriba a la izquierda (plegados en el celular). */}
      <div
        className="nat-app-ctrl group pointer-events-auto absolute left-3 top-3 z-[500] w-[16.5rem] max-w-[calc(100%-5rem)] rounded-xl"
      >
        <button type="button" aria-expanded={controlesAbiertos} onClick={() => setControlesAbiertos((v) => !v)} className="flex min-h-10 w-full items-center gap-2 px-3 text-micro font-semibold text-ink">
          <IconoPixel nombre="incendios" tamano={12} className="text-[rgb(var(--nat-fuego))]" /> Filtros y leyenda
          {filtros ? <span className="rounded-md bg-granate px-1.5 py-0.5 font-mono text-micro text-paper">{filtros}</span> : null}
          <span aria-hidden className={cn("ml-auto text-mute transition-transform", controlesAbiertos && "rotate-180")}>▾</span>
        </button>
        <div className={cn("space-y-3 px-3 pb-3", !controlesAbiertos && "hidden")}>
          <div role="group" aria-label="Ventana de tiempo" className="flex gap-1 rounded-xl bg-paperSoft p-1">
            <button type="button" aria-pressed={ventana === "24h" && dia == null} onClick={() => {
                setVentana("24h");
                setDia(null);
              }} className={segmento(ventana === "24h" && dia == null)}>
              24 horas
            </button>
            <button type="button" aria-pressed={ventana === "7d" && dia == null} onClick={() => {
                setVentana("7d");
                setDia(null);
              }} className={segmento(ventana === "7d" && dia == null)}>
              7 días
            </button>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-micro text-ink">
            <input type="checkbox" checked={sinBaja} onChange={(e) => setSinBaja(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--granate))]" />
            Ocultar los de confianza baja
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-micro text-ink">
            <input type="checkbox" checked={soloAnp} onChange={(e) => setSoloAnp(e.target.checked)} className="h-4 w-4 accent-[rgb(var(--granate))]" />
            Sólo dentro de áreas protegidas
          </label>
          <ul className="space-y-1.5 border-t border-line pt-2.5 text-micro text-ink">
            <li className="flex items-center gap-2">
              <span aria-hidden className="h-3 w-3 shrink-0 rounded-full border border-white" style={{ background: `rgb(${RECIENTE.join(",")})` }} /> Últimas 24 horas
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="h-3 w-3 shrink-0 rounded-full" style={{ background: "rgb(var(--nat-fuego) / 0.8)" }} /> Hace uno o dos días
            </li>
            <li className="flex items-center gap-2">
              <span aria-hidden className="h-3 w-3 shrink-0 rounded-full" style={{ background: "rgb(var(--nat-fuego) / 0.38)" }} /> Más antiguos
            </li>
            <li className="flex items-center gap-2 text-inkSoft">
              <span aria-hidden className="flex w-3 shrink-0 items-end justify-center gap-px">
                <span className="h-1.5 w-1.5 rounded-full bg-inkSoft" />
              </span>
              Más grande, más potente (FRP)
            </li>
          </ul>
        </div>
      </div>
      {/* Los días, abajo. */}
      <div className="pointer-events-none absolute inset-x-3 bottom-7 z-[500] flex justify-center">
        <div className="nat-app-ctrl pointer-events-auto flex max-w-full items-center gap-1 rounded-2xl p-1.5">
          <div role="group" aria-label="Día" className="flex min-w-0 gap-0.5 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {datos.dias.map((d, i) => (
              <button
                key={d.fecha}
                type="button"
                aria-pressed={dia === i}
                aria-label={`${d.largo}: ${formato.format(d.n)} focos`}
                onClick={() => setDia((x) => (x === i ? null : i))}
                className={cn(
                  "flex min-h-11 shrink-0 flex-col items-center justify-center rounded-lg px-2.5 transition-colors duration-rapido",
                  dia === i ? "bg-ink text-paper" : "text-ink hover:bg-paperSoft",
                )}
              >
                <span className="font-mono text-micro leading-tight">{d.corto}</span>
                <span className={cn("text-micro font-semibold leading-tight tabular-nums", dia === i ? "text-paper" : "text-[rgb(var(--nat-fuego))]")}>{formato.format(d.n)}</span>
              </button>
            ))}
          </div>
          <span aria-live="polite" className="hidden shrink-0 border-l border-line pl-3 pr-2 text-right sm:block">
            <span className="block font-display text-bloque font-bold leading-none tabular-nums text-ink">{formato.format(visibles.length)}</span>
            <span className="block text-micro text-inkSoft">focos en el mapa</span>
          </span>
        </div>
      </div>
    </div>
  );

  const nota = (
    <div className="flex gap-3 rounded-xl border border-line bg-paperSoft p-3">
      <IconoPixel nombre="alerta" tamano={16} className="mt-0.5 shrink-0 text-[rgb(var(--nat-fuego))]" />
      <p className="text-meta leading-relaxed text-inkSoft">{datos.nota}</p>
    </div>
  );

  const verTodas = (abierto: boolean, alCambiar: () => void, total: number) =>
    total > 10 ? (
      <button type="button" onClick={alCambiar} className="mt-1 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line text-dato font-semibold text-ink hover:bg-paperSoft">
        {abierto ? "Ver sólo las 10 primeras" : `Ver las ${total}`}
      </button>
    ) : null;

  const filtrado = ventana !== "7d" || sinBaja || soloAnp || dia != null;
  const cuenta24 = datos.focos.filter((f) => f[3] === 0).length;

  const regiones = (
    <div className="space-y-3">
      <CifraViva
        valor={`${formato.format(visibles.length)} ${visibles.length === 1 ? "foco" : "focos"}`}
        texto={
          <>
            de calor en el mapa: <b className="font-semibold text-ink">{dia != null ? "el día elegido" : ventana === "24h" ? "últimas 24 horas" : "últimos 7 días"}</b>
            {sinBaja ? ", sin los de confianza baja" : ""}
            {soloAnp ? ", sólo dentro de áreas protegidas" : ""}.
          </>
        }
        filtrado={filtrado}
        alQuitar={() => {
          setVentana("7d");
          setSinBaja(false);
          setSoloAnp(false);
          setDia(null);
        }}
      />

      <Bloque icono="incendios" titulo="Cuándo" pista="En amarillo vivo, los de las últimas 24 horas." id="f-cuando">
        <Segmentos
          etiqueta="Ventana de tiempo"
          columnas={2}
          valor={dia != null ? "7d" : ventana}
          alCambiar={(v) => {
            setVentana(v);
            setDia(null);
          }}
          opciones={[
            { clave: "24h", texto: "Últimas 24 horas", cuenta: cuenta24 },
            { clave: "7d", texto: "Últimos 7 días", cuenta: datos.focos.length },
          ]}
        />
      </Bloque>

      <Bloque icono="alerta" titulo="Qué focos" pista="Un foco de confianza baja puede ser un techo caliente o un reflejo." id="f-cuales">
        <Segmentos
          etiqueta="Confianza"
          columnas={2}
          valor={sinBaja ? "sin" : "todos"}
          alCambiar={(v) => setSinBaja(v === "sin")}
          opciones={[
            { clave: "todos", texto: "Todos" },
            { clave: "sin", texto: "Sin los de confianza baja", cuenta: datos.focos.filter((f) => f[4] !== 0).length },
          ]}
        />
        <div className="mt-1.5">
          <Segmentos
            etiqueta="Dónde caen"
            columnas={2}
            valor={soloAnp ? "anp" : "todo"}
            alCambiar={(v) => setSoloAnp(v === "anp")}
            opciones={[
              { clave: "todo", texto: "En todo el país" },
              { clave: "anp", texto: "Dentro de áreas protegidas", cuenta: datos.focos.filter((f) => f[7]).length },
            ]}
          />
        </div>
      </Bloque>

      <Bloque icono="lugar" titulo="Dónde, en 7 días" pista="Toca una región y el mapa va ahí." id="f-dep">
        <div className="-mx-1.5">
          {(todasDep ? datos.departamentos : datos.departamentos.slice(0, 10)).map((d) => (
            <FilaLugar key={d.ubigeo} titulo={d.nombre} cifra={formato.format(d.n)} barra={d.n / maxDep} tono="fuego" activa={depto === d.ubigeo} onClick={() => irADepto(d.ubigeo)} />
          ))}
        </div>
        {verTodas(todasDep, () => setTodasDep((v) => !v), datos.departamentos.length)}
      </Bloque>

      <Aviso titulo="Foco no es incendio.">{datos.nota}</Aviso>
    </div>
  );

  const areas = (
    <div className="space-y-4">
      <p className="rounded-xl border border-line bg-paperSoft p-3 text-meta leading-relaxed text-inkSoft">
        <b className="font-semibold text-ink">{formato.format(datos.dentro)}</b> de los {formato.format(datos.total7)} focos de la semana cayeron dentro de {formato.format(datos.areas.length)} áreas
        protegidas. Toca una para ir ahí.
      </p>
      <div className="-mx-3">
        {(todasAnp ? datos.areas : datos.areas.slice(0, 10)).map((a) => (
          <FilaLugar key={a.codigo} titulo={a.nombre} cifra={formato.format(a.n)} barra={a.n / maxAnp} tono="fuego" activa={area === a.codigo} onClick={() => irAArea(a)} />
        ))}
      </div>
      {verTodas(todasAnp, () => setTodasAnp((v) => !v), datos.areas.length)}
      <a href={rutaEn(base, "/areas-protegidas")} className="flex min-h-11 items-center justify-center gap-2 rounded-xl bg-paperSoft text-dato font-semibold text-granate hover:bg-paperDeep">
        Todas las áreas protegidas <IconoPixel nombre="flecha" tamano={11} />
      </a>
    </div>
  );

  const masIntensos = (
    <div className="space-y-3">
      <p className="text-meta leading-relaxed text-inkSoft">Los diez focos más potentes de la semana, por su potencia radiativa (FRP, en megavatios). Toca uno para verlo.</p>
      <ol className="-mx-3">
        {intensos.map((f, i) => (
          <li key={i} className="flex items-center gap-1">
            <span aria-hidden className="w-6 shrink-0 text-right font-mono text-micro text-mute">{i + 1}</span>
            <div className="min-w-0 flex-1">
              <FilaLugar
                titulo={f[7] ? datos.nombresAnp[f[7]] ?? f[7] : f[6] ? datos.nombresDep[f[6]] ?? f[6] : "Sin departamento"}
                detalle={`${datos.dias[f[8]]?.corto ?? ""}, ${f[9]}. Confianza ${CONFIANZA[f[4]]}${f[7] && f[6] ? `. ${datos.nombresDep[f[6]] ?? ""}` : ""}`}
                cifra={`${formato.format(f[2])} MW`}
                barra={f[2] / maxFrp}
                tono="fuego"
                onClick={() => abrir(f)}
              />
            </div>
          </li>
        ))}
      </ol>
    </div>
  );

  const porDia = (
    <div className="space-y-4">
      <div className="rounded-xl border border-line bg-paper p-3">
        <div className="flex h-36 items-end gap-1.5">
          {datos.dias.map((d, i) => (
            <button
              key={d.fecha}
              type="button"
              aria-pressed={dia === i}
              aria-label={`${d.largo}: ${formato.format(d.n)} focos`}
              title={`${d.largo}: ${formato.format(d.n)} focos`}
              onClick={() => setDia((x) => (x === i ? null : i))}
              className="group flex h-full min-w-0 flex-1 flex-col justify-end"
            >
              <span className={cn("mb-1 block text-center text-micro font-semibold tabular-nums", dia === i ? "text-ink" : "text-inkSoft")}>{formato.format(d.n)}</span>
              <span
                className={cn(
                  "block w-full rounded-t-[3px] transition-colors",
                  dia === i || dia == null ? "bg-[rgb(var(--nat-fuego))]" : "bg-[rgb(var(--nat-fuego)/0.35)] group-hover:bg-[rgb(var(--nat-fuego)/0.6)]",
                )}
                style={{ height: `${Math.max(4, (d.n / maxDia) * 78)}%` }}
              />
              <span className={cn("mt-1 block text-center font-mono text-micro", dia === i ? "font-bold text-ink" : "text-mute")}>{d.corto}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {CONFIANZA.map((c, k) => (
          <div key={c} className="rounded-xl border border-line bg-paperSoft px-3 py-2.5">
            <p className="font-display text-bloque font-bold leading-none tabular-nums text-ink">{formato.format(porConfianza[k])}</p>
            <p className="mt-1 text-micro text-inkSoft">de confianza {c}</p>
          </div>
        ))}
      </div>
      <p className="text-meta leading-relaxed text-inkSoft">
        Toca un día para ver sólo sus focos en el mapa{dia != null ? "; tócalo otra vez para volver a la semana" : ""}. El último día está incompleto: los satélites siguen pasando.
      </p>
    </div>
  );

  const panelAnios = datos.historia ? (
    <div>
      <p className="text-meta leading-relaxed text-inkSoft">El mapa muestra los últimos siete días. Para ver si este año arde más o menos, estos son los focos de calor de cada año desde {datos.historia.anios[0]}. Toca un año.</p>
<Capturable nombre="focos-de-calor-por-anio" titulo="Focos de calor por año en el Perú" fuente="Fuente: NASA FIRMS (VIIRS S-NPP). Un foco de calor no es un incendio confirmado.">
        <HistoriaFocos className="mt-3" anios={datos.historia.anios} series={datos.historia.series} porMes={datos.historia.porMes} ultimoParcial={datos.historia.ultimoParcial} />
      </Capturable>
      <p className="mt-3 rounded-xl bg-paperSoft p-3 text-micro leading-relaxed text-inkSoft">
        <b className="font-semibold text-ink">Ojo:</b> {datos.historia.nota}
      </p>
      <a href={datos.historia.fuente.url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-9 items-center gap-1.5 text-micro font-semibold text-granate hover:underline">
        {datos.historia.fuente.nombre} <IconoPixel nombre="flecha" tamano={10} />
      </a>
    </div>
  ) : null;

  const panelCapas = (
    <div className="space-y-4">
      <div className="-mx-3 space-y-0.5">
        <InterruptorCapa activa={resaltar} alCambiar={setResaltar} color="rgb(var(--granate))" nombre="Resaltar sobre el fondo" texto="Atenúa la imagen del satélite para que lo pintado encima se note más." />
        <InterruptorCapa
          activa={capas.focos}
          alCambiar={(v) => setCapas((c) => ({ ...c, focos: v }))}
          color="rgb(var(--nat-fuego))"
          nombre="Focos de calor"
          texto="NASA FIRMS, satélites VIIRS (NOAA-20 y NOAA-21), 375 m."
        />
        <InterruptorCapa activa={capas.anp} alCambiar={(v) => setCapas((c) => ({ ...c, anp: v }))} color="rgb(120 230 150)" nombre="Áreas protegidas" texto="SERNANP, sólo el borde." />
        <InterruptorCapa
          activa={capas.viirs}
          alCambiar={(v) => setCapas((c) => ({ ...c, viirs: v }))}
          color="rgb(140 150 160)"
          nombre="Imagen de ayer"
          texto={`NASA GIBS, VIIRS de color real del ${datos.ayerTexto} (375 m): se ve el humo. Donde no pasó el satélite queda una franja negra.`}
        />
      </div>
      <div className="space-y-2 rounded-xl border border-line bg-paperSoft p-3 text-meta leading-relaxed text-inkSoft">
        <p>
          Fuente:{" "}
          <a href={datos.fuente.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
            {datos.fuente.nombre}
          </a>
          .
        </p>
        {datos.historico ? (
          <p>
            El registro histórico de incendios forestales está en{" "}
            <a href={datos.historico.url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
              {datos.historico.nombre}
            </a>
            .
          </p>
        ) : null}
      </div>
    </div>
  );

  const panel = (
    <PanelApp
      criatura="fuego"
      icono="incendios"
      titulo="Incendios"
      bajada={`Focos de calor que vieron los satélites hasta el ${datos.ultimo} (hora de Lima).`}
      cifras={[
        { valor: formato.format(datos.total24), etiqueta: "focos en las últimas 24 horas", tono: "fuego" },
        { valor: formato.format(datos.total7), etiqueta: "en los últimos 7 días" },
        { valor: formato.format(datos.dentro), etiqueta: "dentro de áreas protegidas", tono: "acento" },
      ]}
      activa={pestana}
      alCambiar={setPestana}
      pestanas={[
        { clave: "regiones", texto: "Regiones", contenido: regiones },
        { clave: "areas", texto: "Áreas protegidas", contenido: areas },
        { clave: "intensos", texto: "Más intensos", contenido: masIntensos },
        { clave: "dias", texto: "Por día", contenido: porDia },
        ...(panelAnios ? [{ clave: "anios", texto: "Años", contenido: panelAnios }] : []),
        { clave: "quien", texto: "Quién responde", contenido: <Responsables lista={RESPONSABLES.incendios} /> },
      ]}
      descarga={{ href: rutaEn(base, "/datos/focos-de-calor"), texto: "Bajar los focos de calor (CSV)" }}
      pie={<>NASA FIRMS y SERNANP. Consultado el {datos.consultado}.</>}
    />
  );

  return <Espacio mapa={mapa} capas={panelCapas} mb={mb} panel={panel} />;
}
