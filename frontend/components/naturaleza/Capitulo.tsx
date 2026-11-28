import type { CSSProperties, ReactNode } from "react";
import { Migas } from "@/components/patrones/Migas";
import { cn } from "@/lib/utils";
import { CriaturaPixel } from "./CriaturaPixel";
import { IconoPixel } from "./IconoPixel";
import type { NombreIconoPixel } from "./iconosPixel";

/**
 * El encabezado de un capítulo de Gobserva Naturaleza (2026-11-27, el brief «Nature Intelligence»): las migas, el ícono
 * del capítulo en pixel art, el título del brief («Cada cambio deja una huella.»), la bajada con las cifras de hoy, hasta
 * tres cifras grandes y, al pie, una franja en pixel art con el animal o el paisaje del capítulo (decorativa, quieta con
 * movimiento reducido). Composición asimétrica: el texto a la izquierda, las cifras abajo a la derecha. Server-safe.
 */

export type Escena = "jaguar" | "arboles" | "oso" | "fuego" | "gallito" | "delfin" | "obi";

function Escena({ tipo }: { tipo: Escena }) {
  const camina = (vuelta: string, retraso = "0s") => ({ ["--nat-vuelta" as string]: vuelta, ["--nat-desde" as string]: "-14%", ["--nat-hasta" as string]: "104%", animationDelay: retraso }) as CSSProperties;
  const arboles = (
    <>
      <CriaturaPixel nombre="arbol" escala={2} duracion={2600} className="absolute bottom-0 left-[6%]" />
      <CriaturaPixel nombre="arbol" escala={3} duracion={3000} className="absolute bottom-0 left-[38%] hidden sm:block" />
      <CriaturaPixel nombre="arbol" escala={2} duracion={2200} className="absolute bottom-0 right-[8%]" />
    </>
  );
  switch (tipo) {
    case "jaguar":
      return (
        <>
          {arboles}
          <div className="nat-camina absolute inset-x-0 bottom-0" style={camina("26s", "-6s")}>
            <CriaturaPixel nombre="jaguar" escala={2} duracion={560} />
          </div>
        </>
      );
    case "arboles":
      // El bosque que queda y los guacamayos que se van.
      return (
        <>
          {arboles}
          {[0, 1].map((k) => (
            <div key={k} className="nat-vuela absolute left-0" style={{ top: `${8 + k * 26}%`, ["--nat-vuelta" as string]: `${26 + k * 7}s`, animationDelay: `${-k * 11}s` } as CSSProperties}>
              <CriaturaPixel nombre="guacamayo" escala={k ? 1 : 2} duracion={520 + k * 90} />
            </div>
          ))}
        </>
      );
    case "oso":
      return (
        <>
          <CriaturaPixel nombre="andes" escala={2} className="absolute bottom-0 right-[4%] opacity-80" />
          <CriaturaPixel nombre="arbol" escala={2} duracion={2600} className="absolute bottom-0 left-[10%]" />
          <div className="nat-camina absolute inset-x-0 bottom-0" style={camina("34s", "-12s")}>
            <CriaturaPixel nombre="oso" escala={2} duracion={900} />
          </div>
        </>
      );
    case "fuego":
      return (
        <>
          {arboles}
          {["18%", "46%", "71%"].map((x, k) => (
            <span key={x} className="nat-chispa absolute bottom-0 text-[rgb(var(--nat-fuego))]" style={{ left: x, animationDelay: `${k * 0.37}s` }}>
              <IconoPixel nombre="incendios" tamano={k === 1 ? 30 : 22} />
            </span>
          ))}
        </>
      );
    case "gallito":
      return (
        <>
          {arboles}
          <CriaturaPixel nombre="gallito" escala={2} duracion={2200} className="absolute bottom-0 left-[54%]" />
        </>
      );
    case "delfin":
      return (
        <>
          <div className="absolute inset-x-0 bottom-0 flex">
            {Array.from({ length: 30 }, (_, k) => (
              <CriaturaPixel key={k} nombre="rio" escala={2} duracion={1400} />
            ))}
          </div>
          <div className="nat-camina absolute inset-x-0 bottom-1" style={camina("30s", "-8s")}>
            <CriaturaPixel nombre="delfin" escala={2} duracion={1200} />
          </div>
        </>
      );
    case "obi":
      return <CriaturaPixel nombre="obi" escala={3} duracion={2400} className="nat-flota absolute bottom-3 right-[6%]" />;
  }
}

export function Capitulo({
  migas,
  icono,
  titulo,
  bajada,
  cifras,
  pie,
  escena,
  children,
  className,
}: {
  migas: { etiqueta: string; href?: string }[];
  icono: NombreIconoPixel;
  titulo: string;
  bajada: ReactNode;
  /** Hasta tres: la cifra ya formateada y lo que cuenta. */
  cifras?: { valor: string; etiqueta: string; tono?: "fuego" }[];
  /** La fuente y la fecha, al pie de las cifras. */
  pie?: ReactNode;
  escena?: Escena;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <header className={cn("relative", className)}>
      <Migas items={migas} />
      <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:items-end lg:gap-14">
        <div className="min-w-0">
          <span aria-hidden className="nat-entra grid h-12 w-12 place-items-center rounded-xl border border-granate/30 bg-granate-50 text-granate sm:h-14 sm:w-14">
            <IconoPixel nombre={icono} tamano={24} className="sm:hidden" />
            <IconoPixel nombre={icono} tamano={30} className="hidden sm:block" />
          </span>
          <h1
            className="nat-entra mt-5 text-balance font-display text-portada font-bold leading-[1.0] tracking-[-0.035em] text-ink sm:text-vitrina lg:text-cartel"
            style={{ ["--nat-retraso" as string]: "90ms" } as CSSProperties}
          >
            {titulo}
          </h1>
          <p className="nat-entra mt-5 max-w-[62ch] text-destacado leading-relaxed text-inkSoft" style={{ ["--nat-retraso" as string]: "200ms" } as CSSProperties}>
            {bajada}
          </p>
        </div>
        {cifras?.length ? (
          <div className="nat-entra min-w-0" style={{ ["--nat-retraso" as string]: "300ms" } as CSSProperties}>
            <dl className={cn("grid gap-px overflow-hidden rounded-2xl border border-line bg-line", cifras.length === 3 ? "grid-cols-3" : cifras.length === 2 ? "grid-cols-2" : "grid-cols-1")}>
              {cifras.map((c) => (
                <div key={c.etiqueta} className="flex min-w-0 flex-col-reverse justify-end bg-paper p-4 sm:p-5">
                  <dt className="mt-1.5 text-meta leading-snug text-inkSoft">{c.etiqueta}</dt>
                  <dd className={cn("font-display text-bloque font-bold leading-none tracking-[-0.02em] tabular-nums sm:text-cifra", c.tono === "fuego" ? "text-[rgb(var(--nat-fuego))]" : "text-ink")}>
                    {c.valor}
                  </dd>
                </div>
              ))}
            </dl>
            {pie ? <p className="mt-2.5 font-mono text-rotulo leading-relaxed text-mute">{pie}</p> : null}
          </div>
        ) : pie ? (
          <p className="font-mono text-rotulo leading-relaxed text-mute">{pie}</p>
        ) : null}
      </div>
      {children}
      {escena ? (
        <div aria-hidden className="pointer-events-none relative mt-8 h-16 overflow-hidden border-b-2 border-dashed border-line sm:h-20">
          <Escena tipo={escena} />
        </div>
      ) : null}
    </header>
  );
}
