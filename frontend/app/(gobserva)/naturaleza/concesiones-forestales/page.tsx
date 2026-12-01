import type { Metadata } from "next";
import AppConcesiones, { type DatosConcesiones } from "@/components/naturaleza/apps/AppConcesiones";
import { hectareas } from "@/components/naturaleza/marco/comun";
import { baseFija, urlCanonica } from "@/lib/gobserva";
import { numero } from "@/lib/formato";
import { concesiones } from "@/lib/naturaleza/concesiones";
import { fechaCorta } from "@/lib/naturaleza/datos";

export const metadata: Metadata = {
  title: "Concesiones forestales: el bosque público que el Estado dio en concesión",
  description: "Las concesiones forestales del Perú en el mapa: para madera, otros productos del bosque, conservación y turismo. Cuánto bosque suman, dónde están y cuáles se cruzan con áreas protegidas o comunidades. Datos del SERFOR.",
  alternates: { canonical: urlCanonica("naturaleza", "/concesiones-forestales") },
};

export const revalidate = 3600;

/**
 * Concesiones forestales (v2, Fase 4): la app de mapa de las concesiones del SERFOR, por tipo, con sus cruces con áreas
 * protegidas y comunidades. El titular, del visor del SERFOR: empresas con su nombre, personas con un apellido tapado.
 */
export default async function ConcesionesForestales() {
  const base = baseFija("naturaleza");
  const t = concesiones.totales;
  const datos: DatosConcesiones = {
    tipos: concesiones.por_tipo.map((x) => ({ clave: x.clave, nombre: x.nombre, n: x.n, ha: x.ha, haTexto: hectareas(x.ha), conAreas: x.con_areas, conComunidades: x.con_comunidades })),
    regiones: concesiones.por_region.map((r) => ({ codigo: r.codigo, nombre: r.nombre, n: r.n, ha: r.ha, haTexto: hectareas(r.ha), maderables: r.maderables, conservacion: r.conservacion })),
    areas: concesiones.areas,
    cifras: [
      { valor: numero(t.n), etiqueta: `concesiones: ${hectareas(t.ha)}`, tono: "acento", ir: "resumen" },
      { valor: numero(t.con_areas), etiqueta: "se superponen a un área protegida", tono: "oro", ir: "areas" },
      { valor: numero(t.con_comunidades), etiqueta: "tienen comunidades adentro", tono: "fuego", ir: "comunidades" },
    ],
    fuente: concesiones.fuente,
    nota: "Registro del SERFOR. Las personas, con un apellido tapado.",
    consultado: fechaCorta(concesiones.consultado),
    ayer: new Date(Date.now() - 5 * 3600_000 - 86_400_000).toISOString().slice(0, 10),
  };
  return <AppConcesiones datos={datos} base={base} />;
}
