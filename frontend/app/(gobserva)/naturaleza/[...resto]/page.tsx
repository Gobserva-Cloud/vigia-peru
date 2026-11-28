import { notFound } from "next/navigation";

/**
 * Cualquier ruta de Gobserva Naturaleza que no exista: responde con el 404 del producto (not-found.tsx, con su cabecera y
 * sus puertas) en lugar del de Vigía, que era lo que salía al no haber ninguna ruta que coincidiera.
 */
export default function NoExiste() {
  notFound();
}
