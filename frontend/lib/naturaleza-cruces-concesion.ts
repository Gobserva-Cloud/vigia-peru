import { alrededorDe, type ItemRelacionado } from "@/components/naturaleza/Relacionado";
import type { Aqui } from "./naturaleza-aqui";
import type { DerechosAqui } from "./naturaleza-derechos";

const ha = (n: number) => `${n.toLocaleString("es-PE", { maximumFractionDigits: n < 10 ? 1 : 0 })} ha`;

/**
 * Con qué se cruza una concesión minera y qué tiene cerca, a partir de lo que el sitio sabe del centro de su límite
 * (/satelite/aqui): el área protegida que lo contiene o la más cercana, el lote de hidrocarburos, la concesión forestal, la
 * comunidad indígena más cercana, el distrito con sus alertas, el fuego y la minería a 25 km. Lo usan el servidor y el
 * navegador (si el catastro sólo le respondió al navegador).
 */
export function crucesConcesion(q: Aqui & { derechos: DerechosAqui }, desde = "concesion"): ItemRelacionado[] {
  const d = q.derechos;
  const n = (v: number) => v.toLocaleString("es-PE");
  return [
    ...(q.area
      ? [{ icono: "areas", titulo: `Dentro de ${q.area.nombre}`, texto: `El centro de la concesión cae dentro de esta área protegida (${q.area.categoria.toLowerCase()}). En un parque nacional o un santuario no se permite minería.`, href: `/areas-protegidas/${q.area.codigo}?desde=${desde}` } satisfies ItemRelacionado]
      : []),
    ...(d.comunidad ? [{ icono: "lugar", titulo: `Comunidad ${d.comunidad.tipo} ${d.comunidad.nombre}`, texto: `La comunidad más cercana al centro, a ${n(d.comunidad.km)} km${d.comunidad.pueblo ? `, del pueblo ${d.comunidad.pueblo}` : ""}.`, href: `/territorios-indigenas/${d.comunidad.id}?desde=${desde}` } satisfies ItemRelacionado] : []),
    ...(d.concesion ? [{ icono: "deforestacion", titulo: `Sobre una concesión forestal de ${d.concesion.tipo.toLowerCase()}`, texto: `El centro cae dentro de una concesión forestal de ${ha(d.concesion.ha)}${d.concesion.contrato ? ` (contrato ${d.concesion.contrato})` : ""}.`, href: `/concesiones-forestales?desde=${desde}` } satisfies ItemRelacionado] : []),
    ...(d.lote ? [{ icono: "satelite", titulo: `Lote ${d.lote.lote} de petróleo o gas`, texto: `El centro cae dentro de este lote${d.lote.operador ? `, que opera ${d.lote.operador}` : ""}.`, href: `/petroleo/lotes/${encodeURIComponent(d.lote.lote)}?desde=${desde}` } satisfies ItemRelacionado] : []),
    ...(q.distrito ? [{ icono: "deforestacion", titulo: `Distrito de ${q.distrito.nombre}`, texto: `${n(q.distrito.alertas)} alertas de pérdida de bosque este año.`, href: `/distritos/${q.distrito.ubigeo}?desde=${desde}` } satisfies ItemRelacionado] : []),
    ...alrededorDe(q, desde, ha).filter((x) => !q.area || x.icono !== "areas"),
  ];
}
