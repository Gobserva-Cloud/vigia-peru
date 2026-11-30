import { TAMANO_OG, imagenOg } from "@/components/gobserva/imagenOg";
import { sitioRamsar } from "@/lib/naturaleza/ramsar";

/** La tarjeta que se ve al compartir la ficha de un sitio Ramsar. */
export const alt = "Un humedal de importancia internacional del Perú, en Gobserva Naturaleza";
export const size = TAMANO_OG;
export const contentType = "image/png";

export default async function Image(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const s = sitioRamsar(id);
  if (!s) return imagenOg("naturaleza", "Sitios Ramsar del Perú", "Los humedales de importancia internacional, con su límite.");
  return imagenOg("naturaleza", s.nombre, `Sitio Ramsar${s.donde ? ` en ${s.donde}` : ""}. ${s.ha.toLocaleString("es-PE")} hectáreas de humedal.`);
}
