import type { Metadata } from "next";
import AppReinfo, { type DatosReinfo } from "@/components/naturaleza/apps/AppReinfo";
import { baseFija, urlCanonica } from "@/lib/gobserva";
import { mineria } from "@/lib/naturaleza/mineria";
import { HISTORIA_REINFO } from "@/lib/naturaleza/reinfo-historia";
import { autoridadesReinfo, familiaresReinfo, reinfo, VENCE, votacionesReinfo } from "@/lib/naturaleza/reinfo";

export const metadata: Metadata = {
  title: "REINFO: los mineros en formalización",
  description:
    "El Registro Integral de Formalización Minera en un mapa: las inscripciones vigentes, dónde trabajan, las concesiones donde operan, la historia de sus prórrogas y cómo votó cada congresista. Vence el 31 de diciembre de 2026.",
  alternates: { canonical: urlCanonica("naturaleza", "/reinfo") },
};

export const revalidate = 3600;

/**
 * REINFO (Gobserva Naturaleza, 2026-12-02): la sección especial que pidió el usuario («ahí coloquemos todos esos datos:
 * qué políticos aprobaron esas leyes, lista de votantes, documentos, publicaciones, prórrogas, historia»). Todo sale de
 * registros públicos: la capa del REINFO (INGEMMET y MINEM), las actas del Pleno, El Peruano y la ONPE. La app está en
 * components/naturaleza/apps/AppReinfo.tsx.
 */
export default function Reinfo() {
  const base = baseFija("naturaleza");
  const f = mineria.financia;
  const datos: DatosReinfo = {
    consultado: reinfo.consultado,
    actualizado: reinfo.actualizado,
    vence: VENCE,
    fuente: reinfo.fuente,
    consultaWeb: reinfo.consulta_web,
    totales: reinfo.totales,
    porDepartamento: reinfo.por_departamento.map((d) => ({ nombre: d.nombre, ubigeo: d.ubigeo, inscripciones: d.inscripciones, mineros: d.mineros })),
    porActividad: reinfo.por_actividad,
    empresas: reinfo.empresas.map((e) => ({ nombre: e.nombre, ruc: e.ruc, inscripciones: e.inscripciones, derechos: e.derechos, departamentos: e.departamentos })),
    historia: HISTORIA_REINFO,
    votaciones: votacionesReinfo(),
    politica: f ? { aportantes: f.aportantes, aportes: f.aportes, monto: f.monto, candidatos: f.candidatos?.total ?? 0, personas: f.inscritos_personas } : null,
    autoridades: autoridadesReinfo.electos.length
      ? {
          elecciones: autoridadesReinfo.elecciones,
          candidatos: autoridadesReinfo.candidatos,
          electos: autoridadesReinfo.electos.map((x) => ({ nombre: x.nombre, cargo: x.cargo, eleccion: x.eleccion, partido: x.partido, lugar: x.lugar, enFunciones: x.en_funciones, inscripciones: x.inscripciones, derechos: x.derechos, departamentos: x.departamentos })),
          fuente: autoridadesReinfo.fuentes[0],
        }
      : null,
    familiares: familiaresReinfo.total
      ? {
          djisLeidas: familiaresReinfo.djis_leidas,
          total: familiaresReinfo.total,
          entidades: familiaresReinfo.entidades,
          porParentesco: familiaresReinfo.por_parentesco,
          porEntidad: familiaresReinfo.por_entidad,
          nombrados: familiaresReinfo.nombrados.map((x) => ({ funcionario: x.funcionario, cargo: x.cargo, entidad: x.entidad, parentesco: x.parentesco, inscripciones: x.inscripciones, derechos: x.derechos, departamentos: x.departamentos })),
          directivos: familiaresReinfo.directivos,
          reservados: familiaresReinfo.reservados,
          fuente: familiaresReinfo.fuentes[0],
        }
      : null,
  };
  return <AppReinfo datos={datos} base={base} />;
}
