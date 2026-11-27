import { TAMANO_OG, imagenOg } from "@/components/gobserva/imagenOg";

export const alt = "Gobserva Naturaleza: el bosque que se pierde hoy en el Perú";
export const size = TAMANO_OG;
export const contentType = "image/png";

export default function Image() {
  return imagenOg(
    "naturaleza",
    "El bosque que se pierde hoy",
    "Alertas de deforestación, imagen de satélite, áreas protegidas, incendios y quién fue sancionado en el Perú. Gratis y sin cuenta.",
  );
}
