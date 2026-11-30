import type { ReactNode } from "react";
import Link from "next/link";
import { rutaEn } from "@/lib/gobserva";
import { fechaCorta } from "@/lib/naturaleza/datos";
import { LECTURA } from "@/lib/naturaleza/lectura";
import type { ClaveProcedencia } from "@/lib/naturaleza/procedencia";
import { FRECUENCIA_TEXTO, frescura } from "@/lib/naturaleza/procedencia";
import { PROCEDENCIAS, frescuraDe, hoyLima, procedencia } from "@/lib/naturaleza/procedencia-servidor";
import { cn } from "@/lib/utils";
import type { NombreIconoPixel } from "../pixel/iconosPixel";
import { Citar } from "./Citar";
import { Ventana } from "./Ventana";
import { Caja, CifraCaja, type Tono } from "./ui";

/** «Al día» o «con retraso», según la fecha de corte de la fuente y cada cuánto se espera que se actualice. */
export function Frescura({ clave, className }: { clave: ClaveProcedencia; className?: string }) {
  const f = frescuraDe(clave);
  const alDia = f.estado === "al-dia";
  return (
    <span className={cn("inline-flex min-h-5 items-center gap-1 rounded-md px-1.5 text-micro font-semibold", alDia ? "bg-granate-50 text-granate" : "bg-[rgb(var(--nat-fuego)/0.12)] text-[rgb(var(--nat-fuego))]", className)}>
      <span aria-hidden className={cn("h-1.5 w-1.5 rounded-[1px]", alDia ? "bg-granate" : "bg-[rgb(var(--nat-fuego))]")} />
      {f.texto}
    </span>
  );
}

/** La línea de procedencia de una cifra o un gráfico: fecha de corte, frescura, de dónde sale y el botón de citar. */
export function PieProcedencia({ clave, base, valor, que, className }: { clave: ClaveProcedencia; base: string; valor?: string; que?: string; className?: string }) {
  const p = procedencia(clave);
  const apartado = clave.startsWith("sanciones-") ? "sanciones" : clave;
  const l = LECTURA[apartado as ClaveProcedencia];
  return (
    <span className={cn("flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-micro text-mute", className)}>
      <span title={p.fuente}>Al {fechaCorta(p.corte)}</span>
      <Frescura clave={clave} />
      {l ? (
        <Ventana
          boton="Cómo se lee"
          titulo={p.que}
          pie={
            <>
              <Link href={rutaEn(base, `/como-leer#${apartado}`)} className="inline-flex min-h-9 items-center text-meta font-semibold text-granate underline-offset-2 hover:underline">
                Todas las cifras, explicadas
              </Link>
              <a href={p.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-9 items-center text-meta font-semibold text-ink underline-offset-2 hover:underline">
                Ir a la fuente
              </a>
            </>
          }
        >
          <dl className="grid gap-2.5">
            {(
              [
                ["Qué mide", l.mide],
                ["Con qué detalle", `${l.detalle} Se actualiza ${FRECUENCIA_TEXTO[p.frecuencia]}.`],
                ["Su límite", l.limite],
              ] as const
            ).map(([t, d]) => (
              <div key={t} className="rounded-xl border border-line bg-paperSoft p-3.5">
                <dt className="font-display text-bloque font-bold text-ink">{t}</dt>
                <dd className="mt-1 text-meta leading-relaxed text-inkSoft">{d}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 flex flex-wrap items-center gap-2 text-meta text-inkSoft">
            <span>
              Datos al <b className="font-semibold text-ink">{fechaCorta(p.corte)}</b>
            </span>
            <Frescura clave={clave} />
          </p>
          <p className="mt-1 text-micro leading-relaxed text-mute">{p.fuente}</p>
        </Ventana>
      ) : (
        <Link href={rutaEn(base, "/fuentes#frescura")} className="inline-flex min-h-8 items-center rounded-md px-1.5 font-semibold text-granate underline-offset-2 hover:underline">
          Fuente
        </Link>
      )}
      <Citar que={que ?? p.que} valor={valor} fuente={p.fuente} url={p.url} corte={p.corte} />
    </span>
  );
}

/**
 * Una cifra con su procedencia (v2, Fase 1): valor, qué es, y debajo hasta qué fecha llega el dato, si la fuente está al
 * día, de dónde sale y cómo citarla. `procedencia="propia"` es para lo que el sitio cuenta por sí mismo (cuántos puntos
 * tiene una ley, cuántos años lleva vigente): no lleva línea de fuente. Si a la clave le falta fuente o fecha, falla.
 */
export function Cifra({
  valor,
  etiqueta,
  procedencia: clave,
  base,
  icono,
  tono,
  nota,
  className,
}: {
  valor: ReactNode;
  etiqueta: ReactNode;
  procedencia: ClaveProcedencia | "propia";
  base: string;
  icono?: NombreIconoPixel;
  tono?: Tono;
  nota?: ReactNode;
  className?: string;
}) {
  const texto = typeof valor === "string" || typeof valor === "number" ? `${valor} ${typeof etiqueta === "string" ? etiqueta : ""}`.trim() : undefined;
  return <CifraCaja valor={valor} etiqueta={etiqueta} icono={icono} tono={tono} nota={nota} className={className} pie={clave === "propia" ? undefined : <PieProcedencia clave={clave} base={base} valor={texto} />} />;
}

/**
 * Qué tan al día está cada fuente (página Fuentes): qué mide, de dónde sale, hasta qué fecha llega, cada cuánto se espera
 * que cambie y si va al día. Cada fila es el ancla a la que lleva «Fuente» desde una cifra.
 */
export function EstadoFuentes() {
  const hoy = hoyLima();
  const filas = PROCEDENCIAS.map((p) => ({ p, f: frescura(p, hoy) })).sort((a, b) => (a.f.estado === b.f.estado ? 0 : a.f.estado === "retraso" ? -1 : 1));
  const tarde = filas.filter((x) => x.f.estado === "retraso").length;
  return (
    <Caja
      id="frescura"
      icono="alerta"
      titulo="Qué tan al día está cada dato"
      meta={`${filas.length - tarde} de ${filas.length} van al día. La fecha de corte dice hasta cuándo llega el dato; «con retraso», que pasó más tiempo del que esa fuente suele tardar. Las que van con retraso, primero.`}
      className="scroll-mt-24"
    >
      <ul className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
        {filas.map(({ p, f }) => (
          <li key={p.clave} id={`p-${p.clave}`} className={cn("flex min-w-0 scroll-mt-24 flex-col rounded-xl border p-3 target:ring-2 target:ring-granate", f.estado === "retraso" ? "border-[rgb(var(--nat-fuego)/0.5)] bg-[rgb(var(--nat-fuego)/0.06)]" : "border-line bg-paperSoft")}>
            <span className="text-dato font-semibold leading-snug text-ink">{p.que}</span>
            <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-micro tabular-nums text-ink">al {fechaCorta(p.corte)}</span>
              <Frescura clave={p.clave} />
            </span>
            <span className="mt-1 text-micro leading-snug text-inkSoft">
              Se actualiza {FRECUENCIA_TEXTO[p.frecuencia]}
              {f.estado === "retraso" ? `; van ${f.dias.toLocaleString("es-PE")} días desde su corte` : ""}.
            </span>
            <span className="mt-auto flex items-center justify-between gap-2 border-t border-line pt-2">
              <a href={p.url} target="_blank" rel="noopener noreferrer" title={p.fuente} className="min-w-0 truncate text-micro font-semibold text-granate underline-offset-2 hover:underline">
                {p.fuente}
              </a>
              <Citar que={p.que} fuente={p.fuente} url={p.url} corte={p.corte} />
            </span>
          </li>
        ))}
      </ul>
    </Caja>
  );
}

/** Para «Lo último»: cuántas fuentes van al día y cuáles no, con el enlace al detalle. */
export function ResumenFrescura({ base, className }: { base: string; className?: string }) {
  const hoy = hoyLima();
  const tarde = PROCEDENCIAS.filter((p) => frescura(p, hoy).estado === "retraso");
  return (
    <p className={cn("flex flex-wrap items-center gap-x-2 gap-y-1 rounded-2xl border border-line bg-paper px-4 py-3 text-meta leading-relaxed text-inkSoft", className)}>
      <b className="font-semibold text-ink">
        {PROCEDENCIAS.length - tarde.length} de {PROCEDENCIAS.length} fuentes van al día.
      </b>
      {tarde.length ? <span>Con retraso: {tarde.map((p) => p.que.toLowerCase()).join("; ")}.</span> : null}
      <Link href={rutaEn(base, "/fuentes#frescura")} className="font-semibold text-granate underline-offset-2 hover:underline">
        Ver cada fecha
      </Link>
    </p>
  );
}
