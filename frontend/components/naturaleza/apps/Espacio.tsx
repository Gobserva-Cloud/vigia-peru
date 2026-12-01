"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CriaturaPixel } from "../pixel/CriaturaPixel";
import type { NombreCriatura } from "../pixel/criaturas";
import { IconoPixel } from "../pixel/IconoPixel";
import type { NombreIconoPixel } from "../pixel/iconosPixel";
import type * as Leaflet from "leaflet";
import { LupaImagen } from "../piezas/LupaImagen";
import { volar, type MapaBase } from "./useMapaBase";
import { VolverDesde, guardarUrl, leerUrl } from "../piezas/Volver";

/**
 * El espacio de trabajo de las apps de Gobserva Naturaleza (2026-11-27, el usuario: «que se note tipo app, no tipo landing
 * sin propósito»): en la computadora, el mapa ocupa toda la pantalla bajo la cabecera y el panel va a la derecha, con su
 * propio desplazamiento (la página no se mueve); en el celular, el mapa arriba y el panel debajo, con las pestañas pegadas
 * bajo la cabecera.
 */
export function Espacio({
  mapa,
  panel,
  capas,
  mb,
  className,
}: {
  mapa: ReactNode;
  panel: ReactNode;
  /** Los interruptores de las capas: se abren con un botón dentro del mapa, no en una pestaña del panel. */
  capas?: ReactNode;
  /** El mapa ya montado: con él salen «todo el Perú», «mi ubicación», la escala, las coordenadas y la barra de carga. */
  mb?: MapaBase | null;
  className?: string;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const [verCapas, setVerCapas] = useState(false);
  const [completa, setCompleta] = useState(false);
  const [aviso, setAviso] = useState("");
  const [cargando, setCargando] = useState(false);
  const [cursor, setCursor] = useState<[number, number] | null>(null);
  useEffect(() => {
    const al = () => setCompleta(document.fullscreenElement === caja.current);
    document.addEventListener("fullscreenchange", al);
    return () => document.removeEventListener("fullscreenchange", al);
  }, []);
  // Escape cierra el cuadro de capas.
  useEffect(() => {
    if (!verCapas) return;
    const al = (e: KeyboardEvent) => e.key === "Escape" && setVerCapas(false);
    window.addEventListener("keydown", al);
    return () => window.removeEventListener("keydown", al);
  }, [verCapas]);
  // Un aviso corto que se va solo.
  useEffect(() => {
    if (!aviso) return;
    const t = window.setTimeout(() => setAviso(""), 3200);
    return () => window.clearTimeout(t);
  }, [aviso]);
  // La escala, las coordenadas del cursor y la barra de carga: se enganchan al mapa cuando existe.
  useEffect(() => {
    if (!mb) return;
    const { L, mapa: m } = mb;
    const escala = L.control.scale({ imperial: false, position: "bottomleft", maxWidth: 120 }).addTo(m);
    let ultimo = 0;
    const alMover = (e: Leaflet.LeafletMouseEvent) => {
      const ahora = Date.now();
      if (ahora - ultimo < 80) return;
      ultimo = ahora;
      setCursor([e.latlng.lng, e.latlng.lat]);
    };
    const alSalir = () => setCursor(null);
    m.on("mousemove", alMover);
    m.on("mouseout", alSalir);
    // Cuántas capas de imágenes están pidiendo teselas: mientras haya alguna, se ve la barra.
    let pendientes = 0;
    const vistas = new WeakSet<object>();
    const sube = () => setCargando(++pendientes > 0);
    const baja = () => setCargando((pendientes = Math.max(0, pendientes - 1)) > 0);
    const enganchar = (c: Leaflet.Layer) => {
      const capa = c as Leaflet.GridLayer & { isLoading?: () => boolean };
      if (typeof capa.isLoading !== "function" || vistas.has(capa)) return;
      vistas.add(capa);
      capa.on("loading", sube);
      capa.on("load", baja);
      if (capa.isLoading()) sube();
    };
    const alAgregar = (e: Leaflet.LayerEvent) => enganchar(e.layer);
    m.eachLayer(enganchar);
    m.on("layeradd", alAgregar);
    return () => {
      escala.remove();
      m.off("mousemove", alMover);
      m.off("mouseout", alSalir);
      m.off("layeradd", alAgregar);
    };
  }, [mb]);

  const pantalla = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void caja.current?.requestFullscreen?.().catch(() => setAviso("Este navegador no deja ampliar el mapa."));
  };
  const todoElPeru = () => {
    if (!mb) return;
    mb.mapa.closePopup();
    volar(mb, { caja: [-81.4, -18.4, -68.6, 0.1], zoom: 6 });
    setAviso("Todo el Perú");
  };
  const miUbicacion = () => {
    if (!mb) return;
    if (!navigator.geolocation) return setAviso("Este navegador no da la ubicación.");
    setAviso("Buscando tu ubicación…");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { longitude: lon, latitude: lat } = pos.coords;
        if (lon < -82 || lon > -68 || lat < -19 || lat > 0.5) return setAviso("Estás fuera del Perú: el mapa sólo cubre el Perú.");
        volar(mb, { punto: [lon, lat], zoom: 11 });
        setAviso("Estás aquí. Tu ubicación no sale de tu navegador.");
      },
      () => setAviso("No se pudo leer tu ubicación."),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 },
    );
  };
  const copiarEnlace = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setAviso("Enlace de esta vista copiado.");
    } catch {
      setAviso("No se pudo copiar: copia la dirección de la barra.");
    }
  };
  const boton = "nat-app-ctrl nat-mapa-boton pointer-events-auto grid h-10 w-10 place-items-center rounded-xl text-ink";
  const herramientas: { clave: string; icono: NombreIconoPixel; rotulo: string; al: () => void; activo?: boolean; visible: boolean }[] = [
    { clave: "capas", icono: verCapas ? "cerrar" : "capas", rotulo: verCapas ? "Cerrar las capas" : "Capas del mapa", al: () => setVerCapas((v) => !v), activo: verCapas, visible: !!capas },
    { clave: "peru", icono: "inicio", rotulo: "Ver todo el Perú", al: todoElPeru, visible: !!mb },
    { clave: "ubicacion", icono: "ubicacion", rotulo: "Mi ubicación", al: miUbicacion, visible: !!mb },
    { clave: "enlace", icono: "enlace", rotulo: "Copiar el enlace de esta vista", al: copiarEnlace, visible: true },
    { clave: "pantalla", icono: "ampliar", rotulo: completa ? "Salir de pantalla completa" : "Ver el mapa en pantalla completa", al: pantalla, activo: completa, visible: true },
  ];
  return (
    <div className={cn("lg:grid lg:h-[calc(100dvh-4.25rem)] lg:grid-cols-[minmax(0,1fr)_minmax(23rem,27rem)] lg:overflow-hidden", className)}>
      <div ref={caja} className="relative h-[58svh] min-h-[22rem] bg-paperDeep lg:h-full lg:min-h-0">
        {mapa}
        <LupaImagen />
        {/* Mientras llegan las imágenes del satélite: una barra fina arriba. */}
        {cargando ? <div aria-hidden className="nat-mapa-carga pointer-events-none absolute inset-x-0 top-0 z-[650] h-1" /> : null}
        {/* Los botones del mapa, bajo el zoom. Cada uno dice qué hace al pasar el cursor o enfocarlo. */}
        <div className="pointer-events-none absolute right-3 top-[6.25rem] z-[600] flex flex-col items-end gap-2">
          {herramientas
            .filter((h) => h.visible)
            .map((h) => (
              <button key={h.clave} type="button" aria-label={h.rotulo} aria-pressed={h.activo} aria-expanded={h.clave === "capas" ? verCapas : undefined} aria-controls={h.clave === "capas" ? "nat-capas" : undefined} data-rotulo={h.rotulo} onClick={h.al} className={cn(boton, "nat-mapa-rotulo", h.activo && "nat-mapa-boton-activo")}>
                <IconoPixel nombre={h.icono} tamano={18} />
              </button>
            ))}
        </div>
        {capas && verCapas ? (
          <div id="nat-capas" role="region" aria-label="Capas del mapa" className="nat-app-ctrl nat-capas-cuadro pointer-events-auto absolute right-[4.25rem] top-[6.25rem] z-[600] w-[min(21rem,calc(100%-5.5rem))] rounded-2xl">
            <p className="flex items-center gap-2 border-b border-line px-3.5 py-2.5 font-display text-dato font-bold text-ink">
              <IconoPixel nombre="capas" tamano={14} className="text-granate" /> Capas del mapa
            </p>
            <div className="max-h-[min(60svh,26rem)] overflow-y-auto px-3.5 py-2">{capas}</div>
          </div>
        ) : null}
        {/* Dónde está el cursor, en grados: abajo a la izquierda, sobre la escala. */}
        {cursor ? (
          <p aria-hidden className="nat-app-ctrl pointer-events-none absolute bottom-9 left-2.5 z-[550] hidden rounded-md px-2 py-1 font-mono text-micro tabular-nums text-ink lg:block">
            {Math.abs(cursor[1]).toFixed(3)}° {cursor[1] < 0 ? "S" : "N"}, {Math.abs(cursor[0]).toFixed(3)}° O
          </p>
        ) : null}
        {aviso ? (
          <p role="status" className="nat-app-ctrl nat-mapa-aviso pointer-events-none absolute left-1/2 top-3 z-[700] max-w-[min(22rem,calc(100%-7rem))] -translate-x-1/2 rounded-xl px-3.5 py-2 text-center text-meta font-semibold text-ink">
            {aviso}
          </p>
        ) : null}
      </div>
      {panel}
    </div>
  );
}

export interface Pestana {
  clave: string;
  texto: string;
  contenido: ReactNode;
}

/**
 * El panel de una app: el título de la sección con su ícono, hasta tres cifras de hoy, las pestañas y, al pie, la fuente.
 * Las pestañas pueden ir controladas desde afuera (`activa`, `alCambiar`): tocar algo en el mapa abre su detalle.
 */
export function PanelApp({
  icono,
  titulo,
  bajada,
  cifras,
  pestanas,
  activa,
  alCambiar,
  pie,
  criatura,
  descarga,
}: {
  /** La tabla de estos datos en /datos, para bajarla: dirección y qué es. */
  descarga?: { href: string; texto: string };
  /** El dibujo animado del tema, junto al título: el barco en el mar, el fuego en incendios, la draga en minería. */
  criatura?: NombreCriatura;
  icono: NombreIconoPixel;
  titulo: string;
  bajada?: ReactNode;
  /** `ir`: la pestaña que abre la cifra al tocarla. */
  cifras?: { valor: string; etiqueta: string; tono?: "acento" | "fuego" | "oro"; ir?: string }[];
  pestanas: Pestana[];
  activa?: string;
  alCambiar?: (clave: string) => void;
  pie?: ReactNode;
}) {
  const [propia, setPropia] = useState(pestanas[0]?.clave);
  const actual = activa ?? propia;
  const cambiar = (c: string) => {
    setPropia(c);
    alCambiar?.(c);
    guardarUrl({ p: c === pestanas[0]?.clave ? null : c });
  };
  // Al volver con «atrás» (o con un enlace compartido), la pestaña que estaba abierta.
  useEffect(() => {
    const p0 = leerUrl("p");
    if (p0 && pestanas.some((x) => x.clave === p0)) {
      setPropia(p0);
      alCambiar?.(p0);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const p = pestanas.find((x) => x.clave === actual) ?? pestanas[0];
  // La pestaña abierta siempre queda a la vista en su fila (en el celular se desplaza de lado).
  const activaRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    activaRef.current?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [p.clave]);
  return (
    <aside className="flex min-h-0 flex-col border-line bg-paper lg:border-l">
      <div className="border-b border-line px-4 pb-4 pt-4 sm:px-5">
        <VolverDesde className="mb-3" />
        <div className="flex items-start gap-3">
          <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-granate-50 text-granate">
            <IconoPixel nombre={icono} tamano={20} />
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-cifra font-bold leading-tight tracking-[-0.02em] text-ink">{titulo}</h1>
            {bajada ? <p className="mt-0.5 text-meta leading-snug text-inkSoft">{bajada}</p> : null}
          </div>
          {criatura ? <CriaturaPixel nombre={criatura} escala={2} duracion={criatura === "fuego" ? 520 : 1400} className="ml-auto shrink-0 self-end" /> : null}
        </div>
        {cifras?.length ? (
          <dl className={cn("mt-4 grid gap-2", cifras.length === 3 ? "grid-cols-3" : cifras.length === 2 ? "grid-cols-2" : "grid-cols-1")}>
            {cifras.map((c) => {
              const dentro = (
                <>
                  <dt className="mt-1 text-micro leading-snug text-inkSoft">{c.etiqueta}</dt>
                  <dd
                    className={cn(
                      "font-display text-dato font-bold leading-none tabular-nums sm:text-bloque",
                      c.tono === "acento" ? "text-granate" : c.tono === "fuego" ? "text-[rgb(var(--nat-fuego))]" : c.tono === "oro" ? "text-[rgb(var(--nat-oro))]" : "text-ink",
                    )}
                  >
                    {c.valor}
                  </dd>
                </>
              );
              const caja = "flex min-w-0 flex-col-reverse justify-end rounded-xl border border-line bg-paperSoft px-3 py-2.5 text-left";
              // Con `ir`, la cifra es un botón: lleva a la pestaña que la explica.
              return c.ir && pestanas.some((x) => x.clave === c.ir) ? (
                <button key={c.etiqueta} type="button" onClick={() => cambiar(c.ir!)} aria-current={actual === c.ir ? "true" : undefined} className={cn(caja, "nat-mapa-boton hover:border-granate/60", actual === c.ir && "border-granate/60 bg-granate-50")}>
                  {dentro}
                </button>
              ) : (
                <div key={c.etiqueta} className={caja}>
                  {dentro}
                </div>
              );
            })}
          </dl>
        ) : null}
      </div>
      <div role="tablist" aria-label={`Qué ver en ${titulo}`} className="sticky top-16 z-20 flex gap-1 overflow-x-auto border-b border-line bg-paper px-2 [scrollbar-width:none] sm:top-[4.25rem] lg:static [&::-webkit-scrollbar]:hidden">
        {pestanas.map((x) => (
          <button
            key={x.clave}
            type="button"
            role="tab"
            aria-selected={x.clave === p.clave}
            ref={x.clave === p.clave ? activaRef : undefined}
            onClick={() => cambiar(x.clave)}
            className={cn(
              "nat-pestana relative my-1.5 min-h-10 shrink-0 whitespace-nowrap rounded-lg px-3 text-dato transition-colors duration-rapido",
              x.clave === p.clave ? "bg-granate font-semibold text-paper" : "font-medium text-inkSoft hover:bg-paperSoft hover:text-ink",
            )}
          >
            {x.texto}
          </button>
        ))}
      </div>
      <div key={p.clave} role="tabpanel" aria-label={p.texto} className="nat-panel-entra min-h-0 flex-1 px-4 py-4 sm:px-5 lg:overflow-y-auto">
        {p.contenido}
      </div>
      {pie || descarga ? (
        <div className="border-t border-line px-4 py-2.5 text-micro leading-relaxed text-mute sm:px-5">
          {descarga ? (
            <a href={descarga.href} className="nat-boton mb-1.5 flex min-h-9 items-center justify-center gap-2 rounded-lg border border-line bg-paperSoft px-3 font-semibold text-ink hover:border-granate/50">
              <IconoPixel nombre="descargar" tamano={12} className="text-granate" /> {descarga.texto}
            </a>
          ) : null}
          {pie}
        </div>
      ) : null}
    </aside>
  );
}

/** Una fila de lista del panel que lleva el mapa a un lugar: nombre, detalle, cifra y su barra. */
export function FilaLugar({
  titulo,
  detalle,
  cifra,
  barra,
  activa,
  onClick,
  tono = "granate",
}: {
  titulo: ReactNode;
  detalle?: ReactNode;
  cifra?: ReactNode;
  /** De 0 a 1. */
  barra?: number;
  activa?: boolean;
  onClick: () => void;
  tono?: "granate" | "oro" | "fuego" | "perdida";
}) {
  const color = tono === "oro" ? "bg-[rgb(var(--nat-oro))]" : tono === "fuego" ? "bg-[rgb(var(--nat-fuego))]" : tono === "perdida" ? "bg-[rgb(var(--nat-perdida-2))]" : "bg-granate";
  // Al tocarla se nota: la fila queda marcada un momento y su ícono dice que el mapa fue para allá.
  const [tocada, setTocada] = useState(false);
  useEffect(() => {
    if (!tocada) return;
    const t = window.setTimeout(() => setTocada(false), 1800);
    return () => window.clearTimeout(t);
  }, [tocada]);
  return (
    <button
      type="button"
      onClick={() => {
        setTocada(true);
        onClick();
      }}
      aria-pressed={activa}
      className={cn(
        "nat-fila group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition-colors duration-rapido hover:bg-paperSoft active:bg-granate-50",
        (activa || tocada) && "bg-granate-50 ring-1 ring-inset ring-granate/40",
        tocada && "nat-fila-tocada",
      )}
    >
      <span className="min-w-0 flex-1">
        <span className="block truncate text-dato font-semibold text-ink">{titulo}</span>
        {detalle ? <span className="block truncate text-micro text-inkSoft">{detalle}</span> : null}
        {barra != null ? (
          <span aria-hidden className="mt-1.5 block h-1.5 w-full overflow-hidden rounded-sm bg-paperDeep">
            <span className={cn("block h-full", color)} style={{ width: `${Math.max(2, Math.round(barra * 100))}%` }} />
          </span>
        ) : null}
      </span>
      {cifra != null ? <span className="shrink-0 text-right text-dato font-semibold tabular-nums text-ink">{cifra}</span> : null}
      <IconoPixel nombre={tocada ? "lugar" : "explorar"} tamano={14} className={cn("shrink-0 transition-colors group-hover:text-granate", tocada || activa ? "text-granate" : "text-mute")} />
      {tocada ? <span className="sr-only" role="status">Mostrado en el mapa</span> : null}
    </button>
  );
}

/** Un interruptor de capa del panel: el cuadro de su color, el nombre, qué muestra y de dónde sale. */
export function InterruptorCapa({ activa, alCambiar, color, nombre, texto }: { activa: boolean; alCambiar: (v: boolean) => void; color: string; nombre: string; texto?: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 rounded-xl px-3 py-2.5 hover:bg-paperSoft">
      <input type="checkbox" checked={activa} onChange={(e) => alCambiar(e.target.checked)} className="mt-1 h-4 w-4 shrink-0 accent-[rgb(var(--granate))]" />
      <span aria-hidden className="mt-1 h-3 w-3 shrink-0 rounded-[2px]" style={{ background: color }} />
      <span className="min-w-0">
        <span className="block text-dato font-semibold text-ink">{nombre}</span>
        {texto ? <span className="block text-micro leading-snug text-inkSoft">{texto}</span> : null}
      </span>
    </label>
  );
}
