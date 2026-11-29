import { TAMANO_OG, imagenOg } from "@/components/gobserva/imagenOg";
import { fichasBarcos, nombreBandera } from "@/lib/naturaleza-mar";

/** La tarjeta que se ve al compartir la página de un barco: su nombre, su bandera y sus horas de pesca. */
export const alt = "Un barco de pesca frente al Perú, en Gobserva Naturaleza";
export const size = TAMANO_OG;
export const contentType = "image/png";

export default async function Image(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const f = /^\d+$/.test(id) ? fichasBarcos.fichas.find((x) => x.id === Number(id)) : null;
  if (!f) return imagenOg("naturaleza", "Barcos de pesca frente al Perú", "Quién pesca dentro y junto a las 200 millas, barco por barco.");
  return imagenOg("naturaleza", f.nombre ?? "Barco de pesca sin nombre", `Barco de pesca de ${nombreBandera(f.bandera ?? "SIN")}. ${f.horas_dentro.toLocaleString("es-PE")} horas de pesca dentro de las 200 millas del Perú en un año.`);
}
