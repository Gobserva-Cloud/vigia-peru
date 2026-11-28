import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Pixel } from "@/components/pixel/Pixel";
import type { NombreSprite } from "@/components/pixel/sprites";
import { numero } from "@/lib/formato";

/** Piezas comunes de Gobserva Naturaleza (server-safe). */

/** Pestañas como enlaces: la pestaña va en la URL (?ver=…), el botón Atrás vuelve y se puede compartir. */
export function Pestanas({ items, activa, etiqueta }: { items: { clave: string; texto: string; href: string }[]; activa: string; etiqueta: string }) {
  return (
    <nav aria-label={etiqueta} id="pestanas" className="-mx-1 flex gap-1 overflow-x-auto border-b border-line px-1">
      {items.map((p) => (
        <Link
          key={p.clave}
          href={p.href}
          scroll={false}
          aria-current={p.clave === activa ? "page" : undefined}
          className={cn(
            "-mb-px flex min-h-11 shrink-0 items-center border-b-2 px-3 text-dato font-semibold transition-colors duration-rapido",
            p.clave === activa ? "border-granate text-ink" : "border-transparent text-inkSoft hover:text-ink",
          )}
        >
          {p.texto}
        </Link>
      ))}
    </nav>
  );
}

/** Una barra de cuadros: cuántos de diez, en el color de la pérdida (para filas de rankings). */
export function BarraCuadros({ valor, maximo, color = "--nat-perdida-2", className }: { valor: number; maximo: number; color?: string; className?: string }) {
  const llenos = Math.max(valor > 0 ? 1 : 0, Math.round((valor / Math.max(1, maximo)) * 10));
  return (
    <span aria-hidden className={cn("inline-flex gap-px", className)}>
      {Array.from({ length: 10 }, (_, i) => (
        <span key={i} className="h-2.5 w-2.5" style={{ background: i < llenos ? `rgb(var(${color}))` : "rgb(var(--line))" }} />
      ))}
    </span>
  );
}

/** La fuente y la fecha de un dato, al pie de un bloque: «Fuente: Geobosques ↗. Datos al 31 de octubre.» La última palabra
 *  del nombre, el ícono y el punto van juntos (no queda un punto solo en otra línea). */
export function FuenteDato({ nombre, url, fecha, className }: { nombre: string; url: string; fecha?: string; className?: string }) {
  const palabras = nombre.split(" ");
  const ultima = palabras.pop();
  return (
    <p className={cn("text-meta text-inkSoft", className)}>
      Fuente:{" "}
      <a href={url} target="_blank" rel="noopener noreferrer" className="font-semibold text-granate hover:underline">
        {palabras.length ? `${palabras.join(" ")} ` : null}
        <span className="whitespace-nowrap">
          {ultima}
          <ArrowUpRight size={12} aria-hidden className="ml-0.5 inline align-[-1px]" />
        </span>
      </a>
      .{fecha ? <> Datos al {fecha}.</> : null}
    </p>
  );
}

/** Una puerta de la portada: el dibujo, el título y la cifra viva (compacta: dos por fila en el celular). */
export function Puerta({ href, sprite, titulo, cifra, texto }: { href: string; sprite: NombreSprite; titulo: string; cifra?: string; texto?: ReactNode }) {
  return (
    <Link
      href={href}
      className="gs-mira gs-hunde group flex min-w-0 flex-col gap-2 rounded-xl border border-line bg-paper p-3 transition-colors duration-rapido hover:border-granate/50 sm:flex-row sm:items-center sm:gap-3 sm:p-4"
    >
      <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-lg bg-granate-50 p-1.5">
        <Pixel nombre={sprite} escala={3} acento="accion" className="px-salta max-h-full max-w-full" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-display text-cuerpo font-bold leading-snug text-ink group-hover:text-granate sm:text-bloque">{titulo}</span>
        {cifra ? <span className="mt-0.5 block text-meta font-semibold leading-snug text-granate">{cifra}</span> : null}
        {texto ? <span className="mt-1 block text-meta leading-relaxed text-inkSoft">{texto}</span> : null}
      </span>
    </Link>
  );
}

export { numero };

/**
 * Barras por año hechas de cuadros apilados (cada cuadro, un escalón de la escala): la deforestación de un área protegida,
 * 2001 a hoy. La cifra de cada año va en el título de su columna y en una tabla para lectores de pantalla.
 */
export function BarrasAnios({ valores, unidad, ultimoParcial }: { valores: { anio: string; valor: number }[]; unidad: string; ultimoParcial?: string }) {
  const max = Math.max(1, ...valores.map((v) => v.valor));
  return (
    <figure>
      <div aria-hidden className="flex h-36 items-end gap-[3px]">
        {valores.map((v, i) => {
          const pasos = v.valor > 0 ? Math.max(1, Math.round((v.valor / max) * 16)) : 0;
          const ultimo = i === valores.length - 1;
          return (
            <span key={v.anio} title={`${v.anio}: ${v.valor.toLocaleString("es-PE")} ${unidad}`} className="flex min-w-0 flex-1 flex-col items-stretch justify-end">
              <span
                className="block w-full"
                style={{
                  height: `${pasos * 9}px`,
                  background: `repeating-linear-gradient(to top, rgb(var(${ultimo ? "--nat-alerta" : "--nat-perdida-2"})) 0 7px, transparent 7px 9px)`,
                }}
              />
            </span>
          );
        })}
      </div>
      <div aria-hidden className="mt-1 flex justify-between text-micro text-mute">
        <span>{valores[0]?.anio}</span>
        <span>{valores[Math.floor(valores.length / 2)]?.anio}</span>
        <span>{valores[valores.length - 1]?.anio}</span>
      </div>
      <TablaDatos titulo={`${unidad} por año`} columnas={["Año", unidad.charAt(0).toUpperCase() + unidad.slice(1)]} filas={valores.map((v) => [v.anio, v.valor])} />
      {ultimoParcial ? <figcaption className="mt-1 text-meta text-inkSoft">{ultimoParcial}</figcaption> : null}
    </figure>
  );
}

/**
 * «Ver como tabla» (v2, Fase 1): los mismos datos de un gráfico, en una tabla que se abre debajo. Para quien usa lector
 * de pantalla, para copiar las cifras y para quien prefiere leer números. Server-safe.
 */
export function TablaDatos({ titulo, columnas, filas, className }: { titulo: string; columnas: string[]; filas: (string | number)[][]; className?: string }) {
  return (
    <details className={className ?? "mt-2"}>
      <summary className="inline-flex min-h-9 cursor-pointer items-center text-micro font-semibold text-granate underline-offset-2 hover:underline">Ver como tabla</summary>
      <div className="mt-1 max-h-72 overflow-auto rounded-xl border border-line">
        <table className="w-full text-left text-meta">
          <caption className="sr-only">{titulo}</caption>
          <thead className="sticky top-0 bg-paperSoft text-micro text-inkSoft">
            <tr>
              {columnas.map((c) => (
                <th key={c} scope="col" className="px-3 py-2 font-semibold">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {filas.map((f, i) => (
              <tr key={i} className="border-t border-line">
                {f.map((v, k) =>
                  k === 0 ? (
                    <th key={k} scope="row" className="px-3 py-1.5 font-mono font-normal tabular-nums text-ink">
                      {v}
                    </th>
                  ) : (
                    <td key={k} className="px-3 py-1.5 font-mono tabular-nums text-ink">
                      {typeof v === "number" ? v.toLocaleString("es-PE") : v}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/** Hectáreas con su unidad, redondeadas a lo que se lee: «1,729 ha», «25.4 millones de ha». */
export function hectareas(ha: number): string {
  if (ha >= 1_000_000) return `${(ha / 1_000_000).toLocaleString("es-PE", { maximumFractionDigits: 1 })} millones de ha`;
  if (ha >= 100) return `${Math.round(ha).toLocaleString("es-PE")} ha`;
  return `${ha.toLocaleString("es-PE", { maximumFractionDigits: 1 })} ha`;
}
