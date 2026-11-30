"use client";

import { useRef, useState } from "react";
import { Columns2 } from "lucide-react";

/**
 * El «antes y ahora» de la portada de Gobserva Naturaleza (2026-11-27, el usuario: «debería ser más profesional, mejor
 * pitch»): el mismo pedazo de selva, a todo lo ancho, en el mosaico Landsat de 2000 y en una imagen de 30 m de este mes,
 * uno sobre otro, con una cortina que se arrastra (asa de 44 px; con teclado, flechas sobre el asa). Cada imagen es una
 * grilla de teselas de NASA GIBS que cubre la caja; se ven en píxeles nítidos (`pixelated`), como el resto de Gobserva.
 */
export function ComparadorPortada({
  antes,
  ahora,
  columnas,
  rotuloAntes,
  rotuloAhora,
  descripcion,
}: {
  /** Las teselas, fila por fila. */
  antes: string[];
  ahora: string[];
  columnas: number;
  rotuloAntes: string;
  rotuloAhora: string;
  descripcion: string;
}) {
  const caja = useRef<HTMLDivElement>(null);
  const arrastrando = useRef(false);
  const [cortina, setCortina] = useState(50);
  const filas = Math.ceil(ahora.length / columnas);

  const mover = (x: number) => {
    const r = caja.current?.getBoundingClientRect();
    if (!r) return;
    setCortina(Math.max(2, Math.min(98, ((x - r.left) / r.width) * 100)));
  };

  const mosaico = (teselas: string[], alt: string) => (
    // La grilla cubre la caja como un object-fit: cover (centrada, recortada por los lados que sobren).
    <div
      className="absolute left-1/2 top-1/2 grid -translate-x-1/2 -translate-y-1/2"
      style={{
        gridTemplateColumns: `repeat(${columnas}, 1fr)`,
        width: `max(100%, calc(100cqh * ${columnas / filas}))`,
        aspectRatio: `${columnas} / ${filas}`,
      }}
    >
      {teselas.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={i} src={src} alt={i === 0 ? alt : ""} width={256} height={256} className="block h-full w-full [image-rendering:pixelated]" />
      ))}
    </div>
  );

  return (
    <div ref={caja} className="relative h-full w-full overflow-hidden bg-black [container-type:size]">
      {mosaico(ahora, `${descripcion}: ${rotuloAhora}`)}
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - cortina}% 0 0)` }}>
        {mosaico(antes, `${descripcion}: ${rotuloAntes}`)}
      </div>
      <div aria-hidden className="pointer-events-none absolute inset-y-0 w-0.5 bg-white/90" style={{ left: `${cortina}%` }} />
      <div
        role="slider"
        tabIndex={0}
        aria-label={`Cortina entre ${rotuloAntes} y ${rotuloAhora}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(cortina)}
        aria-valuetext={`${Math.round(cortina)} % de ${rotuloAntes}`}
        onPointerDown={(e) => {
          arrastrando.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => arrastrando.current && mover(e.clientX)}
        onPointerUp={() => (arrastrando.current = false)}
        onPointerCancel={() => (arrastrando.current = false)}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") setCortina((c) => Math.max(2, c - 5));
          if (e.key === "ArrowRight") setCortina((c) => Math.min(98, c + 5));
        }}
        className="absolute top-[28%] z-10 grid h-12 w-12 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none place-items-center rounded-md border-2 border-white bg-black/60 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        style={{ left: `${cortina}%` }}
      >
        <Columns2 size={20} aria-hidden />
      </div>
      <span className="pointer-events-none absolute left-3 top-3 rounded bg-black/70 px-2 py-1 text-rotulo font-semibold text-white">{rotuloAntes}</span>
      <span className="pointer-events-none absolute right-3 top-3 rounded bg-black/70 px-2 py-1 text-rotulo font-semibold text-white">{rotuloAhora}</span>
    </div>
  );
}
