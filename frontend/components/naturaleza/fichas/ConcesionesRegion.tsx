import Link from "next/link";
import { rutaEn } from "@/lib/gobserva";
import { catastro, catastroDe } from "@/lib/naturaleza/catastro";
import { hectareas } from "@/lib/naturaleza/formato";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import { Caja } from "../piezas/ui";
import { QuienPideAqui } from "./QuienPideAqui";

const n = (v: number) => v.toLocaleString("es-PE");

/**
 * Las concesiones mineras de una región, en su ficha (Gobserva Naturaleza, 2026-12-01): cuántas hay tituladas y en trámite,
 * cuántas se pidieron cada año (las últimas tres décadas, pintadas por su estado de hoy) y quién pide más ahí. Los datos,
 * de data/naturaleza/mineria_catastro.json y de los titulares (QuienPideAqui). Sin nada si la región no tiene concesiones.
 */
export function ConcesionesRegion({ ubigeo, nombre, base, className }: { ubigeo: string; nombre: string; base: string; className?: string }) {
  const cat = catastroDe(ubigeo);
  const serie = (catastro.por_anio_departamento?.[ubigeo] ?? []).filter((f) => f[0] >= 1995);
  if (!cat || cat.tituladas + cat.en_tramite === 0) return null;
  const total = (f: (typeof serie)[number]) => f[1] + f[2] + f[3] + f[4];
  const max = Math.max(1, ...serie.map(total));
  const ultimo = serie[serie.length - 1];
  const pico = [...serie].sort((a, b) => total(b) - total(a))[0];
  return (
    <Caja
      className={className}
      icono="mineria"
      tono="oro"
      titulo={`Concesiones mineras en ${nombre}`}
      meta="Del catastro del INGEMMET. Una concesión es un derecho a explorar o explotar, no una mina en operación."
      accion={
        <Link href={rutaEn(base, `/concesiones-mineras?region=${ubigeo}`)} className="inline-flex min-h-9 items-center gap-1.5 text-meta font-semibold text-granate hover:underline">
          Sus distritos <IconoPixel nombre="flecha" tamano={10} />
        </Link>
      }
    >
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="min-w-0">
          <dl className="grid grid-cols-2 gap-2">
            {(
              [
                [n(cat.tituladas), `tituladas, ${hectareas(cat.tituladas_ha)}`, "bg-[rgb(255_200_60)]"],
                [n(cat.en_tramite), `pedidos en trámite, ${hectareas(cat.en_tramite_ha)}`, "bg-[rgb(120_200_255)]"],
              ] as const
            ).map(([v, k, c]) => (
              <div key={k} className="rounded-xl border border-line bg-paperSoft px-3 py-2">
                <dd className="flex items-center gap-2 font-display text-bloque font-bold tabular-nums text-ink">
                  <span aria-hidden className={cn("h-3 w-3 rounded-[2px]", c)} /> {v}
                </dd>
                <dt className="text-micro text-inkSoft">{k}</dt>
              </div>
            ))}
          </dl>
          {serie.length ? (
            <div className="mt-3">
              <p className="text-meta text-inkSoft">
                Pedidos por año desde 1995. {pico ? `El año con más: ${pico[0]}, con ${n(total(pico))}.` : ""}
                {ultimo ? ` En ${ultimo[0]} van ${n(total(ultimo))}.` : ""}
              </p>
              <ol aria-label={`Pedidos de concesión por año en ${nombre}`} className="mt-2 flex h-28 items-end gap-px">
                {serie.map((f) => (
                  <li key={f[0]} className="flex h-full min-w-0 flex-1 flex-col justify-end" title={`${f[0]}: ${n(total(f))} pedidos`}>
                    <span className="sr-only">
                      {f[0]}: {n(total(f))} pedidos
                    </span>
                    <span aria-hidden className="flex w-full flex-col-reverse overflow-hidden rounded-t-[2px]" style={{ height: `${Math.max(2, (total(f) / max) * 100)}%` }}>
                      <span className="block w-full bg-[rgb(255_200_60)]" style={{ height: `${(f[1] / Math.max(1, total(f))) * 100}%` }} />
                      <span className="block w-full bg-[rgb(120_200_255)]" style={{ height: `${(f[2] / Math.max(1, total(f))) * 100}%` }} />
                      <span className="block w-full bg-inkSoft/40" style={{ height: `${((f[3] + f[4]) / Math.max(1, total(f))) * 100}%` }} />
                    </span>
                  </li>
                ))}
              </ol>
              <div aria-hidden className="mt-1 flex justify-between font-mono text-micro tabular-nums text-inkSoft">
                <span>{serie[0][0]}</span>
                <span>{serie[serie.length - 1][0]}</span>
              </div>
            </div>
          ) : null}
        </div>
        <QuienPideAqui ubigeo={ubigeo} lugar={nombre} base={base} />
      </div>
    </Caja>
  );
}
