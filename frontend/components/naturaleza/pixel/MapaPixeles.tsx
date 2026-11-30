"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent as EventoPuntero, type ReactNode } from "react";
import { ArrowRight, Pause, Play, RotateCcw } from "lucide-react";
import { useModo } from "@/lib/modo";
import { cn } from "@/lib/utils";
import type { Grilla } from "@/lib/naturaleza/datos";

/**
 * El Perú en cuadros (Gobserva Naturaleza, 2026-11-27): cada cuadro, unos 16 km de lado, sobre la grilla que arma
 * scripts/naturaleza/geobosques.py. Debajo, el bosque en tres verdes (cuánto del cuadro es bosque húmedo); encima, lo que se
 * perdió en tres tierras, cuadro por cuadro, hasta el cuadro de tiempo elegido; lo nuevo de ese cuadro de tiempo, encendido.
 *
 * Los cuadros de tiempo son los meses de las alertas (portada) o los años de la pérdida (deforestación). «Reproducir» los
 * pinta uno tras otro, a pasos (el píxel no se desliza); al entrar en pantalla corre solo una vez. En el último, si hay una
 * entrega reciente (`ultima`), sus cuadros parpadean. Con movimiento reducido no corre ni parpadea: queda el último cuadro.
 *
 * Pasar el puntero o tocar un cuadro elige su departamento: los demás se apagan y el panel dice sus cifras. Todo se dibuja
 * en un <canvas> (unos 6 mil cuadros), en píxeles del dispositivo, con los colores de globals.css (--nat-*), que siguen al
 * modo día o noche. Para lectores de pantalla, el mapa se describe en `descripcion` y las cifras van en texto al lado.
 */

export interface CuadroTiempo {
  /** «Ene», «2001». */
  corto: string;
  /** «enero de 2026», «2001». */
  largo: string;
  /** La cifra oficial de ese cuadro de tiempo (alertas del mes), si la hay. */
  valor: number | null;
  /** Base64: un byte por cuadro de tierra, cuánto de él tiene alertas o pérdida en este cuadro de tiempo. */
  capa: string;
}

export interface DepartamentoMapa {
  codigo: number;
  nombre: string;
  /** La cifra del departamento en todo el periodo (alertas del año) y en la última entrega. */
  total: number;
  ultima?: number;
}

type Colores = Record<"suelo" | "b1" | "b2" | "b3" | "p2" | "alerta" | "fuego" | "oro" | "borde", string>;

/** Los colores del mapa, leídos del propio lienzo: las variables --nat-* viven en el marco del producto (data-producto). */
function leerColores(el: Element): Colores {
  const s = getComputedStyle(el);
  const v = (n: string) => `rgb(${s.getPropertyValue(n).trim().split(/\s+/).join(",")})`;
  return {
    suelo: v("--nat-suelo"),
    b1: v("--nat-bosque-1"),
    b2: v("--nat-bosque-2"),
    b3: v("--nat-bosque-3"),
    p2: v("--nat-perdida-2"),
    fuego: v("--nat-fuego"),
    oro: v("--nat-oro"),
    alerta: v("--nat-alerta"),
    borde: v("--nat-borde"),
  };
}

function bytes(b64: string): Uint8Array {
  const s = atob(b64);
  const a = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i);
  return a;
}

const PASO_MS = 650;
const PARPADEO_MS = 600;
const numero = (n: number) => n.toLocaleString("es-PE");

export function MapaPixeles({
  grilla,
  celdas,
  departamento,
  bosque,
  cuadros,
  ultima,
  departamentos,
  unidad,
  descripcion,
  enlaceDepartamento,
  cifrasDepartamento = true,
  tono = "perdida",
  vista,
  ranking,
  rankingTitulo,
  children,
  className,
}: {
  grilla: Grilla;
  celdas: string;
  departamento: string;
  bosque: string;
  cuadros: CuadroTiempo[];
  /** La última entrega (portada): sus cuadros parpadean en el último cuadro de tiempo. */
  ultima?: { capa: string; etiqueta: string };
  departamentos: DepartamentoMapa[];
  /** «alertas»: para el panel y el contador. */
  unidad: string;
  descripcion: string;
  /** La ruta para ver un departamento, con «{codigo}» donde va su código de dos cifras («/deforestacion?departamento={codigo}»). */
  enlaceDepartamento?: string;
  /** Si el panel dice la cifra del departamento elegido (en la pérdida de 25 años no hay cifra por departamento). */
  cifrasDepartamento?: boolean;
  /** «perdida»: lo acumulado en tierra (alertas, pérdida); «fuego»: en el rojo del fuego (focos de calor); «oro»: la minería. */
  tono?: "perdida" | "fuego" | "oro";
  /** Mirar sólo un rectángulo (en grados), con cuadros más grandes: el sureste para la minería. */
  vista?: { oeste: number; norte: number; este: number; sur: number };
  /** Los departamentos que van como botones bajo la cifra (también eligen en el mapa, con teclado). */
  ranking?: { codigo: number; nombre: string; valor: number }[];
  rankingTitulo?: string;
  /** La acción principal, al pie de la columna de la derecha. */
  children?: ReactNode;
  className?: string;
}) {
  const modo = useModo();
  const lienzo = useRef<HTMLCanvasElement>(null);
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0);
  const [cuadro, setCuadro] = useState(cuadros.length - 1);
  const [corriendo, setCorriendo] = useState(false);
  const [encendido, setEncendido] = useState(true);
  const [elegido, setElegido] = useState<number | null>(null);
  const [reducido, setReducido] = useState(false);
  const yaCorrio = useRef(false);

  // Los datos, decodificados una vez: la lista de cuadros de tierra, su departamento, su bosque y lo acumulado.
  const datos = useMemo(() => {
    const crudo = bytes(celdas);
    const lector = new DataView(crudo.buffer);
    const n = crudo.length / 2;
    const indice = new Uint16Array(n);
    for (let k = 0; k < n; k++) indice[k] = lector.getUint16(k * 2, true);
    const deps = bytes(departamento);
    const verde = bytes(bosque);
    const capas = cuadros.map((c) => bytes(c.capa));
    const acumulado: Uint16Array[] = [];
    let suma = new Uint16Array(n);
    for (const capa of capas) {
      suma = suma.map((v, k) => Math.min(65535, v + capa[k]));
      acumulado.push(suma);
    }
    const nueva = ultima ? bytes(ultima.capa) : null;
    let c0 = Infinity, c1 = -Infinity, f0 = Infinity, f1 = -Infinity;
    const porPosicion = new Int32Array(grilla.columnas * grilla.filas).fill(-1);
    const dentro = vista
      ? {
          c0: Math.floor((vista.oeste - grilla.oeste) / grilla.paso),
          c1: Math.floor((vista.este - grilla.oeste) / grilla.paso),
          f0: Math.floor((grilla.norte - vista.norte) / grilla.paso),
          f1: Math.floor((grilla.norte - vista.sur) / grilla.paso),
        }
      : null;
    indice.forEach((idx, k) => {
      const f = Math.floor(idx / grilla.columnas);
      const c = idx % grilla.columnas;
      if (dentro && (c < dentro.c0 || c > dentro.c1 || f < dentro.f0 || f > dentro.f1)) return;
      c0 = Math.min(c0, c);
      c1 = Math.max(c1, c);
      f0 = Math.min(f0, f);
      f1 = Math.max(f1, f);
      porPosicion[idx] = k;
    });
    return { n, indice, deps, verde, capas, acumulado, nueva, c0, f0, cols: c1 - c0 + 1, filas: f1 - f0 + 1, porPosicion };
  }, [celdas, departamento, bosque, cuadros, ultima, grilla.columnas, grilla.filas, grilla.oeste, grilla.norte, grilla.paso, vista]);

  // El tamaño del cuadro: entero, en píxeles del dispositivo; que el mapa quepa a lo ancho y no pase de 78 % del alto.
  const medida = useMemo(() => {
    if (!ancho) return null;
    const dpr = typeof window === "undefined" ? 1 : Math.min(window.devicePixelRatio || 1, 3);
    // En el celular el mapa no pasa del 55 % del alto (debajo van la tira del tiempo y la cifra); en la computadora, del 78 %.
    const alto = typeof window === "undefined" ? 800 : window.innerHeight * (window.innerWidth < 640 ? 0.55 : 0.78);
    const css = Math.max(3, Math.min(ancho / datos.cols, alto / datos.filas));
    const lado = Math.max(3, Math.floor(css * dpr));
    const hueco = lado >= 6 ? Math.max(1, Math.round(dpr)) : 0;
    return { dpr, lado, hueco, w: lado * datos.cols, h: lado * datos.filas };
  }, [ancho, datos.cols, datos.filas]);

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(Math.floor(e.contentRect.width)));
    ro.observe(el);
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducido(m.matches);
    const cambio = () => setReducido(m.matches);
    m.addEventListener("change", cambio);
    return () => {
      ro.disconnect();
      m.removeEventListener("change", cambio);
    };
  }, []);

  const dibujar = useCallback(() => {
    const cv = lienzo.current;
    if (!cv || !medida) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const col = leerColores(cv);
    const { lado, hueco } = medida;
    ctx.clearRect(0, 0, cv.width, cv.height);
    const acum = datos.acumulado[cuadro];
    const nuevo = datos.capas[cuadro];
    const final = cuadro === cuadros.length - 1;
    const parpadea = final && datos.nueva;
    // Cada cuadro: su fondo (bosque o no) entero, y adentro, centrado, un cuadrado de tierra cuya área es la parte del cuadro
    // con alertas (o pérdida) hasta ese momento: un cuadro con pocas alertas sigue verde, con un punto. Encima, lo nuevo.
    const lleno = lado - hueco;
    const cuadrado = (x: number, y: number, v: number) => {
      const l = Math.max(1, Math.min(lleno, Math.round(lleno * Math.sqrt(Math.min(1, v / 255)))));
      const o = Math.floor((lleno - l) / 2);
      ctx.fillRect(x + o, y + o, l, l);
    };
    for (let k = 0; k < datos.n; k++) {
      const idx = datos.indice[k];
      if (datos.porPosicion[idx] !== k) continue; // fuera de la vista recortada
      const x = ((idx % grilla.columnas) - datos.c0) * lado;
      const y = (Math.floor(idx / grilla.columnas) - datos.f0) * lado;
      const b = datos.verde[k];
      ctx.globalAlpha = elegido != null && datos.deps[k] !== elegido ? 0.28 : 1;
      ctx.fillStyle = b >= 150 ? col.b3 : b >= 60 ? col.b2 : b > 6 ? col.b1 : col.suelo;
      ctx.fillRect(x, y, lleno, lleno);
      if (acum[k] > 0) {
        ctx.fillStyle = tono === "fuego" ? col.fuego : tono === "oro" ? col.oro : col.p2;
        cuadrado(x, y, acum[k]);
      }
      const recien = parpadea ? datos.nueva![k] : nuevo[k];
      if (recien > 0 && (encendido || !parpadea)) {
        ctx.fillStyle = col.alerta;
        cuadrado(x, y, recien);
      }
    }
    ctx.globalAlpha = 1;
    // El borde del departamento elegido: donde su vecino es de otro departamento o no es tierra.
    if (elegido != null) {
      ctx.fillStyle = col.borde;
      const g = Math.max(1, Math.round(medida.dpr));
      for (let k = 0; k < datos.n; k++) {
        if (datos.deps[k] !== elegido) continue;
        const idx = datos.indice[k];
        if (datos.porPosicion[idx] !== k) continue;
        const cc = idx % grilla.columnas;
        const ff = Math.floor(idx / grilla.columnas);
        const x = (cc - datos.c0) * lado;
        const y = (ff - datos.f0) * lado;
        const otro = (dc: number, df: number) => {
          const c2 = cc + dc, f2 = ff + df;
          if (c2 < 0 || f2 < 0 || c2 >= grilla.columnas || f2 >= grilla.filas) return true;
          const k2 = datos.porPosicion[f2 * grilla.columnas + c2];
          return k2 < 0 || datos.deps[k2] !== elegido;
        };
        if (otro(0, -1)) ctx.fillRect(x, y, lado, g);
        if (otro(0, 1)) ctx.fillRect(x, y + lado - g, lado, g);
        if (otro(-1, 0)) ctx.fillRect(x, y, g, lado);
        if (otro(1, 0)) ctx.fillRect(x + lado - g, y, g, lado);
      }
    }
  }, [medida, datos, cuadro, cuadros.length, encendido, elegido, grilla.columnas, grilla.filas, tono]);

  useEffect(() => {
    dibujar();
  }, [dibujar, modo]);

  // Reproducir: un cuadro de tiempo cada PASO_MS; al llegar al último, se detiene.
  useEffect(() => {
    if (!corriendo) return;
    const t = window.setInterval(() => {
      setCuadro((c) => {
        if (c >= cuadros.length - 1) {
          setCorriendo(false);
          return c;
        }
        return c + 1;
      });
    }, PASO_MS);
    return () => window.clearInterval(t);
  }, [corriendo, cuadros.length]);

  // El parpadeo de la última entrega, sólo en el último cuadro y sin movimiento reducido.
  useEffect(() => {
    if (reducido || corriendo || cuadro !== cuadros.length - 1 || !ultima) {
      setEncendido(true);
      return;
    }
    const t = window.setInterval(() => setEncendido((e) => !e), PARPADEO_MS);
    return () => window.clearInterval(t);
  }, [reducido, corriendo, cuadro, cuadros.length, ultima]);

  // Al entrar en pantalla, corre una vez desde el primer cuadro de tiempo.
  useEffect(() => {
    const el = caja.current;
    if (!el || reducido) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !yaCorrio.current) {
          yaCorrio.current = true;
          setCuadro(0);
          setCorriendo(true);
        }
      },
      { threshold: 0.45 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [reducido]);

  const cuadroEn = (e: EventoPuntero<HTMLCanvasElement>): number | null => {
    if (!medida) return null;
    const r = e.currentTarget.getBoundingClientRect();
    const escala = medida.w / r.width;
    const c = Math.floor(((e.clientX - r.left) * escala) / medida.lado) + datos.c0;
    const f = Math.floor(((e.clientY - r.top) * escala) / medida.lado) + datos.f0;
    if (c < 0 || f < 0 || c >= grilla.columnas || f >= grilla.filas) return null;
    const k = datos.porPosicion[f * grilla.columnas + c];
    return k >= 0 ? datos.deps[k] : null;
  };

  const porCodigo = useMemo(() => new Map(departamentos.map((d) => [d.codigo, d])), [departamentos]);
  const dep = elegido != null ? porCodigo.get(elegido) : undefined;
  const acumuladoValor = cuadros.slice(0, cuadro + 1).reduce((s, c) => s + (c.valor ?? 0), 0);
  const hayValores = cuadros.some((c) => c.valor != null);
  const maximo = Math.max(1, ...cuadros.map((c) => c.valor ?? 0));
  const alFinal = cuadro === cuadros.length - 1 && !corriendo;

  const reproducir = () => {
    if (corriendo) {
      setCorriendo(false);
      return;
    }
    if (cuadro >= cuadros.length - 1) setCuadro(0);
    setCorriendo(true);
  };

  return (
    <div className={cn("grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start", className)}>
      <div ref={caja} className="min-w-0">
        {medida ? (
          <canvas
            ref={lienzo}
            width={medida.w}
            height={medida.h}
            role="img"
            aria-label={descripcion}
            onPointerMove={(e) => e.pointerType === "mouse" && setElegido(cuadroEn(e))}
            onPointerLeave={(e) => e.pointerType === "mouse" && setElegido(null)}
            onPointerDown={(e) => {
              if (e.pointerType === "mouse") return;
              const d = cuadroEn(e);
              setElegido((x) => (x === d ? null : d));
            }}
            className="mx-auto block touch-manipulation [image-rendering:pixelated]"
            style={{ width: medida.w / medida.dpr, height: medida.h / medida.dpr }}
          />
        ) : (
          <div aria-hidden className="mx-auto aspect-[86/124] w-full max-w-md animate-pulse rounded-lg bg-paperDeep" />
        )}
      </div>

      <div className="min-w-0">
        {/* La tira del tiempo, primero (en el celular queda pegada al mapa): cada cuadro de tiempo es un botón y su barra,
            cuadros apilados como los del mapa. */}
        <div className="flex items-end gap-2">
          <button
            type="button"
            onClick={reproducir}
            aria-label={corriendo ? "Pausar" : alFinal ? "Volver a reproducir desde el inicio" : "Reproducir"}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-granate text-paper transition-colors duration-rapido hover:bg-granate-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-granate"
          >
            {corriendo ? <Pause size={18} aria-hidden /> : alFinal ? <RotateCcw size={18} aria-hidden /> : <Play size={18} aria-hidden />}
          </button>
          <div role="group" aria-label="Elegir el momento" className="flex min-w-0 flex-1 items-end gap-px">
            {cuadros.map((c, i) => {
              const pasos = hayValores ? Math.max(1, Math.round(((c.valor ?? 0) / maximo) * 6)) : 1;
              const color = i === cuadro ? "--nat-alerta" : i < cuadro ? (tono === "fuego" ? "--nat-fuego" : tono === "oro" ? "--nat-oro" : "--nat-perdida-2") : "--line";
              return (
                <button
                  key={c.largo}
                  type="button"
                  onClick={() => {
                    setCorriendo(false);
                    setCuadro(i);
                  }}
                  aria-pressed={i === cuadro}
                  aria-label={c.valor != null ? `${c.largo}: ${numero(c.valor)} ${unidad}` : c.largo}
                  className="group flex min-h-11 min-w-0 flex-1 flex-col items-center justify-end gap-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-granate"
                >
                  <span
                    aria-hidden
                    className="block w-full group-hover:opacity-80"
                    style={{ height: pasos * 7 - 2, background: `repeating-linear-gradient(to top, rgb(var(${color})) 0 5px, transparent 5px 7px)` }}
                  />
                  {cuadros.length <= 13 || i % 5 === 0 || i === cuadros.length - 1 ? (
                    <span aria-hidden className={cn("text-micro leading-none", i === cuadro ? "font-bold text-ink" : "text-mute")}>
                      {c.corto}
                    </span>
                  ) : (
                    <span aria-hidden className="text-micro leading-none text-transparent">.</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* El contador: lo acumulado hasta el cuadro de tiempo, o el departamento elegido. */}
        <div aria-live="polite" className="mt-4 min-h-[6.5rem]">
          {dep ? (
            <>
              <p className="text-dato font-semibold text-inkSoft">{cifrasDepartamento ? dep.nombre : cuadros[cuadro].largo}</p>
              {cifrasDepartamento ? (
                <>
                  <p className="mt-1 font-display text-cifra font-bold tabular-nums leading-none text-ink sm:text-titulo">{numero(dep.total)}</p>
                  <p className="mt-1 text-meta text-inkSoft">
                    {unidad} en el periodo{dep.ultima != null ? <>; {numero(dep.ultima)} en la última entrega</> : null}.
                  </p>
                </>
              ) : (
                <p className="mt-1 font-display text-cifra font-bold leading-tight text-ink sm:text-titulo">{dep.nombre}</p>
              )}
              {enlaceDepartamento ? (
                <Link
                  href={enlaceDepartamento.replace("{codigo}", String(dep.codigo).padStart(2, "0"))}
                  className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-dato font-semibold text-granate hover:underline"
                >
                  Ver sus distritos <ArrowRight size={15} aria-hidden />
                </Link>
              ) : null}
            </>
          ) : (
            <>
              <p className="text-dato font-semibold text-inkSoft">{hayValores ? `Hasta ${cuadros[cuadro].largo}` : cuadros[cuadro].largo}</p>
              {hayValores ? (
                <p className="mt-1 font-display text-cifra font-bold tabular-nums leading-none text-ink sm:text-titulo">{numero(acumuladoValor)}</p>
              ) : null}
              <p className="mt-1 text-meta text-inkSoft">
                {hayValores ? `${unidad} en total. ` : ""}
                {alFinal && ultima ? <>Parpadean las {ultima.etiqueta}. </> : null}
                Toca un departamento para ver los suyos.
              </p>
            </>
          )}
        </div>

        {/* Los departamentos con más: botones que eligen en el mapa (el teclado llega por aquí). */}
        {ranking?.length ? (
          <div className="mt-3">
            {rankingTitulo ? <p className="text-meta font-semibold text-inkSoft">{rankingTitulo}</p> : null}
            <ul className="mt-1 divide-y divide-line border-y border-line">
              {ranking.map((r) => {
                const max = Math.max(1, ...ranking.map((x) => x.valor));
                const llenos = Math.max(1, Math.round((r.valor / max) * 10));
                return (
                  <li key={r.codigo}>
                    <button
                      type="button"
                      aria-pressed={elegido === r.codigo}
                      onClick={() => setElegido((x) => (x === r.codigo ? null : r.codigo))}
                      className={cn(
                        "grid min-h-11 w-full grid-cols-[minmax(0,1fr)_auto_4.5rem] items-center gap-3 text-left text-dato transition-colors duration-rapido hover:bg-paperSoft focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-granate",
                        elegido === r.codigo && "bg-paperSoft",
                      )}
                    >
                      <span className="truncate font-semibold text-ink">{r.nombre}</span>
                      <span aria-hidden className="inline-flex gap-px">
                        {Array.from({ length: 10 }, (_, k) => (
                          <span
                            key={k}
                            className="h-2.5 w-2.5"
                            style={{ background: k < llenos ? `rgb(var(${tono === "fuego" ? "--nat-fuego" : tono === "oro" ? "--nat-oro" : "--nat-perdida-2"}))` : "rgb(var(--line))" }}
                          />
                        ))}
                      </span>
                      <span className="text-right font-semibold tabular-nums text-ink">{numero(r.valor)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        ) : null}

        {children ? <div className="mt-4">{children}</div> : null}

        {/* La leyenda, con los mismos cuadros del mapa. */}
        <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-1.5 text-meta text-inkSoft">
          {[
            ["--nat-bosque-3", "Bosque", 1],
            ["--nat-suelo", "Sin bosque", 1],
            [
              tono === "fuego" ? "--nat-fuego" : tono === "oro" ? "--nat-oro" : "--nat-perdida-2",
              unidad === "pérdida" ? "Perdido hasta ese año" : tono === "fuego" ? "Con focos" : tono === "oro" ? "Con minería" : "Con alertas",
              0.6,
            ],
            ["--nat-alerta", ultima ? "Lo más reciente" : "En ese momento", 0.6],
          ].map(([v, t, tam]) => (
            <li key={v as string} className="flex items-center gap-2">
              <span aria-hidden className="grid h-3 w-3 shrink-0 place-items-center" style={{ background: tam === 1 ? `rgb(var(${v}))` : "rgb(var(--nat-bosque-3))" }}>
                {tam !== 1 ? <span className="h-2 w-2" style={{ background: `rgb(var(${v}))` }} /> : null}
              </span>
              {t}
            </li>
          ))}
          <li className="col-span-2 text-micro leading-snug text-mute">
            Cada cuadro mide unos 16 km. Cuanto más grande el cuadrado de adentro, más {unidad === "pérdida" ? "pérdida" : unidad} en ese cuadro.
          </li>
        </ul>
      </div>
    </div>
  );
}
