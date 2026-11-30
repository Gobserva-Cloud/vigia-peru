"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";
import { IconoPixel } from "../pixel/IconoPixel";
import type { NombreIconoPixel } from "../pixel/iconosPixel";

export type Rol = "vecino" | "aula" | "investigo" | "estado" | "programo";

export interface PuertaRol {
  href: string;
  titulo: string;
  cifra: string;
  texto: string;
  icono: NombreIconoPixel;
  para: Rol[];
}

const ROLES: { clave: Rol; texto: string; icono: NombreIconoPixel; frase: string }[] = [
  { clave: "vecino", texto: "Vivo cerca", icono: "lugar", frase: "Lo que pasa en tu distrito y tu región, y cómo se compara con las demás." },
  { clave: "aula", texto: "Enseño", icono: "play", frase: "Clases listas y cifras que se pueden tocar en el aula." },
  { clave: "investigo", texto: "Investigo o informo", icono: "fuentes", frase: "Series largas, tablas para descargar y lo último de cada fuente." },
  { clave: "estado", texto: "Trabajo en el Estado", icono: "quien", frase: "Para municipalidades, gobiernos regionales, fiscalías y guardaparques: tu jurisdicción en cifras y a quién le toca cada caso." },
  { clave: "programo", texto: "Programo", icono: "satelite", frase: "Los mismos datos para tu asistente o tu código, sin cuenta." },
];
const CLAVE = "nat-rol";

/**
 * «¿Para qué vienes?» (la portada, 2026-11-28): las puertas de datos del sitio, que eran diez tarjetas iguales en fila,
 * ahora de a pocas según quién llega. La elección se recuerda en el navegador para la próxima visita.
 */
export function PuertasPorRol({ puertas }: { puertas: PuertaRol[] }) {
  const [rol, setRol] = useState<Rol>("vecino");
  useEffect(() => {
    try {
      const g = localStorage.getItem(CLAVE) as Rol | null;
      if (g && ROLES.some((r) => r.clave === g)) setRol(g);
    } catch {
      // Sin almacenamiento: se queda en la primera.
    }
  }, []);
  const elegir = (r: Rol) => {
    setRol(r);
    try {
      localStorage.setItem(CLAVE, r);
    } catch {
      // Igual funciona sin recordarlo.
    }
  };
  const actual = ROLES.find((r) => r.clave === rol)!;
  const suyas = puertas.filter((p) => p.para.includes(rol));

  return (
    <div className="col-span-2 rounded-2xl border border-line bg-paper p-4 sm:p-5 lg:col-span-12">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0">
          <h3 className="font-display text-cifra font-bold leading-tight tracking-[-0.02em] text-ink">¿Para qué vienes?</h3>
          <p className="mt-0.5 text-meta leading-relaxed text-inkSoft" aria-live="polite">
            {actual.frase}
          </p>
        </div>
        <div role="tablist" aria-label="Para qué vienes" className="-mx-1 flex max-w-full gap-1 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {ROLES.map((r) => (
            <button
              key={r.clave}
              type="button"
              role="tab"
              aria-selected={r.clave === rol}
              onClick={() => elegir(r.clave)}
              className={cn(
                "nat-boton inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl px-3.5 text-meta font-semibold",
                r.clave === rol ? "bg-granate text-paper" : "border border-line bg-paperSoft text-ink hover:border-granate/60",
              )}
            >
              <IconoPixel nombre={r.icono} tamano={14} /> {r.texto}
            </button>
          ))}
        </div>
      </div>
      <ul role="tabpanel" aria-label={actual.texto} className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {suyas.map((x) => (
          <li key={x.href + x.titulo} className="min-w-0">
            <Link href={x.href} className="nat-boton group flex h-full flex-col rounded-2xl border border-line bg-paperSoft p-4 outline-none hover:border-granate/60 focus-visible:ring-2 focus-visible:ring-granate">
              <span className="flex items-center justify-between gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-granate-50 text-granate">
                  <IconoPixel nombre={x.icono} tamano={22} />
                </span>
                <IconoPixel nombre="flecha" tamano={14} className="shrink-0 text-granate transition-transform duration-rapido group-hover:translate-x-1" />
              </span>
              <span className="mt-3 block font-display text-bloque font-bold leading-tight text-ink">{x.titulo}</span>
              <span className="mt-1 block font-mono text-dato font-semibold text-granate">{x.cifra}</span>
              <span className="mt-1 block text-meta leading-snug text-inkSoft">{x.texto}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
