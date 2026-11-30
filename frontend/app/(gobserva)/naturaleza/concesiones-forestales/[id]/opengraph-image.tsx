import { TAMANO_OG, imagenOg } from "@/components/gobserva/imagenOg";
import { concesiones, nombreTipo } from "@/lib/naturaleza/concesiones";
import { DEPARTAMENTOS } from "@/lib/naturaleza/regiones";

/** La tarjeta que se ve al compartir la página de una concesión forestal. */
export const alt = "Una concesión forestal del Perú, en Gobserva Naturaleza";
export const size = TAMANO_OG;
export const contentType = "image/png";

export default async function Image(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const f = /^\d+$/.test(id) ? concesiones.concesiones.find((x) => x[0] === Number(id)) : null;
  if (!f) return imagenOg("naturaleza", "Concesiones forestales", "El bosque público que el Estado dio en concesión, en el mapa.");
  return imagenOg("naturaleza", `Concesión de ${nombreTipo(f[1]).toLowerCase()}`, `${f[2] ? `${f[2]}. ` : ""}${f[4].toLocaleString("es-PE")} hectáreas de bosque público${f[3] && DEPARTAMENTOS[f[3]] ? ` en ${DEPARTAMENTOS[f[3]]}` : ""}.`);
}
