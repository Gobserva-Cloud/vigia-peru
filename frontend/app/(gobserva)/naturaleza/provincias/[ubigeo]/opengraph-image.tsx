import { TAMANO_OG, imagenOg } from "@/components/gobserva/imagenOg";
import { alertas } from "@/lib/naturaleza/datos";
import { provincia } from "@/lib/naturaleza/provincias";

/** La tarjeta que se ve al compartir esta ficha (WhatsApp, redes): su nombre y sus cifras del día, de los mismos datos. */
export const alt = "La ficha de una provincia en Gobserva Naturaleza";
export const size = TAMANO_OG;
export const contentType = "image/png";

const n = (v: number) => v.toLocaleString("es-PE");

export default function Image({ params }: { params: { ubigeo: string } }) {
  const p = provincia(params.ubigeo);
  if (!p) return imagenOg("naturaleza", "Provincias del Perú", "Las alertas de bosque y los focos de calor de cada provincia.");
  return imagenOg("naturaleza", `Provincia de ${p.nombre}`, `${p.region}. ${n(p.alertas)} alertas de pérdida de bosque en ${alertas.anio.anio} y ${n(p.focos7d)} focos de calor esta semana.`);
}
