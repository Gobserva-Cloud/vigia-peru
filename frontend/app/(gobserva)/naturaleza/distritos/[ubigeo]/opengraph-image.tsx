import { TAMANO_OG, imagenOg } from "@/components/gobserva/imagenOg";
import { alertas } from "@/lib/naturaleza-datos";
import { distrito } from "@/lib/naturaleza-distritos";

/** La tarjeta que se ve al compartir esta ficha (WhatsApp, redes): su nombre y sus cifras del día, de los mismos datos. */
export const alt = "La ficha de un distrito en Gobserva Naturaleza";
export const size = TAMANO_OG;
export const contentType = "image/png";

const n = (v: number) => v.toLocaleString("es-PE");

export default function Image({ params }: { params: { ubigeo: string } }) {
  const d = distrito(params.ubigeo);
  if (!d) return imagenOg("naturaleza", "Distritos del Perú", "Las alertas de pérdida de bosque de cada distrito.");
  return imagenOg("naturaleza", d.nombre, `${[d.provincia, d.region].filter(Boolean).join(", ")}. ${n(d.alertas)} alertas de pérdida de bosque en ${alertas.anio.anio}: el ${d.puestoPais}.º distrito del país.`);
}
