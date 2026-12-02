import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Migas } from "@/components/patrones/Migas";
import { FichaConcesionMinera } from "@/components/naturaleza/fichas/FichaConcesionMinera";
import { RecordarVista, VolverDesde } from "@/components/naturaleza/piezas/Volver";
import { baseFija, rutaEn, urlCanonica } from "@/lib/gobserva";
import { codigoValido } from "@/lib/naturaleza/catastro-minero";

export const revalidate = 86400;

export async function generateMetadata(props: { params: Promise<{ codigo: string }> }): Promise<Metadata> {
  const { codigo } = await props.params;
  return {
    title: `Concesión minera ${codigo}`,
    description: `La concesión minera ${codigo} del catastro del INGEMMET: su estado, sus hectáreas, desde cuándo existe, con qué se cruza y el lugar año por año desde el satélite. Las personas, con un apellido tapado.`,
    alternates: { canonical: urlCanonica("naturaleza", `/concesiones-mineras/${codigo}`) },
  };
}

/**
 * La ficha de una concesión minera (Gobserva Naturaleza, 2026-11-30). Se llega desde el mapa de minería (tocar una
 * concesión) o con su código. El catastro del INGEMMET se pregunta desde el navegador: el servidor de producción no logra
 * conectarse (su certificado no trae la cadena completa) y lo intentaba en cada pedido, con 2 s de espera perdidos antes de
 * responder (medido el 2026-12-01). Ver components/naturaleza/fichas/FichaConcesionMinera.tsx.
 */
export default async function PaginaConcesionMinera(props: { params: Promise<{ codigo: string }> }) {
  const { codigo: crudo } = await props.params;
  const codigo = decodeURIComponent(crudo).trim().toUpperCase();
  if (!codigoValido(codigo)) notFound();
  const base = baseFija("naturaleza");
  const ahora = Date.now() - 5 * 3600_000;
  const hoy = new Date(ahora).toISOString().slice(0, 10);
  const ayer = new Date(ahora - 86_400_000).toISOString().slice(0, 10);

  return (
    <div className="container-page pb-14 pt-5 sm:pt-7">
      <Migas items={[{ etiqueta: "Inicio", href: rutaEn(base, "/") }, { etiqueta: "Concesiones mineras", href: rutaEn(base, "/concesiones-mineras") }, { etiqueta: `Concesión ${codigo}` }]} />
      <VolverDesde className="mt-3" />
      <RecordarVista />
      <FichaConcesionMinera codigo={codigo} inicial={null} crucesIniciales={null} base={base} ayer={ayer} hoy={hoy} />
    </div>
  );
}
