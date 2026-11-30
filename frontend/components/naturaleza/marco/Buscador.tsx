"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import type { NombreIconoPixel } from "../pixel/iconosPixel";

/**
 * El buscador de Gobserva Naturaleza (2026-11-28, del análisis de navegación: no había cómo llegar a «Tambopata»,
 * «Inambari» o «Ley 31973» sin saber en qué sección estaban). Un botón en la cabecera (o la tecla «/») abre una caja;
 * escribe y salen regiones, áreas protegidas, distritos, leyes, secciones y tablas. Con flechas y Enter se elige.
 * El índice (/buscar/indice, unos 700 nombres) se baja la primera vez que se abre.
 */
export interface Hallazgo {
  t: string;
  n: string;
  d: string;
  r: string;
  u?: string;
}
export const TIPO: Record<string, { texto: string; icono: NombreIconoPixel }> = {
  region: { texto: "Región", icono: "lugar" },
  area: { texto: "Área protegida", icono: "areas" },
  provincia: { texto: "Provincia", icono: "lugar" },
  distrito: { texto: "Distrito", icono: "deforestacion" },
  ley: { texto: "Ley", icono: "normas" },
  seccion: { texto: "Sección", icono: "explorar" },
  especie: { texto: "Especie", icono: "flora" },
  sancionado: { texto: "Sancionado", icono: "quien" },
  comunidad: { texto: "Comunidad", icono: "lugar" },
  barco: { texto: "Barco de pesca", icono: "satelite" },
  puerto: { texto: "Puerto", icono: "lugar" },
  lote: { texto: "Lote de petróleo o gas", icono: "satelite" },
  concesion: { texto: "Concesión forestal", icono: "deforestacion" },
  minera: { texto: "Concesión minera", icono: "mineria" },
  datos: { texto: "Datos", icono: "fuentes" },
};
const ORDEN = ["minera", "seccion", "region", "provincia", "distrito", "area", "especie", "ley", "sancionado", "lote", "barco", "puerto", "comunidad", "concesion", "datos"];
export const limpio = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");

export type Indexado = Hallazgo & { k: string };
/** Baja el índice de nombres (una vez) y lo deja listo para filtrar. */
export const bajarIndice = (base: string): Promise<Indexado[]> =>
  fetch(`${base}/buscar/indice`)
    .then((r) => r.json())
    .then((j: Hallazgo[]) => j.map((x) => ({ ...x, k: limpio(`${x.n} ${x.d}`) })));
/** Cuántas letras hay que cambiar para pasar de una palabra a otra (hasta `tope`; más allá no importa). */
function distancia(a: string, b: string, tope: number): number {
  if (Math.abs(a.length - b.length) > tope) return tope + 1;
  let fila = Array.from({ length: b.length + 1 }, (_, k) => k);
  for (let i = 1; i <= a.length; i++) {
    const nueva = [i];
    for (let k = 1; k <= b.length; k++) nueva[k] = Math.min(fila[k] + 1, nueva[k - 1] + 1, fila[k - 1] + (a[i - 1] === b[k - 1] ? 0 : 1));
    fila = nueva;
  }
  return fila[b.length];
}

/**
 * Los mejores `n` hallazgos para lo escrito, o null si no se escribió nada. Un número de 2, 4 o 6 cifras se busca como
 * ubigeo. Primero van los que empiezan con la palabra; si salen pocos, se suman los que se parecen (una letra de más o de
 * menos, o cambiada: «tanbopata», «ucayaly»). Salen agrupados por tipo, en el orden de ORDEN.
 */
export function hallar(datos: Indexado[], q: string, n: number): Indexado[] | null {
  const palabras = limpio(q).split(/\s+/).filter(Boolean);
  if (!palabras.length) return null;
  const agrupar = (lista: Indexado[]) => lista.slice(0, n).sort((a, b) => ORDEN.indexOf(a.t) - ORDEN.indexOf(b.t));
  // Un código de derecho minero (siete a doce cifras, a veces con una letra y cifras al final): su ficha va primero.
  const codigo = q.trim().toUpperCase().replace(/\s+/g, "");
  if (/^[0-9]{7,12}(?:[A-Z][0-9]{0,2})?$/.test(codigo))
    return [{ t: "minera", n: `Concesión minera ${codigo}`, d: "Su ficha en el catastro del INGEMMET: estado, hectáreas, historia y el lugar año por año", r: `/concesiones-mineras/${codigo}?desde=buscar`, k: codigo.toLowerCase() }];
  if (/^\d{2,6}$/.test(palabras.join(""))) {
    const u = palabras.join("");
    const porUbigeo = datos.filter((x) => x.u && (x.u === u || (u.length >= 2 && x.u.startsWith(u)))).sort((a, b) => (a.u!.length - b.u!.length) || a.n.localeCompare(b.n));
    if (porUbigeo.length) return agrupar(porUbigeo);
  }
  const exactos = datos
    .filter((x) => palabras.every((p) => x.k.includes(p)))
    .map((x) => ({ x, peso: (limpio(x.n).split(/\s+/).some((w) => w.startsWith(palabras[0])) ? 0 : limpio(x.n).includes(palabras[0]) ? 1 : 2) * 10 + ORDEN.indexOf(x.t) }))
    .sort((a, b) => a.peso - b.peso)
    .map((y) => y.x);
  if (exactos.length >= 3 || palabras[0].length < 5) return agrupar(exactos);
  // Pocos resultados: los nombres con una palabra parecida a la primera que se escribió.
  const tope = palabras[0].length >= 8 ? 2 : 1;
  const ya = new Set(exactos);
  const parecidos = datos
    .filter((x) => !ya.has(x))
    .map((x) => ({ x, d: Math.min(...limpio(x.n).split(/\s+/).map((w) => distancia(w.slice(0, palabras[0].length + 1), palabras[0], tope))) }))
    .filter((y) => y.d <= tope)
    .sort((a, b) => a.d - b.d || ORDEN.indexOf(a.x.t) - ORDEN.indexOf(b.x.t))
    .map((y) => y.x);
  return agrupar([...exactos, ...parecidos]);
}

export function Buscador({ base }: { base: string }) {
  const [abierto, setAbierto] = useState(false);
  const [q, setQ] = useState("");
  const [datos, setDatos] = useState<(Hallazgo & { k: string })[] | null>(null);
  const [i, setI] = useState(0);
  const campo = useRef<HTMLInputElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const caja = useRef<HTMLDivElement>(null);

  // «/» abre el buscador desde cualquier parte (si no se está escribiendo en otro campo).
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (e.key === "/" && !abierto && !(el && /INPUT|TEXTAREA|SELECT/.test(el.tagName))) {
        e.preventDefault();
        setAbierto(true);
      }
      if (e.key === "Escape" && abierto) {
        setAbierto(false);
        boton.current?.focus();
      }
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [abierto]);

  useEffect(() => {
    if (!abierto) return;
    campo.current?.focus();
    if (!datos) {
      bajarIndice(base)
        .then(setDatos)
        .catch(() => setDatos([]));
    }
    const fuera = (e: PointerEvent) => {
      if (!caja.current?.contains(e.target as Node) && !boton.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener("pointerdown", fuera);
    return () => document.removeEventListener("pointerdown", fuera);
  }, [abierto, datos, base]);

  const hallazgos = useMemo(() => {
    if (!datos) return [];
    return hallar(datos, q, 10) ?? datos.filter((x) => x.t === "seccion").slice(0, 8);
  }, [datos, q]);
  useEffect(() => setI(0), [q]);

  const ir = (h: Hallazgo) => {
    window.location.href = `${base}${h.r}`;
  };

  return (
    <>
      <button
        ref={boton}
        type="button"
        aria-expanded={abierto}
        aria-label="Buscar una región, un área protegida, una especie, una empresa sancionada o una ley"
        title="Buscar (tecla /)"
        onClick={() => setAbierto((v) => !v)}
        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-ink transition-colors duration-rapido hover:bg-paperSoft"
      >
        <svg viewBox="0 0 12 12" width={18} height={18} shapeRendering="crispEdges" aria-hidden>
          <path d="M3 0h4v1h-4zM2 1h1v1h-1zM7 1h1v1h-1zM1 2h1v4h-1zM8 2h1v4h-1zM2 6h1v1h-1zM7 6h1v1h-1zM3 7h4v1h-4zM8 7h1v1h-1zM9 8h1v1h-1zM10 9h1v1h-1zM11 10h1v2h-2v-1h1z" fill="currentColor" />
        </svg>
      </button>
      {abierto ? (
        <div ref={caja} role="dialog" aria-label="Buscar en Gobserva Naturaleza" className="pointer-events-auto absolute inset-x-2 top-[4.25rem] z-50 mx-auto max-w-2xl rounded-2xl border border-line bg-paper p-2 shadow-[0_24px_48px_-20px_rgb(0_0_0/0.6)] sm:inset-x-4">
          <input
            ref={campo}
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setI((v) => Math.min(hallazgos.length - 1, v + 1));
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setI((v) => Math.max(0, v - 1));
              } else if (e.key === "Enter" && hallazgos[i]) ir(hallazgos[i]);
            }}
            placeholder="Tambopata, Ucayali, jaguar, Ley 31973…"
            aria-label="Qué buscas"
            aria-controls="nat-hallazgos"
            className="h-12 w-full rounded-xl border border-line bg-paperSoft px-4 text-destacado text-ink outline-none placeholder:text-mute focus:border-granate"
          />
          <ul id="nat-hallazgos" role="listbox" aria-label="Resultados" className="mt-2 max-h-[60svh] overflow-y-auto">
            {!datos ? (
              <li className="px-3 py-3 text-meta text-inkSoft">Cargando los nombres…</li>
            ) : hallazgos.length ? (
              hallazgos.map((h, k) => {
                const t = TIPO[h.t] ?? TIPO.seccion;
                return (
                  <li key={`${h.t}${h.r}${h.n}`} role="option" aria-selected={k === i}>
                    <a href={`${base}${h.r}`} onMouseEnter={() => setI(k)} className={cn("flex min-h-12 items-center gap-3 rounded-xl px-3 py-2", k === i && "bg-granate-50")}>
                      <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-line text-granate">
                        <IconoPixel nombre={t.icono} tamano={16} />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-dato font-semibold text-ink">{h.n}</span>
                        <span className="block truncate text-micro text-inkSoft">{h.d}</span>
                      </span>
                      <span className="shrink-0 rounded-md bg-paperSoft px-1.5 py-0.5 text-micro font-semibold text-inkSoft">{t.texto}</span>
                    </a>
                  </li>
                );
              })
            ) : (
              <li className="px-3 py-3 text-meta text-inkSoft">Nada con «{q}». Prueba con el nombre de una región, un área protegida, una especie, una empresa o el número de una ley.</li>
            )}
          </ul>
          <p className="mt-1 hidden border-t border-line px-3 pt-2 font-mono text-micro text-mute sm:block">Flechas para moverte, Enter para abrir, Esc para cerrar.</p>
        </div>
      ) : null}
    </>
  );
}
