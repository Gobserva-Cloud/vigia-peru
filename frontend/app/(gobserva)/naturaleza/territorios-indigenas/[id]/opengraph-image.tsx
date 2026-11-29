import { TAMANO_OG, imagenOg } from "@/components/gobserva/imagenOg";
import { comunidad } from "@/lib/naturaleza-territorios";

/** La tarjeta que se ve al compartir esta ficha (WhatsApp, redes): su nombre y sus cifras del día, de los mismos datos. */
export const alt = "La ficha de una comunidad en Gobserva Naturaleza";
export const size = TAMANO_OG;
export const contentType = "image/png";

const n = (v: number) => v.toLocaleString("es-PE");

export default function Image({ params }: { params: { id: string } }) {
  const c = /^\d+$/.test(params.id) ? comunidad(Number(params.id)) : null;
  if (!c) return imagenOg("naturaleza", "Territorios indígenas", "Las comunidades nativas y campesinas del Perú, en el mapa.");
  return imagenOg("naturaleza", c.nombre, `Comunidad ${c.tipo}${c.pueblo ? ` del pueblo ${c.pueblo}` : ""}${c.region ? `, en ${c.region}` : ""}. ${n(c.ha)} hectáreas.`);
}
