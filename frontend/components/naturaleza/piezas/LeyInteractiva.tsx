"use client";

import Link from "next/link";
import { useState } from "react";
import type { Hito, Nodo } from "@/lib/naturaleza/leyes";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";

/**
 * Las dos piezas que se tocan en la página de una ley (Gobserva Naturaleza, 2026-11-28, el usuario: «la idea es que sea
 * interactiva»):
 *   GrafoLey      la ley al centro, las normas a la izquierda y las entidades a la derecha. Al elegir un nodo (clic, toque
 *                 o teclado) se resalta su línea y abajo se lee cómo se relaciona; si es otra ley clave, lleva a su página.
 *   LineaDeTiempo los momentos de la ley, con filtros (todo, antes, esta norma, después, en disputa) y cada momento que
 *                 se abre para leerlo.
 */

export function GrafoLey({ centro, red, rutaLey }: { centro: string; red: Nodo[]; /** La ruta de la página de una ley, con «{clave}». */ rutaLey: string }) {
  const [elegido, setElegido] = useState<string | null>(null);
  const normas = red.filter((n) => n.clase === "norma");
  const entidades = red.filter((n) => n.clase === "entidad");
  const filas = Math.max(normas.length, entidades.length, 1);
  const alto = Math.max(280, filas * 70 + 30);
  const W = 760;
  const cx = W / 2;
  const cy = alto / 2;
  const y = (i: number, n: number) => (alto / (n + 1)) * (i + 1);
  const ancho = 232;
  const nodo = red.find((n) => n.nombre === elegido) ?? null;

  const dibujar = (n: Nodo, i: number, total: number, lado: "izq" | "der") => {
    const yy = y(i, total);
    const x0 = lado === "izq" ? 6 : W - 6 - ancho;
    const activo = elegido === n.nombre;
    const apagado = elegido != null && !activo;
    return (
      <g key={n.nombre} opacity={apagado ? 0.35 : 1} className="transition-opacity duration-200">
        <line
          x1={cx + (lado === "izq" ? -86 : 86)}
          y1={cy}
          x2={lado === "izq" ? x0 + ancho : x0}
          y2={yy}
          stroke={activo ? "rgb(var(--granate))" : n.clase === "norma" ? "rgb(var(--granate) / 0.5)" : "rgb(var(--ink-soft) / 0.5)"}
          strokeWidth={activo ? 3 : 1.5}
          strokeDasharray={n.clase === "entidad" && !activo ? "4 4" : undefined}
        />
        <g
          role="button"
          tabIndex={0}
          aria-pressed={activo}
          aria-label={`${n.nombre}: ${n.relacion}`}
          onClick={() => setElegido(activo ? null : n.nombre)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              setElegido(activo ? null : n.nombre);
            }
          }}
          className="cursor-pointer outline-none [&:focus-visible>rect]:stroke-[rgb(var(--granate))] [&:focus-visible>rect]:[stroke-width:3]"
        >
          <rect x={x0} y={yy - 26} width={ancho} height={52} rx={11} fill={activo ? "rgb(var(--granate) / 0.14)" : "rgb(var(--paper-soft))"} stroke={activo || n.clave ? "rgb(var(--granate))" : "rgb(var(--line))"} strokeWidth={activo ? 2.5 : n.clave ? 1.5 : 1} />
          <text x={x0 + 13} y={yy - 3} fontSize="14.5" fontWeight="600" fill="rgb(var(--ink))">
            {n.nombre.length > 27 ? `${n.nombre.slice(0, 26)}…` : n.nombre}
          </text>
          <text x={x0 + 13} y={yy + 15} fontSize="12" fill="rgb(var(--ink-soft))">
            {n.relacion.length > 33 ? `${n.relacion.slice(0, 32)}…` : n.relacion}
          </text>
        </g>
      </g>
    );
  };

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${alto}`} className="hidden w-full md:block" role="group" aria-label={`Con qué normas y entidades se conecta ${centro}`}>
        {normas.map((n, i) => dibujar(n, i, normas.length, "izq"))}
        {entidades.map((n, i) => dibujar(n, i, entidades.length, "der"))}
        <rect x={cx - 86} y={cy - 32} width={172} height={64} rx={15} fill="rgb(var(--granate))" />
        <text x={cx} y={cy + 6} textAnchor="middle" fontSize="16" fontWeight="700" fill="rgb(var(--paper))">
          {centro.length > 18 ? `${centro.slice(0, 17)}…` : centro}
        </text>
      </svg>
      {/* En el celular, la misma red como botones. */}
      <ul className="grid gap-2 md:hidden">
        {red.map((n) => (
          <li key={n.nombre}>
            <button
              type="button"
              aria-pressed={elegido === n.nombre}
              onClick={() => setElegido(elegido === n.nombre ? null : n.nombre)}
              className={cn("flex w-full items-start gap-3 rounded-xl border p-3 text-left", elegido === n.nombre ? "border-granate bg-granate-50" : "border-line bg-paperSoft")}
            >
              <span aria-hidden className={cn("mt-1 h-2.5 w-2.5 shrink-0 rounded-[2px]", n.clase === "norma" ? "bg-granate" : "bg-inkSoft")} />
              <span className="min-w-0">
                <span className="block text-dato font-semibold text-ink">{n.nombre}</span>
                <span className="block text-meta text-inkSoft">{n.relacion}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      <div aria-live="polite" className="mt-3 min-h-[4.25rem] rounded-xl border border-line bg-paperSoft p-3.5">
        {nodo ? (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="min-w-0 text-meta leading-relaxed text-inkSoft">
              <b className="font-semibold text-ink">{nodo.nombre}</b> {nodo.clase === "norma" ? "es una norma que" : "es una entidad que"} <b className="font-semibold text-ink">{nodo.relacion}</b>
              {nodo.clase === "norma" ? "" : ` en relación con ${centro}`}.
            </p>
            {nodo.clave ? (
              <Link href={rutaLey.replace("{clave}", nodo.clave)} className="nat-boton inline-flex min-h-11 shrink-0 items-center gap-2 rounded-xl bg-granate px-4 text-dato font-bold text-paper">
                Abrir esa ley <IconoPixel nombre="flecha" tamano={11} />
              </Link>
            ) : null}
          </div>
        ) : (
          <p className="text-meta leading-relaxed text-inkSoft">Elige una norma o una entidad para ver cómo se conecta. Las de borde verde tienen su propia página.</p>
        )}
      </div>
    </div>
  );
}

const TIPOS: { clave: Hito["tipo"]; texto: string; punto: string; color: string }[] = [
  { clave: "antes", texto: "Antes", punto: "bg-paperEdge", color: "text-inkSoft" },
  { clave: "ley", texto: "Esta norma", punto: "bg-granate", color: "text-granate" },
  { clave: "despues", texto: "Después", punto: "bg-ink", color: "text-ink" },
  { clave: "conflicto", texto: "En disputa", punto: "bg-[rgb(var(--nat-fuego))]", color: "text-[rgb(var(--nat-fuego))]" },
];

export function LineaDeTiempo({ hitos }: { hitos: (Hito & { fechaTexto: string })[] }) {
  const [filtro, setFiltro] = useState<Hito["tipo"] | null>(null);
  const [abierto, setAbierto] = useState<number | null>(hitos.findIndex((h) => h.tipo === "ley"));
  const presentes = TIPOS.filter((t) => hitos.some((h) => h.tipo === t.clave));
  return (
    <div>
      <div role="group" aria-label="Qué momentos ver" className="flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={filtro == null} onClick={() => setFiltro(null)} className={cn("min-h-9 rounded-lg px-3 text-meta font-semibold", filtro == null ? "bg-ink text-paper" : "bg-paperSoft text-inkSoft hover:text-ink")}>
          Todo ({hitos.length})
        </button>
        {presentes.map((t) => (
          <button
            key={t.clave}
            type="button"
            aria-pressed={filtro === t.clave}
            onClick={() => setFiltro(filtro === t.clave ? null : t.clave)}
            className={cn("inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-meta font-semibold", filtro === t.clave ? "bg-ink text-paper" : "bg-paperSoft text-inkSoft hover:text-ink")}
          >
            <span aria-hidden className={cn("h-2.5 w-2.5 rounded-[2px]", t.punto)} /> {t.texto} ({hitos.filter((h) => h.tipo === t.clave).length})
          </button>
        ))}
      </div>
      <ol className="relative ml-1.5 mt-4 border-l border-line">
        {hitos.map((h, i) => {
          if (filtro && h.tipo !== filtro) return null;
          const t = TIPOS.find((x) => x.clave === h.tipo)!;
          const ver = abierto === i;
          return (
            <li key={i} className="relative pb-2 pl-5 last:pb-0">
              <span aria-hidden className={cn("absolute -left-[6px] top-3.5 h-[11px] w-[11px] rounded-[2px] ring-4 ring-paper", t.punto)} />
              <button type="button" aria-expanded={ver} onClick={() => setAbierto(ver ? null : i)} className={cn("w-full rounded-xl px-3 py-2 text-left transition-colors hover:bg-paperSoft", ver && "bg-paperSoft")}>
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-rotulo font-bold text-ink">{h.fechaTexto}</span>
                  <span className={cn("text-micro font-semibold", t.color)}>{t.texto}</span>
                </span>
                <b className="mt-0.5 block font-display text-cuerpo font-bold leading-snug text-ink">{h.titulo}</b>
                {ver ? <span className="mt-1 block text-meta leading-relaxed text-inkSoft">{h.texto}</span> : null}
              </button>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
