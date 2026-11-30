import { concesiones, nombreTipo } from "@/lib/naturaleza/concesiones";
import { areaProtegidaEn } from "@/lib/naturaleza/aqui";
import { etapa, petroleo } from "@/lib/naturaleza/petroleo";
import { ramsar } from "@/lib/naturaleza/ramsar";
import { comunidades } from "@/lib/naturaleza/territorios";
import { Relacionado, type ItemRelacionado } from "./Relacionado";
import { Caja } from "../piezas/ui";
import { hectareas } from "../marco/comun";

/**
 * «Quién más tiene derechos aquí» en la ficha de un área protegida (v2): las comunidades indígenas con su centro adentro,
 * los lotes de petróleo o gas que se cruzan y las concesiones forestales que se superponen. Cada fila abre su página.
 * Un cruce no es por sí solo una falta: la categoría del área y la fecha de cada derecho deciden qué se permite.
 */
export function DerechosArea({ codigo, nombre, base, className }: { codigo: string; nombre: string; base: string; className?: string }) {
  const coms = comunidades().filter((c) => c.anp === codigo);
  const lotes = petroleo.lotes.filter((l) => l.areas.some((a) => a.codigo === codigo));
  const forestales = concesiones.concesiones.filter((f) => f[10].includes(codigo)).sort((a, b) => b[4] - a[4]);
  const humedales = ramsar.sitios.filter((s) => areaProtegidaEn(s.lon, s.lat)?.codigo === codigo);
  if (!coms.length && !lotes.length && !forestales.length && !humedales.length) return null;

  const items: ItemRelacionado[] = [
    ...humedales.map((s): ItemRelacionado => ({ icono: "hoja", titulo: `Sitio Ramsar ${s.nombre}`, texto: `Humedal de importancia internacional de ${hectareas(s.ha)}: su centro está dentro del área.`, href: `/areas-protegidas/ramsar/${s.id}?desde=areas` })),
    ...lotes.map((l): ItemRelacionado => ({ icono: "satelite", titulo: `Lote ${l.lote} de petróleo o gas`, texto: `${l.operador ?? "Sin operador en el registro"}. ${etapa(l.contrato) ?? "Contrato"}, ${hectareas(l.ha)} en total.`, href: `/petroleo/lotes/${encodeURIComponent(l.lote)}?desde=areas` })),
    // recorte: hasta cinco concesiones, las más grandes; el mapa de concesiones las trae todas.
    ...forestales.slice(0, 5).map((f): ItemRelacionado => ({ icono: "deforestacion", titulo: `Concesión de ${nombreTipo(f[1]).toLowerCase()}`, texto: `${f[2] ? `${f[2]}. ` : ""}${hectareas(f[4])}${f[6] ? `, hasta ${f[6]}` : ""}.`, href: `/concesiones-forestales/${f[0]}?desde=areas` })),
    // recorte: hasta cinco comunidades, las de mayor superficie; el mapa de territorios las trae todas.
    ...[...coms]
      .sort((a, b) => b.ha - a.ha)
      .slice(0, 5)
      .map((c): ItemRelacionado => ({ icono: "lugar", titulo: `Comunidad ${c.tipo} ${c.nombre}`, texto: `${c.pueblo ? `Pueblo ${c.pueblo}. ` : ""}${hectareas(c.ha)}${c.titulada ? ", con título" : ", sin título registrado"}.`, href: `/territorios-indigenas/${c.id}?desde=areas` })),
  ];
  const partes = [
    humedales.length ? `${humedales.length} ${humedales.length === 1 ? "sitio Ramsar" : "sitios Ramsar"}` : null,
    lotes.length ? `${lotes.length} ${lotes.length === 1 ? "lote de petróleo o gas" : "lotes de petróleo o gas"}` : null,
    forestales.length ? `${forestales.length.toLocaleString("es-PE")} ${forestales.length === 1 ? "concesión forestal" : "concesiones forestales"}` : null,
    coms.length ? `${coms.length.toLocaleString("es-PE")} ${coms.length === 1 ? "comunidad indígena" : "comunidades indígenas"}` : null,
  ].filter(Boolean);

  return (
    <Caja className={className} icono="quien" titulo={`Quién más tiene derechos en ${nombre}`} meta={`Se cruzan o están adentro: ${partes.join(", ")}. Un cruce no es por sí solo una falta: cuenta la categoría del área y cuál derecho es anterior.`}>
      <Relacionado items={items} base={base} />
    </Caja>
  );
}
