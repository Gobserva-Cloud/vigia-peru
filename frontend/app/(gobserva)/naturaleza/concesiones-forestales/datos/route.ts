import { concesiones } from "@/lib/naturaleza/concesiones";

/**
 * Las concesiones forestales para el mapa: una por fila, compactas, con su contorno. La app las pide al abrirse, para que
 * la página no cargue medio mega de entrada. Datos públicos del SERFOR; el registro no trae titular.
 */
export const revalidate = 86400;

export function GET() {
  return Response.json({ filas: concesiones.concesiones }, { headers: { "cache-control": "public, max-age=3600", "access-control-allow-origin": "*" } });
}
