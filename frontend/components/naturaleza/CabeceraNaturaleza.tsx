"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { MarcaGobserva } from "@/components/gobserva/MarcaGobserva";
import { BotonModo } from "@/components/ui/BotonModo";
import { rutaEn } from "@/lib/gobserva";
import { cn } from "@/lib/utils";
import { Buscador } from "./Buscador";
import { IconoPixel } from "./IconoPixel";
import type { NombreIconoPixel } from "./iconosPixel";

/**
 * La cabecera de Gobserva Naturaleza (2026-11-27, el brief «Nature Intelligence»): una cápsula flotante. Sobre la imagen
 * del satélite de la portada es de vidrio oscuro (se ve el bosque detrás); al bajar, o en las demás páginas, se vuelve
 * sólida, del color del papel. Las ocho secciones del brief con sus íconos en pixel art, el subrayado de cuadros que crece
 * a pasos, la fecha de los datos, el día y la noche, y el menú completo (también Minería ilegal y el visor), que en el
 * celular es el único.
 */

interface Seccion {
  ruta: string;
  etiqueta: string;
  icono: NombreIconoPixel;
  /** Para el menú completo: qué hay adentro. */
  texto: string;
}

const MENU: Seccion[] = [
  { ruta: "/satelite", etiqueta: "Satélite", icono: "satelite", texto: "Cualquier lugar del Perú, de 1985 a hoy" },
  { ruta: "/flora-y-fauna", etiqueta: "Flora y fauna", icono: "flora", texto: "Sus especies y las que están en peligro" },
  { ruta: "/deforestacion", etiqueta: "Deforestación", icono: "deforestacion", texto: "Las alertas de cada semana, en el mapa" },
  { ruta: "/mineria-ilegal", etiqueta: "Minería", icono: "mineria", texto: "El mapa de la minería, año por año" },
  { ruta: "/areas-protegidas", etiqueta: "Áreas protegidas", icono: "areas", texto: "Lo que pasa dentro de cada una" },
  { ruta: "/incendios", etiqueta: "Incendios", icono: "incendios", texto: "Los focos de calor de los últimos días" },
  { ruta: "/quien-incumple", etiqueta: "Quién incumple", icono: "quien", texto: "Las empresas sancionadas, con su resolución" },
  { ruta: "/normas", etiqueta: "Normas y metas", icono: "normas", texto: "Lo que el país prometió y lo que publica" },
];
// En el menú completo, además: la portada y las fuentes.
const EXTRA: Seccion[] = [
  { ruta: "/", etiqueta: "Inicio", icono: "explorar", texto: "El Perú desde el satélite y lo que cambia" },
  { ruta: "/hoy", etiqueta: "Lo último", icono: "alerta", texto: "Lo más reciente de cada fuente, con su fecha" },
  { ruta: "/regiones", etiqueta: "Regiones", icono: "lugar", texto: "Todo de cada región, y dos para comparar" },
  { ruta: "/distritos", etiqueta: "Distritos", icono: "lugar", texto: "Busca el tuyo y mira qué hay alrededor" },
  { ruta: "/deforestacion/hectareas", etiqueta: "Bosque en hectáreas", icono: "deforestacion", texto: "Lo perdido cada año, de 2001 a 2024" },
  { ruta: "/datos", etiqueta: "Datos para descargar", icono: "fuentes", texto: "Todo en CSV, con su fuente y cómo citar" },
  { ruta: "/aprende", etiqueta: "Para el aula", icono: "play", texto: "Actividades paso a paso y glosario" },
  { ruta: "/fuentes", etiqueta: "Fuentes", icono: "normas", texto: "De dónde sale cada dato y cada imagen" },
];
const COMPLETO = [EXTRA[0], ...MENU, ...EXTRA.slice(1)];

function useCamino(): string | null {
  const pathname = usePathname();
  const [camino, setCamino] = useState<string | null>(null);
  useEffect(() => setCamino(window.location.pathname), [pathname]);
  return camino;
}

export function CabeceraNaturaleza({ base, actualizado, portada }: { base: string; actualizado: string; portada: boolean }) {
  const camino = useCamino();
  const inicio = rutaEn(base, "/");
  // Antes de montar no se sabe el camino del navegador: vale lo que dijo el servidor (`portada`, de la primera carga).
  const enPortada = camino == null ? portada : camino === inicio || camino === `${inicio}/`.replace("//", "/");
  const [sobreImagen, setSobreImagen] = useState(portada);
  const [abierto, setAbierto] = useState(false);
  const boton = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const idPanel = useId();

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
    const href = rutaEn(base, ruta);
    return camino === href || camino.startsWith(`${href}/`);
  };
  const vidrio = sobreImagen && !abierto;

  return (
    <header className="pointer-events-none sticky top-0 z-40 px-2 pt-2 sm:px-4 sm:pt-3">
      <div data-sobre={vidrio ? "imagen" : undefined} className={cn("nat-capsula pointer-events-auto mx-auto flex h-14 max-w-[1680px] items-center gap-2 rounded-2xl pl-3 pr-1.5 sm:pl-4", vidrio && "nat-noche")}>
        <Link href={inicio} aria-label="Gobserva Naturaleza, inicio" className="shrink-0 rounded-lg transition-opacity duration-rapido hover:opacity-85">
          <MarcaGobserva producto="naturaleza" tamano="sm" className="sm:hidden" />
          <MarcaGobserva producto="naturaleza" className="hidden sm:inline-flex" />
        </Link>

        <nav aria-label="Secciones de Gobserva Naturaleza" className="hidden min-w-0 flex-1 items-center justify-center xl:flex">
          {MENU.map((m) => {
            const a = actual(m.ruta);
            return (
              <Link
                key={m.ruta}
                href={rutaEn(base, m.ruta)}
                aria-current={a ? "page" : undefined}
                className={cn(
                  "nat-enlace group inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg px-2 text-meta transition-colors duration-rapido min-[1440px]:px-2.5 min-[1440px]:text-dato",
                  a ? "font-semibold text-ink" : "font-medium text-inkSoft hover:text-ink",
                )}
              >
                <IconoPixel
                  nombre={m.icono}
                  tamano={15}
                  className={cn("hidden transition-transform duration-rapido group-hover:-translate-y-px min-[1440px]:block", a ? "text-granate" : "text-mute group-hover:text-granate")}
                />
                {m.etiqueta}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 xl:ml-0">
          <span className="hidden items-center gap-2 whitespace-nowrap pr-1.5 font-mono text-rotulo text-inkSoft md:inline-flex xl:hidden min-[1600px]:inline-flex">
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
            onClick={() => setAbierto((v) => !v)}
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
        <nav aria-label="Todas las secciones">
          <ul className="grid gap-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
            {COMPLETO.map((m, i) => {
              const a = actual(m.ruta);
              return (
                <li key={m.ruta} className="nat-entra" style={{ ["--nat-retraso" as string]: `${i * 28}ms` }}>
                  <Link
                    href={rutaEn(base, m.ruta)}
                    aria-current={a ? "page" : undefined}
                    className={cn("group flex min-h-16 items-center gap-3 rounded-xl px-3 py-2.5 transition-colors duration-rapido hover:bg-paperSoft", a && "bg-paperSoft")}
                  >
                    <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-lg border transition-colors duration-rapido", a ? "border-granate/40 bg-granate-50 text-granate" : "border-line text-inkSoft group-hover:border-granate/40 group-hover:text-granate")}>
                      <IconoPixel nombre={m.icono} tamano={24} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-cuerpo font-semibold text-ink">{m.etiqueta}</span>
                      <span className="block text-meta leading-snug text-inkSoft">{m.texto}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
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
