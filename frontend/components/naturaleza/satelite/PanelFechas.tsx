"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, MapPin, Pause, Play, RotateCw, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ANIOS_LANDSAT,
  PRIMER_DIA,
  SENSOR,
  buscarFechasClaras,
  etiquetaImagen,
  mesCorto,
  mismaImagen,
  type FechaClara,
  type Imagen,
} from "./fechasSatelite";

/**
 * La pestaña «Fechas» del visor satelital (Gobserva Naturaleza): las imágenes de 30 m despejadas del lugar que se mira,
 * una por mes (dos años) o una por año (desde 2016), como miniaturas reales; el paso del tiempo (las recorre de la más
 * vieja a la más nueva); los mosaicos Landsat de 1985, 1990 y 2000; y cualquier día desde el año 2000 en 250 a 375 m.
 * Tocar una fecha la muestra o, con «Usarla como antes», la pone del otro lado de la cortina.
 */

type Busqueda = { resultados: FechaClara[]; hechos: number; total: number; cargando: boolean; error: boolean; lugar: [number, number] | null; modo: "meses" | "anios" };
const VACIA: Busqueda = { resultados: [], hechos: 0, total: 0, cargando: false, error: false, lugar: null, modo: "meses" };

function sumarDias(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Si el mapa se movió lo bastante (unos 13 km) como para que las fechas encontradas ya no sean de este lugar. */
const lejos = (a: [number, number] | null, b: [number, number] | null) => !a || !b || Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.12;

export function PanelFechas({
  centro,
  ayer,
  vista,
  antes,
  elegir,
  timelapse,
  irALugares,
}: {
  /** El centro del mapa (lon, lat) si está lo bastante cerca para buscar fechas; si no, null. */
  centro: [number, number] | null;
  ayer: string;
  vista: Imagen;
  antes: Imagen | null;
  elegir: (i: Imagen, como: "ver" | "antes") => void;
  timelapse: { corriendo: boolean; alternar: (cuadros: Imagen[]) => void };
  irALugares: () => void;
}) {
  const [modo, setModo] = useState<"meses" | "anios">("meses");
  const [como, setComo] = useState<"ver" | "antes">("ver");
  const [b, setB] = useState<Busqueda>(VACIA);
  const control = useRef<AbortController | null>(null);
  const [dia, setDia] = useState(vista.tipo === "diaria" ? vista.fecha : ayer);

  const buscar = (lugar: [number, number], m: "meses" | "anios") => {
    control.current?.abort();
    const c = new AbortController();
    control.current = c;
    setB({ ...VACIA, cargando: true, lugar, modo: m });
    buscarFechasClaras(lugar[0], lugar[1], m, ayer, (resultados, hechos, total) => !c.signal.aborted && setB((x) => ({ ...x, resultados, hechos, total })), c.signal)
      .then(() => !c.signal.aborted && setB((x) => ({ ...x, cargando: false })))
      .catch(() => !c.signal.aborted && setB((x) => ({ ...x, cargando: false, error: true })));
  };

  // La primera vez que hay un lugar (o al cambiar entre meses y años), se busca solo.
  useEffect(() => {
    // Cambiar de modo cancela la búsqueda en curso (buscar aborta la anterior) y empieza la nueva.
    if (centro && (!b.lugar || b.modo !== modo)) buscar(centro, modo);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [centro, modo]);

  useEffect(() => () => control.current?.abort(), []);

  const tocar = (i: Imagen) => {
    elegir(i, como);
    if (como === "antes") setComo("ver");
  };

  const cuadros: Imagen[] = [...b.resultados].reverse().map((r) => ({ tipo: "hls", fecha: r.fecha, sensor: r.sensor }));
  const movido = centro && b.lugar && lejos(centro, b.lugar);

  const segmento = (activo: boolean) =>
    cn("min-h-11 rounded-md border px-2 text-dato transition-colors duration-rapido", activo ? "border-granate bg-granate/10 font-semibold text-ink" : "border-line text-inkSoft hover:border-granate/60");

  return (
    <div className="mt-3 grid gap-4">
      <div className="text-meta text-inkSoft">
        <p>
          Ves: <b className="font-semibold text-ink">{etiquetaImagen(vista)}</b>
        </p>
        {antes ? (
          <p>
            Antes: <b className="font-semibold text-ink">{etiquetaImagen(antes)}</b>
          </p>
        ) : null}
      </div>

      <fieldset>
        <legend className="text-meta font-semibold text-inkSoft">Al tocar una fecha</legend>
        <div className="mt-1 grid grid-cols-2 gap-1">
          <button type="button" aria-pressed={como === "ver"} onClick={() => setComo("ver")} className={segmento(como === "ver")}>
            Verla
          </button>
          <button type="button" aria-pressed={como === "antes"} onClick={() => setComo("antes")} className={segmento(como === "antes")}>
            Usarla como «antes»
          </button>
        </div>
      </fieldset>

      <section aria-labelledby="f30-t">
        <h3 id="f30-t" className="text-cuerpo font-bold text-ink">
          Este lugar en 30 m
        </h3>
        <div className="mt-1 grid grid-cols-2 gap-1">
          <button type="button" aria-pressed={modo === "meses"} onClick={() => setModo("meses")} className={segmento(modo === "meses")}>
            Mes a mes, 2 años
          </button>
          <button type="button" aria-pressed={modo === "anios"} onClick={() => setModo("anios")} className={segmento(modo === "anios")}>
            Año a año, desde 2016
          </button>
        </div>

        {!centro ? (
          <div className="mt-3 rounded-lg border border-line p-3 text-meta text-inkSoft">
            Acércate a un lugar para ver sus fechas, o elige uno de la lista.
            <button type="button" onClick={irALugares} className="mt-1 flex min-h-11 items-center gap-1.5 font-semibold text-granate hover:underline">
              <MapPin size={15} aria-hidden /> Dónde mirar
            </button>
          </div>
        ) : (
          <>
            {movido ? (
              <button
                type="button"
                onClick={() => buscar(centro, modo)}
                className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-granate text-dato font-semibold text-ink hover:bg-granate/10"
              >
                <Search size={15} aria-hidden /> Buscar las fechas de aquí
              </button>
            ) : null}

            {b.cargando ? (
              <div className="mt-2" aria-live="polite">
                <p className="text-meta text-inkSoft">
                  Buscando días despejados{b.total ? `: ${b.hechos} de ${b.total} ${b.modo === "meses" ? "meses" : "años"}` : "…"}
                </p>
                <div aria-hidden className="mt-1 flex gap-px">
                  {Array.from({ length: 20 }, (_, i) => (
                    <span key={i} className="h-2 flex-1" style={{ background: b.total && i < Math.round((b.hechos / b.total) * 20) ? "rgb(var(--granate))" : "rgb(var(--line))" }} />
                  ))}
                </div>
              </div>
            ) : null}

            {b.error ? (
              <p className="mt-2 text-meta text-inkSoft">
                El catálogo de la NASA no respondió.{" "}
                <button type="button" onClick={() => buscar(centro, modo)} className="inline-flex min-h-11 items-center gap-1 font-semibold text-granate hover:underline">
                  <RotateCw size={13} aria-hidden /> Volver a intentar
                </button>
              </p>
            ) : null}

            {!b.cargando && !b.error && b.lugar && !b.resultados.length ? (
              <p className="mt-2 text-meta text-inkSoft">No encontramos días despejados aquí: las nubes lo tapan casi siempre. Prueba los mosaicos de abajo.</p>
            ) : null}

            {cuadros.length > 1 ? (
              <button
                type="button"
                onClick={() => timelapse.alternar(cuadros)}
                aria-pressed={timelapse.corriendo}
                className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-full bg-granate text-dato font-bold text-paper hover:bg-granate-700"
              >
                {timelapse.corriendo ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
                {timelapse.corriendo ? "Pausar" : `Ver el paso del tiempo (${cuadros.length} imágenes)`}
              </button>
            ) : null}

            <ul className="mt-2 grid grid-cols-3 gap-1.5">
              {b.resultados.map((r) => {
                const i: Imagen = { tipo: "hls", fecha: r.fecha, sensor: r.sensor };
                const esVista = mismaImagen(i, vista);
                const esAntes = mismaImagen(i, antes);
                return (
                  <li key={`${r.fecha}-${r.sensor}`}>
                    <button
                      type="button"
                      onClick={() => tocar(i)}
                      aria-pressed={esVista}
                      aria-label={`${etiquetaImagen(i)}, se ve el ${Math.round(r.nitidez * 100)} %${esAntes ? ", es el antes" : ""}`}
                      className={cn(
                        "group relative block w-full overflow-hidden rounded-md border-2 text-left transition-colors duration-rapido",
                        esVista ? "border-granate" : esAntes ? "border-[rgb(var(--nat-alerta))]" : "border-transparent hover:border-granate/60",
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={r.miniatura} alt="" loading="lazy" className="block aspect-square w-full bg-paperDeep object-cover [image-rendering:pixelated]" />
                      <span className="absolute inset-x-0 bottom-0 bg-black/70 px-1.5 py-0.5 text-micro font-semibold leading-tight text-white">
                        {b.modo === "meses" ? mesCorto(r.fecha) : r.fecha.slice(0, 4)}
                        <span className="block font-normal opacity-80">{SENSOR[r.sensor]}</span>
                      </span>
                      {esAntes ? <span className="absolute left-1 top-1 rounded bg-black/70 px-1 text-micro font-semibold text-white">Antes</span> : null}
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <section aria-labelledby="fl-t">
        <h3 id="fl-t" className="text-cuerpo font-bold text-ink">
          Antes de 2001: mosaicos Landsat
        </h3>
        <p className="text-meta text-inkSoft">Un año entero sin nubes, en 30 m. Úsalos como «antes» para ver cuánto cambió.</p>
        <div className="mt-1 grid grid-cols-3 gap-1">
          {ANIOS_LANDSAT.map((anio) => {
            const i: Imagen = { tipo: "landsat", anio };
            return (
              <button
                key={anio}
                type="button"
                aria-pressed={mismaImagen(i, vista) || mismaImagen(i, antes)}
                onClick={() => tocar(i)}
                className={segmento(mismaImagen(i, vista) || mismaImagen(i, antes))}
              >
                {anio}
              </button>
            );
          })}
        </div>
      </section>

      <section aria-labelledby="fd-t">
        <h3 id="fd-t" className="text-cuerpo font-bold text-ink">
          Un día cualquiera, desde 2000
        </h3>
        <p className="text-meta text-inkSoft">Una imagen por día de todo el Perú, de 250 a 375 m: sirve para ver humo, ríos y grandes claros.</p>
        <div className="mt-1 flex items-center gap-1">
          <button
            type="button"
            aria-label="Día anterior"
            onClick={() => {
              const d = sumarDias(dia, -1);
              setDia(d);
              tocar({ tipo: "diaria", fecha: d });
            }}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-md border border-line text-ink hover:border-granate"
          >
            <ChevronLeft size={16} aria-hidden />
          </button>
          <label className="min-w-0 flex-1">
            <span className="sr-only">Día de la imagen diaria</span>
            <input
              type="date"
              value={dia}
              min={PRIMER_DIA}
              max={ayer}
              onChange={(e) => {
                if (!e.target.value) return;
                setDia(e.target.value);
                tocar({ tipo: "diaria", fecha: e.target.value });
              }}
              className="h-11 w-full rounded-md border border-line bg-paper px-2 text-destacado text-ink"
            />
          </label>
          <button
            type="button"
            aria-label="Día siguiente"
            onClick={() => {
              if (dia >= ayer) return;
              const d = sumarDias(dia, 1);
              setDia(d);
              tocar({ tipo: "diaria", fecha: d });
            }}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-md border border-line text-ink hover:border-granate"
          >
            <ChevronRight size={16} aria-hidden />
          </button>
        </div>
      </section>
    </div>
  );
}
