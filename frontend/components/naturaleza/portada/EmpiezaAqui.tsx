"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/utils";
import { bajarIndice, hallar, TIPO, type Indexado } from "../marco/Buscador";
import { IconoPixel } from "../pixel/IconoPixel";
import type { NombreIconoPixel } from "../pixel/iconosPixel";

export interface Atajo {
  texto: string;
  /** Qué es («Región», «Especie»…), en chico. */
  tipo: string;
  ruta: string;
  icono: NombreIconoPixel;
}

/**
 * «Empieza por tu lugar» (la portada de Gobserva Naturaleza, 2026-11-28; el usuario: «que sea fácil de usar y den ganas de
 * usarlo»): lo primero que se puede hacer al llegar, sin saber cómo está ordenado el sitio. Un buscador grande que halla
 * regiones, distritos, áreas protegidas, especies, empresas y leyes mientras se escribe; un botón que lleva al satélite
 * sobre el lugar donde uno está; y unos ejemplos listos para tocar. El índice se baja al enfocar el campo.
 */
export function EmpiezaAqui({ base, atajos, cuenta }: { base: string; atajos: Atajo[]; cuenta: string }) {
  const [q, setQ] = useState("");
  const [datos, setDatos] = useState<Indexado[] | null>(null);
  const [i, setI] = useState(0);
  const [abierto, setAbierto] = useState(false);
  const [ubicacion, setUbicacion] = useState<"" | "buscando" | "negada" | "fuera">("");
  const pidiendo = useRef(false);
  const caja = useRef<HTMLDivElement>(null);

  const cargar = () => {
    if (pidiendo.current) return;
    pidiendo.current = true;
    bajarIndice(base)
      .then(setDatos)
      .catch(() => setDatos([]));
  };
  const hallazgos = useMemo(() => (datos ? hallar(datos, q, 6) ?? [] : []), [datos, q]);
  useEffect(() => setI(0), [q]);
  useEffect(() => {
    const fuera = (e: PointerEvent) => {
      if (!caja.current?.contains(e.target as Node)) setAbierto(false);
    };
    document.addEventListener("pointerdown", fuera);
    return () => document.removeEventListener("pointerdown", fuera);
  }, []);

  const ubicar = () => {
    if (!("geolocation" in navigator)) return setUbicacion("negada");
    setUbicacion("buscando");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const { longitude: lon, latitude: lat } = p.coords;
        // Fuera del rectángulo del Perú no hay nada que mostrar.
        if (lon < -82 || lon > -68 || lat < -19 || lat > 0.5) return setUbicacion("fuera");
        // Dos decimales (cerca de un kilómetro): basta para saber qué hay alrededor y no deja la dirección exacta en la URL.
        window.location.href = `${base}/satelite?c=${lon.toFixed(2)},${lat.toFixed(2)},11`;
      },
      () => setUbicacion("negada"),
      { maximumAge: 600_000, timeout: 12_000 },
    );
  };

  const mostrar = abierto && q.trim().length > 0;

  return (
    <section aria-labelledby="empieza-t" className="mx-auto w-full max-w-[1680px] px-4 pt-10 sm:px-6 lg:px-10 lg:pt-14">
      <div className="rounded-3xl border border-line bg-paper p-4 sm:p-7 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center lg:gap-10 lg:p-9">
        <div>
          <h2 id="empieza-t" className="text-balance font-display text-titulo font-bold leading-[1.05] tracking-[-0.03em] text-ink sm:text-portada">
            Empieza por tu lugar.
          </h2>
          <p className="mt-2 max-w-[44ch] text-destacado leading-relaxed text-inkSoft">Escribe tu distrito, tu región, un área protegida o un animal. Te decimos qué pasa ahí, con su fuente.</p>
        </div>

        <div className="mt-5 lg:mt-0">
          <div ref={caja} className="relative">
            <label htmlFor="empieza-q" className="sr-only">
              Qué buscas
            </label>
            <div className="flex items-center gap-2 rounded-2xl border-2 border-granate/60 bg-paperSoft p-1.5 focus-within:border-granate">
              <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center text-granate">
                <IconoPixel nombre="explorar" tamano={20} />
              </span>
              <input
                id="empieza-q"
                type="search"
                value={q}
                autoComplete="off"
                onFocus={() => {
                  cargar();
                  setAbierto(true);
                }}
                onChange={(e) => {
                  setQ(e.target.value);
                  setAbierto(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    setI((v) => Math.min(hallazgos.length - 1, v + 1));
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    setI((v) => Math.max(0, v - 1));
                  } else if (e.key === "Enter" && hallazgos[i]) window.location.href = `${base}${hallazgos[i].r}`;
                  else if (e.key === "Escape") setAbierto(false);
                }}
                placeholder="Tambopata, Ucayali, jaguar…"
                role="combobox"
                aria-expanded={mostrar}
                aria-controls="empieza-lista"
                className="h-12 min-w-0 flex-1 bg-transparent text-destacado text-ink outline-none placeholder:text-mute"
              />
            </div>
            {mostrar ? (
              <ul id="empieza-lista" role="listbox" aria-label="Resultados" className="absolute inset-x-0 top-full z-30 mt-2 rounded-2xl border border-line bg-paper p-2 shadow-[0_18px_50px_-18px_rgb(0_0_0/0.45)]">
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
                  <li className="px-3 py-3 text-meta leading-relaxed text-inkSoft">Nada con «{q}». Prueba con una región, un área protegida, una especie o una empresa; o usa tu ubicación.</li>
                )}
              </ul>
            ) : null}
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" onClick={ubicar} disabled={ubicacion === "buscando"} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl bg-granate px-4 text-meta font-semibold text-paper disabled:opacity-70">
              <IconoPixel nombre="lugar" tamano={14} /> {ubicacion === "buscando" ? "Buscando dónde estás…" : "Qué hay donde estoy"}
            </button>
            <span className="text-micro text-inkSoft">{cuenta}</span>
          </div>
          {ubicacion === "negada" || ubicacion === "fuera" ? (
            <p role="status" className="mt-2 rounded-xl bg-paperSoft px-3 py-2 text-meta leading-relaxed text-inkSoft">
              {ubicacion === "fuera" ? "Estás fuera del Perú: escribe arriba el lugar que quieres mirar." : "No pudimos saber dónde estás (el navegador no dio permiso). Escribe tu distrito arriba; tu ubicación no se guarda en ningún caso."}
            </p>
          ) : null}

          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Ejemplos">
            {atajos.map((a) => (
              <li key={a.ruta}>
                <a href={`${base}${a.ruta}`} className="nat-boton inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-paperSoft px-3 text-meta text-ink hover:border-granate/60">
                  <IconoPixel nombre={a.icono} tamano={14} className="text-granate" />
                  <span className="font-semibold">{a.texto}</span>
                  <span className="text-micro text-inkSoft">{a.tipo}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
