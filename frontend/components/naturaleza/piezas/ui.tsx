import Link from "next/link";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import type { NombreIconoPixel } from "../pixel/iconosPixel";
import { Recorrido, SiguientePaso } from "./Recorrido";
import { VolverDesde } from "./Volver";

/**
 * Las piezas de las apps de Gobserva Naturaleza (2026-11-27, el usuario: «¿por qué sigue habiendo texto plano con fondo
 * plano?… idea cards, box»). Nada va suelto sobre el fondo: cada bloque es una caja (`Caja`) con su encabezado (ícono en
 * pixel art, título, dato al margen); las cifras van en `CifraCaja`; los rótulos cortos en `Chip`; y las páginas sin mapa
 * usan `Tablero` (barra lateral con el título, las cifras y la navegación; el contenido en cajas a la derecha).
 * Server-safe.
 */

export type Tono = "acento" | "fuego" | "oro" | "perdida" | "neutro";
/** El color del texto de cada tono (cifras, títulos). */
export const TEXTO_TONO: Record<Tono, string> = {
  acento: "text-granate",
  fuego: "text-[rgb(var(--nat-fuego))]",
  oro: "text-[rgb(var(--nat-oro))]",
  perdida: "text-[rgb(var(--nat-perdida-3))]",
  neutro: "text-ink",
};
/** La placa de un ícono en cada tono: fondo suave y trazo del color. */
export const PLACA_TONO: Record<Tono, string> = {
  acento: "bg-granate-50 text-granate",
  fuego: "bg-[rgb(var(--nat-fuego)/0.12)] text-[rgb(var(--nat-fuego))]",
  oro: "bg-[rgb(var(--nat-oro)/0.14)] text-[rgb(var(--nat-oro))]",
  perdida: "bg-[rgb(var(--nat-perdida-2)/0.14)] text-[rgb(var(--nat-perdida-3))]",
  neutro: "bg-paperSoft text-inkSoft",
};

/** Un bloque con su encabezado: ícono en una placa, título (h2 o h3), un dato o una acción al margen y el cuerpo. */
export function Caja({
  titulo,
  icono,
  tono = "acento",
  meta,
  accion,
  nivel = 2,
  children,
  className,
  cuerpo,
  id,
}: {
  titulo?: ReactNode;
  icono?: NombreIconoPixel;
  tono?: Tono;
  meta?: ReactNode;
  accion?: ReactNode;
  nivel?: 2 | 3;
  children?: ReactNode;
  className?: string;
  /** Clases del cuerpo (por defecto, con aire). */
  cuerpo?: string;
  id?: string;
}) {
  const H = nivel === 2 ? "h2" : "h3";
  return (
    <section id={id} className={cn("min-w-0 overflow-hidden rounded-2xl border border-line bg-paper", className)}>
      {titulo ? (
        <header className="flex items-start gap-3 border-b border-line px-4 py-3.5 sm:px-5">
          {icono ? (
            <span aria-hidden className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl", PLACA_TONO[tono])}>
              <IconoPixel nombre={icono} tamano={18} />
            </span>
          ) : null}
          <div className="min-w-0 flex-1 self-center">
            <H className={cn("font-display font-bold leading-snug text-ink", nivel === 2 ? "text-bloque" : "text-cuerpo")}>{titulo}</H>
            {meta ? <p className="mt-0.5 text-micro leading-snug text-inkSoft">{meta}</p> : null}
          </div>
          {accion ? <div className="shrink-0 self-center">{accion}</div> : null}
        </header>
      ) : null}
      <div className={cn(cuerpo ?? "p-4 sm:p-5")}>{children}</div>
    </section>
  );
}

/** Una cifra en su caja: el valor grande, lo que cuenta debajo y, si hace falta, el ícono y el tono. */
export function CifraCaja({
  valor,
  etiqueta,
  icono,
  tono = "neutro",
  nota,
  pie,
  className,
}: {
  valor: ReactNode;
  etiqueta: ReactNode;
  icono?: NombreIconoPixel;
  tono?: Tono;
  nota?: ReactNode;
  /** Debajo de todo: la procedencia de la cifra (components/naturaleza/piezas/Cifra.tsx). */
  pie?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex min-w-0 items-start gap-3 rounded-2xl border border-line bg-paper p-4", className)}>
      {icono ? (
        <span aria-hidden className={cn("hidden h-9 w-9 shrink-0 place-items-center rounded-xl sm:grid", PLACA_TONO[tono === "neutro" ? "acento" : tono])}>
          <IconoPixel nombre={icono} tamano={18} />
        </span>
      ) : null}
      <div className="min-w-0">
        <p className={cn("font-display text-bloque font-bold leading-none tabular-nums sm:text-cifra", TEXTO_TONO[tono])}>{valor}</p>
        <p className="mt-1.5 text-meta leading-snug text-inkSoft">{etiqueta}</p>
        {nota ? <p className="mt-1 text-micro text-mute">{nota}</p> : null}
        {pie ? <div className="mt-1.5 border-t border-line pt-1">{pie}</div> : null}
      </div>
    </div>
  );
}

/** Un rótulo corto (tipo de norma, estado, categoría). */
export function Chip({ children, tono = "neutro", className }: { children: ReactNode; tono?: Tono; className?: string }) {
  return <span className={cn("inline-flex min-h-6 items-center gap-1 rounded-md px-2 text-micro font-semibold leading-none", PLACA_TONO[tono], className)}>{children}</span>;
}

/**
 * Una lista que no es texto plano: cada `<li>` sale como una tarjeta con su marca (un cuadro o, con `numerados`, su
 * número). Si el punto empieza con `<b>`, esa negrita es su título. Para avisos, pasos y «cómo leerlo».
 */
export function Puntos({ children, numerados, tono, columnas = 2, className }: { children: ReactNode; numerados?: boolean; tono?: "fuego"; columnas?: 1 | 2; className?: string }) {
  const Etiqueta = numerados ? "ol" : "ul";
  return <Etiqueta className={cn("nat-puntos grid gap-2.5 text-meta leading-relaxed text-inkSoft", columnas === 2 && "sm:grid-cols-2", numerados && "nat-puntos-num", tono === "fuego" && "nat-puntos-fuego", className)}>{children}</Etiqueta>;
}

/** Una fecha en mono, con su placa. */
export function Fecha({ children, className }: { children: ReactNode; className?: string }) {
  return <span className={cn("inline-flex min-h-6 items-center rounded-md border border-line px-2 font-mono text-micro text-inkSoft", className)}>{children}</span>;
}

export interface EnlaceTablero {
  href: string;
  texto: string;
  icono?: NombreIconoPixel;
  cuenta?: ReactNode;
  activa?: boolean;
}

/**
 * Una página de app sin mapa: a la izquierda (arriba en el celular), el título de la sección con su ícono, la bajada, las
 * cifras de hoy, la navegación entre vistas (con su cuenta) y lo que se filtre; a la derecha, el contenido en cajas. En la
 * computadora la barra queda fija y sólo se mueve el contenido.
 */
export function Tablero({
  icono,
  titulo,
  bajada,
  cifras,
  nav,
  navTitulo = "Qué ver",
  lateral,
  lateralAlFinal,
  pie,
  children,
  ruta,
  base,
}: {
  icono: NombreIconoPixel;
  titulo: string;
  bajada?: ReactNode;
  cifras?: { valor: ReactNode; etiqueta: ReactNode; tono?: Tono }[];
  nav?: EnlaceTablero[];
  navTitulo?: string;
  /** Más cosas en la barra (filtros, buscador). */
  lateral?: ReactNode;
  /**
   * El `lateral` es una nota o enlaces, no un filtro: en el celular va al final del contenido y no antes (2026-12-02, el
   * usuario: «estructuras… que no haya scroll infinito»; «Cómo se lee» empujaba la lista una pantalla más abajo).
   */
  lateralAlFinal?: boolean;
  pie?: ReactNode;
  children: ReactNode;
  /** La ruta de la página en el menú: con ella, arriba va el recorrido del grupo y abajo a dónde seguir. */
  ruta?: string;
  base?: string;
}) {
  return (
    <div className="lg:grid lg:grid-cols-[20rem_minmax(0,1fr)]">
      <aside className="border-b border-line bg-paper lg:sticky lg:top-[4.25rem] lg:h-[calc(100dvh-4.25rem)] lg:overflow-y-auto lg:border-b-0 lg:border-r">
        <div className="space-y-4 px-4 py-4 sm:px-6 lg:space-y-5 lg:px-5 lg:py-5">
          <VolverDesde />
          <div className="flex items-start gap-3">
            <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-granate-50 text-granate">
              <IconoPixel nombre={icono} tamano={22} />
            </span>
            <div className="min-w-0">
              <h1 className="font-display text-cifra font-bold leading-tight tracking-[-0.02em] text-ink">{titulo}</h1>
              {bajada ? <p className="mt-1 text-meta leading-relaxed text-inkSoft">{bajada}</p> : null}
            </div>
          </div>
          {cifras?.length ? (
            // Una grilla de dos en todas las pantallas (2026-12-02): en el celular era una fila que se deslizaba de lado y la
            // tercera cifra quedaba cortada. En el celular, más compacta; de cuatro columnas en la tableta.
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
              {cifras.map((c, i) => (
                <div
                  key={i}
                  className={cn(
                    "flex min-w-0 flex-col-reverse justify-end rounded-xl border border-line bg-paperSoft px-3 py-2 lg:py-2.5",
                    cifras.length % 2 === 1 && i === cifras.length - 1 && "col-span-2 sm:col-span-1 lg:col-span-2",
                  )}
                >
                  <dt className="mt-1 text-micro leading-snug text-inkSoft">{c.etiqueta}</dt>
                  <dd className={cn("font-display text-bloque font-bold leading-none tabular-nums", TEXTO_TONO[c.tono ?? "neutro"])}>{c.valor}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          {nav?.length ? (
            <nav aria-label={navTitulo}>
              <p className="mb-1.5 px-1 text-micro font-semibold text-inkSoft">{navTitulo}</p>
              {/* En el celular, las opciones se acomodan en filas (antes se deslizaban de lado y la última quedaba cortada). */}
              <ul className="flex flex-wrap gap-1.5 lg:-mx-1 lg:flex-col lg:flex-nowrap lg:gap-1">
                {nav.map((n) => (
                  <li key={n.href} className="min-w-0">
                    <Link
                      href={n.href}
                      aria-current={n.activa ? "page" : undefined}
                      className={cn(
                        "flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl border px-3 text-meta transition-colors duration-rapido lg:gap-2.5 lg:border-transparent lg:text-dato",
                        n.activa ? "border-granate/35 bg-granate-50 font-semibold text-ink ring-1 ring-inset ring-granate/35" : "border-line font-medium text-inkSoft hover:bg-paperSoft hover:text-ink",
                      )}
                    >
                      {n.icono ? <IconoPixel nombre={n.icono} tamano={15} className={n.activa ? "text-granate" : "text-mute"} /> : null}
                      <span className="flex-1">{n.texto}</span>
                      {n.cuenta != null ? <span className={cn("rounded-md px-1.5 py-0.5 font-mono text-micro tabular-nums", n.activa ? "bg-granate text-paper" : "bg-paperDeep text-inkSoft")}>{n.cuenta}</span> : null}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ) : null}
          {lateral ? <div className={cn(lateralAlFinal && "hidden lg:block")}>{lateral}</div> : null}
          {pie ? <div className="hidden border-t border-line pt-3 text-micro leading-relaxed text-mute lg:block">{pie}</div> : null}
        </div>
      </aside>
      <div className="min-w-0 px-4 py-5 sm:px-6 lg:px-8 lg:py-7">
        {ruta && base != null ? <Recorrido actual={ruta} base={base} className="mb-5" /> : null}
        {children}
        {lateralAlFinal && lateral ? <div className="mt-8 border-t border-line pt-5 lg:hidden">{lateral}</div> : null}
        {ruta && base != null ? <SiguientePaso actual={ruta} base={base} className="mt-8" /> : null}
      </div>
    </div>
  );
}
