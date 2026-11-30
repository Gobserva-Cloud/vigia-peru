import { TAMANO_OG, imagenOg } from "@/components/gobserva/imagenOg";
import { anp } from "@/lib/naturaleza/resumen";

/** La tarjeta que se ve al compartir esta ficha (WhatsApp, redes): su nombre y sus cifras del día, de los mismos datos. */
export const alt = "La ficha de un área protegida en Gobserva Naturaleza";
export const size = TAMANO_OG;
export const contentType = "image/png";

const n = (v: number) => v.toLocaleString("es-PE");

export default function Image({ params }: { params: { codigo: string } }) {
  const a = anp.areas.find((x) => x.codigo === params.codigo);
  if (!a) return imagenOg("naturaleza", "Áreas protegidas del Perú", "Sus límites, lo que protegen y lo que pasa adentro.");
  return imagenOg("naturaleza", a.nombre, `${a.categoria}. ${n(Math.round(a.hectareas))} hectáreas protegidas.`);
}
