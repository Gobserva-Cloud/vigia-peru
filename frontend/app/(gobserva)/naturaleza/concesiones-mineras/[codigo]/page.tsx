import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Migas } from "@/components/patrones/Migas";
import { FichaConcesionMinera } from "@/components/naturaleza/fichas/FichaConcesionMinera";
import { RecordarVista, VolverDesde } from "@/components/naturaleza/piezas/Volver";
import { rutaEn, urlCanonica } from "@/lib/gobserva";
import { baseProducto } from "@/lib/gobserva-servidor";
import { aqui } from "@/lib/naturaleza/aqui";
import { centroConcesion, codigoValido, leerConcesion, urlConcesion, type ConcesionFicha } from "@/lib/naturaleza/catastro-minero";
import { crucesConcesion } from "@/lib/naturaleza/cruces-concesion";
import { derechosEn } from "@/lib/naturaleza/derechos";

export const revalidate = 86400;

/** La concesión, preguntada al catastro desde el servidor. null si no respondió (entonces pregunta el navegador). */
async function buscar(codigo: string): Promise<ConcesionFicha | null | "no-existe"> {
  try {
    const r = await fetch(urlConcesion(codigo), { next: { revalidate: 86400 }, signal: AbortSignal.timeout(9000) });
    if (!r.ok) return null;
    const d = (await r.json()) as { features?: { attributes: Record<string, unknown>; geometry?: { rings?: number[][][] } }[]; error?: unknown };
    if (d.error || !Array.isArray(d.features)) return null;
    return d.features[0] ? leerConcesion(d.features[0]) : "no-existe";
  } catch {
    return null;
  }
}

export async function generateMetadata(props: { params: Promise<{ codigo: string }> }): Promise<Metadata> {
  const { codigo } = await props.params;
  return {
    title: `Concesión minera ${codigo}`,
    description: `La concesión minera ${codigo} del catastro del INGEMMET: su estado, sus hectáreas, desde cuándo existe, con qué se cruza y el lugar año por año desde el satélite. Sin nombres de personas.`,
    alternates: { canonical: urlCanonica("naturaleza", `/concesiones-mineras/${codigo}`) },
  };
}

/**
 * La ficha de una concesión minera (Gobserva Naturaleza, 2026-11-30). Se llega desde el mapa de minería (tocar una
 * concesión) o con su código. El servidor le pregunta al catastro del INGEMMET; si no responde, la ficha lo pregunta desde
 * el navegador. Ver components/naturaleza/fichas/FichaConcesionMinera.tsx.
 */
export default async function PaginaConcesionMinera(props: { params: Promise<{ codigo: string }> }) {
  const { codigo: crudo } = await props.params;
  const codigo = decodeURIComponent(crudo).trim().toUpperCase();
  if (!codigoValido(codigo)) notFound();
  const base = await baseProducto("naturaleza");
  const encontrada = await buscar(codigo);
  if (encontrada === "no-existe") notFound();
  const centro = encontrada ? centroConcesion(encontrada) : null;
  const cruces = centro ? crucesConcesion({ ...aqui(Math.round(centro[0] * 100) / 100, Math.round(centro[1] * 100) / 100), derechos: derechosEn(centro[0], centro[1]) }) : null;
  const ahora = Date.now() - 5 * 3600_000;
  const hoy = new Date(ahora).toISOString().slice(0, 10);
  const ayer = new Date(ahora - 86_400_000).toISOString().slice(0, 10);

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Concesiones mineras", href: rutaEn(base, "/concesiones-mineras") }, { etiqueta: `Concesión ${codigo}` }]} />
      <VolverDesde className="mt-3" />
      <RecordarVista />
      <FichaConcesionMinera codigo={codigo} inicial={encontrada} crucesIniciales={cruces} base={base} ayer={ayer} hoy={hoy} />
    </div>
  );
}
