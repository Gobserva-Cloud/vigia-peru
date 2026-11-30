import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import type { NombreIconoPixel } from "../pixel/iconosPixel";

/**
 * Las piezas del panel de una app de mapa (Gobserva Naturaleza, 2026-11-29; el usuario: «parece vómito sin forma, puedes
 * crear subsecciones»). Un panel no es un párrafo y una lista: va en bloques con su cabecera (ícono, título y una pista de
 * qué hacer), y cada bloque trae un control que cambia el mapa o una cifra que responde a lo elegido.
 */

/** Un bloque del panel: su cabecera y su contenido, en una caja. */
export function Bloque({ icono, titulo, pista, id, accion, children, className }: { icono: NombreIconoPixel; titulo: string; pista?: ReactNode; id: string; accion?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section aria-labelledby={id} className={cn("rounded-2xl border border-line bg-paper p-3", className)}>
      <header className="flex items-start gap-2.5">
        <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-granate-50 text-granate">
          <IconoPixel nombre={icono} tamano={15} />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id={id} className="font-display text-bloque font-bold leading-tight text-ink">
            {titulo}
          </h2>
          {pista ? <p className="text-micro leading-snug text-inkSoft">{pista}</p> : null}
        </div>
        {accion ? <div className="shrink-0">{accion}</div> : null}
      </header>
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

/** La cifra viva de arriba: lo que el mapa muestra con los filtros puestos, y el botón para quitarlos. */
export function CifraViva({ valor, texto, filtrado, alQuitar }: { valor: ReactNode; texto: ReactNode; filtrado: boolean; alQuitar: () => void }) {
  return (
    <div className={cn("flex items-center gap-3 rounded-2xl border p-3", filtrado ? "border-granate bg-granate-50" : "border-line bg-paperSoft")} aria-live="polite">
      <div className="min-w-0 flex-1">
        <p className="font-display text-cifra font-bold leading-none tabular-nums text-ink">{valor}</p>
        <p className="mt-1 text-micro leading-snug text-inkSoft">{texto}</p>
      </div>
      {filtrado ? (
        <button type="button" onClick={alQuitar} className="nat-boton min-h-10 shrink-0 rounded-xl border border-granate bg-paper px-3 text-micro font-semibold text-granate">
          Quitar filtros
        </button>
      ) : null}
    </div>
  );
}

/** Botones de una sola elección, en fila: «Todo», «Dentro», «Afuera». */
export function Segmentos<T extends string>({ opciones, valor, alCambiar, etiqueta, columnas = 3 }: { opciones: { clave: T; texto: string; cuenta?: number }[]; valor: T; alCambiar: (v: T) => void; etiqueta: string; columnas?: 2 | 3 }) {
  return (
    <div role="group" aria-label={etiqueta} className={cn("grid gap-1.5", columnas === 2 ? "grid-cols-2" : "grid-cols-3")}>
      {opciones.map((o) => (
        <button key={o.clave} type="button" aria-pressed={valor === o.clave} onClick={() => alCambiar(o.clave)} className={cn("nat-boton min-h-11 rounded-xl border px-2 py-1.5 text-micro font-semibold leading-tight", valor === o.clave ? "border-granate bg-granate text-paper" : "border-line bg-paperSoft text-ink hover:border-granate/60")}>
          {o.texto}
          {o.cuenta != null ? <span className={cn("mt-0.5 block font-mono tabular-nums", valor === o.clave ? "text-paper/80" : "text-inkSoft")}>{o.cuenta.toLocaleString("es-PE")}</span> : null}
        </button>
      ))}
    </div>
  );
}

/** Una fila que filtra: cuadro de color, nombre, cifra y barra. Tocarla otra vez la suelta. */
export function FilaFiltro({ nombre, detalle, cifra, proporcion, color, activa, apagada, alTocar }: { nombre: string; detalle?: string; cifra: string; proporcion: number; color: string; activa: boolean; apagada?: boolean; alTocar: () => void }) {
  return (
    <button type="button" aria-pressed={activa} onClick={alTocar} className={cn("nat-boton block w-full rounded-xl border px-2.5 py-2 text-left", activa ? "border-granate bg-granate-50" : "border-transparent hover:border-line hover:bg-paperSoft", apagada && "opacity-55")}>
      <span className="flex items-center gap-2">
        <span aria-hidden className="h-3.5 w-3.5 shrink-0 rounded-[2px] border border-black/50" style={{ background: color }} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-dato font-semibold text-ink">{nombre}</span>
          {detalle ? <span className="block truncate text-micro text-inkSoft">{detalle}</span> : null}
        </span>
        <span className="shrink-0 font-mono text-micro tabular-nums text-inkSoft">{cifra}</span>
      </span>
      <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-sm bg-paperDeep">
        <span className="block h-full rounded-sm" style={{ width: `${Math.max(1.5, Math.min(1, proporcion) * 100)}%`, background: color }} />
      </span>
    </button>
  );
}

/** El aviso de «ojo»: lo que el dato no dice. */
export function Aviso({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-2xl border border-line bg-paperSoft p-3">
      <span aria-hidden className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[rgb(var(--nat-fuego)/0.12)] text-[rgb(var(--nat-fuego))]">
        <IconoPixel nombre="alerta" tamano={15} />
      </span>
      <p className="text-micro leading-relaxed text-inkSoft">
        <b className="font-semibold text-ink">{titulo}</b> {children}
      </p>
    </div>
  );
}
