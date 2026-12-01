"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { MarcaGobserva } from "@/components/gobserva/MarcaGobserva";
import { BotonModo } from "@/components/ui/BotonModo";
import { rutaEn } from "@/lib/gobserva";
import { cn } from "@/lib/utils";
import { Buscador } from "./Buscador";
import { GRUPOS_MENU } from "@/lib/naturaleza/menu";
import { IconoPixel } from "../pixel/IconoPixel";

/**
 * La cabecera de Gobserva Naturaleza (2026-11-27, el brief «Nature Intelligence»): una cápsula flotante. Sobre la imagen
 * del satélite de la portada es de vidrio oscuro (se ve el bosque detrás); al bajar, o en las demás páginas, se vuelve
 * sólida, del color del papel. Las ocho secciones del brief con sus íconos en pixel art, el subrayado de cuadros que crece
 * a pasos, la fecha de los datos, el día y la noche, y el menú completo (también Minería ilegal y el visor), que en el
 * celular es el único.
 */

function useCamino(): string | null {
  const pathname = usePathname();
  const [camino, setCamino] = useState<string | null>(null);
  useEffect(() => setCamino(window.location.pathname), [pathname]);
  return camino;
}

export function CabeceraNaturaleza({ base, actualizado }: { base: string; actualizado: string }) {
  const camino = useCamino();
  const inicio = rutaEn(base, "/");
  // Antes de montar no se sabe el camino: la cabecera sale igual en todas las páginas (y desde la caché). En la portada
  // nace de vidrio por el CSS (`.nat-capsula[data-sin-montar]` cuando la página tiene el héroe); al montar decide esto.
  const enPortada = camino != null && (camino === inicio || camino === `${inicio}/`.replace("//", "/"));
  const [sobreImagen, setSobreImagen] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const [grupo, setGrupo] = useState<string | null>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  // Un id fijo y no useId: la cabecera es una sola por página, y el id que genera React cambiaba entre el servidor y el
  // navegador según cuándo llegaba cada trozo de la página (aviso de hidratación intermitente desde Next 15).
  const idPanel = "nat-menu-secciones";

  // De vidrio mientras se ve la imagen del héroe; sólida al pasarla.
  useEffect(() => {
    if (!enPortada) {
      setSobreImagen(false);
      return;
    }
    let pendiente = false;
    const medir = () => {
      pendiente = false;
      const heroe = document.querySelector<HTMLElement>("[data-heroe-naturaleza]");
      const limite = heroe ? heroe.getBoundingClientRect().bottom - 72 : window.innerHeight * 0.6 - window.scrollY;
      setSobreImagen(limite > 0);
    };
    const alMover = () => {
      if (pendiente) return;
      pendiente = true;
      requestAnimationFrame(medir);
    };
    medir();
    window.addEventListener("scroll", alMover, { passive: true });
    window.addEventListener("resize", alMover);
    return () => {
      window.removeEventListener("scroll", alMover);
      window.removeEventListener("resize", alMover);
    };
  }, [enPortada]);

  // El menú se cierra al cambiar de página, con Escape y al tocar fuera.
  useEffect(() => setAbierto(false), [camino]);
  useEffect(() => {
    if (!abierto) return;
    const tecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAbierto(false);
        boton.current?.focus();
      }
    };
    const fuera = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!panel.current?.contains(t) && !boton.current?.contains(t)) setAbierto(false);
    };
    document.addEventListener("keydown", tecla);
    document.addEventListener("pointerdown", fuera);
    return () => {
      document.removeEventListener("keydown", tecla);
      document.removeEventListener("pointerdown", fuera);
    };
  }, [abierto]);

  const actual = (ruta: string) => {
    if (ruta === "/") return enPortada;
    if (!camino) return false;
    // La consulta («/normas?ver=votos») no cuenta para saber en qué página se está.
    const href = rutaEn(base, ruta.split("?")[0]);
    return camino === href || camino.startsWith(`${href}/`);
  };
  // El grupo de la página actual: el de la ruta más larga que coincide («/regiones/comparar» antes que «/regiones»).
  const grupoActual = (() => {
    if (!camino || enPortada) return null;
    let mejor: { clave: string; largo: number } | null = null;
    for (const g of GRUPOS_MENU) for (const e of g.entradas) if (e.ruta !== "/" && actual(e.ruta) && e.ruta.length > (mejor?.largo ?? 0)) mejor = { clave: g.clave, largo: e.ruta.length };
    return mejor?.clave ?? null;
  })();
  const vidrio = sobreImagen && !abierto;

  return (
    <header className="pointer-events-none sticky top-0 z-40 px-2 pt-2 sm:px-4 sm:pt-3">
      <div data-sobre={vidrio ? "imagen" : undefined} data-sin-montar={camino == null ? "" : undefined} className={cn("nat-capsula pointer-events-auto mx-auto flex h-14 max-w-[1680px] items-center gap-2 rounded-2xl pl-3 pr-1.5 sm:pl-4", vidrio && "nat-noche")}>
        <Link href={inicio} aria-label="Gobserva Naturaleza, inicio" className="shrink-0 rounded-lg transition-opacity duration-rapido hover:opacity-85">
          <MarcaGobserva producto="naturaleza" tamano="sm" className="sm:hidden" />
          <MarcaGobserva producto="naturaleza" className="hidden sm:inline-flex" />
        </Link>

        <nav aria-label="Secciones de Gobserva Naturaleza" className="hidden min-w-0 flex-1 items-center justify-center gap-1 lg:flex">
          {GRUPOS_MENU.map((g) => {
            const a = grupoActual === g.clave;
            const suyo = abierto && grupo === g.clave;
            return (
              <button
                key={g.clave}
                type="button"
                aria-expanded={suyo}
                aria-controls={idPanel}
                aria-current={a ? "true" : undefined}
                onClick={() => {
                  if (suyo) return setAbierto(false);
                  setGrupo(g.clave);
                  setAbierto(true);
                }}
                className={cn(
                  "nat-enlace group inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-meta transition-colors duration-rapido xl:px-3 xl:text-dato",
                  a || suyo ? "font-semibold text-ink" : "font-medium text-inkSoft hover:text-ink",
                  suyo && "bg-paperSoft",
                )}
              >
                <IconoPixel nombre={g.icono} tamano={15} className={cn("hidden transition-transform duration-rapido group-hover:-translate-y-px xl:block", a || suyo ? "text-granate" : "text-mute group-hover:text-granate")} />
                {g.titulo}
              </button>
            );
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 lg:ml-0">
          <span className="hidden items-center gap-2 whitespace-nowrap pr-1.5 font-mono text-rotulo text-inkSoft md:inline-flex lg:hidden min-[1500px]:inline-flex">
            <span aria-hidden className="nat-latido h-1.5 w-1.5 bg-granate" />
            Actualizado el {actualizado}
          </span>
          <Buscador base={base} />
          <BotonModo className="h-10 w-10 border-line bg-transparent hover:bg-paperSoft" />
          <button
            ref={boton}
            type="button"
            aria-expanded={abierto}
            aria-controls={idPanel}
            aria-label={abierto ? "Cerrar el menú" : "Todas las secciones"}
            onClick={() => {
              setGrupo(null);
              setAbierto((v) => !v);
            }}
            className="grid h-10 w-10 place-items-center rounded-xl text-ink transition-colors duration-rapido hover:bg-paperSoft active:translate-y-px"
          >
            <IconoPixel nombre={abierto ? "cerrar" : "menu"} tamano={18} />
          </button>
        </div>
      </div>

      <div
        ref={panel}
        id={idPanel}
        hidden={!abierto}
        className="nat-panel-menu pointer-events-auto mx-auto mt-2 max-h-[calc(100svh-5.5rem)] max-w-[1680px] overflow-y-auto rounded-2xl border border-line bg-paper p-2 shadow-[0_24px_48px_-24px_rgb(0_0_0/0.6)] sm:p-3"
      >
        <nav aria-label="Todas las secciones" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {GRUPOS_MENU.map((g, n) => (
            <section key={g.clave} aria-labelledby={`${idPanel}-${g.clave}`} className={cn("nat-entra rounded-xl p-1.5", grupo === g.clave && "bg-paperSoft ring-1 ring-inset ring-granate/30")} style={{ ["--nat-retraso" as string]: `${n * 40}ms` }}>
              <h2 id={`${idPanel}-${g.clave}`} className="flex items-center gap-2 px-2 pt-1.5 font-display text-bloque font-bold text-ink">
                <IconoPixel nombre={g.icono} tamano={16} className="text-granate" />
                {g.titulo}
              </h2>
              <p className="px-2 text-micro leading-snug text-inkSoft">{g.texto}</p>
              <ul className="mt-1.5">
                {g.entradas.map((m) => {
                  const a = m.ruta !== "/" && actual(m.ruta) && !m.ruta.includes("?");
                  return (
                    <li key={m.ruta}>
                      <Link href={rutaEn(base, m.ruta)} aria-current={a ? "page" : undefined} className={cn("group flex min-h-12 items-center gap-2.5 rounded-lg px-2 py-1.5 transition-colors duration-rapido hover:bg-paperDeep/60", a && "bg-granate-50")}>
                        <IconoPixel nombre={m.icono} tamano={16} className={cn("shrink-0", a ? "text-granate" : "text-mute group-hover:text-granate")} />
                        <span className="min-w-0">
                          <span className="block text-dato font-semibold text-ink">{m.etiqueta}</span>
                          <span className="block text-micro leading-snug text-inkSoft">{m.texto}</span>
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </nav>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-line px-3 pt-3">
          <span className="inline-flex items-center gap-2 font-mono text-rotulo text-inkSoft">
            <span aria-hidden className="nat-latido h-1.5 w-1.5 bg-granate" />
            Actualizado el {actualizado}
          </span>
          <BotonModo conTexto className="bg-transparent hover:bg-paperSoft" />
        </div>
      </div>
    </header>
  );
}
