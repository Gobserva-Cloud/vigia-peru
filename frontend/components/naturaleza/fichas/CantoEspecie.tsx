"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";

/**
 * Escuchar a una especie (Gobserva Naturaleza, 2026-12-01; el usuario: «busquemos… animales, flora, fauna»): el canto o
 * la llamada con licencia abierta de iNaturalist. El audio se pide sólo al pulsar (preload="none"). Mientras suena, una
 * fila de barras en cuadros sube y baja a pasos; la barra de abajo dice cuánto va. Con movimiento reducido las barras se
 * quedan quietas, y el avance sigue.
 */
const BARRAS = [3, 6, 4, 8, 5, 9, 6, 4, 7, 3, 5, 8, 6, 4, 2, 5];

export function CantoEspecie({ url, autor, licencia, enlace, enPeru, nombre }: { url: string; autor: string | null; licencia: string; enlace: string; enPeru: boolean; nombre: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [estado, setEstado] = useState<"quieto" | "cargando" | "sonando" | "error">("quieto");
  const [avance, setAvance] = useState(0);
  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    const alAvanzar = () => setAvance(a.duration ? a.currentTime / a.duration : 0);
    const alTerminar = () => {
      setEstado("quieto");
      setAvance(0);
    };
    a.addEventListener("timeupdate", alAvanzar);
    a.addEventListener("ended", alTerminar);
    a.addEventListener("playing", () => setEstado("sonando"));
    a.addEventListener("error", () => setEstado("error"));
    return () => {
      a.removeEventListener("timeupdate", alAvanzar);
      a.removeEventListener("ended", alTerminar);
    };
  }, []);
  const tocar = () => {
    const a = audio.current;
    if (!a) return;
    if (estado === "sonando") {
      a.pause();
      setEstado("quieto");
      return;
    }
    setEstado("cargando");
    a.play().catch(() => setEstado("error"));
  };
  return (
    <div>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={tocar}
          aria-label={estado === "sonando" ? `Pausar el canto de ${nombre}` : `Escuchar a ${nombre}`}
          className="nat-boton grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-granate text-paper"
        >
          <IconoPixel nombre={estado === "sonando" ? "pausa" : "play"} tamano={20} />
        </button>
        <div aria-hidden className={cn("flex h-14 min-w-0 flex-1 items-end gap-[3px]", estado === "sonando" && "nat-canto-sonando")}>
          {BARRAS.map((h, i) => (
            <span
              key={i}
              className={cn("nat-canto-barra block w-full rounded-[1px]", i / BARRAS.length <= avance && estado !== "quieto" ? "bg-granate" : "bg-[rgb(var(--nat-oro))]")}
              style={{ height: `${h * 10}%`, animationDelay: `${(i % 5) * -120}ms` }}
            />
          ))}
        </div>
      </div>
      <p className="mt-2 text-micro leading-snug text-inkSoft" aria-live="polite">
        {estado === "cargando" ? "Cargando el audio…" : estado === "error" ? "No se pudo cargar el audio. Ábrelo en iNaturalist." : `Grabación de ${autor ?? "autor sin nombre"}, ${licencia}${enPeru ? ", hecha en el Perú" : ", hecha fuera del Perú (es la misma especie)"}. `}
        <a href={enlace} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
          En iNaturalist
        </a>
      </p>
      {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
      <audio ref={audio} src={url} preload="none" />
    </div>
  );
}
