"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { rutaEn } from "@/lib/gobserva";
import { quienPideEn, type QuienPide } from "@/lib/naturaleza/titulares";

const n = (v: number) => v.toLocaleString("es-PE");

/**
 * Quién pide concesiones mineras en un lugar (Gobserva Naturaleza, 2026-12-01): un distrito (ubigeo de seis cifras) o una
 * región (dos cifras). Los doce titulares con más concesiones ahí, cuántas tienen en todo el país y las familias. Sale de
 * public/naturaleza/titulares-mineros/d (scripts/naturaleza/titulares_mineros.py). Las personas, con el apellido materno
 * tapado, como en Vigía. Lo usan la lista de concesiones de un distrito y la ficha de cada región.
 */
export function QuienPideAqui({ ubigeo, lugar, base, className }: { ubigeo: string; lugar: string; base: string; className?: string }) {
  const [quien, setQuien] = useState<QuienPide | null | "cargando">("cargando");
  useEffect(() => {
    let vivo = true;
    quienPideEn(ubigeo)
      .then((q) => vivo && setQuien(q))
      .catch(() => vivo && setQuien(null));
    return () => {
      vivo = false;
    };
  }, [ubigeo]);
  if (quien === "cargando") return <p className={`animate-pulse text-meta text-inkSoft ${className ?? ""}`}>Leyendo quién pide concesiones en {lugar}…</p>;
  if (!quien?.top.length) return null;
  return (
    <div className={`rounded-xl border border-line p-3 ${className ?? ""}`}>
      <p className="flex flex-wrap items-baseline justify-between gap-2 text-dato font-semibold text-ink">
        Quién pide aquí
        <span className="text-micro font-normal text-inkSoft">
          {n(quien.titulares)} titulares en {lugar}. Las personas, con el apellido materno tapado.
        </span>
      </p>
      <ol className="mt-2 grid gap-1.5 md:grid-cols-2">
        {quien.top.map((x, i) => (
          <li key={x.id}>
            <Link href={rutaEn(base, `/concesiones-mineras/titulares?t=${x.id}`)} className="nat-boton gs-mira group block rounded-lg border border-line px-2.5 py-1.5 hover:border-granate/60">
              <span className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate text-meta font-semibold text-ink group-hover:text-granate">
                  <span className="mr-1 font-mono text-micro text-inkSoft">{i + 1}</span>
                  {x.nombre}
                </span>
                <span className="shrink-0 font-mono text-micro font-bold tabular-nums text-ink">{x.n}</span>
              </span>
              <span className="block text-micro text-inkSoft">
                {x.tipo === "e" ? "Empresa o entidad" : "Persona natural"}
                {x.total > x.n ? `, ${n(x.total)} en todo el país` : ""}
              </span>
            </Link>
          </li>
        ))}
      </ol>
      {quien.familias.length ? (
        <p className="mt-2.5 flex flex-wrap items-center gap-1.5 text-micro text-inkSoft">
          Familias con concesiones aquí:
          {quien.familias.map((f) => (
            <Link key={f.id} href={rutaEn(base, `/concesiones-mineras/titulares?f=${f.id}`)} className="nat-boton inline-flex min-h-8 items-center gap-1 rounded-lg border border-line px-2 font-semibold text-ink hover:border-granate/60">
              {f.rotulo} <span className="font-mono text-inkSoft">{f.n}</span>
            </Link>
          ))}
        </p>
      ) : null}
    </div>
  );
}
