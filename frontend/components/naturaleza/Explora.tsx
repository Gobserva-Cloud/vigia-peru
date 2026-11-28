import Link from "next/link";
import { rutaEn } from "@/lib/gobserva";
import { cn } from "@/lib/utils";
import { IconoPixel } from "./IconoPixel";
import type { NombreIconoPixel } from "./iconosPixel";

/**
 * «Explora, descubre y actúa por el Perú» (la portada de Gobserva Naturaleza, 2026-11-27): las puertas a cada capítulo en
 * una grilla editorial, cada una con una foto real (Wikimedia Commons, licencia libre, con su crédito abajo), su ícono en
 * pixel art, la cifra viva y la mira del satélite que se cierra al pasar. «Quién incumple» no tiene foto: va en cuadros.
 * Server-safe.
 */

export interface PuertaFoto {
  ruta: string;
  titulo: string;
  icono: NombreIconoPixel;
  cifra: string;
  texto: string;
  foto: { url: string; pagina: string; autor: string; licencia: string };
  /** Dónde mirar dentro de la foto (object-position). */
  encuadre?: string;
}

/** Las cuatro esquinas de una mira: se cierran sobre la tarjeta al pasar o enfocar. */
export function Mira({ className }: { className?: string }) {
  const esquina = "absolute h-4 w-4 border-[rgb(var(--nat-mira,97_242_140))] transition-all duration-300 ease-out";
  return (
    <span aria-hidden className={cn("pointer-events-none absolute inset-0 z-10 opacity-0 transition-opacity duration-300 group-hover:opacity-100 group-focus-visible:opacity-100", className)}>
      <span className={cn(esquina, "left-5 top-5 border-l-2 border-t-2 group-hover:left-3 group-hover:top-3")} />
      <span className={cn(esquina, "right-5 top-5 border-r-2 border-t-2 group-hover:right-3 group-hover:top-3")} />
      <span className={cn(esquina, "bottom-5 left-5 border-b-2 border-l-2 group-hover:bottom-3 group-hover:left-3")} />
      <span className={cn(esquina, "bottom-5 right-5 border-b-2 border-r-2 group-hover:bottom-3 group-hover:right-3")} />
    </span>
  );
}

function Tarjeta({ p, href, grande, className }: { p: PuertaFoto; href: string; grande?: boolean; className?: string }) {
  return (
    <Link
      href={href}
      className={cn(
        "nat-boton group relative isolate flex min-h-[15rem] flex-col justify-end overflow-hidden rounded-2xl bg-[rgb(var(--nat-negro))] text-white outline-none focus-visible:ring-2 focus-visible:ring-granate focus-visible:ring-offset-2 focus-visible:ring-offset-fondo",
        className,
      )}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={p.foto.url}
        alt=""
        loading="lazy"
        width={960}
        height={640}
        className="absolute inset-0 -z-10 h-full w-full object-cover transition-transform duration-[1200ms] ease-out group-hover:scale-[1.05]"
        style={{ objectPosition: p.encuadre ?? "center" }}
      />
      <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-[rgb(var(--nat-negro))] via-[rgb(var(--nat-negro)/0.45)] to-[rgb(var(--nat-negro)/0.05)]" />
      <Mira />
      <span className="absolute left-4 top-4 grid h-10 w-10 place-items-center rounded-xl border border-white/15 bg-[rgb(var(--nat-negro)/0.55)] text-[rgb(var(--nat-pixel))] backdrop-blur-md">
        <IconoPixel nombre={p.icono} tamano={20} />
      </span>
      <span className={cn("block p-5", grande && "sm:p-7")}>
        <span className={cn("block font-display font-bold leading-tight tracking-[-0.015em]", grande ? "text-cifra sm:text-titulo" : "text-bloque sm:text-[1.375rem]")}>{p.titulo}</span>
        <span className="mt-1.5 block font-mono text-dato font-semibold text-[rgb(var(--nat-pixel))]">{p.cifra}</span>
        <span className={cn("mt-1 block max-w-[38ch] text-meta leading-relaxed text-white/80", !grande && "hidden sm:block")}>{p.texto}</span>
        <span className="mt-3 inline-flex items-center gap-2 text-dato font-semibold">
          Explorar
          <IconoPixel nombre="flecha" tamano={12} className="transition-transform duration-rapido group-hover:translate-x-1" />
        </span>
      </span>
    </Link>
  );
}

export function Explora({
  puertas,
  quien,
  extras = [],
  base,
}: {
  /** biodiversidad, deforestación, minería, incendios, áreas: en ese orden. */
  puertas: PuertaFoto[];
  quien: { ruta: string; cifra: string; texto: string };
  /** Más puertas sin foto, de a dos por fila. */
  extras?: { ruta: string; titulo: string; cifra: string; texto: string; icono: NombreIconoPixel }[];
  base: string;
}) {
  const [bio, defo, mina, fuego, areas] = puertas;
  return (
    <section aria-labelledby="explora-t" className="mx-auto w-full max-w-[1680px] px-4 pt-16 sm:px-6 lg:px-10 lg:pt-24">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end">
        <h2 id="explora-t" className="text-balance font-display text-titulo font-bold leading-[1.02] tracking-[-0.03em] text-ink sm:text-vitrina lg:text-[clamp(3rem,4vw,4.5rem)]">
          Explora, descubre y actúa por el Perú
        </h2>
        <p className="max-w-[46ch] text-destacado leading-relaxed text-inkSoft lg:justify-self-end lg:pb-2">
          Cada puerta abre un capítulo con datos abiertos, mapas y la fuente oficial de cada cifra. Sin cuenta y sin pagar.
        </p>
      </div>

      <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-12 lg:grid-rows-[17rem_17rem]">
        <Tarjeta p={bio} href={rutaEn(base, bio.ruta)} grande className="col-span-2 min-h-[20rem] lg:col-span-5 lg:row-span-2" />
        <Tarjeta p={defo} href={rutaEn(base, defo.ruta)} className="lg:col-span-4" />
        <Tarjeta p={mina} href={rutaEn(base, mina.ruta)} className="lg:col-span-3" />
        <Tarjeta p={fuego} href={rutaEn(base, fuego.ruta)} className="lg:col-span-3" />
        <Tarjeta p={areas} href={rutaEn(base, areas.ruta)} className="lg:col-span-4" />

        {/* Quién incumple: sin foto (no hay una que no acuse a alguien): la balanza y los papeles, en cuadros. */}
        <Link
          href={rutaEn(base, quien.ruta)}
          className="nat-boton group relative isolate col-span-2 flex flex-col gap-5 overflow-hidden rounded-2xl border border-line bg-paper p-5 outline-none focus-visible:ring-2 focus-visible:ring-granate sm:flex-row sm:items-center sm:gap-8 sm:p-7 lg:col-span-12"
        >
          <Mira className="[--nat-mira:var(--granate)]" />
          <span className="grid h-20 w-20 shrink-0 place-items-center rounded-2xl bg-granate-50 text-granate sm:h-24 sm:w-24">
            <IconoPixel nombre="quien" tamano={48} className="transition-transform duration-300 group-hover:-rotate-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-display text-cifra font-bold leading-tight tracking-[-0.02em] text-ink sm:text-titulo">La evidencia importa</span>
            <span className="mt-1 block max-w-[64ch] text-cuerpo leading-relaxed text-inkSoft">{quien.texto}</span>
          </span>
          <span className="flex shrink-0 items-center gap-5">
            <span className="font-mono text-cifra font-bold tabular-nums text-granate">{quien.cifra}</span>
            <span className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-granate px-5 text-cuerpo font-bold text-paper">
              Quién incumple <IconoPixel nombre="flecha" tamano={12} className="transition-transform duration-rapido group-hover:translate-x-1" />
            </span>
          </span>
        </Link>

        {/* Cómo votó el Congreso y los caminos en el bosque: dos puertas de datos, sin foto. */}
        {extras.map((x) => (
          <Link
            key={`${x.ruta}-${x.titulo}`}
            href={rutaEn(base, x.ruta)}
            className="nat-boton group relative isolate col-span-2 flex items-center gap-4 overflow-hidden rounded-2xl border border-line bg-paper p-5 outline-none focus-visible:ring-2 focus-visible:ring-granate lg:col-span-6"
          >
            <Mira className="[--nat-mira:var(--granate)]" />
            <span className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-granate-50 text-granate">
              <IconoPixel nombre={x.icono} tamano={28} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-bloque font-bold leading-tight text-ink">{x.titulo}</span>
              <span className="mt-0.5 block font-mono text-dato font-semibold text-granate">{x.cifra}</span>
              <span className="mt-0.5 block text-meta leading-snug text-inkSoft">{x.texto}</span>
            </span>
            <IconoPixel nombre="flecha" tamano={14} className="shrink-0 text-granate transition-transform duration-rapido group-hover:translate-x-1" />
          </Link>
        ))}
      </div>
      <p className="mt-4 text-micro leading-relaxed text-mute">
        Fotos de Wikimedia Commons:{" "}
        {puertas.map((p, i) => (
          <span key={p.ruta}>
            <a href={p.foto.pagina} target="_blank" rel="noopener noreferrer" className="underline-offset-2 hover:text-ink hover:underline">
              {p.titulo.toLowerCase()}, {p.foto.autor} ({p.foto.licencia})
            </a>
            {i < puertas.length - 1 ? "; " : "."}
          </span>
        ))}
      </p>
    </section>
  );
}
