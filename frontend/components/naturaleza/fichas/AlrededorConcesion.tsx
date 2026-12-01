"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { rutaEn } from "@/lib/gobserva";
import { consultarCerca, consultarVecinas, estadoConcesion, type ConcesionVecina } from "@/lib/naturaleza/catastro-minero";
import { deConcesion, titular } from "@/lib/naturaleza/titulares";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import { ObiBuscando } from "../pixel/ObiBuscando";

const n = (v: number) => v.toLocaleString("es-PE");
const COLOR = (l: string) => (/TITUL/.test(l) ? "bg-[rgb(255_200_60)]" : /TR[AÁ]MITE/.test(l) ? "bg-[rgb(120_200_255)]" : "bg-inkSoft/40");
const VISIBLES = 8;
const DIAS = 90;

interface Detalle {
  nombre: string | null;
  titulares: string;
}

/** El nombre y el titular de cada concesión de la lista (de los archivos de titulares; las personas, con un apellido tapado). */
function useDetalles(codigos: string[]) {
  const [d, setD] = useState<Record<string, Detalle>>({});
  const clave = codigos.join(",");
  useEffect(() => {
    if (!codigos.length) return;
    let vivo = true;
    Promise.all(
      codigos.map(async (c) => {
        const x = await deConcesion(c);
        const ts = (await Promise.all(x.ids.map(titular))).filter(Boolean);
        return [c, { nombre: x.nombre, titulares: ts.map((t) => t!.nombre).join("; ") }] as const;
      }),
    )
      .then((pares) => vivo && setD(Object.fromEntries(pares)))
      .catch(() => undefined);
    return () => {
      vivo = false;
    };
  }, [clave]); // eslint-disable-line react-hooks/exhaustive-deps
  return d;
}

function Fila({ x, d, base }: { x: ConcesionVecina; d?: Detalle; base: string }) {
  return (
    <li>
      <Link href={rutaEn(base, `/concesiones-mineras/${x.codigo}?desde=alrededor`)} className="nat-boton gs-mira group flex min-h-12 items-center gap-2.5 rounded-xl border border-line bg-paper px-3 py-2 hover:border-granate/60">
        <span aria-hidden className={cn("h-3 w-3 shrink-0 rounded-[2px]", COLOR(x.leyenda))} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-meta font-semibold text-ink group-hover:text-granate">
            {d?.nombre ?? <span className="font-mono">{x.codigo}</span>}
            {d?.nombre ? <span className="ml-1.5 font-mono text-micro font-normal text-inkSoft">{x.codigo}</span> : null}
          </span>
          <span className="block truncate text-micro text-inkSoft">
            {estadoConcesion(x.leyenda).texto}
            {x.pedido ? `, ${x.pedido.slice(0, 4)}` : ""}
            {d?.titulares ? `. ${d.titulares}` : ""}
          </span>
        </span>
        <span className="shrink-0 font-mono text-micro font-bold tabular-nums text-ink">{n(Math.round(x.ha))} ha</span>
      </Link>
    </li>
  );
}

/**
 * Alrededor de una concesión (Gobserva Naturaleza, 2026-12-01; el usuario, con el ejemplo de otro sitio: «¿podemos
 * expandir esta información?»): las concesiones que tocan o se superponen con su límite, con su nombre y su titular, y lo
 * que hay a 10 km: cuántas concesiones y cuántas se pidieron en los últimos 90 días. Todo del catastro del INGEMMET,
 * preguntado al abrir la ficha; los nombres y titulares, de los archivos de titulares (sin nombres de personas completos).
 */
export function AlrededorConcesion({ anillos, codigo, base, hoy }: { anillos: [number, number][][]; codigo: string; base: string; hoy: string }) {
  const [vecinas, setVecinas] = useState<ConcesionVecina[] | null | "error">(null);
  const [cerca, setCerca] = useState<{ todas: ConcesionVecina[]; nuevas: ConcesionVecina[] } | null | "error">(null);
  const [todas, setTodas] = useState(false);
  const desde = new Date(Date.parse(hoy) - DIAS * 864e5).toISOString().slice(0, 10);
  useEffect(() => {
    let vivo = true;
    consultarVecinas(anillos, codigo)
      .then((v) => vivo && setVecinas(v.sort((a, b) => (b.pedido ?? "").localeCompare(a.pedido ?? ""))))
      .catch(() => vivo && setVecinas("error"));
    consultarCerca(anillos, 10, desde)
      .then((c) => vivo && setCerca({ todas: c.todas, nuevas: c.nuevas.filter((x) => x.codigo !== codigo).sort((a, b) => (b.pedido ?? "").localeCompare(a.pedido ?? "")) }))
      .catch(() => vivo && setCerca("error"));
    return () => {
      vivo = false;
    };
  }, [anillos, codigo, desde]);

  const listaV = Array.isArray(vecinas) ? (todas ? vecinas : vecinas.slice(0, VISIBLES)) : [];
  const listaN = cerca && cerca !== "error" ? cerca.nuevas.slice(0, 5) : [];
  const detalles = useDetalles([...listaV, ...listaN].map((x) => x.codigo));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      <section className="min-w-0">
        <p className="flex items-center gap-2 text-dato font-semibold text-ink">
          <IconoPixel nombre="lugar" tamano={14} className="text-granate" /> Colindantes o superpuestas
        </p>
        {vecinas === null ? (
          <ObiBuscando className="mt-2" texto="Mirando alrededor" detalle="En el catastro del INGEMMET" />
        ) : vecinas === "error" ? (
          <p className="mt-1 text-meta text-inkSoft">El catastro no respondió. Vuelve a cargar la página en un momento.</p>
        ) : !vecinas.length ? (
          <p className="mt-1 text-meta text-inkSoft">Ninguna otra concesión toca su límite.</p>
        ) : (
          <>
            <p className="mt-0.5 text-micro text-inkSoft">
              {n(vecinas.length)} {vecinas.length === 1 ? "concesión toca" : "concesiones tocan"} su límite o se superponen con él; las más nuevas primero.
            </p>
            <ul className="mt-2 space-y-1.5">
              {listaV.map((x) => (
                <Fila key={x.codigo} x={x} d={detalles[x.codigo]} base={base} />
              ))}
            </ul>
            {vecinas.length > VISIBLES ? (
              <button type="button" onClick={() => setTodas((v) => !v)} className="nat-boton mt-2 inline-flex min-h-9 items-center rounded-lg border border-line px-3 text-micro font-semibold text-ink hover:border-granate/60">
                {todas ? "Ver menos" : `Ver las ${n(vecinas.length)}`}
              </button>
            ) : null}
          </>
        )}
      </section>
      <section className="min-w-0">
        <p className="flex items-center gap-2 text-dato font-semibold text-ink">
          <IconoPixel nombre="alerta" tamano={14} className="text-granate" /> A menos de 10 km
        </p>
        {cerca === null ? (
          <ObiBuscando className="mt-2" texto="Mirando alrededor" detalle="En el catastro del INGEMMET" />
        ) : cerca === "error" ? (
          <p className="mt-1 text-meta text-inkSoft">El catastro no respondió.</p>
        ) : (
          <>
            <dl className="mt-2 grid grid-cols-2 gap-2">
              <div className="rounded-xl border border-line bg-paperSoft px-3 py-2">
                <dd className="font-display text-bloque font-bold tabular-nums text-ink">{n(cerca.todas.length)}</dd>
                <dt className="text-micro text-inkSoft">concesiones alrededor</dt>
              </div>
              <div className={cn("rounded-xl border px-3 py-2", cerca.nuevas.length ? "border-[rgb(120_200_255/0.7)] bg-[rgb(120_200_255/0.12)]" : "border-line bg-paperSoft")}>
                <dd className="font-display text-bloque font-bold tabular-nums text-ink">{n(cerca.nuevas.length)}</dd>
                <dt className="text-micro text-inkSoft">pedidas en los últimos {DIAS} días</dt>
              </div>
            </dl>
            {listaN.length ? (
              <ul className="mt-2 space-y-1.5">
                {listaN.map((x) => (
                  <Fila key={x.codigo} x={x} d={detalles[x.codigo]} base={base} />
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-micro text-inkSoft">Ningún pedido nuevo alrededor en los últimos {DIAS} días.</p>
            )}
            <p className="mt-2 text-micro text-mute">La distancia es aproximada: una caja de unos 10 km alrededor del límite.</p>
          </>
        )}
      </section>
    </div>
  );
}
