import { TAMANO_OG, imagenOg } from "@/components/gobserva/imagenOg";
import { alertas } from "@/lib/naturaleza-datos";
import { region } from "@/lib/naturaleza-regiones";

/** La tarjeta que se ve al compartir esta ficha (WhatsApp, redes): su nombre y sus cifras del día, de los mismos datos. */
export const alt = "La ficha de una región en Gobserva Naturaleza";
export const size = TAMANO_OG;
export const contentType = "image/png";

const n = (v: number) => v.toLocaleString("es-PE");

export default function Image({ params }: { params: { ubigeo: string } }) {
  const r = region(params.ubigeo);
  if (!r) return imagenOg("naturaleza", "Regiones del Perú", "Bosque, minería, fuego y áreas protegidas de cada región, juntos.");
  return imagenOg("naturaleza", r.nombre, `${n(r.alertas)} alertas de pérdida de bosque en ${alertas.anio.anio}, ${n(r.focos7d)} focos de calor esta semana y ${n(r.areas.length)} áreas protegidas.`);
}
