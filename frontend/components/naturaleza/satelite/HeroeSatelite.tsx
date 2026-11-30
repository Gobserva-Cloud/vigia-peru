"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { Expand } from "lucide-react";
import { cn } from "@/lib/utils";
import { CriaturaPixel } from "../pixel/CriaturaPixel";
import { IconoPixel } from "../pixel/IconoPixel";
import type { NombreIconoPixel } from "../pixel/iconosPixel";

/**
 * El héroe de la portada de Gobserva Naturaleza (2026-11-27, la referencia y el brief «Nature Intelligence» del usuario):
 * un pedazo de la selva de Madre de Dios a toda la pantalla, desde el satélite, en dos años a la vez con una cortina de asa
 * redonda. Al llegar, la cortina se mueve sola una vez (para que se vea que se arrastra) y la imagen se acerca muy despacio.
 * Encima, el titular, las cifras reales que cuentan hasta su valor y el resumen ambiental (las alertas del año por mes).
 * Abajo, la línea del tiempo con todos los años que tienen imagen (1985, 1990, 2000 y cada año desde 2014: el hueco entre
 * 2000 y 2014 se ve, porque no hay imagen limpia), «Reproducir» que pasa por todos a pantalla completa, el mini mapa y la
 * pantalla completa. Pixel art sólo en los detalles: los íconos, las aves que cruzan, Obi el satélite y la carga.
 *
 * Imágenes: NASA GIBS. Hasta 2000, los mosaicos anuales de Landsat (WELD); desde 2014, el día más claro de la temporada seca
 * en 30 m (HLS), elegido por scripts/naturaleza/portada.py. Teselas de zoom 11 en el celular y de zoom 12 desde 1024 px (el
 * doble de detalle: a 1920 px, las de zoom 11 se veían en cuadrotes). La foto del satélite nunca se pixela a propósito.
 */

export interface AnioImagen {
  anio: number;
  tipo: "landsat" | "hls";
  fecha?: string;
  sensor?: "S30" | "L30";
}

const GIBS = "https://gibs.earthdata.nasa.gov/wmts/epsg3857/best";
const MESES = ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "set.", "oct.", "nov.", "dic."];

function teselaUrl(a: AnioImagen, z: number, x: number, y: number): string {
  if (a.tipo === "landsat") return `${GIBS}/Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual/default/${a.anio}-12-01/GoogleMapsCompatible_Level12/${z}/${y}/${x}.jpg`;
  return `${GIBS}/HLS_${a.sensor}_Nadir_BRDF_Adjusted_Reflectance/default/${a.fecha}/GoogleMapsCompatible_Level12/${z}/${y}/${x}.png`;
}

/** «Landsat, mosaico del año» o «Sentinel-2, 14 nov.»: de dónde sale la imagen de ese año. */
function origen(a: AnioImagen): string {
  if (a.tipo === "landsat") return "Landsat, mosaico del año";
  const [, m, d] = (a.fecha ?? "").split("-").map(Number);
  return `${a.sensor === "S30" ? "Sentinel-2" : "Landsat 8 y 9"}, ${d} ${MESES[m - 1]}`;
}

const formato = new Intl.NumberFormat("es-PE");

/** Una cifra que cuenta desde cero hasta su valor al cargar, si ya está a la vista (en el celular, la de más abajo nace
 *  con su valor: nada espera a un observador). Quieta con movimiento reducido. */
function Contador({ n, retraso = 0 }: { n: number; retraso?: number }) {
  const [v, setV] = useState(n);
  const el = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const r = el.current?.getBoundingClientRect();
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !r || r.top > window.innerHeight) return;
    let raf = 0;
    let t0 = 0;
    const paso = (t: number) => {
      if (!t0) t0 = t + retraso;
      const p = Math.min(1, Math.max(0, (t - t0) / 1400));
      setV(Math.round(n * (1 - Math.pow(1 - p, 4))));
      if (p < 1) raf = requestAnimationFrame(paso);
    };
    setV(0);
    raf = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(raf);
  }, [n, retraso]);
  // El valor real siempre está para el lector de pantalla (y para quien lee el HTML); el que cuenta es sólo visual.
  return (
    <span ref={el} className="tabular-nums">
      <span className="sr-only">{formato.format(n)}</span>
      <span aria-hidden>{formato.format(v)}</span>
    </span>
  );
}

/** El mosaico de teselas de un año, centrado y cubriendo el marco. Avisa cuando todas sus teselas llegaron. */
function Mosaico({ a, lugar, alt, onListo }: { a: AnioImagen; lugar: { z: number; x0: number; y0: number; columnas: number; filas: number }; alt: string; onListo?: (anio: number) => void }) {
  const caja = useRef<HTMLDivElement>(null);
  const contar = useCallback(() => {
    const imgs = caja.current?.querySelectorAll("img");
    if (imgs && [...imgs].every((i) => i.complete)) onListo?.(a.anio);
  }, [a.anio, onListo]);
  useEffect(contar, [contar]);
  return (
    <div
      ref={caja}
      className="absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2"
      style={{
        gridTemplateColumns: `repeat(${lugar.columnas}, 1fr)`,
        width: `max(100cqw, calc(100cqh * ${lugar.columnas / lugar.filas}))`,
        aspectRatio: `${lugar.columnas} / ${lugar.filas}`,
      }}
    >
      {Array.from({ length: lugar.filas }, (_, j) =>
        Array.from({ length: lugar.columnas }, (_, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            key={`${a.anio}-${j}-${i}`}
            src={teselaUrl(a, lugar.z, lugar.x0 + i, lugar.y0 + j)}
            alt={i + j === 0 ? alt : ""}
            width={256}
            height={256}
            fetchPriority={a.tipo === "hls" || a.anio === 2000 ? "high" : "auto"}
            onLoad={contar}
            onError={(e) => {
              // GIBS a veces corta una tesela cuando se piden muchas juntas: se reintenta una vez; si vuelve a fallar, se
              // esconde (queda el fondo oscuro, nunca el ícono de imagen rota).
              const img = e.currentTarget;
              if (!img.dataset.reintento) {
                img.dataset.reintento = "1";
                window.setTimeout(() => (img.src = `${teselaUrl(a, lugar.z, lugar.x0 + i, lugar.y0 + j)}?r=1`), 1200);
              } else {
                img.style.visibility = "hidden";
                contar();
              }
            }}
            className="block h-full w-full"
          />
        )),
      )}
    </div>
  );
}

/** La flecha doble del asa, en cuadros. */
function FlechasAsa() {
  return (
    <svg viewBox="0 0 16 8" width={24} height={12} shapeRendering="crispEdges" aria-hidden>
      <path d="M3 1h1v6h-1zM2 2h1v4h-1zM1 3h1v2h-1zM0 4h1v0h-1zM12 1h1v6h-1zM13 2h1v4h-1zM14 3h1v2h-1zM6 3h4v2h-4z" fill="currentColor" />
    </svg>
  );
}

export function HeroeSatelite({
  lugar,
  anios,
  silueta,
  cifras,
  notaCifras,
  resumen,
  enlaces,
}: {
  lugar: { nombre: string; detalle: string; centro: [number, number]; z: number; x0: number; y0: number; columnas: number; filas: number };
  anios: AnioImagen[];
  silueta: { ancho: number; alto: number; camino: string; lugar: [number, number] };
  cifras: { n: number; antes?: string; etiqueta: string; icono: NombreIconoPixel }[];
  notaCifras: ReactNode;
  resumen: { serie: { mes: string; n: number }[]; titulo: string; filas: { icono: NombreIconoPixel; valor: string; etiqueta: string; tono?: "fuego" | "oro" }[]; enlace: string };
  enlaces: { satelite: string; flora: string };
}) {
  const marco = useRef<HTMLDivElement>(null);
  const caja = useRef<HTMLDivElement>(null);
  const pista = useRef<HTMLDivElement>(null);
  const arrastrando = useRef(false);
  const tocado = useRef(false);
  const ultimo = anios.length - 1;
  const inicial = Math.max(0, anios.findIndex((a) => a.anio === 2000));
  const [antes, setAntes] = useState(inicial);
  const [cortina, setCortina] = useState(50);
  // El reposo de la cortina: al medio; entre 1024 y 1279 px, más a la derecha (el texto ocupa dos tercios del ancho).
  const reposo = useRef(50);
  const [z, setZ] = useState(lugar.z);
  const [corriendo, setCorriendo] = useState(false);
  const [quieto, setQuieto] = useState(false);
  const [listos, setListos] = useState<Set<number>>(() => new Set());
  const [pista0, setPista0] = useState(true);

  const listo = useCallback((anio: number) => setListos((s) => (s.has(anio) ? s : new Set(s).add(anio))), []);
  // El último año que se vio completo: se mantiene debajo mientras carga el siguiente.
  const [previo, setPrevio] = useState(inicial);
  useEffect(() => {
    if (previo === antes || !listos.has(anios[antes].anio)) return;
    // Un momento más, lo que dura el fundido, y recién ahí se suelta el anterior.
    const t = window.setTimeout(() => setPrevio(antes), 320);
    return () => window.clearTimeout(t);
  }, [antes, previo, listos, anios]);

  useEffect(() => {
    setQuieto(window.matchMedia("(prefers-reduced-motion: reduce)").matches);
    const w = window.innerWidth;
    if (w >= 1024) setZ(lugar.z + 1);
    if (w >= 1024 && w < 1280) {
      reposo.current = 66;
      setCortina(66);
    }
  }, [lugar.z]);
  const malla = z === lugar.z ? lugar : { z, x0: lugar.x0 * 2, y0: lugar.y0 * 2, columnas: lugar.columnas * 2, filas: lugar.filas * 2 };

  // Al llegar, la cortina se mueve sola una vez (de 50 a 36, a 64 y de vuelta), si nadie la tocó antes.
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const t = window.setTimeout(() => {
      const t0 = performance.now();
      const paso = (ahora: number) => {
        if (tocado.current) return;
        const p = Math.min(1, (ahora - t0) / 2600);
        const ola = Math.sin(p * Math.PI * 2) * -14 * (1 - p * 0.15);
        setCortina(reposo.current + ola * (p < 1 ? 1 : 0));
        if (p < 1) raf = requestAnimationFrame(paso);
      };
      raf = requestAnimationFrame(paso);
    }, 1600);
    return () => {
      window.clearTimeout(t);
      cancelAnimationFrame(raf);
    };
  }, []);

  const listosRef = useRef(listos);
  listosRef.current = listos;
  // El paso del tiempo: la imagen de cada año a pantalla completa, una cada 1,4 s; al llegar a hoy vuelve a la cortina.
  useEffect(() => {
    if (!corriendo) return;
    const t = window.setInterval(() => {
      setAntes((i) => {
        if (i >= ultimo) {
          setCorriendo(false);
          setCortina(reposo.current);
          return inicial;
        }
        // Si el año que está en pantalla todavía no terminó de cargar, se espera una vuelta más.
        if (!listosRef.current.has(anios[i].anio)) return i;
        return i + 1;
      });
    }, 1500);
    return () => window.clearInterval(t);
  }, [corriendo, ultimo, inicial, anios]);

  // Las teselas de los dos años siguientes, pedidas antes de que toque mostrarlas.
  useEffect(() => {
    if (!corriendo) return;
    for (const k of [1, 2]) {
      const s = anios[Math.min(ultimo, antes + k)];
      for (let j = 0; j < malla.filas; j++) for (let i = 0; i < malla.columnas; i++) new Image().src = teselaUrl(s, malla.z, malla.x0 + i, malla.y0 + j);
    }
  }, [corriendo, antes, anios, ultimo, malla.z, malla.x0, malla.y0, malla.filas, malla.columnas]);

  // El año elegido, a la vista en la fila de años del celular (sin mover la página).
  useEffect(() => {
    const p = pista.current;
    const b = p?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (p && b) p.scrollLeft = b.offsetLeft - p.clientWidth / 2 + b.offsetWidth / 2;
  }, [antes]);

  const tocar = () => {
    tocado.current = true;
    setPista0(false);
  };
  const reproducir = () => {
    tocar();
    if (corriendo) {
      setCorriendo(false);
      setCortina(reposo.current);
      return;
    }
    setAntes(0);
    setCortina(100);
    setCorriendo(true);
  };
  const elegir = (i: number) => {
    tocar();
    setCorriendo(false);
    setCortina((c) => (c >= 100 ? reposo.current : c));
    setAntes(i);
  };
  const mover = (x: number) => {
    const r = caja.current?.getBoundingClientRect();
    if (r) setCortina(Math.max(2, Math.min(98, ((x - r.left) / r.width) * 100)));
  };
  const pantallaCompleta = () => {
    const el = marco.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.();
  };

  const aAntes = anios[antes];
  const aAhora = anios[ultimo];
  const cargando = !listos.has(aAntes.anio) || !listos.has(aAhora.anio);
  const maxSerie = Math.max(1, ...resumen.serie.map((s) => s.n));
  const y = (n: number) => 36 - (n / maxSerie) * 32;
  const puntos = resumen.serie.map((s, i) => `${(i / Math.max(1, resumen.serie.length - 1)) * 100},${y(s.n)}`).join(" ");
  const [lon, lat] = lugar.centro;
  const coordenadas = `${Math.abs(lat).toFixed(2).replace(".", ",")}° S ${Math.abs(lon).toFixed(2).replace(".", ",")}° O`;
  const entra = (ms: number) => ({ ["--nat-retraso" as string]: `${ms}ms` }) as CSSProperties;

  const texto = (
    <div className="max-w-[40rem]">
      <p className="nat-entra flex flex-wrap items-center gap-x-3 gap-y-1" style={entra(80)}>
        <span className="nat-vidrio inline-flex items-center gap-2 rounded-full py-1.5 pl-2.5 pr-3.5 text-dato font-semibold text-white">
          <IconoPixel nombre="lugar" tamano={15} className="text-[rgb(var(--heroe-acento))]" /> {lugar.nombre}
        </span>
        <span className="font-mono text-rotulo text-white/70">{coordenadas}</span>
      </p>
      <h1 id="heroe-t" className="mt-5 font-display text-portada font-bold leading-[0.98] tracking-[-0.035em] text-white sm:text-vitrina lg:text-[clamp(3rem,4.25vw,5.4rem)] [@media(min-width:1024px)_and_(max-height:820px)]:text-[3rem]">
        <span className="nat-entra block" style={entra(220)}>
          La naturaleza del Perú, vigilada.
        </span>
        <span className="nat-entra block text-[rgb(var(--heroe-acento))]" style={entra(520)}>
          Y a la vista de todos.
        </span>
      </h1>
      <p className="nat-entra mt-5 max-w-[44ch] text-destacado leading-relaxed text-white/85 lg:text-bloque" style={entra(800)}>
        Satélites, radares y registros del Estado en un solo mapa: el bosque que se tala, el oro que se saca, el fuego, el mar y quién tiene derechos sobre cada territorio. Escribe tu distrito y mira qué pasa ahí, de {anios[0].anio} a hoy.
      </p>
      <div className="nat-entra mt-7 flex flex-wrap gap-3" style={entra(960)}>
        <Link
          href={enlaces.satelite}
          className="nat-boton group inline-flex min-h-12 items-center gap-2.5 rounded-xl bg-[rgb(var(--heroe-acento))] px-5 text-cuerpo font-bold text-[rgb(var(--heroe-sobre-acento))]"
        >
          <IconoPixel nombre="explorar" tamano={18} /> Busca tu lugar
          <IconoPixel nombre="flecha" tamano={12} className="transition-transform duration-rapido group-hover:translate-x-0.5" />
        </Link>
        <Link
          href={enlaces.flora}
          className="nat-boton inline-flex min-h-12 items-center gap-2.5 rounded-xl border border-white/30 bg-white/5 px-5 text-cuerpo font-semibold text-white backdrop-blur-sm hover:border-white/60 hover:bg-white/10"
        >
          <IconoPixel nombre="satelite" tamano={18} className="text-[rgb(var(--heroe-acento))]" /> Explorar desde el satélite
        </Link>
      </div>
      <dl className="nat-entra nat-vidrio mt-8 grid grid-cols-3 rounded-2xl py-4" style={entra(1120)}>
        {cifras.map((c, i) => (
          <div key={c.etiqueta} className={cn("flex min-w-0 flex-col gap-1.5 px-3 sm:flex-row sm:items-center sm:gap-3 sm:px-5", i > 0 && "border-l border-white/12")}>
            <IconoPixel nombre={c.icono} tamano={24} className="hidden text-[rgb(var(--heroe-acento))] sm:block" />
            <div className="min-w-0">
              <dd className="font-display text-bloque font-bold leading-none text-white sm:text-cifra">
                {c.antes}
                <Contador n={c.n} retraso={i * 120} />
              </dd>
              <dt className="mt-1 text-micro leading-snug text-white/75 sm:text-meta">{c.etiqueta}</dt>
            </div>
          </div>
        ))}
      </dl>
      <p className="nat-entra mt-2.5 text-micro leading-relaxed text-white/60" style={entra(1200)}>
        {notaCifras}
      </p>
    </div>
  );

  const tarjetaResumen = (
    <div className="nat-vidrio w-full rounded-2xl p-5 lg:w-[20rem]">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-cuerpo font-bold text-white">
          <IconoPixel nombre="alerta" tamano={18} className="text-[rgb(var(--heroe-acento))]" /> Resumen ambiental
        </p>
        <span className="font-mono text-rotulo text-white/60">{resumen.serie[resumen.serie.length - 1]?.mes}</span>
      </div>
      <svg viewBox="0 0 100 40" preserveAspectRatio="none" role="img" aria-label={resumen.titulo} className="mt-4 h-20 w-full overflow-visible">
        {[12, 24, 36].map((g) => (
          <line key={g} x1="0" x2="100" y1={g} y2={g} stroke="rgb(255 255 255 / 0.08)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        ))}
        <polygon points={`0,40 ${puntos} 100,40`} fill="rgb(var(--heroe-acento) / 0.16)" />
        <polyline points={puntos} fill="none" stroke="rgb(var(--heroe-acento))" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      <div aria-hidden className="mt-1 flex justify-between font-mono text-micro text-white/50">
        <span>{resumen.serie[0]?.mes}</span>
        <span>{resumen.serie[resumen.serie.length - 1]?.mes}</span>
      </div>
      <p className="mt-1.5 text-micro leading-snug text-white/65">{resumen.titulo}</p>
      <ul className="mt-3 divide-y divide-white/10">
        {resumen.filas.map((f) => (
          <li key={f.etiqueta} className="flex items-center gap-3 py-2.5">
            <IconoPixel
              nombre={f.icono}
              tamano={24}
              className={f.tono === "fuego" ? "text-[rgb(var(--nat-brasa))]" : f.tono === "oro" ? "text-[rgb(var(--nat-pepita))]" : "text-[rgb(var(--heroe-acento))]"}
            />
            <span className="min-w-0">
              <span className="block font-display text-bloque font-bold tabular-nums leading-tight text-white">{f.valor}</span>
              <span className="block text-meta leading-snug text-white/75">{f.etiqueta}</span>
            </span>
          </li>
        ))}
      </ul>
      <Link href={resumen.enlace} className="nat-boton group mt-2 flex min-h-11 items-center justify-center gap-2 rounded-xl bg-white/10 text-dato font-semibold text-white hover:bg-white/15">
        Ver más detalles <IconoPixel nombre="flecha" tamano={12} className="transition-transform duration-rapido group-hover:translate-x-0.5" />
      </Link>
    </div>
  );

  const botonPlay = (
    <button
      type="button"
      onClick={reproducir}
      aria-label={corriendo ? "Pausar" : `Ver todos los años, de ${anios[0].anio} a ${aAhora.anio}`}
      className="nat-boton grid h-11 w-11 shrink-0 place-items-center rounded-full bg-white text-[rgb(var(--nat-negro))]"
    >
      <IconoPixel nombre={corriendo ? "pausa" : "play"} tamano={16} className={corriendo ? "" : "translate-x-px"} />
    </button>
  );

  return (
    <section data-heroe-naturaleza aria-labelledby="heroe-t" className="nat-heroe nat-noche relative isolate -mt-16 bg-[rgb(var(--nat-negro))] text-white sm:-mt-[68px]">
      <div ref={marco} className="relative h-[58svh] min-h-[24rem] overflow-hidden bg-[rgb(var(--nat-negro))] lg:h-[100svh] lg:max-h-[66rem] lg:min-h-[46rem]">
        <div
          ref={caja}
          className="absolute inset-0 [container-type:size]"
          onPointerDown={(e) => {
            // Con el ratón, un clic en cualquier parte de la imagen lleva la cortina ahí y se puede arrastrar.
            if (e.pointerType !== "mouse" || cortina >= 100 || (e.target as HTMLElement).closest("a,button,[role=slider]")) return;
            tocar();
            arrastrando.current = true;
            e.currentTarget.setPointerCapture(e.pointerId);
            mover(e.clientX);
          }}
          onPointerMove={(e) => arrastrando.current && e.pointerType === "mouse" && mover(e.clientX)}
          onPointerUp={() => (arrastrando.current = false)}
        >
          <div className={cn("absolute inset-0", !quieto && "nat-respira")}>
            <Mosaico a={aAhora} lugar={malla} alt={`${lugar.detalle} desde el satélite en ${aAhora.anio}`} onListo={listo} />
          </div>
          <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - cortina}% 0 0)` }}>
            <div className={cn("absolute inset-0", !quieto && "nat-respira")}>
              {/* El año que ya se veía se queda debajo hasta que el nuevo termina de llegar: si se quitara antes, en el hueco
                  asomaría la imagen de hoy, que está siempre al fondo (se veía un parpadeo de 2026 entre año y año). */}
              {previo !== antes ? (
                <div key={anios[previo].anio} className="absolute inset-0">
                  <Mosaico a={anios[previo]} lugar={malla} alt="" onListo={listo} />
                </div>
              ) : null}
              <div key={aAntes.anio} className="absolute inset-0 transition-opacity duration-300 ease-out" style={{ opacity: previo === antes || listos.has(aAntes.anio) ? 1 : 0 }}>
                <Mosaico a={aAntes} lugar={malla} alt={`${lugar.detalle} desde el satélite en ${aAntes.anio}`} onListo={listo} />
              </div>
            </div>
          </div>
        </div>

        {/* Velos para leer encima de la imagen: arriba (la cabecera), a la izquierda (el texto) y abajo (la línea del tiempo). */}
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-[rgb(var(--nat-negro)/0.70)] to-transparent" />
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 hidden w-[66%] bg-gradient-to-r from-[rgb(var(--nat-negro)/0.90)] via-[rgb(var(--nat-negro)/0.50)] to-transparent lg:block" />
        <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[rgb(var(--nat-negro))] via-[rgb(var(--nat-negro)/0.55)] to-transparent" />

        {/* Las aves que cruzan y Obi, el satélite que observa: decorativos, quietos con movimiento reducido. */}
        <div aria-hidden className="pointer-events-none absolute left-[48%] right-0 top-[19%] hidden h-24 overflow-hidden md:block">
          {[
            { top: "10%", vuelta: "26s", retraso: "-4s", escala: 3 },
            { top: "38%", vuelta: "31s", retraso: "-17s", escala: 2 },
            { top: "62%", vuelta: "29s", retraso: "-9s", escala: 2 },
          ].map((p, i) => (
            <div key={i} className="nat-vuela absolute left-0 opacity-80" style={{ top: p.top, ["--nat-vuelta" as string]: p.vuelta, animationDelay: p.retraso } as CSSProperties}>
              <CriaturaPixel nombre="pajaro" escala={p.escala} duracion={500 + i * 90} />
            </div>
          ))}
        </div>
        <div aria-hidden className="pointer-events-none absolute right-[14%] top-[15%] hidden xl:block">
          <div className="nat-flota relative">
            <CriaturaPixel nombre="obi" escala={3} duracion={2400} className="drop-shadow-[0_6px_10px_rgb(0_0_0/0.5)]" />
            <CriaturaPixel nombre="haz" escala={5} duracion={900} className="absolute left-1/2 top-[2.1rem] -translate-x-1/2 opacity-60" />
          </div>
        </div>

        {/* La cortina: la línea, el asa y los dos años. */}
        {cortina < 100 ? (
          <>
            <div aria-hidden className="pointer-events-none absolute inset-y-0 z-10 w-px bg-white/90 shadow-[0_0_0_1px_rgb(0_0_0/0.25)]" style={{ left: `${cortina}%` }} />
            <div
              role="slider"
              tabIndex={0}
              aria-label={`Cortina entre ${aAntes.anio} y ${aAhora.anio}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(cortina)}
              aria-valuetext={`${Math.round(cortina)} % de ${aAntes.anio}`}
              onPointerDown={(e) => {
                tocar();
                arrastrando.current = true;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => arrastrando.current && mover(e.clientX)}
              onPointerUp={() => (arrastrando.current = false)}
              onPointerCancel={() => (arrastrando.current = false)}
              onKeyDown={(e) => {
                const k = e.shiftKey ? 10 : 4;
                if (e.key === "ArrowLeft") setCortina((c) => Math.max(2, c - k));
                else if (e.key === "ArrowRight") setCortina((c) => Math.min(98, c + k));
                else if (e.key === "Home") setCortina(2);
                else if (e.key === "End") setCortina(98);
                else return;
                e.preventDefault();
                tocar();
              }}
              className="nat-asa absolute top-[46%] z-20 grid h-14 w-14 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none place-items-center rounded-full border-2 border-white bg-[rgb(var(--nat-negro)/0.55)] text-white backdrop-blur-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[rgb(var(--heroe-acento))] lg:top-[52%]"
              style={{ left: `${cortina}%` }}
            >
              {pista0 && !quieto && <span aria-hidden className="nat-asa-onda absolute inset-0 rounded-full border-2 border-[rgb(var(--heroe-acento))]" />}
              <FlechasAsa />
            </div>
            <div className="pointer-events-none absolute top-[5.25rem] z-10 -translate-x-[calc(100%+0.75rem)] text-right lg:top-[5.5rem]" style={{ left: `${cortina}%` }}>
              <span className="block font-mono text-[1.375rem] font-bold leading-none tabular-nums text-white [text-shadow:0_1px_8px_rgb(0_0_0/0.7)]">{aAntes.anio}</span>
              <span className="mt-1 block whitespace-nowrap font-mono text-micro text-white/75 [text-shadow:0_1px_6px_rgb(0_0_0/0.8)]">{origen(aAntes)}</span>
            </div>
            <div className="pointer-events-none absolute top-[5.25rem] z-10 translate-x-3 lg:top-[5.5rem]" style={{ left: `${cortina}%` }}>
              <span className="block font-mono text-[1.375rem] font-bold leading-none tabular-nums text-white [text-shadow:0_1px_8px_rgb(0_0_0/0.7)]">{aAhora.anio}</span>
              <span className="mt-1 block whitespace-nowrap font-mono text-micro text-white/75 [text-shadow:0_1px_6px_rgb(0_0_0/0.8)]">{origen(aAhora)}</span>
            </div>
          </>
        ) : (
          <div aria-live="polite" className="pointer-events-none absolute right-4 top-[5.25rem] z-10 text-right lg:right-10 lg:top-[6rem]">
            <span className="block font-mono text-portada font-bold leading-none tabular-nums text-white [text-shadow:0_2px_12px_rgb(0_0_0/0.7)]">{aAntes.anio}</span>
            <span className="mt-1 block font-mono text-rotulo text-white/80">{origen(aAntes)}</span>
          </div>
        )}
        {cargando && (
          <span role="status" className="nat-vidrio absolute bottom-20 left-1/2 z-20 inline-flex -translate-x-1/2 items-center gap-2 rounded-full px-3 py-1.5 font-mono text-rotulo text-white lg:bottom-28">
            <span aria-hidden className="nat-cargando inline-flex gap-[3px]">
              <i />
              <i />
              <i />
            </span>
            Cargando {aAntes.anio}
          </span>
        )}

        {/* La línea del tiempo, el mini mapa y la pantalla completa. */}
        <div className="absolute inset-x-0 bottom-3 z-20 lg:bottom-7">
          <div className="mx-auto flex w-full max-w-[1680px] items-end gap-3 px-3 lg:px-10">
            <div className="nat-vidrio flex min-w-0 flex-1 items-center gap-2 rounded-full p-1.5 pr-3 lg:max-w-max lg:gap-4 lg:pr-6">
              {botonPlay}
              {/* Celular: una fila de años que se desliza. */}
              <div ref={pista} role="group" aria-label="Año de la izquierda" className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none] lg:hidden [&::-webkit-scrollbar]:hidden">
                {/* recorte: el último año no se elige, es la imagen de la derecha (va fijo en la línea de la computadora). */}
                {anios.slice(0, ultimo).map((a, i) => (
                  <button
                    key={a.anio}
                    type="button"
                    aria-pressed={antes === i && !corriendo}
                    onClick={() => elegir(i)}
                    className={cn(
                      "min-h-11 shrink-0 rounded-full px-3 font-mono text-dato font-semibold tabular-nums transition-colors duration-rapido",
                      antes === i && !corriendo ? "bg-[rgb(var(--heroe-acento))] text-[rgb(var(--heroe-sobre-acento))]" : "text-white/85 hover:bg-white/10",
                    )}
                  >
                    {a.anio}
                  </button>
                ))}
              </div>
              {/* Computadora: la línea del tiempo con todos los años; el hueco de 2000 a 2014, punteado. */}
              <div role="group" aria-label="Año de la izquierda" className="hidden items-end lg:flex">
                {anios.map((a, i) => {
                  const hueco = i > 0 && a.anio - anios[i - 1].anio > 2;
                  const elegido = i === antes;
                  const enRango = i >= antes && i <= ultimo && !corriendo;
                  const esHoy = i === ultimo;
                  return (
                    <div key={a.anio} className="flex items-end">
                      {i > 0 && (
                        <span
                          aria-hidden
                          className={cn("mb-[13px] block h-0.5", hueco ? "w-8 bg-[repeating-linear-gradient(90deg,rgb(255_255_255/0.35)_0_3px,transparent_3px_7px)] xl:w-14" : "w-2 xl:w-4", !hueco && (enRango && i > antes ? "bg-[rgb(var(--heroe-acento))]" : "bg-white/25"))}
                          title={hueco ? `De ${anios[i - 1].anio + 1} a ${a.anio - 1}, sin imagen limpia de esta zona` : undefined}
                        />
                      )}
                      <button
                        type="button"
                        disabled={esHoy}
                        aria-pressed={esHoy ? undefined : elegido && !corriendo}
                        aria-label={esHoy ? `${a.anio}, la imagen de la derecha` : `Comparar ${a.anio} con ${aAhora.anio}`}
                        onClick={() => elegir(i)}
                        className="group flex w-8 flex-col items-center gap-1.5 disabled:cursor-default xl:w-10"
                      >
                        <span
                          className={cn(
                            "font-mono text-micro tabular-nums transition-colors duration-rapido xl:text-rotulo",
                            elegido ? "font-bold text-[rgb(var(--heroe-acento))]" : esHoy ? "font-bold text-white" : "text-white/60 group-hover:text-white",
                          )}
                        >
                          {a.anio}
                        </span>
                        <span
                          className={cn(
                            "mb-2 block transition-all duration-rapido",
                            elegido
                              ? "h-3 w-3 bg-[rgb(var(--heroe-acento))] shadow-[0_0_0_3px_rgb(var(--heroe-acento)/0.25)]"
                              : esHoy
                                ? "h-3 w-3 bg-white"
                                : "h-2 w-2 bg-white/45 group-hover:h-2.5 group-hover:w-2.5 group-hover:bg-white",
                          )}
                        />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="hidden items-end gap-2 lg:ml-auto lg:flex">
              <span className="nat-vidrio hidden h-[5.5rem] w-[5.5rem] place-items-center rounded-full p-3.5 xl:grid" title={`${lugar.nombre}, en el mapa del Perú`}>
                <svg viewBox={`-4 -4 ${silueta.ancho + 8} ${silueta.alto + 8}`} className="h-full w-full overflow-visible" role="img" aria-label={`${lugar.nombre}, en el mapa del Perú`}>
                  <path d={silueta.camino} fill="rgb(var(--heroe-acento) / 0.16)" stroke="rgb(var(--heroe-acento) / 0.9)" strokeWidth="2.5" strokeLinejoin="round" />
                  {!quieto && <circle cx={silueta.lugar[0]} cy={silueta.lugar[1]} r="9" fill="rgb(var(--heroe-acento) / 0.45)" className="nat-ping" style={{ transformOrigin: `${silueta.lugar[0]}px ${silueta.lugar[1]}px` }} />}
                  <rect x={silueta.lugar[0] - 5} y={silueta.lugar[1] - 5} width="10" height="10" fill="rgb(var(--heroe-acento))" stroke="rgb(var(--nat-negro))" strokeWidth="2" />
                </svg>
              </span>
              <button type="button" onClick={pantallaCompleta} aria-label="Ver la imagen en pantalla completa" className="nat-boton nat-vidrio grid h-12 w-12 place-items-center rounded-xl text-white hover:bg-white/10">
                <Expand size={18} aria-hidden />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* El texto y el resumen, una sola vez: en el celular y la tableta, debajo de la imagen; en la computadora, encima (sin
          tapar el arrastre de la imagen donde no hay texto). El resumen no entra al lado del texto antes de 1280 px. */}
      <div className="grid gap-8 px-4 pb-12 pt-8 sm:px-6 md:grid-cols-[minmax(0,1fr)_20rem] md:items-start lg:pointer-events-none lg:absolute lg:inset-x-0 lg:bottom-32 lg:top-[8.5rem] lg:mx-auto lg:flex lg:max-w-[1680px] lg:items-center lg:justify-between lg:gap-10 lg:p-0 lg:px-10">
        <div className="lg:pointer-events-auto">{texto}</div>
        <div className="nat-entra lg:pointer-events-auto lg:mt-24 lg:hidden xl:block" style={entra(1300)}>
          {tarjetaResumen}
        </div>
      </div>
    </section>
  );
}
