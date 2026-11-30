"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cicatricesEn, type Cicatrices } from "@/lib/naturaleza/cicatrices";
import { hectareas } from "@/lib/naturaleza/formato";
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
/** El color de cada estado, el mismo del mapa de minería (mapa/capas.ts). */
const COLOR_ESTADO = { titulada: "rgb(255 200 60)", tramite: "rgb(120 200 255)", extinguida: "rgb(190 190 190)", otra: "rgb(255 214 10)" } as const;
const NOMBRE_ESTADO = { titulada: "Concesión titulada", tramite: "Petitorio en trámite", extinguida: "Concesión extinguida", otra: "Concesión" } as const;

export function EvolucionConcesion({ anillos, pedido, extincion, ayer, codigo, estado = "otra" }: { anillos: [number, number][][]; pedido: string | null; extincion: string | null; ayer: string; codigo: string; estado?: keyof typeof COLOR_ESTADO }) {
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
  // Se abre en el año del pedido (o el más cercano después); si no, en el último. Si el satélite ve minería adentro, en el
  // último año, para que se vea pintada de entrada (minasHay se fija cuando llegan las cicatrices).
  const [elegido, setElegido] = useState<number | null>(null);
  const [minasHay, setMinasHay] = useState(false);
  const actual = cuadros.find((x) => x.anio === elegido) ?? (minasHay ? cuadros[cuadros.length - 1] : undefined) ?? cuadros.find((x) => anioPedido != null && x.anio >= anioPedido) ?? cuadros[cuadros.length - 1];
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

  // La minería que ve el satélite (Amazon Mining Watch, desde 2018): dentro de la ventana para pintarla, dentro del límite
  // para sumarla por año. Se pinta lo visto hasta el año de la imagen elegida; lo de ese mismo año, más claro.
  const [minas, setMinas] = useState<Cicatrices | null>(null);
  const [verMinas, setVerMinas] = useState(true);
  useEffect(() => {
    let vivo = true;
    cicatricesEn(anillos, v)
      .then((m) => {
        if (!vivo) return;
        setMinas(m);
        setMinasHay(m.total > 0);
      })
      .catch(() => vivo && setMinas(null));
    return () => {
      vivo = false;
    };
  }, [anillos, v]);
  const lienzo = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = lienzo.current;
    const g = cv?.getContext("2d");
    if (!cv || !g) return;
    g.clearRect(0, 0, cv.width, cv.height);
    if (!minas || !verMinas) return;
    const img = g.createImageData(cv.width, cv.height);
    for (const m of minas.pixeles) {
      if (m.anio > actual.anio || m.x >= cv.width || m.y >= cv.height) continue;
      const k = (Math.floor(m.y) * cv.width + Math.floor(m.x)) * 4;
      const nueva = m.anio === actual.anio;
      img.data[k] = 255;
      img.data[k + 1] = nueva ? 230 : 96;
      img.data[k + 2] = nueva ? 70 : 40;
      img.data[k + 3] = Math.round(255 * (0.45 + 0.5 * Math.sqrt(m.parte)));
    }
    g.putImageData(img, 0, 0);
  }, [minas, verMinas, actual.anio]);
  const aniosMina = minas ? Object.keys(minas.porAnio).map(Number).sort((a, b) => a - b) : [];
  const hastaAhora = minas ? aniosMina.filter((a) => a <= actual.anio).reduce((s, a) => s + minas.porAnio[a], 0) : 0;
  const maxMina = Math.max(0.01, ...aniosMina.map((a) => minas!.porAnio[a]));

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
        <canvas ref={lienzo} width={Math.round(v.ancho * 2)} height={Math.round(v.alto * 2)} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full [image-rendering:pixelated]" />
        <svg viewBox={`${v.x0} ${v.y0} ${v.ancho} ${v.alto}`} preserveAspectRatio="none" className="absolute inset-0 h-full w-full" role="img" aria-label={`El límite de la concesión ${codigo} sobre la imagen de ${actual.texto}`}>
          <path d={v.d} fill="rgb(255 255 255 / 0.08)" stroke="rgb(0 0 0 / 0.55)" strokeWidth={4} vectorEffect="non-scaling-stroke" />
          <path d={v.d} fill="none" stroke={COLOR_ESTADO[estado]} strokeWidth={2} strokeDasharray={estado === "titulada" ? undefined : "6 4"} vectorEffect="non-scaling-stroke" />
        </svg>
        <div className="pointer-events-none absolute left-2 top-2 rounded-lg bg-black/70 px-2.5 py-1.5 text-white">
          <p key={actual.anio} className="nat-entra font-display text-cifra font-bold leading-none tabular-nums">{actual.anio}</p>
          <p className="mt-1 text-micro text-white/80">{actual.texto}</p>
        </div>
        <div className="pointer-events-none absolute right-2 top-2 flex flex-col items-end gap-1">
          <p className="flex items-center gap-1.5 rounded-lg bg-black/70 px-2.5 py-1 text-micro font-semibold text-white">
            <span aria-hidden className="h-2.5 w-2.5 rounded-[2px] border" style={{ borderColor: COLOR_ESTADO[estado], background: COLOR_ESTADO[estado] }} /> {NOMBRE_ESTADO[estado]}
          </p>
          <p className={cn("rounded-lg px-2.5 py-1 text-micro font-semibold", fase(actual.anio) === "antes" ? "bg-black/70 text-white" : "bg-white/90 text-black")}>{rotuloFase[fase(actual.anio)]}</p>
        </div>
        {minas?.total && verMinas && actual.anio >= 2018 ? (
          <p className="pointer-events-none absolute bottom-2 right-2 rounded-lg bg-black/70 px-2.5 py-1 text-micro text-white">
            <span aria-hidden className="mr-1.5 inline-block h-2.5 w-2.5 rounded-[2px] bg-[rgb(255_96_40)] align-middle" />
            {hectareas(hastaAhora)} de minería adentro hasta {actual.anio}
          </p>
        ) : null}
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
      <section aria-label="La minería dentro de la concesión" className="mt-3 rounded-xl border border-line p-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-dato font-semibold text-ink">
              <span aria-hidden className="h-3 w-3 rounded-[2px] bg-[rgb(255_96_40)]" /> La minería que ve el satélite adentro
            </p>
            <p className="mt-0.5 max-w-[68ch] text-micro leading-relaxed text-inkSoft" aria-live="polite">
              {!minas
                ? "Leyendo las cicatrices de minería de Amazon Mining Watch…"
                : !minas.cubierta
                  ? "Amazon Mining Watch sólo mira la Amazonía: para este lugar no hay minería vista por satélite."
                  : !minas.total
                    ? "De 2018 a hoy, el satélite no ve cicatrices de minería dentro de su límite."
                    : `Desde ${minas.primera}, el satélite ve ${hectareas(minas.total)} de minería dentro de su límite.${anioPedido && minas.primera && minas.primera < anioPedido ? ` Empezó antes del pedido de la concesión (${anioPedido}).` : ""} Ver minería en una concesión no dice si es legal: depende de sus permisos.`}
            </p>
          </div>
          {minas?.pixeles.length ? (
            <button type="button" aria-pressed={verMinas} onClick={() => setVerMinas((x) => !x)} className="nat-boton min-h-9 shrink-0 rounded-lg border border-line px-3 text-micro font-semibold text-ink hover:border-granate/60">
              {verMinas ? "Ocultarla en la imagen" : "Pintarla en la imagen"}
            </button>
          ) : null}
        </div>
        {minas?.total ? (
          <ol className="mt-3 flex h-24 items-end gap-1.5">
            {aniosMina.map((a) => {
              const cuadro = cuadros.find((x) => x.anio === a);
              const on = actual.anio === a;
              return (
                <li key={a} className="flex h-full min-w-0 flex-1 flex-col justify-end">
                  <button
                    type="button"
                    disabled={!cuadro}
                    onClick={() => {
                      setCorre(false);
                      setElegido(a);
                    }}
                    title={`${a}: ${hectareas(minas.porAnio[a])} nuevas${cuadro ? "" : " (sin imagen despejada ese año)"}`}
                    className={cn("nat-boton group flex h-full w-full flex-col items-center justify-end gap-1 disabled:cursor-default", !on && "opacity-80 hover:opacity-100")}
                  >
                    <span className={cn("font-mono text-micro tabular-nums", on ? "font-bold text-ink" : "text-inkSoft")}>{minas.porAnio[a] >= 10 ? Math.round(minas.porAnio[a]) : minas.porAnio[a].toLocaleString("es-PE", { maximumFractionDigits: 1 })}</span>
                    <span aria-hidden className={cn("block w-full rounded-t-sm", on ? "bg-[rgb(255_230_70)] ring-1 ring-ink" : "bg-[rgb(255_96_40)]")} style={{ height: `${Math.max(4, (minas.porAnio[a] / maxMina) * 100)}%` }} />
                    <span className={cn("font-mono text-micro tabular-nums", on ? "font-bold text-ink" : "text-inkSoft")}>{a}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        ) : null}
        {minas?.total ? <p className="mt-1.5 text-micro text-mute">Hectáreas nuevas cada año, dentro del límite. Toca un año para ver su imagen. Amazon Mining Watch (Earth Genome), CC BY 4.0.</p> : null}
      </section>
      <figcaption className="mt-2 flex flex-wrap items-center justify-between gap-2 text-micro leading-relaxed text-inkSoft">
        <span className="max-w-[70ch]">
          La línea es el límite de la concesión, con el color de su estado: amarilla y continua si está titulada, celeste y punteada si es un petitorio en trámite, gris si se extinguió. Imágenes de 30 m de la NASA (GIBS): mosaicos Landsat de 1985 a 2000 y, desde 2016, el día más despejado de cada temporada seca (Landsat y Sentinel-2). Entre 2001 y 2015 no hay imágenes de 30 m abiertas para este visor.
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
