"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import { LupaImagen } from "../piezas/LupaImagen";
import { ANIOS_LANDSAT, buscarFechasClaras, fechaCorta, urlImagen, type Imagen } from "./fechasSatelite";

const Z = 12;
const N = 256 * 2 ** Z;
const px = (lon: number) => ((lon + 180) / 360) * N;
const py = (lat: number) => {
  const r = (lat * Math.PI) / 180;
  return ((1 - Math.asinh(Math.tan(r)) / Math.PI) / 2) * N;
};

interface Cuadro {
  anio: number;
  imagen: Imagen;
  /** Lo que dice la etiqueta: «1990, mosaico Landsat» o «12 ago. 2019, Sentinel-2». */
  texto: string;
}

/**
 * La concesión vista desde el satélite, año por año (Gobserva Naturaleza, 2026-11-30; el usuario: «una vista de mapa
 * evolucionada desde donde tengamos data… que detalle desde cuándo está la concesión»). Su límite, punteado, sobre la imagen
 * de 30 m de cada año: los mosaicos Landsat de 1985, 1990 y 2000 y, desde 2016, el día más despejado de la temporada seca
 * (Landsat y Sentinel-2, buscado aquí mismo en el catálogo de la NASA). Una línea de tiempo con el año del pedido marcado:
 * lo de antes se ve como era el lugar sin la concesión; lo de después, con ella. Se recorre tocando los años o con «Ver
 * la evolución». A 30 m un píxel es un cuadro de 30 por 30 metros: se ven así, sin suavizar.
 */
export function EvolucionConcesion({ anillos, pedido, extincion, ayer, codigo }: { anillos: [number, number][][]; pedido: string | null; extincion: string | null; ayer: string; codigo: string }) {
  const anioPedido = pedido ? Number(pedido.slice(0, 4)) : null;
  const anioFin = extincion ? Number(extincion.slice(0, 4)) : null;

  // La ventana: el límite y su entorno, en píxeles de zoom 12, con proporción 3:2.
  const v = useMemo(() => {
    const xs = anillos.flat().map((p) => px(p[0]));
    const ys = anillos.flat().map((p) => py(p[1]));
    const [x1, x2, y1, y2] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const ancho = Math.max((x2 - x1) * 2.6, (y2 - y1) * 2.6 * 1.5, 120);
    const alto = ancho / 1.5;
    const x0 = (x1 + x2) / 2 - ancho / 2;
    const y0 = (y1 + y2) / 2 - alto / 2;
    const teselas: { tx: number; ty: number }[] = [];
    for (let ty = Math.floor(y0 / 256); ty <= Math.floor((y0 + alto) / 256); ty++) for (let tx = Math.floor(x0 / 256); tx <= Math.floor((x0 + ancho) / 256); tx++) teselas.push({ tx, ty });
    const d = anillos.map((r) => `M${r.map((p) => `${px(p[0]).toFixed(2)},${py(p[1]).toFixed(2)}`).join("L")}Z`).join("");
    const lat = anillos[0]?.[0]?.[1] ?? -10;
    // Cuántos píxeles de zoom 12 mide un kilómetro a esta latitud, para la escala.
    const pxKm = 1000 / ((40075016.686 * Math.cos((lat * Math.PI) / 180)) / N);
    const centro: [number, number] = [((x1 + x2) / 2 / N) * 360 - 180, (Math.atan(Math.sinh(Math.PI * (1 - (2 * ((y1 + y2) / 2)) / N))) * 180) / Math.PI];
    return { x0, y0, ancho, alto, teselas, d, pxKm, centro };
  }, [anillos]);

  const fijos: Cuadro[] = ANIOS_LANDSAT.map((anio) => ({ anio, imagen: { tipo: "landsat", anio }, texto: `${anio}, mosaico Landsat` }));
  const [recientes, setRecientes] = useState<Cuadro[]>([]);
  const [buscando, setBuscando] = useState<{ hechos: number; total: number } | null>({ hechos: 0, total: 0 });
  useEffect(() => {
    const c = new AbortController();
    buscarFechasClaras(
      v.centro[0],
      v.centro[1],
      "anios",
      ayer,
      (res, hechos, total) => {
        if (c.signal.aborted) return;
        setRecientes(
          res
            .map((r) => ({ anio: Number(r.clave), imagen: { tipo: "hls", fecha: r.fecha, sensor: r.sensor } as Imagen, texto: `${fechaCorta(r.fecha)}, ${r.sensor === "S30" ? "Sentinel-2" : "Landsat"}` }))
            .sort((a, b) => a.anio - b.anio),
        );
        setBuscando({ hechos, total });
      },
      c.signal,
    )
      .then(() => !c.signal.aborted && setBuscando(null))
      .catch(() => !c.signal.aborted && setBuscando(null));
    return () => c.abort();
  }, [v.centro, ayer]);

  const cuadros = useMemo(() => [...fijos, ...recientes], [recientes]); // eslint-disable-line react-hooks/exhaustive-deps
  // Se abre en el año del pedido (o el más cercano después); si no, en el último.
  const [elegido, setElegido] = useState<number | null>(null);
  const actual = cuadros.find((x) => x.anio === elegido) ?? cuadros.find((x) => anioPedido != null && x.anio >= anioPedido) ?? cuadros[cuadros.length - 1];
  const [corre, setCorre] = useState(false);
  const paso = useRef(0);
  useEffect(() => {
    if (!corre) return;
    paso.current = 0;
    setElegido(cuadros[0].anio);
    const t = window.setInterval(() => {
      paso.current += 1;
      if (paso.current >= cuadros.length) {
        window.clearInterval(t);
        setCorre(false);
        return;
      }
      setElegido(cuadros[paso.current].anio);
    }, 1300);
    return () => window.clearInterval(t);
  }, [corre]); // eslint-disable-line react-hooks/exhaustive-deps

  const fase = (anio: number) => (anioFin != null && anio >= anioFin ? "fin" : anioPedido != null && anio >= anioPedido ? "con" : "antes");
  const rotuloFase = { antes: "Antes del pedido", con: anioPedido && anioFin == null ? "Con la concesión pedida" : "Con la concesión", fin: "Ya extinguida" } as const;
  const kmEscala = v.ancho / v.pxKm > 6 ? 2 : v.ancho / v.pxKm > 3 ? 1 : 0.5;
  const plantilla = (c: Cuadro) => urlImagen(c.imagen);

  return (
    <figure>
      <div className="relative aspect-[3/2] w-full overflow-hidden rounded-xl border border-line bg-paperDeep">
        {cuadros.map((c) => (
          <div key={c.anio} aria-hidden className={cn("absolute inset-0 transition-opacity duration-300", c.anio === actual.anio ? "opacity-100" : "opacity-0")}>
            {v.teselas.map(({ tx, ty }) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={`${tx}-${ty}`}
                src={plantilla(c).replace("{z}", String(Z)).replace("{x}", String(tx)).replace("{y}", String(ty))}
                alt=""
                draggable={false}
                className="absolute max-w-none [image-rendering:pixelated]"
                style={{ left: `${((tx * 256 - v.x0) / v.ancho) * 100}%`, top: `${((ty * 256 - v.y0) / v.alto) * 100}%`, width: `${(256 / v.ancho) * 100}%`, height: `${(256 / v.alto) * 100}%` }}
              />
            ))}
          </div>
        ))}
        <svg viewBox={`${v.x0} ${v.y0} ${v.ancho} ${v.alto}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" role="img" aria-label={`El límite de la concesión ${codigo} sobre la imagen de ${actual.texto}`}>
          <path d={v.d} fill="rgb(255 255 255 / 0.08)" stroke="rgb(0 0 0 / 0.55)" strokeWidth={4} vectorEffect="non-scaling-stroke" />
          <path d={v.d} fill="none" stroke="rgb(255 214 10)" strokeWidth={2} strokeDasharray="6 4" vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="pointer-events-none absolute left-2 top-2 rounded-lg bg-black/70 px-2.5 py-1.5 text-white">
          <p key={actual.anio} className="nat-entra font-display text-cifra font-bold leading-none tabular-nums">{actual.anio}</p>
          <p className="mt-1 text-micro text-white/80">{actual.texto}</p>
        </div>
        <p className={cn("pointer-events-none absolute right-2 top-2 rounded-lg px-2.5 py-1 text-micro font-semibold", fase(actual.anio) === "antes" ? "bg-black/70 text-white" : fase(actual.anio) === "fin" ? "bg-white/90 text-black" : "bg-[rgb(255_214_10)] text-black")}>
          {rotuloFase[fase(actual.anio)]}
        </p>
        <div className="pointer-events-none absolute bottom-2 left-2 flex flex-col items-start gap-1" style={{ width: `${((kmEscala * v.pxKm) / v.ancho) * 100}%` }}>
          <span aria-hidden className="block h-1.5 w-full rounded-[1px] bg-white ring-1 ring-black/70" />
          <span className="rounded bg-black/70 px-1.5 py-0.5 text-micro text-white">{kmEscala.toLocaleString("es-PE")} km</span>
        </div>
      </div>

      {/* La línea de tiempo: cada año con imagen es una estación; el camino se pinta desde el pedido. */}
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setCorre((x) => !x)}
          aria-pressed={corre}
          className="nat-boton inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-granate px-3.5 text-meta font-semibold text-paper"
        >
          <IconoPixel nombre={corre ? "pausa" : "play"} tamano={13} /> {corre ? "Pausar" : "Ver la evolución"}
        </button>
        <p className="min-w-0 text-micro leading-snug text-inkSoft" aria-live="polite">
          {buscando ? `Buscando el día más despejado de cada año desde 2016${buscando.total ? `: ${buscando.hechos} de ${buscando.total}` : ""}…` : `${cuadros.length} años con imagen de 30 m.`}
        </p>
      </div>
      <ol aria-label="Los años con imagen" className="mt-2 flex overflow-x-auto pb-1 [scrollbar-width:thin]">
        {cuadros.map((c, k) => {
          const activa = c.anio === actual.anio;
          const f = fase(c.anio);
          const siguiente = cuadros[k + 1];
          const marcaPedido = anioPedido != null && (k === 0 ? anioPedido <= c.anio : cuadros[k - 1].anio < anioPedido && anioPedido <= c.anio);
          const salto = siguiente && siguiente.anio - c.anio > 5;
          return (
            <li key={c.anio} className="relative flex min-w-[3.25rem] flex-1 flex-col items-center">
              {siguiente ? <span aria-hidden className={cn("absolute left-1/2 top-[1.6rem] h-1 w-full", salto ? "opacity-40" : "", fase(siguiente.anio) === "antes" ? "nat-camino" : "nat-camino-hecho")} /> : null}
              <span className={cn("flex h-5 items-end text-micro font-semibold leading-none", marcaPedido ? "text-granate" : "invisible")}>{marcaPedido ? `Pedido${anioPedido! < c.anio ? ` ${anioPedido}` : ""}` : "."}</span>
              <button
                type="button"
                aria-pressed={activa}
                onClick={() => {
                  setCorre(false);
                  setElegido(c.anio);
                }}
                className={cn(
                  "nat-boton gs-mira relative z-[1] mt-1 block h-7 w-7 rounded-md border-2",
                  activa ? "border-granate bg-granate text-paper" : f === "antes" ? "border-line bg-paper text-inkSoft hover:border-granate/60" : "border-granate/70 bg-paper text-granate hover:bg-granate-50",
                )}
                title={c.texto}
              >
                <span className="sr-only">{c.texto}</span>
              </button>
              <span className={cn("mt-1 font-mono text-micro tabular-nums", activa ? "font-bold text-ink" : "text-inkSoft")}>{c.anio}</span>
            </li>
          );
        })}
      </ol>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-micro leading-relaxed text-inkSoft">
        <span className="max-w-[70ch]">
          La línea amarilla punteada es el límite de la concesión. Imágenes de 30 m de la NASA (GIBS): mosaicos Landsat de 1985 a 2000 y, desde 2016, el día más despejado de cada temporada seca (Landsat y Sentinel-2). Entre 2001 y 2015 no hay imágenes de 30 m abiertas para este visor.
        </span>
        <button
          type="button"
          data-mosaico={JSON.stringify({ p: plantilla(actual), lon: v.centro[0], lat: v.centro[1], z: 12, zmax: 12 })}
          data-titulo={`Concesión minera ${codigo}: ${actual.texto}`}
          className="inline-flex min-h-11 items-center gap-1.5 text-meta font-semibold text-granate hover:underline"
        >
          <IconoPixel nombre="ampliar" tamano={13} /> Ampliar y descargar
        </button>
      </figcaption>
      <LupaImagen />
    </figure>
  );
}
