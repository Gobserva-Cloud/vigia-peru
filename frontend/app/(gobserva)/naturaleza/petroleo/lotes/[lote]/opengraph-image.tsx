import { TAMANO_OG, imagenOg } from "@/components/gobserva/imagenOg";
import { etapa, lote as buscarLote } from "@/lib/naturaleza/petroleo";

/** La tarjeta que se ve al compartir la página de un lote de petróleo o gas. */
export const alt = "Un lote de petróleo o gas del Perú, en Gobserva Naturaleza";
export const size = TAMANO_OG;
export const contentType = "image/png";

export default async function Image(props: { params: Promise<{ lote: string }> }) {
  const params = await props.params;
  const l = buscarLote(decodeURIComponent(params.lote));
  if (!l) return imagenOg("naturaleza", "Petróleo y gas", "Los lotes con contrato y el oleoducto, en el mapa.");
  return imagenOg("naturaleza", `Lote ${l.lote}`, `${l.operador ?? "Lote de petróleo o gas"}. ${etapa(l.contrato) ?? "Contrato"}${l.zona ? `, ${l.zona.toLowerCase()}` : ""}. ${l.ha.toLocaleString("es-PE")} hectáreas, ${(l.nativas + l.campesinas).toLocaleString("es-PE")} comunidades adentro.`);
}
