"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { SPRITES } from "@/components/pixel/sprites";
import { useModo } from "@/lib/modo";
import { cn } from "@/lib/utils";

/**
 * El río y la minería, en pixel art (Gobserva Naturaleza, 2026-11-27, el usuario: «más interacciones, pixel art, minería
 * ilegal»). Una orilla de selva amazónica sobre un río, dibujada en un <canvas> de 160 × 54 cuadros: cielo, cerros, árboles,
 * la orilla y el agua que ondula; las dragas navegan y echan humo.
 *
 * Es una ilustración, no un mapa, pero se mueve con datos: al elegir un año (2018 a hoy), la cantidad de árboles que se
 * vuelven pozas y lo turbio del río siguen el área de minería acumulada que detectó Amazon Mining Watch en el Perú hasta
 * ese año, como parte del área del último año. «Reproducir» la recorre año por año. Con movimiento reducido nada se mueve
 * solo: la escena queda quieta en el año elegido.
 */

const ANCHO = 160;
const ALTO = 54;
const ORILLA = 38; // primera fila de la orilla
const RIO = 42; // primera fila del agua

type Colores = Record<"cielo" | "b1" | "b2" | "b3" | "p1" | "p2" | "agua" | "lodo" | "poza" | "linea" | "piel" | "pelo" | "bata" | "rasgo" | "fondo" | "marca", string>;

function leer(el: Element): Colores {
  const s = getComputedStyle(el);
  const v = (n: string) => `rgb(${s.getPropertyValue(n).trim().split(/\s+/).join(",")})`;
  return {
    cielo: v("--nat-cielo"),
    b1: v("--nat-bosque-1"),
    b2: v("--nat-bosque-2"),
    b3: v("--nat-bosque-3"),
    p1: v("--nat-perdida-1"),
    p2: v("--nat-perdida-2"),
    agua: v("--nat-agua"),
    lodo: v("--nat-lodo"),
    poza: v("--nat-poza"),
    linea: v("--px-linea"),
    piel: v("--px-piel"),
    pelo: v("--px-pelo"),
    bata: v("--px-bata"),
    rasgo: v("--px-rasgo"),
    fondo: v("--px-fondo"),
    marca: v("--granate"),
  };
}

/** Números al azar pero siempre los mismos (la escena no cambia entre visitas). */
function azar(semilla: number) {
  let a = semilla >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface Arbol {
  x: number;
  copa: number; // fila del centro de la copa
  r: number;
  orden: number; // en qué orden lo alcanza la minería (0 primero)
}

export function EscenaMineria({ anios, className }: { anios: { anio: number; ha_acumuladas: number }[]; className?: string }) {
  const modo = useModo();
  const lienzo = useRef<HTMLCanvasElement>(null);
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(0);
  const [i, setI] = useState(anios.length - 1);
  const [corriendo, setCorriendo] = useState(false);
  const [tic, setTic] = useState(0);
  const [quieto, setQuieto] = useState(true);
  const visible = useRef(false);

  const maximo = anios[anios.length - 1]?.ha_acumuladas || 1;
  const p = (anios[i]?.ha_acumuladas ?? 0) / maximo;

  // La escena fija: cerros, árboles y en qué orden los alcanza la minería (desde aguas abajo, a la derecha).
  const escena = useMemo(() => {
    const r = azar(20261127);
    const cerros = Array.from({ length: ANCHO }, (_, x) => Math.round(15 + 3 * Math.sin(x / 13) + 2 * Math.sin(x / 5.3 + 1) + r() * 1.2));
    const arboles: Arbol[] = [];
    for (let x = 2; x < ANCHO - 2; x += 5 + Math.floor(r() * 3)) arboles.push({ x, copa: 25 + Math.floor(r() * 6), r: 3 + Math.floor(r() * 3), orden: 0 });
    const orden = [...arboles].sort((a, b) => b.x + r() * 60 - (a.x + r() * 60));
    orden.forEach((a, k) => (a.orden = k));
    const ondas = Array.from({ length: 70 }, () => [Math.floor(r() * ANCHO), RIO + 1 + Math.floor(r() * (ALTO - RIO - 2))]);
    const ruido = Array.from({ length: ANCHO * (ALTO - RIO) }, () => r());
    return { cerros, arboles, ondas, ruido };
  }, []);

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(Math.floor(e.contentRect.width)));
    ro.observe(el);
    const m = window.matchMedia("(prefers-reduced-motion: reduce)");
    setQuieto(m.matches);
    const io = new IntersectionObserver(([e]) => (visible.current = e.isIntersecting), { threshold: 0.1 });
    io.observe(el);
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  // El reloj de la animación (dragas, humo, ondas): a pasos, sólo si se ve y sin movimiento reducido.
  useEffect(() => {
    if (quieto) return;
    const t = window.setInterval(() => visible.current && setTic((x) => x + 1), 180);
    return () => window.clearInterval(t);
  }, [quieto]);

  // Reproducir: un año cada 0,9 s.
  useEffect(() => {
    if (!corriendo) return;
    const t = window.setInterval(() => {
      setI((x) => {
        if (x >= anios.length - 1) {
          setCorriendo(false);
          return x;
        }
        return x + 1;
      });
    }, 900);
    return () => window.clearInterval(t);
  }, [corriendo, anios.length]);

  const dpr = typeof window === "undefined" ? 1 : Math.min(window.devicePixelRatio || 1, 3);
  const lado = ancho ? Math.max(2, Math.floor((ancho * dpr) / ANCHO)) : 0;

  useEffect(() => {
    const cv = lienzo.current;
    if (!cv || !lado) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const c = leer(cv);
    const px = (x: number, y: number, color: string, w = 1, h = 1) => {
      ctx.fillStyle = color;
      ctx.fillRect(x * lado, y * lado, w * lado, h * lado);
    };
    // Cielo y cerros.
    px(0, 0, c.cielo, ANCHO, ORILLA);
    escena.cerros.forEach((y, x) => px(x, y, c.b1, 1, ORILLA - y));
    // Árboles (o, si la minería ya llegó, el montículo de tierra y la poza).
    // A lo sumo la mitad de los árboles: la selva sigue reconocible aun en el último año.
    const comidos = Math.round(p * escena.arboles.length * 0.5);
    for (const a of escena.arboles) {
      if (a.orden < comidos) {
        // Un montículo de tierra irregular y, al pie, una poza turquesa.
        for (let dx = -a.r - 1; dx <= a.r + 1; dx++) {
          const alto = Math.max(1, Math.round(3 + 2 * Math.cos((dx / (a.r + 1)) * 1.4) + ((a.x + dx) % 3) - 1));
          px(a.x + dx, ORILLA - alto, (a.x + dx) % 4 === 0 ? c.p1 : c.p2, 1, alto);
        }
        px(a.x - a.r + 1, ORILLA - 1, c.poza, a.r * 2 - 1, 1);
        px(a.x - a.r + 2, ORILLA - 2, c.poza, Math.max(1, a.r * 2 - 3), 1);
        continue;
      }
      px(a.x, a.copa, c.pelo, 1, ORILLA - a.copa);
      for (let dy = -a.r; dy <= a.r; dy++) {
        for (let dx = -a.r - 1; dx <= a.r + 1; dx++) {
          if (dx * dx * 0.7 + dy * dy > a.r * a.r) continue;
          px(a.x + dx, a.copa + dy, dy > a.r / 2 ? c.b2 : (dx + dy + a.x) % 5 === 0 ? c.b2 : c.b3);
        }
      }
    }
    // La orilla.
    px(0, ORILLA, c.p1, ANCHO, RIO - ORILLA);
    // El río: aguas abajo (a la derecha) se enturbia con la minería.
    const turbio = 1 - p * 0.6;
    for (let y = RIO; y < ALTO; y++) {
      for (let x = 0; x < ANCHO; x++) {
        const k = (y - RIO) * ANCHO + x;
        const lodo = x / ANCHO > turbio && escena.ruido[k] < Math.min(1, (x / ANCHO - turbio) * 3 + 0.25);
        px(x, y, lodo ? c.lodo : c.agua);
      }
    }
    // Las ondas: la mitad se prende en cada paso.
    escena.ondas.forEach(([x, y], k) => (k + tic) % 2 === 0 && px(x, y, c.bata, 2, 1));
    // Las dragas: más con más minería; navegan de a un cuadro.
    const dragas = p < 0.05 ? 0 : p < 0.5 ? 1 : p < 0.85 ? 2 : 3;
    const sprite = SPRITES.draga;
    const capas = sprite.capas.filter((cap) => (tic % 2 === 0 ? cap.anim === "alternaA" : cap.anim === "alternaB"));
    const colorDe: Record<string, string> = { "#": c.linea, "=": c.bata, "+": c.bata, C: c.bata, H: c.pelo, w: c.fondo, k: c.rasgo, S: c.piel, L: c.marca, l: c.marca };
    for (let d = 0; d < dragas; d++) {
      const vuelta = ANCHO + 40;
      const x0 = Math.round(((d * 61 + tic * (d % 2 ? 0.5 : 0.35)) % vuelta) - 20);
      const y0 = RIO - 12;
      for (const filas of [sprite.base, ...capas.map((cap) => cap.filas)]) {
        filas.forEach((fila, yy) => {
          for (let xx = 0; xx < fila.length; xx++) {
            const ch = fila[xx];
            if (ch === "." || !colorDe[ch]) continue;
            const X = x0 + xx;
            if (X < 0 || X >= ANCHO) continue;
            px(X, y0 + yy, colorDe[ch]);
          }
        });
      }
    }
  }, [lado, escena, p, tic, modo]);

  const reproducir = () => {
    if (corriendo) return setCorriendo(false);
    if (i >= anios.length - 1) setI(0);
    setCorriendo(true);
  };

  const actual = anios[i];
  return (
    <figure className={cn("min-w-0", className)}>
      <div ref={caja} className="overflow-hidden rounded-xl border border-line">
        {lado ? (
          <canvas
            ref={lienzo}
            width={lado * ANCHO}
            height={lado * ALTO}
            role="img"
            aria-label={`Ilustración en pixel art de un río de la selva: en ${actual?.anio}, las orillas tienen ${Math.round(p * 70)} % de sus árboles convertidos en pozas de minería y el río baja turbio.`}
            className="block w-full [image-rendering:pixelated]"
            style={{ aspectRatio: `${ANCHO} / ${ALTO}` }}
          />
        ) : (
          <div aria-hidden className="w-full bg-paperDeep" style={{ aspectRatio: `${ANCHO} / ${ALTO}` }} />
        )}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={reproducir}
          aria-label={corriendo ? "Pausar" : i >= anios.length - 1 ? "Volver a reproducir desde 2018" : "Reproducir año por año"}
          className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-granate text-paper transition-colors duration-rapido hover:bg-granate-700"
        >
          {corriendo ? <Pause size={18} aria-hidden /> : i >= anios.length - 1 ? <RotateCcw size={18} aria-hidden /> : <Play size={18} aria-hidden />}
        </button>
        <label className="min-w-0 flex-1">
          <span className="sr-only">Año</span>
          <input
            type="range"
            min={0}
            max={anios.length - 1}
            value={i}
            onChange={(e) => {
              setCorriendo(false);
              setI(Number(e.target.value));
            }}
            className="h-11 w-full accent-[rgb(var(--granate))]"
          />
        </label>
        <span className="w-14 shrink-0 text-right font-display text-bloque font-bold tabular-nums text-ink">{actual?.anio}</span>
      </div>
      <figcaption className="mt-1 text-meta leading-relaxed text-inkSoft">
        {actual ? (
          <>
            Hasta {actual.anio}, <b className="font-semibold text-ink">{actual.ha_acumuladas.toLocaleString("es-PE")} hectáreas</b> de minería en la Amazonía
            peruana.{" "}
          </>
        ) : null}
        Ilustración: lo que se come la minería en la escena sigue esas hectáreas, año por año.
      </figcaption>
    </figure>
  );
}
