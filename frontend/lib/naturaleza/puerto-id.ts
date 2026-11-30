/** La clave de un puerto en su dirección (/mar/puertos/chimbote-per): su nombre sin tildes ni signos, y su país. */
export const idPuerto = (nombre: string, pais: string | null) =>
  `${nombre
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}-${(pais ?? "sin").toLowerCase()}`;
